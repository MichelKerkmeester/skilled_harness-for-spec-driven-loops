// ───────────────────────────────────────────────────────────────────
// MODULE: Board Page Check
// ───────────────────────────────────────────────────────────────────
'use strict';

// The page checks in a headless browser: contrast, sideways scroll, target size,
// text sizes and weights, script errors, outside loads, folding and the focus ring.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// ─────────────────────────────────────────────────────────────────────────────
// 2. BROWSER
// ─────────────────────────────────────────────────────────────────────────────

// The playwright-core package sits beside this mode in the design hub; a normal require is the fallback.
function loadPlaywright() {
  const beside = path.join(__dirname, '..', '..', '..', 'sk-design-md-generator', 'backend', 'node_modules', 'playwright-core');
  for (const name of [beside, 'playwright-core']) {
    try {
      return require(name);
    } catch {
      // Not installed at this place, so the next one is tried.
    }
  }
  return null;
}

// The folders that may hold the ms-playwright cache of the user.
function caches() {
  const home = os.homedir();
  const list = [path.join(home, '.cache', 'ms-playwright')];
  if (process.platform === 'darwin') list.unshift(path.join(home, 'Library', 'Caches', 'ms-playwright'));
  if (process.env.LOCALAPPDATA) list.push(path.join(process.env.LOCALAPPDATA, 'ms-playwright'));
  return list;
}

// The browser executable inside one version folder of the cache, a few levels deep.
// In a MacOS folder of an app the binary is the file without an extension.
function executableIn(dir) {
  const names = new Set(['chrome-headless-shell', 'chrome-headless-shell.exe', 'chrome', 'chrome.exe', 'headless_shell']);
  let found = null;
  const walk = (d, depth) => {
    if (found || depth > 4) return;
    let list;
    try {
      list = fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    } catch {
      return;
    }
    for (const e of list) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (names.has(e.name) || (path.basename(d) === 'MacOS' && !e.name.includes('.'))) {
        found = p;
        return;
      }
    }
  };
  walk(dir, 0);
  return found;
}

// The newest chromium_headless_shell or chromium of one cache, the headless shell first on a tie.
function newestBrowser(base) {
  let list;
  try {
    list = fs.readdirSync(base, { withFileTypes: true });
  } catch {
    return null;
  }
  const versions = [];
  for (const e of list) {
    if (!e.isDirectory()) continue;
    const m = /^chromium_headless_shell-(\d+)$/.exec(e.name) || /^chromium-(\d+)$/.exec(e.name);
    if (m) versions.push({ dir: path.join(base, e.name), v: +m[1], shell: e.name.startsWith('chromium_headless_shell') ? 1 : 0 });
  }
  versions.sort((a, b) => b.v - a.v || b.shell - a.shell);
  for (const x of versions) {
    const exe = executableIn(x.dir);
    if (exe) return exe;
  }
  return null;
}

// An installed Chrome, per platform. These are public system locations.
function installed() {
  if (process.platform === 'darwin') {
    return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'];
  }
  if (process.platform === 'win32') {
    const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    return roots.map((r) => path.join(r, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  }
  return ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/google/chrome/chrome'];
}

// The browser: the path playwright itself knows, else the newest headless shell or
// chromium in the cache of the user, else an installed Chrome. Nothing is installed.
function findBrowser(pw) {
  try {
    const own = pw.chromium.executablePath();
    if (own && fs.existsSync(own)) return own;
  } catch {
    // Playwright knows no browser here, so the folders below are searched.
  }
  for (const base of caches()) {
    const found = newestBrowser(base);
    if (found) return found;
  }
  for (const exe of installed()) if (fs.existsSync(exe)) return exe;
  return null;
}

const short = (e) => String((e && e.message) || e).split('\n')[0].slice(0, 160);

// ─────────────────────────────────────────────────────────────────────────────
// 3. PAGE CHECKS
// ─────────────────────────────────────────────────────────────────────────────

// The tab name of a page file: the part after the last -- before .html.
function nameOf(file) {
  const base = path.basename(file).replace(/\.html?$/i, '');
  const at = base.lastIndexOf('--');
  return at < 0 ? base : base.slice(at + 2);
}

// Runs in the page. The faults of the static rules as a list of { rule, detail }.
function staticChecks() {
  const out = [];
  const words = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    try {
      return el.checkVisibility({ visibilityProperty: true, opacityProperty: true, checkVisibilityCSS: true, checkOpacity: true });
    } catch {
      try {
        return el.checkVisibility();
      } catch {
        return true;
      }
    }
  };
  // No sideways scroll of the page.
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.push({ rule: 'scroll', detail: 'sideways by ' + (de.scrollWidth - de.clientWidth) + 'px' });
  // Controls at least 40 pixels high.
  for (const el of document.querySelectorAll('a,button,input,select,summary')) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.height < 40) out.push({ rule: 'target ' + Math.round(r.height), detail: '"' + words(el) + '"' });
  }
  // At most five text sizes and two weights in a view.
  const sizes = new Set();
  const weights = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!el || el.closest('script,style,option') || !walker.currentNode.data.trim() || !shown(el)) continue;
    const cs = getComputedStyle(el);
    sizes.add(cs.fontSize);
    weights.add(cs.fontWeight);
  }
  if (sizes.size > 5) out.push({ rule: 'sizes ' + sizes.size, detail: [...sizes].join(' ') });
  if (weights.size > 2) out.push({ rule: 'weights ' + weights.size, detail: [...weights].join(' ') });
  // Contrast of every visible text against what stands behind it. The canvas composites
  // the colours the way the browser paints them, including half transparent fills.
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const px = (top, under) => {
    cv.fillStyle = under;
    cv.fillRect(0, 0, 1, 1);
    cv.fillStyle = top;
    cv.fillRect(0, 0, 1, 1);
    return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const lum = (a) => {
    const [r, g, b] = a.map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const lows = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('script,style,head')) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    if (!shown(el)) continue;
    const stack = [];
    for (let x = el; x; x = x.parentElement) stack.unshift(getComputedStyle(x).backgroundColor);
    let bg = '#ffffff';
    for (const s of stack) bg = 'rgb(' + px(s, bg).join(',') + ')';
    const back = lum(px(bg, bg));
    const fore = lum(px(getComputedStyle(el).color, bg));
    const ratio = (Math.max(back, fore) + 0.05) / (Math.min(back, fore) + 0.05);
    if (ratio < 4.5) lows.push({ ratio: Math.round(ratio * 100) / 100, text: words(el) });
  }
  lows.sort((a, b) => a.ratio - b.ratio);
  for (const l of lows.slice(0, 3)) out.push({ rule: 'contrast ' + l.ratio, detail: '"' + l.text + '"' });
  return out;
}

