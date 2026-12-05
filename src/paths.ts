/** Path checks shared by the sandbox and its seeds, and the error they raise. */
import { realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';

export class SandboxIsolationError extends Error {
  override name = 'SandboxIsolationError';
}

export const within = (p: string, root: string) => p === root || p.startsWith(root.endsWith(sep) ? root : root + sep);

/** Resolve symlinks where the path exists, so checks compare real paths. */
export function real(p: string): string {
  const abs = resolve(p);
  try {
    return realpathSync(abs);
  } catch {
    return abs;
  }
}
