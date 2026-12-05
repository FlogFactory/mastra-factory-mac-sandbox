/**
 * Warm seeds. The host keeps a seed (a pnpm `store/` and `cache/`, filled by `pnpm fetch` outside
 * any sandbox, or Playwright's `browsers/`), and each session gets its own copy-on-write clone of it,
 * the session copy. Sessions write at most their copy; nothing flows back into the seed.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import type { MountConfig } from '@ai-hero/sandcastle';
import { real, SandboxIsolationError, within } from './paths.ts';

/**
 * Clone a directory tree on APFS in one `clonefileat(2)` call: near-instant per file and no extra
 * disk until either side changes. `cp -c` and `ditto --clone` clone file by file, which is several
 * times slower for a pnpm store's ~100k files. Node has no binding, so this goes through the
 * system perl's `syscall`. `dst` must not exist; its parent must.
 */
export function cloneTree(src: string, dst: string): void {
  const SYS_clonefileat = 462; // xnu bsd/kern/syscalls.master, stable since macOS 10.12
  const AT_FDCWD = -2;
  try {
    execFileSync('/usr/bin/perl', ['-e', `syscall(${SYS_clonefileat}, ${AT_FDCWD}, $ARGV[0], ${AT_FDCWD}, $ARGV[1], 0) == 0 or die "$!\\n"`, src, dst], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
  } catch (err) {
    const why = String((err as { stderr?: Buffer }).stderr ?? '').trim() || (err as Error).message;
    throw new Error(`clonefileat ${src} -> ${dst}: ${why}`);
  }
}

export interface SeedResult {
  /** True when at least one subtree came from the seed during this call. */
  seeded: boolean;
  /** Why a subtree was not seeded, or `already present` when there was nothing to do. */
  reason?: string;
}

/**
 * The Mach services a seeded headless Chromium needs. Registering is wider (`org.chromium.*`)
 * because Chromium needs it to start; lookup stays on the rendezvous server so a command can't
 * reach other `org.chromium.*` services on the host. `seatbelt()` places these before its own
 * container-engine, XPC and git-control-file denies, so they cannot reopen a protected path.
 */
export const BROWSER_MACH_SERVICES = {
  register: ['org.chromium.*'],
  lookup: ['org.chromium.Chromium.MachPortRendezvousServer.*'],
} as const;

export interface SeedOptions {
  /** The session root, a git repo: the session copy lives in it. */
  sessionRoot: string;
  /** Paths the seed must neither be inside nor hold. */
  denyRead: readonly string[];
  /** Test seam; the default is `cloneTree`, which only works on macOS. */
  clone?: (src: string, dst: string) => void;
}

/** What a session needs from `seatbelt()` and its commands to use its session copy. */
export interface PreparedSeed {
  mounts: MountConfig[];
  env: Record<string, string>;
  machServices?: { register: string[]; lookup: string[] };
  result: SeedResult;
}

type SeedName = 'pnpmSeed' | 'browserSeed';

export interface Seed {
  readonly name: SeedName;
  /** Clone what the session copy lacks, and say how to use it. The session root must exist. */
  prepare(): PreparedSeed;
}

/**
 * pnpm's `store/` and `cache/`, copied to `<sessionRoot>/.pnpm`. The copy is mounted writable and
 * pnpm is pointed at it even when nothing could be seeded: the dirs then start empty, so pnpm
 * downloads as usual. Each subtree is retried on its own.
 */
export function pnpmSeed(hostDir: string, options: SeedOptions): Seed {
  return createSeed('pnpmSeed', '.pnpm', hostDir, options, (copy, clone) => {
    mkdirSync(copy, { recursive: true });
    // Commands can write the copy, so each subtree is staged beside it, not in it.
    const parts = ['cache', 'store'].map((sub) => ({ sub, target: join(copy, sub), staged: `${copy}.${sub}.partial` }));
    const result = fill(hostDir, parts, clone);
    return {
      // Writable, and only this session's copy: the seed is never mounted.
      mounts: [{ hostPath: copy, sandboxPath: copy }],
      env: { pnpm_config_store_dir: join(copy, 'store'), pnpm_config_cache_dir: join(copy, 'cache') },
      result,
    };
  });
}

/**
 * Playwright's browsers: `<seed>/browsers`, copied to `<sessionRoot>/.browsers`. Without a usable
 * copy the session still starts, and Playwright reports a missing browser, which the agent can pass
 * on, instead of downloading one.
 */
export function browserSeed(hostDir: string, options: SeedOptions): Seed {
  return createSeed('browserSeed', '.browsers', hostDir, options, (copy, clone) => {
    const result = fill(hostDir, [{ sub: 'browsers', target: copy, staged: `${copy}.partial` }], clone);
    const env: Record<string, string> = { PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' };
    // A restarted session already has its copy; it is just as usable as a fresh clone.
    if (!result.seeded && result.reason !== 'already present') return { mounts: [], env, result };
    env.PLAYWRIGHT_BROWSERS_PATH = copy;
    return {
      // Read-only, at its host path (this provider shows mounts where they live), and only this
      // session's copy: the seed is never mounted. A read-only mount is also write-protected.
      mounts: [{ hostPath: copy, sandboxPath: copy, readonly: true }],
      env,
      machServices: { register: [...BROWSER_MACH_SERVICES.register], lookup: [...BROWSER_MACH_SERVICES.lookup] },
      result,
    };
  });
}

/** What every seed does the same way; `rules` is what differs. */
function createSeed(
  name: SeedName,
  copyName: string,
  hostDir: string,
  { sessionRoot, denyRead, clone = cloneTree }: SeedOptions,
  rules: (copy: string, clone: (src: string, dst: string) => void) => PreparedSeed,
): Seed {
  if (!isAbsolute(hostDir)) throw new Error(`${name} must be absolute: ${hostDir}`);
  // Sessions get a readable copy of the seed, so it must not be (or hold) anything secret.
  const rs = real(hostDir);
  for (const p of denyRead) {
    const rp = real(p);
    if (within(rs, rp) || within(rp, rs)) throw new SandboxIsolationError(`${name} ${hostDir} overlaps deny path ${p}`);
  }
  return {
    name,
    prepare() {
      excludeFromSessionRoot(sessionRoot, `/${copyName}/`);
      const prepared = rules(join(sessionRoot, copyName), clone);
      // A configured seed that did not seed is the operator's problem, not the session's: say so
      // once instead of letting the session run cold without a trace.
      const { reason } = prepared.result;
      if (reason && reason !== 'already present') console.warn(`${name} ${hostDir}: ${reason}`);
      return prepared;
    },
  };
}

/** Keep a session-internal dir out of `git status` in the session root. */
function excludeFromSessionRoot(sessionRoot: string, pattern: string): void {
  const exclude = join(sessionRoot, '.git', 'info', 'exclude');
  if (!(existsSync(exclude) && readFileSync(exclude, 'utf8').includes(pattern))) appendFileSync(exclude, `${pattern}\n`);
}

/**
 * Clone `<seedDir>/<sub>` to `target` for each part the session does not have yet. A target with
 * content is kept: a restarted session keeps what it added itself. A target left empty by a failed
 * clone is retried on the next start, and without a usable seed the targets start empty.
 *
 * Sandboxed commands can write a pnpm copy, and one that left its process group can still be writing
 * while this runs, so nothing is cloned or deleted recursively in there. Each `staged` must be in a
 * dir commands can't write: trees are built and deleted there, and only renamed in or out.
 */
function fill(seedDir: string, parts: { sub: string; target: string; staged: string }[], clone: (src: string, dst: string) => void): SeedResult {
  for (const { target } of parts) mkdirSync(dirname(target), { recursive: true });

  // Content means "this dir is the session's now", whether it came from the seed or from the
  // session's own installs. An empty dir is what a failed clone leaves behind, so it gets retried.
  const pending = parts.filter(({ target }) => isEmpty(target));
  if (pending.length === 0) return { seeded: false, reason: 'already present' };

  let seed: string;
  try {
    // Resolve once, so a seed rebuilt and swapped in meanwhile can't mix two versions.
    seed = realpathSync(seedDir);
  } catch (err) {
    for (const { target } of pending) mkdirSync(target, { recursive: true });
    return { seeded: false, reason: `unseeded: ${(err as Error).message}` };
  }

  let seeded = false;
  const failures: string[] = [];
  for (const { sub, target, staged } of pending) {
    try {
      stageAndPublish(join(seed, sub), target, staged, clone);
      seeded = true;
    } catch (err) {
      failures.push(`${sub}: ${(err as Error).message}`);
    }
  }
  return failures.length === 0 ? { seeded } : { seeded, reason: `unseeded: ${failures.join('; ')}` };
}

/**
 * Publish only a complete clone, and only over the empty dir the caller checked. `staged` must be
 * in a dir commands can't write.
 */
function stageAndPublish(src: string, target: string, staged: string, clone: (src: string, dst: string) => void): void {
  try {
    rmSync(staged, { recursive: true, force: true });
    clone(src, staged);
    discard(target, dirname(staged));
    renameSync(staged, target);
  } catch (err) {
    rmSync(staged, { recursive: true, force: true });
    mkdirSync(target, { recursive: true });
    throw err;
  }
}

/**
 * Delete `path`, which a sandboxed command may be changing. A recursive delete in place can be
 * steered outside by swapping a dir for a symlink mid-walk (Node 22's `rmSync` follows it), so
 * rename it into `hostDir` first: commands can't reach it there.
 */
function discard(path: string, hostDir: string): void {
  if (!lstatSync(path, { throwIfNoEntry: false })) return;
  const trash = mkdtempSync(join(hostDir, '.discard-'));
  renameSync(path, join(trash, 'x'));
  rmSync(trash, { recursive: true, force: true });
}

/** True when the path is missing or an empty directory. */
function isEmpty(dir: string): boolean {
  if (!existsSync(dir)) return true;
  try {
    return readdirSync(dir).length === 0;
  } catch {
    // Unreadable means someone else's data: never treat it as ours to replace.
    return false;
  }
}
