/**
 * The on-disk layout of one session. The session root is a small git repo under `root`; Sandcastle
 * makes the session's worktree inside it, and each seed's session copy sits beside that. Every path
 * is known without touching disk, because Factory builds sandboxes without side effects and needs
 * the working directory before start.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { real } from './deny-read.ts';
import { safeId } from './script.ts';

/** The seeds a session can have a copy of. */
export type SeedName = 'pnpmSeed' | 'browserSeed';

export interface SessionRoot {
  /** The session root itself. */
  readonly path: string;
  /** The branch Sandcastle makes the worktree on. */
  readonly branch: string;
  /** Where Sandcastle will put that worktree: the session's working directory. */
  readonly worktreePath: string;
  /** Where each seed's session copy goes. */
  readonly copies: Readonly<Record<SeedName, string>>;
  /** Make the session root and its git repo. A repo that is already there is kept. */
  create(): void;
  /** Keep a seed's session copy out of `git status` in the session root. Needs the repo. */
  excludeCopy(name: SeedName): void;
  /** The error to raise when Sandcastle put the worktree somewhere other than `announced`. */
  worktreeMismatch(made: string, announced: string): Error | undefined;
}

/** The layout of one session under `root`, which must be resolved. Touches nothing. */
export function sessionRoot(root: string, sessionId: string): SessionRoot {
  const id = safeId(sessionId);
  const path = join(root, id);
  const branch = `session/${id}`;
  const copyDirs: Record<SeedName, string> = { pnpmSeed: '.pnpm', browserSeed: '.browsers' };
  return {
    path,
    branch,
    worktreePath: join(path, '.sandcastle', 'worktrees', branch.replaceAll('/', '-')),
    copies: { pnpmSeed: join(path, copyDirs.pnpmSeed), browserSeed: join(path, copyDirs.browserSeed) },
    create: () => createRepo(path),
    excludeCopy: (name) => excludeFromRepo(path, `/${copyDirs[name]}/`),
    worktreeMismatch,
  };
}

function createRepo(path: string): void {
  mkdirSync(path, { recursive: true });
  const git = (...a: string[]) => execFileSync('git', a, { cwd: path, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (existsSync(join(path, '.git'))) return;
  git('init', '-q', '-b', 'main');
  // Agent commits must not inherit the server user's global commit signing.
  git('config', 'commit.gpgsign', 'false');
  git('-c', 'user.name=factory-sandbox', '-c', 'user.email=sandbox@localhost.invalid', '-c', 'commit.gpgsign=false',
    'commit', '-q', '--allow-empty', '-m', 'session root');
}

function worktreeMismatch(made: string, announced: string): Error | undefined {
  // `real()` falls back to `resolve()` for a missing path, so a worktree that landed elsewhere is
  // reported with where Sandcastle put it instead of throwing ENOENT.
  if (realpathSync(made) === real(announced)) return undefined;
  return new Error(`Sandcastle made the worktree at ${made}, not the announced ${announced}`);
}

function excludeFromRepo(path: string, pattern: string): void {
  const exclude = join(path, '.git', 'info', 'exclude');
  if (!(existsSync(exclude) && readFileSync(exclude, 'utf8').includes(pattern))) appendFileSync(exclude, `${pattern}\n`);
}
