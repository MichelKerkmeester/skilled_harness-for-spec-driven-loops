// ───────────────────────────────────────────────────────────────
// MODULE: Workspace Path Containment
// ───────────────────────────────────────────────────────────────

import { existsSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

function isWithin(parent: string, child: string): boolean {
  const relativePath = relative(parent, child);
  return relativePath === '' || (!relativePath.startsWith(`..${sep}`) && relativePath !== '..' && !relativePath.startsWith('/'));
}

export function workspaceRelativeFilePath(workspaceRoot: string, filePath: string): string | null {
  if (isAbsolute(filePath)) return null;
  const root = resolve(workspaceRoot);
  const absolutePath = resolve(root, filePath);
  if (!isWithin(root, absolutePath)) return null;
  if (!existsSync(absolutePath)) {
    return relative(root, absolutePath);
  }
  const realRoot = realpathSync(root);
  const realPath = realpathSync(absolutePath);
  if (!isWithin(realRoot, realPath)) return null;
  return relative(realRoot, realPath);
}
