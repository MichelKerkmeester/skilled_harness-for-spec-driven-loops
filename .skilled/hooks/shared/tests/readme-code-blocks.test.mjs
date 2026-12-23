// ───────────────────────────────────────────────────────────────────
// MODULE: Shared Tests - Hook README Code Blocks (node --test)
// ───────────────────────────────────────────────────────────────────
//
// A stray opening fence renders the rest of a page as code, and the page still
// reads well in an editor, so nobody sees it before a reader does.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const HOOKS_ROOT = path.resolve(import.meta.dirname, '..', '..');

// One message per fence that opens inside an open block or never closes.
function fenceFaults(text) {
  const faults = [];
  let open = null;
  text.split('\n').forEach((line, index) => {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!match) return;
    const [, marker, info] = match;
    if (!open) {
      open = { marker, line: index + 1 };
      return;
    }
    if (marker[0] !== open.marker[0] || marker.length < open.marker.length) return;
    if (info.trim() === '') open = null;
    else faults.push(`line ${index + 1} opens a block inside the one from line ${open.line}`);
  });
  if (open) faults.push(`the block from line ${open.line} never closes`);
  return faults;
}

test('a doubled opening and an unclosed block are both reported', () => {
  assert.deepEqual(fenceFaults('```bash\nls\n```\n\n~~~text\n```\n~~~'), []);
  assert.deepEqual(fenceFaults('```bash\n```bash\nls\n```'), ['line 2 opens a block inside the one from line 1']);
  assert.deepEqual(fenceFaults('```bash\nprose'), ['the block from line 1 never closes']);
});

test('every hook README opens and closes its code blocks in pairs', () => {
  const readmes = readdirSync(HOOKS_ROOT, { recursive: true, encoding: 'utf8' })
    .filter((rel) => path.basename(rel) === 'README.md' && !rel.split(path.sep).includes('node_modules'));
  assert.ok(readmes.length > 0, 'no README found under the hooks tree');
  const faults = readmes.flatMap((rel) =>
    fenceFaults(readFileSync(path.join(HOOKS_ROOT, rel), 'utf8')).map((fault) => `${rel}: ${fault}`));
  assert.deepEqual(faults, []);
});
