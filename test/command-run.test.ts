import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCommand, type CommandRunner } from '../src/command-run.ts';

/** A local stand-in for Sandcastle's `exec`: a shell runs the command string, with no sandbox. */
function localRunner(env: NodeJS.ProcessEnv = {}) {
  const calls: Parameters<CommandRunner>[] = [];
  const run: CommandRunner = (command, options) => {
    calls.push([command, options]);
    return new Promise((resolve, reject) => {
      const child = spawn('/bin/sh', ['-c', command], { cwd: options.cwd, env: { PATH: process.env.PATH, TMPDIR: tmpdir(), ...env } });
      let stdout = '';
      let stderr = '';
      child.stdout.setEncoding('utf8').on('data', (d: string) => (stdout += d));
      child.stderr.setEncoding('utf8').on('data', (d: string) => (stderr += d));
      child.on('error', reject);
      child.on('close', (code) => {
        for (const line of stdout.split('\n').slice(0, -1)) options.onLine?.(line);
        resolve({ stdout, stderr, exitCode: code ?? 1 });
      });
      child.stdin.end(options.stdin);
    });
  };
  return { run, calls };
}

const base = { args: [], env: {}, limitMs: 60_000 };

test('env reaches the command on stdin, never on the command line; args stay literal', async () => {
  const { run, calls } = localRunner();
  const { executionTimeMs, ...r } = await runCommand(run, {
    ...base,
    command: '/bin/sh',
    args: ['-c', 'echo "$TOK|$1"; echo err >&2', 'x', "a b;$(id)'"],
    env: { TOK: "fixture-s3cr'et" },
  });
  assert.deepEqual(r, {
    success: true,
    exitCode: 0,
    stdout: "fixture-s3cr'et|a b;$(id)'\n",
    stderr: 'err\n',
    timedOut: false,
    command: '/bin/sh',
    args: ['-c', 'echo "$TOK|$1"; echo err >&2', 'x', "a b;$(id)'"],
  });
  assert.equal(typeof executionTimeMs, 'number');
  const [[command, options]] = calls as [Parameters<CommandRunner>];
  assert.match(command, /^\/bin\/bash --norc -c '/);
  assert.doesNotMatch(command, /s3cr/);
  assert.match(options.stdin, /^export TOK=.*\n$/);
});

test('the command runs in cwd, and each stdout line is passed on with its newline', async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mfms-run-')));
  try {
    writeFileSync(join(dir, 'f'), 'one\ntwo\n');
    const chunks: string[] = [];
    await runCommand(localRunner().run, { ...base, command: 'cat', args: ['f'], cwd: dir, onStdout: (d) => chunks.push(d) });
    assert.deepEqual(chunks, ['one\n', 'two\n']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('without a stdout callback the runner gets no line callback', async () => {
  const { run, calls } = localRunner();
  await runCommand(run, { ...base, command: 'true' });
  assert.equal(calls[0]![1].onLine, undefined);
});

test('a command that fails before the limit did not time out', async () => {
  const r = await runCommand(localRunner().run, { ...base, command: '/bin/sh', args: ['-c', 'exit 3'] });
  assert.deepEqual([r.success, r.exitCode, r.timedOut], [false, 3, false]);
});

test('the limit is rounded up to whole seconds, kills the command and is reported', async () => {
  const r = await runCommand(localRunner().run, { ...base, command: 'sleep', args: ['30'], limitMs: 1 });
  assert.equal(r.success, false);
  assert.equal(r.timedOut, true);
  assert.ok(r.executionTimeMs >= 1000 && r.executionTimeMs < 10_000, String(r.executionTimeMs));
});

test('a command that succeeds is never reported as timed out, however long it took', async () => {
  // A runner slower than the limit: only a non-zero exit can mean the alarm fired.
  const slow: CommandRunner = async () => {
    await new Promise((r) => setTimeout(r, 1050));
    return { stdout: '', stderr: '', exitCode: 0 };
  };
  const r = await runCommand(slow, { ...base, command: 'true', limitMs: 1000 });
  assert.equal(r.timedOut, false);
});
