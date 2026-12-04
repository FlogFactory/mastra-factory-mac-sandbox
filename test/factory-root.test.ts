/**
 * Factory roots a session (its `projectPath`, which `submit_plan` resolves plans against) from the
 * sandbox's working directory as soon as it builds the session's workspace, but only for a sandbox
 * whose provider is `local`. Any other provider is rooted lazily, once, on the first file read, and
 * only for the controller that first built the workspace, so a reused workspace left `submit_plan`
 * with "this session has no workspace root". This runs Factory's own code.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getSessionSandbox, evictSessionSandbox } from '@mastra/factory/sandbox/session-sandbox';
import { SeatbeltSandbox } from '../src/index.ts';

test('Factory knows the session checkout as soon as it builds the session, before start', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mfms-unit-'));
  try {
    const sb = new SeatbeltSandbox({ sessionId: 'sess-root', root: join(dir, 'boxes') });
    const entry = getSessionSandbox('sess-root', 'FlogFactory/software-factory', () => sb as never);
    assert.equal(entry.workdir, join(sb.workingDirectory!, 'software-factory'));
  } finally {
    evictSessionSandbox('sess-root');
    rmSync(dir, { recursive: true, force: true });
  }
});
