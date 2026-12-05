import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { defaultDenyRead, denyReadList, proveUnreadable, refuseSeedOverlap, SandboxIsolationError } from '../src/deny-read.ts';
import type { CommandRunner } from '../src/command-run.ts';
import { shq } from '../src/script.ts';

const root = '/definitely/not/here/sandboxes';

test('the deny list is the defaults, ./.env, factoryDirs, then denyRead, without repeats', () => {
  assert.deepEqual(defaultDenyRead('/h'), [
    '/h/.ssh', '/h/.aws', '/h/.gnupg', '/h/.netrc', '/h/.npmrc', '/h/.docker', '/h/.kube', '/h/.config/gh', '/h/.config/gcloud',
  ]);
  assert.deepEqual(denyReadList({ root, factoryDirs: ['/f/data', '/f/secrets'], denyRead: ['/more', '/f/data'] }), [
    ...defaultDenyRead(homedir()), join(process.cwd(), '.env'), '/f/data', '/f/secrets', '/more',
  ]);
});

/** A temporary dir holding `secrets/inner`, `elsewhere` and `link`, a symlink to `secrets`. */
function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mfms-deny-')));
  mkdirSync(join(dir, 'secrets', 'inner'), { recursive: true });
  mkdirSync(join(dir, 'elsewhere'));
  symlinkSync(join(dir, 'secrets'), join(dir, 'link'));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

const isolationError = (message: string) => (err: unknown) => err instanceof SandboxIsolationError && err.message === message;

test('a relative deny path is a plain error', () => {
  assert.throws(
    () => denyReadList({ root, denyRead: ['secrets'] }),
    (err: Error) => err.constructor === Error && err.message === 'deny path must be absolute: secrets',
  );
});

test('a root inside or holding a deny path is refused, comparing real paths', () => {
  const f = fixture();
  try {
    const overlapping: [root: string, deny: string][] = [
      [join(f.dir, 'secrets', 'inner'), join(f.dir, 'secrets')],
      [f.dir, join(f.dir, 'secrets')],
      [join(f.dir, 'secrets'), join(f.dir, 'secrets')],
      [join(f.dir, 'link', 'inner'), join(f.dir, 'secrets')],
      [join(f.dir, 'secrets', 'inner'), join(f.dir, 'link')],
    ];
    for (const [r, p] of overlapping) {
      assert.throws(
        () => denyReadList({ root: r, denyRead: [p] }),
        isolationError(`sandbox root ${r} overlaps deny path ${p}; put the sandboxes somewhere else`),
      );
    }
    denyReadList({ root: join(f.dir, 'elsewhere'), denyRead: [join(f.dir, 'secrets')] });
    // A shared name prefix is not containment.
    denyReadList({ root: join(f.dir, 'secrets-not'), denyRead: [join(f.dir, 'secrets')] });
  } finally {
    f.done();
  }
});

test('a seed inside or holding a deny path is refused, comparing real paths', () => {
  const f = fixture();
  try {
    const secrets = join(f.dir, 'secrets');
    for (const bad of [secrets, join(secrets, 'inner'), f.dir, join(f.dir, 'link', 'inner')]) {
      assert.throws(
        () => refuseSeedOverlap('browserSeed', bad, ['/definitely/not/here', secrets]),
        isolationError(`browserSeed ${bad} overlaps deny path ${secrets}`),
      );
    }
    refuseSeedOverlap('pnpmSeed', join(f.dir, 'elsewhere'), [secrets]);
  } finally {
    f.done();
  }
});

/** An in-memory runner: records each call and answers with a canned result. */
function fakeRunner(result: Partial<Awaited<ReturnType<CommandRunner>>> = {}) {
  const calls: Parameters<CommandRunner>[] = [];
  const run: CommandRunner = async (...call) => {
    calls.push(call);
    return { stdout: '', stderr: '', exitCode: 0, ...result };
  };
  return { run, calls };
}

/** Runs the probe for real, in a local bash with no sandbox, so every existing path it may read is readable. */
const bash: CommandRunner = async (command, { stdin }) => {
  const r = spawnSync('/bin/bash', ['--norc', '-c', command], { input: stdin, encoding: 'utf8' });
  return { stdout: r.stdout, stderr: r.stderr, exitCode: r.status ?? 1 };
};

test('the probe is one bash command that lists dirs and reads one byte of files, with an empty stdin', async () => {
  const { run, calls } = fakeRunner();
  await proveUnreadable(["/a b/it's", '/c'], run);
  const line = (q: string) => `if [ -d ${q} ]; then ls ${q} >/dev/null 2>&1 && echo ${q}; elif [ -e ${q} ]; then head -c 1 ${q} >/dev/null 2>&1 && echo ${q}; fi`;
  const script = [line(`'/a b/it'\\''s'`), line(`'/c'`)].join('\n');
  assert.deepEqual(calls, [[`/bin/bash --norc -c ${shq(script)}`, { stdin: '' }]]);
});

test('readable dirs and files are named, never their contents; missing paths are skipped', async () => {
  const f = fixture();
  try {
    const dir = join(f.dir, 'secrets');
    const file = join(dir, "it's a .env");
    writeFileSync(file, 'TOKEN=fixture-secret\n');
    await assert.rejects(
      proveUnreadable([dir, join(f.dir, 'missing'), file], bash),
      isolationError(`readable from inside the sandbox, refusing to start: ${dir}, ${file}`),
    );
    await proveUnreadable([join(f.dir, 'missing')], bash);
  } finally {
    f.done();
  }
});

const rootUser = process.getuid?.() === 0 ? 'root reads everything' : false;

test('paths that exist but cannot be read pass, though the probe then exits non-zero', { skip: rootUser }, async () => {
  const f = fixture();
  const dir = join(f.dir, 'secrets');
  const file = join(f.dir, 'token');
  try {
    writeFileSync(file, 'fixture-secret');
    chmodSync(file, 0);
    chmodSync(dir, 0);
    await proveUnreadable([file, dir], bash);
  } finally {
    chmodSync(dir, 0o700);
    f.done();
  }
});

test('a readable path refuses the start whatever the exit code and stderr say', async () => {
  await assert.rejects(
    proveUnreadable(['/a'], fakeRunner({ stdout: ' /a \n\n/b\n', stderr: 'boom', exitCode: 1 }).run),
    isolationError('readable from inside the sandbox, refusing to start: /a, /b'),
  );
});

test('a probe that fails with an error and names nothing refuses the start', async () => {
  const stderr = `  ${'x'.repeat(400)}\n`;
  await assert.rejects(
    proveUnreadable(['/a'], fakeRunner({ stderr, exitCode: 126 }).run),
    isolationError(`deny-path check failed to run: ${'x'.repeat(300)}`),
  );
});

test('a probe that exits zero and names nothing passes, even with noise on stderr', async () => {
  await proveUnreadable(['/a'], fakeRunner({ stderr: 'warning', exitCode: 0 }).run);
});

test('a runner that throws refuses the start', async () => {
  await assert.rejects(proveUnreadable(['/a'], async () => { throw new Error('no sandbox'); }), /no sandbox/);
});
