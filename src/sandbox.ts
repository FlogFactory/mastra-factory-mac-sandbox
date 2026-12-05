/**
 * SeatbeltSandbox: a Mastra Factory session sandbox that runs every command through Sandcastle's
 * macOS Seatbelt provider.
 *
 * Each session gets a small "session root" git repo under `root`. Sandcastle makes a worktree of
 * it, and Factory clones the product repo inside that worktree. Sandcastle's Seatbelt profile is
 * deny-by-default: commands can read the system toolchain and write only the worktree and a
 * private HOME and TMPDIR. On start, the sandbox also proves that every configured deny path is
 * unreadable from inside, and refuses to start if one is not.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { MastraSandbox } from '@mastra/core/workspace';
import type { CommandResult, ExecuteCommandOptions, ProviderStatus } from '@mastra/core/workspace';
import { createSandbox, type MountConfig, type Sandbox } from '@ai-hero/sandcastle';
import { seatbelt } from '@ai-hero/sandcastle/sandboxes/seatbelt';
import type { ExecutionLimiter } from './limiter.ts';
import { real, SandboxIsolationError, within } from './paths.ts';
import { privateRootOf, retirePrivateDirs } from './private-dirs.ts';
import { buildCommandScript, buildEnvExports, buildReadProbeScript, pickEnv, safeId, shq } from './script.ts';
import { browserSeed, pnpmSeed, type PreparedSeed, type Seed, type SeedResult } from './seed.ts';

export { SandboxIsolationError } from './paths.ts';
export { BROWSER_MACH_SERVICES } from './seed.ts';

export const DEFAULT_ROOT = join(homedir(), '.factory-sandboxes');
export const DEFAULT_COMMAND_TIMEOUT_MS = 15 * 60_000;
export const DEFAULT_ENV: Readonly<Record<string, string>> = { LANG: 'en_US.UTF-8', GIT_TERMINAL_PROMPT: '0' };

/** Credential stores in the server user's home that the sandbox must never read. */
export function defaultDenyRead(home = homedir()): string[] {
  return ['.ssh', '.aws', '.gnupg', '.netrc', '.npmrc', '.docker', '.kube', '.config/gh', '.config/gcloud']
    .map((p) => join(home, p));
}

export interface SeatbeltSandboxOptions {
  /** Factory's session id; also the sandbox id. */
  sessionId: string;
  /** Parent dir for session roots. Default `~/.factory-sandboxes`. Avoid spaces. */
  root?: string;
  /** Upper bound for any one command, in ms, even if Factory asks for longer. Default 15 min. */
  commandTimeoutMs?: number;
  /** Non-secret env every command gets. Default `LANG` and `GIT_TERMINAL_PROMPT=0`. */
  env?: Record<string, string>;
  /** Names copied from the server's own env (an allow-list). Default none. */
  passEnv?: readonly string[];
  /** Your Factory's data and secrets dirs. Checked unreadable on start. */
  factoryDirs?: readonly string[];
  /** More paths that must be unreadable. Added to `defaultDenyRead()` and the server's `./.env`. */
  denyRead?: readonly string[];
  /** The execution slot. Omit to run commands without one. */
  limiter?: ExecutionLimiter;
  /**
   * A host dir holding a pnpm `store/` and `cache/` (for example filled by `pnpm fetch`). Each
   * session then gets its own copy-on-write clone of it at `<sessionRoot>/.pnpm`, and pnpm uses that
   * copy. The seed itself stays unreadable from inside. Default: none, pnpm uses the private HOME.
   */
  pnpmSeed?: string;
  /**
   * A host dir whose `browsers/` holds Playwright's browsers (for example filled by
   * `PLAYWRIGHT_BROWSERS_PATH=<seed>/browsers npx playwright install chromium-headless-shell`
   * outside the sandbox, which writes `<seed>/browsers/chromium_headless_shell-<revision>/…`). Each
   * session gets its own copy-on-write clone of that `browsers/` at `<sessionRoot>/.browsers`,
   * mounted read-only, and Playwright uses it through `PLAYWRIGHT_BROWSERS_PATH`.
   * `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` is set whenever this option is, so a session without a
   * usable seed reports a missing browser instead of downloading one. The seed itself stays
   * unreadable from inside. Default: none, Playwright uses the private HOME.
   *
   * Chromium also needs Mach services the default profile denies, so a seeded session passes
   * `machServices` to `seatbelt()` (see `BROWSER_MACH_SERVICES`).
   */
  browserSeed?: string;
}

