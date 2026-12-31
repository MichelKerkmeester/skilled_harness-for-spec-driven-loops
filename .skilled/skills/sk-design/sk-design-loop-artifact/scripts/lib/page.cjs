// ───────────────────────────────────────────────────────────────────
// MODULE: Board Page Builder
// ───────────────────────────────────────────────────────────────────
'use strict';

// Joins the shell, the tokens and the parts into one finished page.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const SYSTEM = path.join(__dirname, '..', '..', 'assets', 'system');

const TOKENS = ['palette', 'theme', 'sizes', 'motion'];

// A later file wins from an earlier one, so the order runs from small parts to whole views.
const STYLES = [
  'atoms/base', 'atoms/text', 'atoms/icon', 'atoms/button', 'atoms/tag', 'atoms/meter', 'atoms/select',
  'molecules/item-row', 'molecules/fact', 'molecules/fold-list', 'molecules/list-box', 'molecules/question',
  'molecules/section', 'molecules/page-head',
  'organisms/bar', 'organisms/panel', 'organisms/roadmap-group', 'organisms/route', 'organisms/lane',
  'pages/overview', 'pages/kanban', 'pages/decisions',
];

// The scripts share one scope. A file that computes something while it is read comes after the
// files it reads from: the words, then the board data, then the state of the view.
const SCRIPTS = [
  'atoms/element', 'atoms/icon', 'atoms/button', 'atoms/meter',
  'model/words', 'model/board-data', 'model/view-state',
  'molecules/fold-list', 'molecules/item-row', 'molecules/section', 'molecules/question',
  'organisms/panel', 'organisms/roadmap-group', 'organisms/route', 'organisms/lane',
  'pages/overview', 'pages/roadmap', 'pages/kanban', 'pages/decisions', 'pages/router',
];

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function read(file) {
  return fs.readFileSync(path.join(SYSTEM, file), 'utf8');
}

const joinFiles = (files) => files.map((file) => read(file).trimEnd()).join('\n\n');
const readTokens = () => joinFiles(TOKENS.map((name) => `tokens/${name}.css`));

// A part has a folder of its own: atoms/icon holds icon.css, icon.js, its README and its picture.
const partFile = (part, ending) => path.join(part, path.basename(part) + ending);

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
  for (const m of readTokens().matchAll(/(--[a-z0-9-]+)\s*:/g)) {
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
  let tokens = readTokens();
  // A stored theme overrides single tokens, written as one more :root rule after the tokens.
  if (opts.theme && typeof opts.theme === 'object') {
    const known = new Set(tokenNames());
    const rows = [];
    for (const [key, value] of Object.entries(opts.theme)) {
      if (known.has(key) && typeof value === 'string' && value.trim()) rows.push(key + ':' + value.trim());
    }
    if (rows.length) tokens = tokens + '\n\n:root{' + rows.join(';') + '}';
  }
  const style = [joinFiles(STYLES.map((part) => partFile(part, '.css'))), opts.css || ''].join('\n\n').trimEnd();
  const scripts = SCRIPTS.map((part) => (part.startsWith('model/') ? part + '.js' : partFile(part, '.js')));
  const script = [joinFiles(scripts), opts.js || ''].join('\n\n').trimEnd();
  // Data goes in as JSON. Every < is escaped so a note cannot close the script element,
  // and the two line separators are escaped because they break a JS string literal.
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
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

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { joinPage, tokenNames };
