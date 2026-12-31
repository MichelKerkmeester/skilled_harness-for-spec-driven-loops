// ───────────────────────────────────────────────────────────────────
// MODULE: Board Page Builder
// ───────────────────────────────────────────────────────────────────
'use strict';

// Joins the shell, the tokens and the parts into one finished page.

const fs = require('node:fs');
const path = require('node:path');

const SYSTEM = path.join(__dirname, '..', '..', 'assets', 'system');
const PARTS = ['frame', 'lists', 'panel', 'overview', 'roadmap', 'kanban', 'decisions'];

function read(file) {
  return fs.readFileSync(path.join(SYSTEM, file), 'utf8');
}

// The source of one part. A part is a pair of files, <name>.css and <name>.js.
function partText(name, kind) {
  return read(path.join('parts', name + '.' + kind)).replace(/\n$/, '');
}

/**
 * The custom property names that tokens.css declares.
 *
 * @returns {string[]} Token names, each once
 */
function tokenNames() {
  const names = [];
  for (const m of read('tokens.css').matchAll(/(--[a-z0-9-]+)\s*:/g)) {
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
  let tokens = read('tokens.css');
  // A stored theme overrides single tokens, written as one more :root rule after the tokens.
  if (opts.theme && typeof opts.theme === 'object') {
    const known = new Set(tokenNames());
    const rows = [];
    for (const [key, value] of Object.entries(opts.theme)) {
      if (known.has(key) && typeof value === 'string' && value.trim()) rows.push(key + ':' + value.trim());
    }
    if (rows.length) tokens = tokens.replace(/\s*$/, '') + '\n:root{' + rows.join(';') + '}\n';
  }
  const style = PARTS.map((p) => partText(p, 'css')).concat(opts.css || []).join('\n');
  const script = PARTS.map((p) => partText(p, 'js')).concat(opts.js || []).join('\n');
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

module.exports = { joinPage, tokenNames };
