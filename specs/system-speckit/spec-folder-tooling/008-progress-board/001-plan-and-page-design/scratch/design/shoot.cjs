// Usage: node shoot.cjs <template.html> <outDir>. Fills the template, takes screenshots and checks each state.
const fs = require('node:fs'), path = require('node:path');
let root = __dirname; while (!fs.existsSync(path.join(root, '.skilled'))) root = path.dirname(root);
const { chromium } = require(path.join(root, '.skilled/skills/sk-design/sk-design-md-generator/backend/node_modules/playwright-core'));
const [tpl, out] = process.argv.slice(2).map((p) => path.resolve(p));
const exe = path.join(process.env.HOME, 'Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const fill = (sample, view) => {
  const h = fs.readFileSync(tpl, 'utf8');
  for (const m of ['/*DATA*/', '/*VIEW*/']) if (h.split(m).length !== 2) throw new Error(m + ' must stand in the template exactly once');
  const d = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, sample), 'utf8'))).replace(/</g, '\\u003c');
  return h.replace('/*DATA*/', () => d).replace('/*VIEW*/', () => view);
};
// The text that must be readable without a press, per view, in the small sample.
const needed = (sample, v) => {
  if (sample !== 'sample.json') return [];
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, sample), 'utf8')), items = d.groups.flatMap((g) => g.items);
  const full = (l) => l.flatMap((x) => [x.title, x.note || x.detail]), live = items.filter((i) => /running|review|unknown/.test(i.state));
  const done = items.filter((i) => i.state === 'done').sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 4);
  const need = d.need.flatMap((x) => [x.title, x.detail, x.advice]);
  return { overview: [d.purpose, d.now, ...need, ...full([...live, ...done, ...d.other, ...d.found])],
    roadmap: [...d.groups.map((g) => g.title), ...live.map((i) => i.title)], kanban: full(live), decisions: [...need, ...full(d.made)] }[v];
};
const V = ['overview', 'roadmap', 'kanban', 'decisions'];
const jobs = [...V.map((v) => [v, 'light', 1280, 'sample.json']), ...V.map((v) => [v, 'dark', 1280, 'sample.json']),
  ...V.map((v) => [v, 'light', 390, 'sample.json']), ['kanban', 'dark', 390, 'sample.json'], ['roadmap', 'light', 1280, 'sample-301.json'], ['kanban', 'light', 1280, 'sample-301.json'], ['kanban', 'light', 720, 'sample.json']];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: exe }); let bad = 0;
  await Promise.all(jobs.map(async ([v, scheme, w, sample]) => {
    const name = `${v}-${scheme}-${w}${sample.includes('301') ? '-301' : ''}`, errs = [];
    const f = path.join(out, name + '.html'); fs.writeFileSync(f, fill(sample, v));
    const p = await b.newPage({ viewport: { width: w, height: 860 }, colorScheme: scheme });
    p.on('pageerror', (e) => errs.push('script: ' + e.message));
    p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) errs.push('loads ' + r.url()); });
    await p.goto('file://' + f);
    errs.push(...await p.evaluate((must) => {
      const e = [], de = document.documentElement;
      if (de.scrollWidth > de.clientWidth + 1) e.push('page scrolls sideways by ' + (de.scrollWidth - de.clientWidth));
      if ([...document.querySelectorAll('b')].some((x) => x.textContent === 'bold')) e.push('a title was read as HTML');
      for (const x of document.querySelectorAll('a,button,input,select,summary')) { const r = x.getBoundingClientRect(); if (r.width && r.height && r.height < 40) e.push('small target: ' + (x.textContent || x.id).trim().slice(0, 30) + ' ' + Math.round(r.height) + 'px'); }
      const shown = (el) => { const r = el.getBoundingClientRect(); return r.width && r.height && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
      const flat = (t) => t.replace(/\s+/g, ' ').trim(), sizes = new Set(), weights = new Set(); let text = '';
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const el = w.currentNode.parentElement; if (el.closest('script,style,option') || !w.currentNode.data.trim() || !shown(el)) continue; text += w.currentNode.data + ' '; const c = getComputedStyle(el); sizes.add(c.fontSize); weights.add(c.fontWeight); }
      text = flat(text);
      for (const t of must) if (!text.includes(flat(t))) e.push('hidden: ' + t.slice(0, 40));
      if (sizes.size > 5) e.push('text sizes: ' + [...sizes].join(' '));
      if (weights.size > 2) e.push('weights: ' + [...weights].join(' '));
      return [...new Set(e)].slice(0, 8);
    }, needed(sample, v)));
    await p.screenshot({ path: path.join(out, name + '.png') });
    await p.screenshot({ path: path.join(out, name + '-full.png'), fullPage: true });
    const real = errs.filter((x) => !x.startsWith('note: '));
    if (real.length) { bad++; console.log('FAIL', name, real.join(' | ')); } else console.log('ok  ', name, errs.join(' '));
    await p.close(); fs.unlinkSync(f);
  }));
  await b.close(); process.exit(bad ? 1 : 0);
})();
