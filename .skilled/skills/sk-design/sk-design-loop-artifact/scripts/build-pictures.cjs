#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Part Pictures
// ───────────────────────────────────────────────────────────────────
'use strict';

// Draws the pictures of the design system from the two preview pages, so a picture shows a part as
// a board draws it. Run build-previews.cjs first. Give folder names to draw only those.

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

// A narrow window as a phone has it. The page then moves its views to the bottom.
const DESK = { width: 1300, height: 860 };
const PHONE = { width: 390, height: 844 };

// The card of the sample item whose documents the sample page holds.
const WITH_TEXTS = '.card:has(.t:text-is("002-search-by-place"))';

// Three pictures of a whole view: as it opens, in light and on a phone.
const viewPictures = (view) => ({
  [`system/pages/${view}/${view}`]: { page: BOARD, view },
  [`system/pages/${view}/${view}-light`]: { page: BOARD, view, theme: 'light' },
  [`system/pages/${view}/${view}-phone`]: { page: BOARD, view, size: PHONE },
});

// The page, the view and the element of each picture, by its path without the ending. Without an
// element the window is drawn, with a list of elements all of them, and with `whole` the full page. Dark is what a board opens with.
const PICTURES = {
  'previews/design-system': { page: DESIGN, whole: true },
  'previews/sample-board': { page: BOARD, view: 'overview', whole: true },
  'system/tokens/palette': { page: DESIGN, at: '#specimen-colours' },
  'system/tokens/palette-light': { page: DESIGN, at: '#specimen-colours', theme: 'light' },
  'system/tokens/sizes': { page: DESIGN, at: '#specimen-sizes' },
  'system/atoms/base/base': { page: DESIGN, at: '#specimen-base' },
  'system/atoms/icon/icon': { page: DESIGN, at: '#specimen-icons' },
  'system/atoms/tag/tag': { page: DESIGN, at: '#specimen-tags' },
  'system/atoms/meter/meter': { page: DESIGN, at: '#specimen-meter' },
  'system/atoms/button/button': { page: DESIGN, at: '#specimen-buttons' },
  'system/atoms/element/element': { page: BOARD, view: 'board', at: '.card' },
  'system/molecules/card/card': { page: DESIGN, at: '#specimen-card' },
  'system/molecules/line/line': { page: DESIGN, at: '#specimen-line' },
  'system/organisms/lead/lead': { page: BOARD, view: 'overview', at: '.figs, .next, .crit, .warn' },
  'system/organisms/lanes/lanes': { page: BOARD, view: 'board', at: '.lanes' },
  'system/organisms/list/list': { page: BOARD, view: 'list', at: '.listbox' },
  'system/organisms/panel/panel': { page: BOARD, view: 'board', at: 'dialog', press: ['.card'] },
  'system/organisms/files/files': { page: BOARD, view: 'board', at: '.ftreebox', press: [WITH_TEXTS] },
  'system/organisms/files/reader': {
    page: BOARD,
    view: 'board',
    at: 'dialog',
    press: [WITH_TEXTS, '[data-file="spec.md"]'],
  },
  'system/organisms/chart/chart': { page: BOARD, view: 'overview', at: '.chart' },
  'system/organisms/changes/changes': { page: BOARD, view: 'overview', at: '.topic' },
  'system/pages/router/router': { page: BOARD, view: 'board', at: '.bar' },
  'system/pages/router/router-light': { page: BOARD, view: 'board', at: '.bar', theme: 'light' },
  ...viewPictures('overview'),
  ...viewPictures('board'),
  ...viewPictures('graph'),
  ...viewPictures('decisions'),
};

// Pages drawn beside each other. More of them gain nothing on a normal laptop.
const AT_ONCE = 4;

// ─────────────────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

async function draw(browser, picture) {
  const { page: file, view, at, press = [], whole, theme = 'dark', size = DESK } = PICTURES[picture];
  const page = await browser.newPage({
    viewport: size,
    // A whole view is large enough at one pixel per point. A small part is not.
    deviceScaleFactor: at || size === PHONE ? 2 : 1,
    colorScheme: theme,
    reducedMotion: 'reduce',
  });
  // A press that finds nothing is a wrong name in the list above, so it fails soon.
  page.setDefaultTimeout(5000);
  try {
    await page.addInitScript((t) => localStorage.setItem('board-theme', t), theme);
    await page.goto(pathToFileURL(path.join(ASSETS, 'previews', file)).href + (view ? '#' + view : ''));
    await page.waitForTimeout(150);
    for (const button of press) await page.locator(button).first().click();
    // Off the page, so nothing is drawn as if the pointer were on it.
    await page.mouse.move(0, 0);
    const target = path.join(ASSETS, picture + '.png');
    if (!at) {
      await page.screenshot({ path: target, fullPage: Boolean(whole) });
      return;
    }
    const box = await page.locator(at).evaluateAll((all, isList) => {
      const drawn = isList ? all : all.slice(0, 1);
      // Neighbours would show in the margin, so everything but the part is hidden in place.
      document.body.style.visibility = 'hidden';
      const edges = drawn.map((el) => {
        el.style.visibility = 'visible';
        return el.getBoundingClientRect();
      });
      const x = Math.min(...edges.map((r) => r.left));
      const y = Math.min(...edges.map((r) => r.top));
      const width = Math.max(...edges.map((r) => r.right)) - x;
      const height = Math.max(...edges.map((r) => r.bottom)) - y;
      return { x: x + scrollX, y: y + scrollY, width, height };
    }, at.includes(','));
    const x = Math.max(0, box.x - MARGIN);
    const y = Math.max(0, box.y - MARGIN);
    const width = Math.min(size.width, box.x + box.width + MARGIN) - x;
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
  const known = Object.keys(PICTURES);
  // A name is a picture or a folder with pictures, such as pages/board, with or without system/.
  const inFolder = (name) => known.filter((k) => ('/' + k + '/').includes('/' + name.replace(/\/+$/, '') + '/'));
  const unknown = asked.filter((name) => !inFolder(name).length);
  if (unknown.length) throw new Error('no such picture: ' + unknown.join(', ') + '. Known: ' + known.join(', '));
  const queue = asked.length ? [...new Set(asked.flatMap(inFolder))] : known;
  const playwright = loadPlaywright();
  const executablePath = playwright && findBrowser(playwright);
  if (!executablePath) throw new Error('no browser is found, so no picture is drawn');
  const browser = await playwright.chromium.launch({ executablePath });
  try {
    const drawNext = async () => {
      while (queue.length) {
        const picture = queue.shift();
        await draw(browser, picture);
        console.log('drew: ' + picture);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, drawNext));
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
