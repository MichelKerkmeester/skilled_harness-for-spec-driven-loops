// ───────────────────────────────────────────────────────────────────
// MODULE: Board Page Builder
// ───────────────────────────────────────────────────────────────────
'use strict';

// Joins the tokens, the parts and the data into one finished page.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const SYSTEM = path.join(__dirname, '..', '..', 'assets', 'system');

const TOKENS = ['tokens/palette.css', 'tokens/sizes.css'];

// A later file wins from an earlier one, so the order runs from small parts to whole
// views, and the media queries come last because they override the parts above them.
const STYLES = [
  'atoms/base/base.css',
  'atoms/icon/icon.css',
  'atoms/tag/tag.css',
  'atoms/meter/meter.css',
  'atoms/button/button.css',
  'molecules/card/card.css',
  'molecules/line/line.css',
  'organisms/lead/lead.css',
  'organisms/lanes/lanes.css',
  'organisms/list/list.css',
  'organisms/files/files.css',
  'organisms/panel/panel.css',
  'organisms/chart/chart.css',
  'organisms/changes/changes.css',
  'pages/router/router.css',
  'pages/board/board.css',
  'pages/graph/graph.css',
  'pages/decisions/decisions.css',
  'atoms/base/media.css',
];

// The scripts share one scope. A file that computes something while it is read comes after
// the files it reads from: the helpers, then the words, then the data, then the state.
const SCRIPTS = [
  'atoms/element/element.js',
  'atoms/icon/icon.js',
  'model/words.js',
  'model/board-data.js',
  'model/view-state.js',
  'atoms/tag/tag.js',
  'atoms/meter/meter.js',
  'molecules/card/card.js',
  'molecules/line/line.js',
  'organisms/lead/lead.js',
  'organisms/lanes/lanes.js',
  'organisms/list/list.js',
  'organisms/files/markdown.js',
  'organisms/files/files.js',
  'organisms/panel/panel.js',
  'organisms/chart/chart.js',
  'organisms/changes/changes.js',
  'pages/overview/overview.js',
  'pages/board/board.js',
  'pages/graph/graph.js',
  'pages/decisions/decisions.js',
  'pages/router/router.js',
];

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function read(file) {
  return fs.readFileSync(path.join(SYSTEM, file), 'utf8');
}

// The sources are written for a reader, the page is sent to a browser. Only what stands alone
// on its lines goes: indentation, empty lines and comments. The code itself is never touched.
const slim = (text) =>
  text
    .replace(/^[ \t]*\/\*[\s\S]*?\*\/[ \t]*$/gm, '')
    .replace(/^[ \t]*\/\/.*$/gm, '')
    .replace(/^[ \t]+/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();

const joinFiles = (files) => files.map((file) => slim(read(file))).join('\n');

// JSON goes into a page with every < escaped, so a text cannot close the script
// element that holds it, and the two line separators escaped, because they break
// a JS string literal.
const escapeJson = (text) =>
  text
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The custom property names that the token files declare.
 *
 * @returns {string[]} Token names, each once
 */
function tokenNames() {
  const names = [];
  for (const m of joinFiles(TOKENS).matchAll(/(--[a-z0-9-]+)\s*:/g)) {
    if (!names.includes(m[1])) names.push(m[1]);
  }
  return names;
}

/**
 * Joins the board data, the tokens and the parts into one page.
 *
 * @param {Object} data - Board data
 * @param {string} view - View the page opens with
 * @param {Object} [options] - Page options
 * @param {Object} [options.theme] - Colours that override single tokens
 * @param {string} [options.css] - Styles added after the parts, used by the previews only
 * @param {string} [options.js] - Script added after the parts, used by the previews only
 * @returns {string} The finished HTML page
 */
function joinPage(data, view, options) {
  const opts = options || {};
  let tokens = joinFiles(TOKENS);
  // A stored theme overrides single tokens, written as one more :root rule after the tokens.
  if (opts.theme && typeof opts.theme === 'object') {
    const known = new Set(tokenNames());
    const rows = [];
    for (const [key, value] of Object.entries(opts.theme)) {
      if (known.has(key) && typeof value === 'string' && value.trim()) rows.push(key + ':' + value.trim());
    }
    if (rows.length) tokens = tokens + '\n:root{' + rows.join(';') + '}';
  }
  const style = [joinFiles(STYLES), slim(opts.css || '')].join('\n').trimEnd();
  const script = [joinFiles(SCRIPTS), slim(opts.js || '')].join('\n').trimEnd();
  // Data goes in as JSON, escaped so a note cannot close the script element.
  const json = escapeJson(JSON.stringify(data));
  const shell = read('shell.html.tmpl');
  // Replace with functions, never with a replacement string: $& in data would be read as a pattern.
  return shell
    .replace('/*TOKENS*/', () => tokens)
    .replace('/*STYLE*/', () => style)
    .replace('/*SCRIPT*/', () => script)
    .replace('/*VIEW*/', () => view)
    // Last, so that a marker written in a note is never taken for one of the page.
    .replace('/*DATA*/', () => json);
}

/**
 * Puts the texts of the documents into the last docs block of a finished page.
 * The block stands after the main script, so the texts never reach the scan of
 * the page. The last block takes them, so a lookalike inside a script is never
 * taken for the block of the page. A page without a docs block is returned as it is.
 *
 * @param {string} html - Finished page
 * @param {Object} docs - The texts, by path from the repository
 * @returns {string} The page with the texts in its docs block
 */
function withDocs(html, docs) {
  const json = escapeJson(JSON.stringify(docs && typeof docs === 'object' ? docs : {}));
  const pattern = /<script type="application\/json" id="docs">[\s\S]*?<\/script>/g;
  let last = null;
  let match;
  while ((match = pattern.exec(html)) !== null) last = match;
  if (!last) return html;
  const block = '<script type="application/json" id="docs">' + json + '</script>';
  return html.slice(0, last.index) + block + html.slice(last.index + last[0].length);
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { joinPage, withDocs, tokenNames };
