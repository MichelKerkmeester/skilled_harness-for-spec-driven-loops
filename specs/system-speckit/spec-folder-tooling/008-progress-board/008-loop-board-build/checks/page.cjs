'use strict';
// The parts must give the approved page back, picture by picture.
const L = require('./lib.cjs'), { fs, path, ok, read, has, MODE, DESIGN } = L;
const NAMES = ['frame', 'lists', 'overview', 'roadmap', 'kanban', 'decisions', 'panel'];
const SYS = path.join(MODE, 'assets/system');
const varsOf = (css) => { const m = new Map(); for (const x of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;{}]+)/g)) if (!m.has(x[1])) m.set(x[1], x[2].replace(/\s+/g, '')); return m; };

function files() {
  for (const n of NAMES) { const f = path.join(SYS, 'parts', n + '.html'); ok('part ' + n, has(f)); if (has(f)) ok('size of ' + n, fs.statSync(f).size <= 7168, fs.statSync(f).size); }
  const shell = path.join(SYS, 'shell.html'), tok = path.join(SYS, 'tokens.css');
  ok('shell and tokens', has(shell) && has(tok)); if (!has(shell) || !has(tok)) return;
  for (const m of ['/*TOKENS*/', '/*STYLE*/', '/*SCRIPT*/', '/*DATA*/', '/*VIEW*/']) ok('shell holds ' + m + ' once', read(shell).split(m).length === 2);
  ok('shell stays empty', fs.statSync(shell).size < 2000, fs.statSync(shell).size);
  const t = varsOf(read(tok)); ok('tokens', t.size >= 40, t.size);
  for (const n of NAMES) { const f = path.join(SYS, 'parts', n + '.html'); if (!has(f)) continue; const css = (/<style>([\s\S]*?)<\/style>/.exec(read(f)) || [])[1] || ''; ok('no raw colour in ' + n, !/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(css), (css.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i) || [])[0]); }
}
function designDoc() {
  const f = path.join(MODE, 'DESIGN.md'); ok('DESIGN.md', has(f)); if (!has(f)) return;
  const s = read(f), t = varsOf(read(path.join(SYS, 'tokens.css')));
  ok('DESIGN.md size', fs.statSync(f).size <= 8192, fs.statSync(f).size);
  const rows = new Map([...s.matchAll(/^\|\s*`(--[a-z0-9-]+)`\s*\|\s*`([^`]+)`/gm)].map((m) => [m[1], m[2].replace(/\s+/g, '')]));
  for (const [k, v] of t) ok('DESIGN.md token ' + k, rows.get(k) === v, `${rows.get(k)} is not ${v}`);
  for (const k of rows.keys()) ok('DESIGN.md knows only real tokens', t.has(k), k);
  for (const n of NAMES) ok('DESIGN.md names part ' + n, new RegExp('`' + n + '(\\.html)?`').test(s));
}
async function pictures() {
  const sample = (n) => JSON.parse(read(path.join(DESIGN, n))), old = read(path.join(DESIGN, 'q/template.html'));
  const frozen = (d, v) => old.replace('/*DATA*/', () => JSON.stringify(d).replace(/</g, '\\u003c')).replace('/*VIEW*/', () => v);
  const { joinPage } = require(path.join(MODE, 'scripts/lib/page.cjs'));
  const dir = L.temp(), b = await L.chromium(), small = sample('sample.json'), big = sample('sample-301.json');
  const empty = { title: 'Empty', groups: [], other: [], need: [], made: [], found: [] }, jobs = [];
  for (const v of ['overview', 'roadmap', 'kanban', 'decisions']) {
    for (const w of [390, 720, 1024, 1280, 1680]) for (const c of ['light', 'dark']) jobs.push([v, w, c, small, 'small']);
    jobs.push([v, 1280, 'light', big, 'big'], [v, 390, 'dark', big, 'big'], [v, 1280, 'light', empty, 'empty']);
  }
  const shot = async (html, name, w, c, open) => {
    const f = path.join(dir, name + '.html'); fs.writeFileSync(f, html); const p = await b.newPage({ viewport: { width: w, height: 860 }, colorScheme: c, reducedMotion: 'reduce' }), errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); await p.goto('file://' + f);
    if (open) { await p.locator('.kcard,.stop,.row').first().click().catch(() => {}); }
    const img = await p.screenshot({ fullPage: !open }); await p.close(); return { img, errs };
  };
  let k = 0; const all = jobs.flatMap((j) => (j[4] === 'small' && j[1] !== 1024 && j[0] !== 'decisions' ? [[...j, false], [...j, true]] : [[...j, false]]));
  await Promise.all(Array.from({ length: 8 }, async () => { while (all.length) {
    const [v, w, c, d, n, open] = all.shift(), id = `${v}-${w}-${c}-${n}${open ? '-open' : ''}`; k++;
    const a = await shot(frozen(d, v), id + '-old', w, c, open), z = await shot(joinPage(d, v), id + '-new', w, c, open);
    ok('no script error in ' + id, !z.errs.length, z.errs[0]);
    const same = a.img.equals(z.img); ok('picture ' + id, same);
    if (!same && process.env.CHECK_KEEP) { fs.mkdirSync(process.env.CHECK_KEEP, { recursive: true }); fs.writeFileSync(path.join(process.env.CHECK_KEEP, id + '-old.png'), a.img); fs.writeFileSync(path.join(process.env.CHECK_KEEP, id + '-new.png'), z.img); }
  } }));
  await b.close(); ok('pictures taken', k > 60, k);
}
module.exports = async () => { files(); if (has(path.join(MODE, 'scripts/lib/page.cjs')) && !L.faults.length) await pictures(); else ok('joinPage', false, 'not ready'); if (has(path.join(SYS, 'tokens.css'))) designDoc(); };
