import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sessionRoot } from '../src/session-root.ts';

function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mfms-root-')));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('every path of a session is known without touching disk', () => {
  const f = fixture();
  try {
    const root = join(f.dir, 'boxes');
    const s = sessionRoot(root, 'sess/1');
    assert.equal(s.path, `${root}/sess-1`);
    assert.equal(s.branch, 'session/sess-1');
    assert.equal(s.worktreePath, `${root}/sess-1/.sandcastle/worktrees/session-sess-1`);
    assert.deepEqual(s.copies, { pnpmSeed: `${root}/sess-1/.pnpm`, browserSeed: `${root}/sess-1/.browsers` });
    assert.equal(existsSync(root), false);
    assert.throws(() => sessionRoot(root, '..'), /unusable session id/);
  } finally {
    f.done();
  }
});

const gitIn = (cwd: string) => (...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

test('create makes a git repo with one empty, unsigned commit, once', () => {
  const f = fixture();
  try {
    const s = sessionRoot(join(f.dir, 'boxes'), 'sess');
    s.create();
    const git = gitIn(s.path);
    assert.equal(git('config', '--local', 'commit.gpgsign'), 'false');
    assert.equal(git('log', '--format=%an <%ae>: %s', 'main'), 'factory-sandbox <sandbox@localhost.invalid>: session root');
    assert.equal(git('ls-tree', '-r', 'main'), '');
    // A restarted session keeps its repo.
    s.create();
    assert.equal(git('rev-list', '--count', 'main'), '1');
  } finally {
    f.done();
  }
});

test('excluding a session copy keeps it out of git status, listed once', () => {
  const f = fixture();
  try {
    const s = sessionRoot(join(f.dir, 'boxes'), 'sess');
    s.create();
    const exclude = join(s.path, '.git', 'info', 'exclude');
    const before = readFileSync(exclude, 'utf8');
    s.excludeCopy('pnpmSeed');
    s.excludeCopy('browserSeed');
    s.excludeCopy('pnpmSeed');
    assert.equal(readFileSync(exclude, 'utf8'), `${before}/.pnpm/\n/.browsers/\n`);
    for (const copy of Object.values(s.copies)) {
      mkdirSync(copy);
      writeFileSync(join(copy, 'file'), 'x');
    }
    assert.equal(gitIn(s.path)('status', '--porcelain'), '');
  } finally {
    f.done();
  }
});

test("the worktree guard accepts the announced worktree through any path, and names one that landed elsewhere", () => {
  const f = fixture();
  try {
    const s = sessionRoot(join(f.dir, 'boxes'), 'sess');
    const elsewhere = join(f.dir, 'elsewhere');
    mkdirSync(elsewhere);
    const message = `Sandcastle made the worktree at ${elsewhere}, not the announced ${s.worktreePath}`;
    // The announced path may not even exist.
    assert.equal(s.worktreeMismatch(elsewhere, s.worktreePath)?.message, message);
    mkdirSync(s.worktreePath, { recursive: true });
    assert.equal(s.worktreeMismatch(elsewhere, s.worktreePath)?.message, message);
    assert.equal(s.worktreeMismatch(s.worktreePath, s.worktreePath), undefined);
    symlinkSync(s.worktreePath, join(f.dir, 'link'));
    assert.equal(s.worktreeMismatch(join(f.dir, 'link'), s.worktreePath), undefined);
  } finally {
    f.done();
  }
});