export class SeatbeltSandbox extends MastraSandbox {
  readonly id: string;
  readonly name = 'seatbelt';
  /**
   * `local` because commands run on this host and its paths are host paths. Factory roots a session
   * from `workingDirectory` when it builds the workspace only for a `local` provider; any other is
   * rooted lazily, once, so a reused workspace kept an empty root and `submit_plan` failed.
   */
  readonly provider = 'local';
  status: ProviderStatus = 'pending';
  /** Set by destroy() when Sandcastle kept the worktree (it had uncommitted changes). */
  preservedWorktreePath?: string;

  readonly #sessionRoot: string;

  get #branch(): string {
    return `session/${safeId(this.id)}`;
  }
  readonly #timeoutMs: number;
  readonly #env: Record<string, string>;
  readonly #denyRead: string[];
  readonly #limiter?: ExecutionLimiter;
  readonly #seeds: Seed[] = [];
  /** Env the seeds asked for on the last start; it overrides the static env. */
  #seedEnv: Record<string, string> = {};
  #sb?: Sandbox;
  #privateRoot?: string;

  /** Cheap and side-effect free, as Factory requires: nothing touches disk until start(). */
  constructor(o: SeatbeltSandboxOptions) {
    super({ name: 'seatbelt' });
    this.id = o.sessionId;
    const root = resolve(o.root ?? DEFAULT_ROOT);
    this.#sessionRoot = join(root, safeId(o.sessionId));
    // Factory roots the session (and `submit_plan`) on the working directory it sees when it builds
    // the workspace, which is before start(). Announce Sandcastle's worktree path now; start()
    // checks Sandcastle used it.
    this.setWorkingDirectory(join(this.#sessionRoot, '.sandcastle', 'worktrees', this.#branch.replaceAll('/', '-')));
    this.#timeoutMs = o.commandTimeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS;
    if (!(this.#timeoutMs > 0)) throw new Error('commandTimeoutMs must be positive');
    this.#env = { ...DEFAULT_ENV, ...pickEnv(o.passEnv ?? [], process.env), ...o.env };
    this.#limiter = o.limiter;
    const deny = [...defaultDenyRead(), join(process.cwd(), '.env'), ...(o.factoryDirs ?? []), ...(o.denyRead ?? [])];
    for (const p of deny) {
      if (!isAbsolute(p)) throw new Error(`deny path must be absolute: ${p}`);
      const rp = real(p);
      const rroot = real(root);
      if (within(rp, rroot) || within(rroot, rp)) {
        throw new SandboxIsolationError(`sandbox root ${root} overlaps deny path ${p}; put the sandboxes somewhere else`);
      }
    }
    this.#denyRead = [...new Set(deny)];
    const seedOptions = { sessionRoot: this.#sessionRoot, denyRead: this.#denyRead };
    if (o.pnpmSeed !== undefined) this.#seeds.push(pnpmSeed(o.pnpmSeed, seedOptions));
    if (o.browserSeed !== undefined) this.#seeds.push(browserSeed(o.browserSeed, seedOptions));
  }

  readonly #seedResults: Partial<Record<Seed['name'], SeedResult>> = {};

  /** Set by start(): whether that start cloned the seed, and why not when it did not. */
  get pnpmSeedResult(): SeedResult | undefined {
    return this.#seedResults.pnpmSeed;
  }

  /** Set by start() when `browserSeed` is configured: whether it cloned, and why not. */
  get browserSeedResult(): SeedResult | undefined {
    return this.#seedResults.browserSeed;
  }

  get sessionRoot(): string {
    return this.#sessionRoot;
  }

  /** The paths start() proves unreadable. */
  get denyReadPaths(): readonly string[] {
    return this.#denyRead;
  }

  async start(): Promise<void> {
    if (this.#sb) return;
    mkdirSync(this.#sessionRoot, { recursive: true });
    const git = (...a: string[]) =>
      execFileSync('git', a, { cwd: this.#sessionRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    if (!existsSync(join(this.#sessionRoot, '.git'))) {
      git('init', '-q', '-b', 'main');
      // Agent commits must not inherit the server user's global commit signing.
      git('config', 'commit.gpgsign', 'false');
      git('-c', 'user.name=factory-sandbox', '-c', 'user.email=sandbox@localhost.invalid', '-c', 'commit.gpgsign=false',
        'commit', '-q', '--allow-empty', '-m', 'session root');
    }
    const mounts: MountConfig[] = [];
    let machServices: PreparedSeed['machServices'];
    const seedEnv: Record<string, string> = {};
    for (const seed of this.#seeds) {
      const prepared = seed.prepare();
      this.#seedResults[seed.name] = prepared.result;
      mounts.push(...prepared.mounts);
      Object.assign(seedEnv, prepared.env);
      if (prepared.machServices) {
        machServices = {
          register: [...(machServices?.register ?? []), ...prepared.machServices.register],
          lookup: [...(machServices?.lookup ?? []), ...prepared.machServices.lookup],
        };
      }
    }
    this.#seedEnv = seedEnv;
    const sb = await createSandbox({
      cwd: this.#sessionRoot,
      branch: this.#branch,
      sandbox: seatbelt({ mounts, machServices }),
    });
    try {
      await this.#verifyDenyRead(sb);
      // Asked before any session command has run, so nothing can have influenced the answer.
      const home = await sb.exec(`/bin/bash --norc -c ${shq('printf %s "$HOME"')}`, { stdin: '' });
      this.#privateRoot = privateRootOf(home.stdout);
    } catch (err) {
      await sb.close().catch(() => undefined);
      this.status = 'error';
      throw err;
    }
    const announced = this.workingDirectory!;
    // `real()` falls back to `resolve()` for a missing path, so a worktree that landed elsewhere
    // still closes `sb` and reports where Sandcastle put it instead of throwing ENOENT.
    if (realpathSync(sb.worktreePath) !== real(announced)) {
      await sb.close().catch(() => undefined);
      this.status = 'error';
      throw new Error(`Sandcastle made the worktree at ${sb.worktreePath}, not the announced ${announced}`);
    }
    this.#sb = sb;
    this.status = 'running';
  }

  /** Fail closed: if any deny path is readable from inside, the sandbox doesn't start. */
  async #verifyDenyRead(sb: Sandbox): Promise<void> {
    const r = await sb.exec(`/bin/bash --norc -c ${shq(buildReadProbeScript(this.#denyRead))}`, { stdin: '' });
    const readable = r.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
    if (r.exitCode !== 0 && readable.length === 0 && r.stderr.trim()) {
      throw new SandboxIsolationError(`deny-path check failed to run: ${r.stderr.trim().slice(0, 300)}`);
    }
    if (readable.length > 0) {
      throw new SandboxIsolationError(`readable from inside the sandbox, refusing to start: ${readable.join(', ')}`);
    }
  }

  async executeCommand(command: string, args: string[] = [], options: ExecuteCommandOptions = {}): Promise<CommandResult> {
    await this.ensureRunning();
    const sb = this.#sb!;
    // Static env, then Factory's runtime env, then this command's env (e.g. a short-lived GH_TOKEN).
    const env = { ...this.#env, ...this.#seedEnv, ...this.getEnv(), ...(options.env ?? {}) };
    const limitMs = Math.min(options.timeout ?? this.#timeoutMs, this.#timeoutMs);
    const secs = Math.max(1, Math.ceil(limitMs / 1000));
    const lease = await this.#limiter?.acquire({
      holderId: `session:${this.id}`,
      label: `${command} ${args.join(' ')}`.slice(0, 200),
      priority: 50,
      signal: options.abortSignal,
    });
    const t = Date.now();
    try {
      const r = await sb.exec(`/bin/bash --norc -c ${shq(buildCommandScript(command, args, secs))}`, {
        cwd: options.cwd ?? this.workingDirectory,
        stdin: buildEnvExports(env) + '\n',
        onLine: options.onStdout ? (line: string) => options.onStdout!(line + '\n') : undefined,
      });
      const ms = Date.now() - t;
      // A command killed by the alarm comes back as a plain non-zero exit; infer it from elapsed time.
      const timedOut = r.exitCode !== 0 && ms >= secs * 1000;
      return { success: r.exitCode === 0, exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr, executionTimeMs: ms, timedOut, command, args };
    } finally {
      lease?.release();
    }
  }

  /** Sessions are long-lived; Factory calls destroy() to retire them. */
  async stop(): Promise<void> {}

  async destroy(): Promise<void> {
    if (this.#sb) {
      // Before close(), which deletes the private dirs where they are.
      const remove = await retirePrivateDirs(this.#privateRoot!);
      const res = await this.#sb.close();
      await remove();
      this.preservedWorktreePath = res?.preservedWorktreePath;
      this.#sb = undefined;
    }
    this.status = 'destroyed';
  }

  getInstructions(): string {
    return 'Commands run in a macOS Seatbelt sandbox. You can write only inside the working directory and a private TMPDIR and HOME. Files outside them, including the server user\'s home, are unreadable. `ps` is not permitted. The network is open. `mktemp` (with or without `-d`/`-t`) creates its file in `TMPDIR`.';
  }
}
