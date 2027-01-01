// ───────────────────────────────────────────────────────────────────
// MODULE: Board Document Reader
// ───────────────────────────────────────────────────────────────────
'use strict';

// Reads the texts of the documents for the local page. A file that cannot be read
// is left out, never complained about, so a strange file never stops a board.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const guard = require('./guard.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// The main documents of an item, in the order they are read.
const MAIN = ['spec.md', 'plan.md', 'tasks.md', 'goal.md', 'loop.md', 'decision-record.md', 'implementation-summary.md', 'acceptance-criteria.md'];

// The extensions a document may have. A file with another extension is not read.
const EXTENSIONS = ['.md', '.txt', '.json', '.jsonl', '.yaml', '.yml', '.csv', '.cjs', '.mjs', '.js', '.ts', '.py', '.sh', '.css', '.html'];

// One file holds at most 256 KB and all texts together at most 4 MB. A file over
// its limit is left out, not cut.
const MAX_FILE = 256 * 1024;
const MAX_TOTAL = 4 * 1024 * 1024;

// These kinds are not secrets in a document, because the local page stays on this
// computer. Every other kind the scan names keeps the document out of the page.
const LOCAL_KINDS = new Set(['home folder', 'private address', 'local address', 'mail address']);

// ─────────────────────────────────────────────────────────────────────────────
// 3. READING
// ─────────────────────────────────────────────────────────────────────────────

// Whether a file name ends in an extension a document may have.
const isDocument = (name) => EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext));

// The files to read, in order: the main documents of every item first, then the
// other markdown, then the rest. Each entry is an item path and a file name.
function candidates(trees) {
  const main = [];
  const markdown = [];
  const rest = [];
  for (const [itemPath, tree] of Object.entries(trees && typeof trees === 'object' ? trees : {})) {
    const files = (tree && Array.isArray(tree.files) ? tree.files : []).filter((name) => typeof name === 'string' && isDocument(name));
    for (const name of MAIN) if (files.includes(name)) main.push([itemPath, name]);
    for (const name of files) {
      if (MAIN.includes(name)) continue;
      (name.toLowerCase().endsWith('.md') ? markdown : rest).push([itemPath, name]);
    }
  }
  return main.concat(markdown, rest);
}

/**
 * The texts of the documents for the local page, by path from the repository.
 * Only files that stand in the trees and end in a known extension are read, the
 * main documents of every item first, then other markdown, then the rest. Left
 * out, never cut: a file over 256 KB, a text that would pass 4 MB together, a
 * file that holds a null byte, a file whose real path leaves the repository, and
 * a document the scan names a secret in. A home path, a private or local address
 * and a mail address are not secrets here, because the page stays on this
 * computer. A file that cannot be read is left out. This never throws.
 *
 * @param {Object} trees - The trees of the board, an item path to its files
 * @param {string} root - The root the item paths stand relative to
 * @returns {Object<string, string>} The texts, by item path and file name
 */
function readDocuments(trees, root) {
  const out = {};
  if (typeof root !== 'string' || !root) return out;
  let realRoot;
  try {
    realRoot = fs.realpathSync(root);
  } catch {
    return out;
  }
  let total = 0;
  for (const [itemPath, name] of candidates(trees)) {
    try {
      const real = fs.realpathSync(path.join(realRoot, itemPath, name));
      const rel = path.relative(realRoot, real);
      // A link that leaves the root is left out, so no outside file is read.
      if (rel.startsWith('..') || path.isAbsolute(rel)) continue;
      // The size is asked first, so a huge file is never read.
      const stat = fs.statSync(real);
      if (!stat.isFile() || stat.size > MAX_FILE || total + stat.size > MAX_TOTAL) continue;
      const buf = fs.readFileSync(real);
      // A null byte marks a binary file, which no reader shows as text.
      if (buf.includes(0)) continue;
      const text = buf.toString('utf8');
      if (guard.kindsIn(text).some((kind) => !LOCAL_KINDS.has(kind))) continue;
      out[itemPath + '/' + name] = text;
      total += buf.length;
    } catch {
      // A file that cannot be read is left out.
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { readDocuments };
