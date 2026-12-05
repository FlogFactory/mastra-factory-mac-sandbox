/**
 * The deny-read policy: which host paths a session must never read, what may not overlap them, and
 * the start-up proof that none of them is readable from inside.
 */
import { realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { shq } from './script.ts';

export class SandboxIsolationError extends Error {
  override name = 'SandboxIsolationError';
}

/** Resolve symlinks where the path exists, so checks compare real paths. */
export function real(p: string): string {
  const abs = resolve(p);
  try {
    return realpathSync(abs);
  } catch {
    return abs;
  }
}

const within = (p: string, root: string) => p === root || p.startsWith(root.endsWith(sep) ? root : root + sep);

/** True when either path is, or is inside, the other, comparing real paths. */
function overlaps(a: string, b: string): boolean {
  const ra = real(a);
  const rb = real(b);
  return within(ra, rb) || within(rb, ra);
}

/** Credential stores in the server user's home that the sandbox must never read. */
export function defaultDenyRead(home = homedir()): string[] {
  return ['.ssh', '.aws', '.gnupg', '.netrc', '.npmrc', '.docker', '.kube', '.config/gh', '.config/gcloud']
    .map((p) => join(home, p));
}

export interface DenyReadSources {
  /** The parent dir of the session roots, resolved. */
  root: string;
  factoryDirs?: readonly string[];
  denyRead?: readonly string[];
}

/** The paths a sandbox must prove unreadable. Refuses a `root` that overlaps one. */
export function denyReadList({ root, factoryDirs = [], denyRead = [] }: DenyReadSources): string[] {
  const deny = [...defaultDenyRead(), join(process.cwd(), '.env'), ...factoryDirs, ...denyRead];
  for (const p of deny) {
    if (!isAbsolute(p)) throw new Error(`deny path must be absolute: ${p}`);
    if (overlaps(p, root)) {
      throw new SandboxIsolationError(`sandbox root ${root} overlaps deny path ${p}; put the sandboxes somewhere else`);
    }
  }
  return [...new Set(deny)];
}

/** Sessions get a readable copy of a seed, so it must not be (or hold) anything secret. */
export function refuseSeedOverlap(name: string, hostDir: string, denyRead: readonly string[]): void {
  for (const p of denyRead) {
    if (overlaps(hostDir, p)) throw new SandboxIsolationError(`${name} ${hostDir} overlaps deny path ${p}`);
  }
}

/** Runs a shell command where the sandbox's commands run; in production, Sandcastle's `exec`. */
export type CommandRunner = (
  command: string,
  options: { stdin: string },
) => Promise<{ stdout: string; stderr: string; exitCode: number }>;

/** Fail closed: throws if any deny path is readable through `run`, or the check could not run. */
export async function proveUnreadable(paths: readonly string[], run: CommandRunner): Promise<void> {
  const r = await run(`/bin/bash --norc -c ${shq(probeScript(paths))}`, { stdin: '' });
  const readable = r.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
  if (r.exitCode !== 0 && readable.length === 0 && r.stderr.trim()) {
    throw new SandboxIsolationError(`deny-path check failed to run: ${r.stderr.trim().slice(0, 300)}`);
  }
  if (readable.length > 0) {
    throw new SandboxIsolationError(`readable from inside the sandbox, refusing to start: ${readable.join(', ')}`);
  }
}

/**
 * A script that tries to read each path and prints the ones it could read, one per line.
 * Paths that don't exist are skipped. Output is paths only, never contents.
 */
function probeScript(paths: readonly string[]): string {
  return paths
    .map((p) => {
      const q = shq(p);
      return `if [ -d ${q} ]; then ls ${q} >/dev/null 2>&1 && echo ${q}; elif [ -e ${q} ]; then head -c 1 ${q} >/dev/null 2>&1 && echo ${q}; fi`;
    })
    .join('\n');
}
