/**
 * Sandcastle's private `HOME` and `TMPDIR`, which commands can write.
 *
 * A command that left its process group is still running, and still confined, after the sandbox
 * closes. A recursive delete of a dir it can write can be steered outside by swapping a dir for a
 * symlink mid-walk. Seatbelt grants writes by path, so renaming the dirs' root takes the grant
 * away, and only then is it safe to delete.
 */
import { mkdtemp, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

/** The private root, given the `HOME` a command sees. Throws when it is not Sandcastle's layout. */
export function privateRootOf(home: string): string {
  const root = dirname(home);
  if (basename(home) !== 'home' || !basename(root).startsWith('sandcastle-seatbelt-')) {
    throw new Error(`unexpected sandbox HOME, so its dirs can't be removed safely: ${JSON.stringify(home)}`);
  }
  return root;
}

/**
 * Move `root` to a new sibling that commands can't write, and return the deletion of it. Throws
 * when the move fails: nothing may then delete `root` while a command could still be writing it.
 */
export async function retirePrivateDirs(root: string): Promise<() => Promise<void>> {
  const retired = await mkdtemp(`${root}.retired-`);
  await rename(root, join(retired, 'x'));
  // Like Sandcastle's own cleanup, a delete that fails leaves the files and does not fail destroy().
  return () => rm(retired, { recursive: true, force: true }).catch(() => undefined);
}
