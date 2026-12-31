#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Part Pictures
// ───────────────────────────────────────────────────────────────────
'use strict';

// Draws the picture beside each part from the two preview pages, in dark, so a picture shows the
// part as a board draws it. Run build-previews.cjs first. Give part names to draw only those.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { findBrowser, loadPlaywright } = require('./lib/check-page.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const ASSETS = path.join(__dirname, '..', 'assets');
const DESIGN = 'design-system.html';
const BOARD = 'sample-board.html';

// The space around a part, so its edge and its focus ring stay in the picture.
const MARGIN = 16;

// The page, the view and the element of each picture. Without an element the window is drawn.
const PICTURES = {
  'atoms/base': { page: DESIGN, at: '#buttons .inline', focus: '#buttons .button' },
  'atoms/text': { page: BOARD, at: '.summary-text' },
  'atoms/icon': { page: DESIGN, at: '#state-icons .inline' },
  'atoms/button': { page: DESIGN, at: '#buttons .inline' },
  'atoms/tag': { page: DESIGN, at: '#tags .inline' },
  'atoms/meter': { page: DESIGN, at: '#progress .meter' },
  'atoms/select': { page: BOARD, view: 'kanban', at: '.select' },
  'molecules/item-row': { page: DESIGN, at: '#item-rows .box' },
  'molecules/fact': { page: BOARD, view: 'decisions', at: '.history section' },
  'molecules/list-box': { page: DESIGN, at: '#nothing-to-show .box' },
  'molecules/fold-list': { page: BOARD, view: 'overview', at: '.results .tier-3' },
  'molecules/question': { page: DESIGN, at: '#question .question' },
  'molecules/section': { page: BOARD, at: '#trouble' },
  'molecules/page-head': { page: BOARD, view: 'kanban', at: '.page-head' },
  'organisms/bar': { page: BOARD, at: '.bar' },
  'organisms/panel': { page: BOARD, view: 'overview', at: 'dialog', press: '#trouble .row' },
  'organisms/roadmap-group': { page: DESIGN, at: '#roadmap-group .group' },
  'organisms/route': { page: BOARD, view: 'roadmap', at: '.route' },
  'organisms/lane': { page: BOARD, view: 'kanban', at: '.lane.review' },
  'pages/overview': { page: BOARD, view: 'overview' },
  'pages/roadmap': { page: BOARD, view: 'roadmap' },
  'pages/kanban': { page: BOARD, view: 'kanban' },
  'pages/decisions': { page: BOARD, view: 'decisions' },
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

async function draw(browser, part) {
  const { page: file, view, at, press, focus } = PICTURES[part];
  const page = await browser.newPage({
    viewport: { width: 1300, height: 860 },
    // A whole view is large enough at one pixel per point. A small part is not.
    deviceScaleFactor: at ? 2 : 1,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  try {
    await page.goto(pathToFileURL(path.join(ASSETS, 'previews', file)).href + (view ? '#' + view : ''));
    if (press) await page.locator(press).first().click();
    if (focus) await page.locator(focus).first().focus();
    // Off the page, so nothing is drawn as if the pointer were on it.
    await page.mouse.move(0, 0);
    const target = path.join(ASSETS, 'system', part, path.basename(part) + '.png');
    if (!at) {
      await page.screenshot({ path: target });
      return;
    }
    const box = await page.locator(at).first().evaluate((el) => {
      // Neighbours would show in the margin, so everything but the part is hidden in place.
      document.body.style.visibility = 'hidden';
      el.style.visibility = 'visible';
      // A row of examples is as wide as the page. The picture ends with the last example.
      if (el.matches('.inline')) el.style.width = 'fit-content';
      const r = el.getBoundingClientRect();
      return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
    });
    const x = Math.max(0, box.x - MARGIN);
    const y = Math.max(0, box.y - MARGIN);
    const width = Math.min(1300, box.x + box.width + MARGIN) - x;
    const height = box.y + box.height + MARGIN - y;
    // The panel is as high as the window and has no page below it.
    if (at === 'dialog') await page.locator(at).screenshot({ path: target });
    else await page.screenshot({ path: target, fullPage: true, clip: { x, y, width, height } });
  } finally {
    await page.close();
  }
}

async function main() {
  const asked = process.argv.slice(2);
  const unknown = asked.filter((part) => !Object.hasOwn(PICTURES, part));
  if (unknown.length) throw new Error('no such part: ' + unknown.join(', ') + '. Known: ' + Object.keys(PICTURES).join(', '));
  const playwright = loadPlaywright();
  const executablePath = playwright && findBrowser(playwright);
  if (!executablePath) throw new Error('no browser is found, so no picture is drawn');
  const browser = await playwright.chromium.launch({ executablePath });
  try {
    for (const part of asked.length ? asked : Object.keys(PICTURES)) {
      await draw(browser, part);
      console.log('drew: ' + part);
    }
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
