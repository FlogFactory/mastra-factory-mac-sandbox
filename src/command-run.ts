/**
 * The contract for running a shell command in a sandbox. The script from `buildCommandScript` only
 * works when it is run a certain way, and those rules live here:
 *
 * - it runs under `/bin/bash --norc -c`, so no `~/.bashrc` runs first;
 * - env goes on stdin, which the script reads, so values never appear on a command line;
 * - the script's time limit is a `perl` alarm, which comes back as a plain non-zero exit, so a
 *   timeout is inferred from the elapsed time.
 */
import type { CommandResult } from '@mastra/core/workspace';
import { buildCommandScript, buildEnvExports, shq } from './script.ts';

/** Runs a shell command where the sandbox's commands run; in production, Sandcastle's `exec`. */
export type CommandRunner = (
  command: string,
  options: { cwd?: string; stdin: string; onLine?: (line: string) => void },
) => Promise<{ stdout: string; stderr: string; exitCode: number }>;

/** Runs a bash script through `run`. */
export function runScript(run: CommandRunner, script: string, options: Parameters<CommandRunner>[1]): ReturnType<CommandRunner> {
  return run(`/bin/bash --norc -c ${shq(script)}`, options);
}

export interface CommandRun {
  command: string;
  args: string[];
  env: Record<string, string | undefined>;
  cwd?: string;
  /** Rounded up to whole seconds, at least one. */
  limitMs: number;
  /** Called once per stdout line, with its newline. */
  onStdout?: (data: string) => void;
}

/** Runs one command with literal args, its env and a time limit. */
export async function runCommand(run: CommandRunner, o: CommandRun): Promise<CommandResult> {
  const { command, args, onStdout } = o;
  const secs = Math.max(1, Math.ceil(o.limitMs / 1000));
  const t = Date.now();
  const r = await runScript(run, buildCommandScript(command, args, secs), {
    cwd: o.cwd,
    stdin: buildEnvExports(o.env) + '\n',
    onLine: onStdout ? (line) => onStdout(line + '\n') : undefined,
  });
  const ms = Date.now() - t;
  const timedOut = r.exitCode !== 0 && ms >= secs * 1000;
  return { success: r.exitCode === 0, exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr, executionTimeMs: ms, timedOut, command, args };
}