// Runs in the page: whether the focused element shows a ring, and its first words.
function ringState() {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { ring: false, text: 'nothing' };
  const cs = getComputedStyle(el);
  return { ring: cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px', text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
}

// Folding opens and closes. A page without a fold button has nothing to check.
async function foldCheck(page, where) {
  if (!(await page.locator('button.more:visible').count())) return;
  const count = () =>
    page.evaluate(() => {
      let n = 0;
      for (const el of document.querySelectorAll('main .row, main .stop, main .card, main .fact, main .question')) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height) n++;
      }
      return n;
    });
  const before = await count();
  await page.locator('button.more:visible').first().click();
  if ((await count()) <= before) {
    where('fold', 'does not open');
    return;
  }
  // Open until the button offers Show fewer, then close again.
  for (let i = 0; i < 40 && !(await page.locator('button.more.less:visible').count()); i++) {
    const next = page.locator('button.more:not(.less):visible').first();
    if (!(await next.count())) break;
    await next.click();
  }
  const less = page.locator('button.more.less:visible').first();
  if (!(await less.count())) return;
  await less.click();
  if ((await count()) !== before) where('fold', 'does not close');
}

// A tap leaves no focus ring, the keyboard shows one.
async function ringCheck(page, where) {
  const tap = page.locator('nav a:visible, main button:visible').first();
  if (!(await tap.count())) return;
  await tap.click();
  const afterTap = await page.evaluate(ringState);
  if (afterTap.ring) where('ring', 'a tap leaves a ring on "' + afterTap.text + '"');
  await page.keyboard.press('Tab');
  const afterKey = await page.evaluate(ringState);
  if (!afterKey.ring) where('ring', 'the keyboard shows no ring on "' + afterKey.text + '"');
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

// One page in one scheme at one width. A fault names the page, the width, the
// scheme, the rule and the first words of the element.
async function runJob(browser, job, faults) {
  const name = nameOf(job.file);
  const where = (rule, detail) => faults.push(rule + ' on ' + name + ', ' + job.width + ', ' + job.scheme + (detail ? ': ' + detail : ''));
  const page = await browser.newPage({ viewport: { width: job.width, height: 860 }, colorScheme: job.scheme });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(['script', short(e)]));
  // Block every request that is not file, data, blob or about, and report it. The
  // request is stopped before it leaves the browser, so the page loads nothing
  // from the network and the check still names what it tried to load.
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (/^(file|data|blob|about):/i.test(url)) return route.continue();
    errors.push(['loads', url]);
    return route.abort();
  });
  try {
    await page.goto(pathToFileURL(job.file).href);
    for (const f of await page.evaluate(staticChecks)) where(f.rule, f.detail);
    await foldCheck(page, where);
    await ringCheck(page, where);
  } catch (e) {
    where('error', short(e));
  } finally {
    for (const [rule, detail] of errors) where(rule, detail);
    await page.close().catch(() => {});
  }
}

/**
 * Check the built pages in a headless browser, in light and dark at 1280 and 390
 * pixels wide, pages side by side. Returns { faults } or { missing } with the reason
 * when no browser can be found. The whole check ends within half a minute.
 *
 * @param {string[]|Object<string, string>} files - Page files to check
 * @returns {Promise<{faults: string[]}|{missing: string}>} The faults, or why nothing was checked
 */
async function checkPages(files) {
  const list = (Array.isArray(files) ? files : Object.values(files || {})).filter((f) => typeof f === 'string' && f);
  if (!list.length) return { faults: [] };
  const pw = loadPlaywright();
  if (!pw) return { missing: 'playwright-core is not found' };
  const exe = findBrowser(pw);
  if (!exe) return { missing: 'no browser is found' };
  let browser;
  try {
    browser = await pw.chromium.launch({ executablePath: exe });
  } catch (e) {
    return { missing: 'the browser does not start (' + short(e) + ')' };
  }
  const faults = [];
  const started = Date.now();
  const jobs = [];
  for (const file of list) for (const scheme of ['light', 'dark']) for (const width of [1280, 390]) jobs.push({ file, scheme, width });
  const slow = 'slow: the check stopped before every page was checked';
  const worker = async () => {
    while (jobs.length) {
      if (Date.now() - started > 25000) {
        if (!faults.includes(slow)) faults.push(slow);
        jobs.length = 0;
        break;
      }
      const job = jobs.shift();
      try {
        await runJob(browser, job, faults);
      } catch (e) {
        faults.push('error on ' + nameOf(job.file) + ': ' + short(e));
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(8, jobs.length) }, () => worker()));
  } finally {
    await browser.close().catch(() => {});
  }
  return { faults: faults.slice(0, 60) };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { checkPages, findBrowser, loadPlaywright };
