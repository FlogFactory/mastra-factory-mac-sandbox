import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { BROWSER_MACH_SERVICES, SandboxIsolationError, SeatbeltSandbox } from '../src/sandbox.ts';
import { browserSeed } from '../src/seed.ts';
import { sessionRoot } from '../src/session-root.ts';

/** Stands in for `cloneTree`, so these rules run on any OS. */
const copyTree = (src: string, dst: string) => cpSync(src, dst, { recursive: true, errorOnExist: true, force: false });

/** A seed holding Playwright's browser layout, plus a session root to clone into. */
function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mfms-browsers-')));
  const seed = join(dir, 'seed');
  const browser = join(seed, 'browsers', 'chromium_headless_shell-1234', 'chrome-headless-shell-mac-arm64');
  mkdirSync(browser, { recursive: true });
  writeFileSync(join(browser, 'chrome-headless-shell'), 'browser bytes');
  const session = sessionRoot(dir, 'session');
  mkdirSync(join(session.path, '.git', 'info'), { recursive: true });
  const copy = join(session.path, '.browsers');
  const make = (clone = copyTree) => browserSeed(seed, { session, denyRead: [], clone });
  return { dir, seed, session, copy, make };
}

/** What a session with a usable copy gets. */
const usable = (copy: string) => ({
  mounts: [{ hostPath: copy, sandboxPath: copy, readonly: true }],
  env: { PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1', PLAYWRIGHT_BROWSERS_PATH: copy },
  machServices: {
    register: ['org.chromium.*'],
    lookup: ['org.chromium.Chromium.MachPortRendezvousServer.*'],
  },
});

/** What it gets without one: only the order not to download. */
const unusable = { mounts: [], env: { PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' } };

test('BROWSER_MACH_SERVICES: register org.chromium.*, look up only the rendezvous server', () => {
  assert.deepEqual(BROWSER_MACH_SERVICES, {
    register: ['org.chromium.*'],
    lookup: ['org.chromium.Chromium.MachPortRendezvousServer.*'],
  });
});

test('prepare clones the browsers tree once and keeps the session copy', () => {
  const { dir, seed, session, copy, make } = fixture();
  try {
    assert.deepEqual(make().prepare(), { ...usable(copy), result: { seeded: true } });
    const rel = join('chromium_headless_shell-1234', 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    assert.equal(readFileSync(join(copy, rel), 'utf8'), 'browser bytes');

    // The copy is the session's: writing to it does not reach the seed.
    writeFileSync(join(copy, rel), 'session change');
    assert.equal(readFileSync(join(seed, 'browsers', rel), 'utf8'), 'browser bytes');

    writeFileSync(join(copy, 'session-only'), 'kept');
    assert.deepEqual(make().prepare(), { ...usable(copy), result: { seeded: false, reason: 'already present' } });
    assert.equal(readFileSync(join(copy, 'session-only'), 'utf8'), 'kept');
    assert.equal(readFileSync(join(session.path, '.git/info/exclude'), 'utf8'), '/.browsers/\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a missing browser seed is reported, then retried once it appears', (t) => {
  const { dir, seed, copy, make } = fixture();
  try {
    const warn = t.mock.method(console, 'warn', () => undefined);
    rmSync(seed, { recursive: true, force: true });
    const { result, ...first } = make().prepare();
    assert.deepEqual(first, unusable);
    assert.equal(result.seeded, false);
    assert.match(result.reason ?? '', /^unseeded: /);
    assert.deepEqual(warn.mock.calls.map((c) => c.arguments), [[`browserSeed ${seed}: ${result.reason}`]]);
    assert.ok(existsSync(copy), 'the session still gets an empty dir');

    mkdirSync(join(seed, 'browsers', 'chromium_headless_shell-1234'), { recursive: true });
    assert.deepEqual(make().prepare().result, { seeded: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a clone that fails part-way publishes nothing, leaves no .partial and is retried', (t) => {
  const { dir, copy, make } = fixture();
  try {
    t.mock.method(console, 'warn', () => undefined);
    const halfway = (_src: string, dst: string) => {
      mkdirSync(join(dst, 'half'), { recursive: true });
      throw new Error('disk full');
    };
    assert.deepEqual(make(halfway).prepare(), { ...unusable, result: { seeded: false, reason: 'unseeded: browsers: disk full' } });
    assert.deepEqual(readdirSync(copy), []);
    assert.equal(existsSync(`${copy}.partial`), false);

    assert.deepEqual(make().prepare().result, { seeded: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('browserSeed validation mirrors pnpmSeed', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mfms-browsers-')));
  try {
    const root = join(dir, 'sandboxes');
    assert.throws(() => new SeatbeltSandbox({ sessionId: 'rel', root, browserSeed: 'seed' }), /browserSeed must be absolute/);
    assert.throws(
      () => new SeatbeltSandbox({ sessionId: 'secret', root, browserSeed: join(homedir(), '.ssh') }),
      (err: Error) => err instanceof SandboxIsolationError && /browserSeed/.test(err.message),
    );
    // Constructing is side-effect free: nothing touches disk until start().
    new SeatbeltSandbox({ sessionId: 'ok', root, browserSeed: join(dir, 'seed') });
    assert.equal(existsSync(root), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
