#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Design System Previews
// ───────────────────────────────────────────────────────────────────
'use strict';

// Writes the two preview pages of the design system from the same parts a board uses.
// With --check it writes nothing and exits 1 when a stored page differs from its parts.

const fs = require('node:fs');
const path = require('node:path');
const page = require('./lib/page.cjs');

const ASSETS = path.join(__dirname, '..', 'assets');
const SYSTEM = path.join(ASSETS, 'system');
const PREVIEWS = path.join(ASSETS, 'previews');

/**
 * Builds the preview pages in memory.
 *
 * @returns {Object<string, string>} The HTML of each page, by file name
 */
function previewPages() {
  const read = (name) => fs.readFileSync(path.join(SYSTEM, name), 'utf8').trimEnd();
  const data = JSON.parse(read('preview/sample.json'));
  return {
    'design-system.html': page.joinPage(data, 'overview', { css: read('preview/specimen.css'), js: read('preview/specimen.js') }),
    'sample-board.html': page.withDocs(page.joinPage(data, 'board'), JSON.parse(read('preview/docs.json'))),
  };
}

function main() {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const [name, html] of Object.entries(previewPages())) {
    const file = path.join(PREVIEWS, name);
    if (!check) {
      fs.mkdirSync(PREVIEWS, { recursive: true });
      fs.writeFileSync(file, html);
      console.log('wrote: ' + name);
    } else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== html) {
      stale += 1;
      console.error(name + ' differs from its parts; build it again with node ' + path.relative(process.cwd(), __filename));
    }
  }
  if (check && !stale) console.log('previews: current');
  process.exitCode = stale ? 1 : 0;
}

if (require.main === module) main();

module.exports = { previewPages };
