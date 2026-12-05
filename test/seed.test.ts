import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, cpSync, existsSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { cloneTree, pnpmSeed } from '../src/seed.ts';
import { sessionRoot } from '../src/session-root.ts';
import { SandboxIsolationError, SeatbeltSandbox } from '../src/sandbox.ts';

const skip = process.platform === 'darwin' ? false : 'APFS clones are macOS only';

/** Stands in for `cloneTree`, so the publish, retry, mount and env rules run on any OS. */
const copyTree = (src: string, dst: string) => cpSync(src, dst, { recursive: true, errorOnExist: true, force: false });

function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mfms-seed-')));
  const seed = join(dir, 'seed');
  for (const sub of ['store/v11/files/00', 'cache/v12/metadata']) mkdirSync(join(seed, sub), { recursive: true });
  writeFileSync(join(seed, 'store/v11/files/00/pkg'), 'package bytes');
  writeFileSync(join(seed, 'cache/v12/metadata/left-pad.jsonl'), '{}');
  const session = sessionRoot(dir, 'session');
  mkdirSync(join(session.path, '.git', 'info'), { recursive: true });
  const copy = join(session.path, '.pnpm');
  const make = (hostDir = seed) => pnpmSeed(hostDir, { session, denyRead: [], clone: copyTree });
  return { dir, seed, session, copy, make, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('cloneTree clones a whole directory tree, and the copy is independent', { skip }, () => {
  const f = fixture();
  try {
    const dst = join(f.dir, 'copy');
    cloneTree(join(f.seed, 'store'), dst);
    assert.equal(readFileSync(join(dst, 'v11/files/00/pkg'), 'utf8'), 'package bytes');
    writeFileSync(join(dst, 'v11/files/00/pkg'), 'changed in the copy');
    assert.equal(readFileSync(join(f.seed, 'store/v11/files/00/pkg'), 'utf8'), 'package bytes');
  } finally {
    f.done();
  }
});

test('cloneTree refuses to overwrite and reports a missing source', { skip }, () => {
  const f = fixture();
  try {
    const dst = join(f.dir, 'copy');
    mkdirSync(dst);
    assert.throws(() => cloneTree(join(f.seed, 'store'), dst), /clonefileat/);
    assert.throws(() => cloneTree(join(f.dir, 'missing'), join(f.dir, 'copy2')), /clonefileat/);
  } finally {
    f.done();
  }
});

test('creating a pnpm seed validates the path and leaves the disk untouched', () => {
  const f = fixture();
  try {
    const options = { session: sessionRoot(f.dir, 'untouched'), denyRead: [join(f.dir, 'secrets')] };
    assert.throws(
      () => pnpmSeed('seed', options),
      (err: Error) => err.constructor === Error && err.message === 'pnpmSeed must be absolute: seed',
    );
    // Neither inside a deny path nor holding one.
    for (const bad of [join(f.dir, 'secrets', 'seed'), f.dir]) {
      assert.throws(
        () => pnpmSeed(bad, options),
        (err: Error) =>
          err instanceof SandboxIsolationError && err.message === `pnpmSeed ${bad} overlaps deny path ${join(f.dir, 'secrets')}`,
      );
    }
    pnpmSeed(f.seed, options);
    assert.equal(existsSync(options.session.path), false);
  } finally {
    f.done();
  }
});

test('prepare clones store and cache once, and keeps an existing copy', () => {
  const f = fixture();
  try {
    const expected = {
      mounts: [{ hostPath: f.copy, sandboxPath: f.copy }],
      env: { pnpm_config_store_dir: join(f.copy, 'store'), pnpm_config_cache_dir: join(f.copy, 'cache') },
    };
    assert.deepEqual(f.make().prepare(), { ...expected, result: { seeded: true } });
    assert.equal(readFileSync(join(f.copy, 'store/v11/files/00/pkg'), 'utf8'), 'package bytes');
    assert.ok(statSync(join(f.copy, 'cache/v12/metadata/left-pad.jsonl')).isFile());
    // A restarted session keeps what it already has, including packages it added itself.
    writeFileSync(join(f.copy, 'store/mine'), 'x');
    assert.deepEqual(f.make().prepare(), { ...expected, result: { seeded: false, reason: 'already present' } });
    assert.equal(readFileSync(join(f.copy, 'store/mine'), 'utf8'), 'x');
    // The copy stays out of the session root's `git status`, listed once.
    assert.equal(readFileSync(join(f.session.path, '.git/info/exclude'), 'utf8'), '/.pnpm/\n');
  } finally {
    f.done();
  }
});

test('without a usable seed the copy is empty dirs, still mounted and named, with one warning', (t) => {
  const f = fixture();
  try {
    const warn = t.mock.method(console, 'warn', () => undefined);
    const missing = join(f.dir, 'no-seed-yet');
    const p = f.make(missing).prepare();
    assert.equal(p.result.seeded, false);
    assert.match(p.result.reason!, /^unseeded: .*no-seed-yet/);
    assert.deepEqual(readdirSync(join(f.copy, 'store')), []);
    assert.deepEqual(readdirSync(join(f.copy, 'cache')), []);
    assert.deepEqual(p.mounts, [{ hostPath: f.copy, sandboxPath: f.copy }]);
    assert.equal(p.env.pnpm_config_store_dir, join(f.copy, 'store'));
    assert.deepEqual(warn.mock.calls.map((c) => c.arguments), [[`pnpmSeed ${missing}: ${p.result.reason}`]]);
  } finally {
    f.done();
  }
});

test('a subtree the seed could not provide is retried on the next start', (t) => {
  const f = fixture();
  try {
    t.mock.method(console, 'warn', () => undefined);
    // The seed has no store yet: the cache seeds, the store is reported and left empty.
    rmSync(join(f.seed, 'store'), { recursive: true, force: true });
    const first = f.make().prepare().result;
    assert.equal(first.seeded, true);
    assert.match(first.reason!, /^unseeded: store: /);
    assert.deepEqual(readdirSync(join(f.copy, 'store')), []);
    assert.equal(existsSync(join(f.copy, 'store.partial')), false);
    // The session installs while the store was missing, so its copy holds real data.
    writeFileSync(join(f.copy, 'cache/session-file'), 'kept');
    // The seed is filled, the session restarts: the store is cloned, the cache is left alone.
    mkdirSync(join(f.seed, 'store/v11/files/00'), { recursive: true });
    writeFileSync(join(f.seed, 'store/v11/files/00/pkg'), 'package bytes');
    assert.deepEqual(f.make().prepare().result, { seeded: true });
    assert.equal(readFileSync(join(f.copy, 'store/v11/files/00/pkg'), 'utf8'), 'package bytes');
    assert.equal(readFileSync(join(f.copy, 'cache/session-file'), 'utf8'), 'kept');
  } finally {
    f.done();
  }
});

test("a session's own store is never replaced by a later seed", () => {
  const f = fixture();
  try {
    assert.deepEqual(f.make().prepare().result, { seeded: true });
    writeFileSync(join(f.copy, 'store/mine'), 'x');
    // The seed is rebuilt with different contents, the session restarts.
    writeFileSync(join(f.seed, 'store/v11/files/00/pkg'), 'different bytes');
    assert.deepEqual(f.make().prepare().result, { seeded: false, reason: 'already present' });
    assert.equal(readFileSync(join(f.copy, 'store/mine'), 'utf8'), 'x');
    assert.equal(readFileSync(join(f.copy, 'store/v11/files/00/pkg'), 'utf8'), 'package bytes');
  } finally {
    f.done();
  }
});

test('a deny path inside the seed is refused', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mfms-root-')));
  try {
    assert.throws(
      () => new SeatbeltSandbox({ sessionId: 'wide-seed', root: join(dir, 'sandboxes'), pnpmSeed: homedir() }),
      (err: Error) => err instanceof SandboxIsolationError && /pnpmSeed/.test(err.message),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

