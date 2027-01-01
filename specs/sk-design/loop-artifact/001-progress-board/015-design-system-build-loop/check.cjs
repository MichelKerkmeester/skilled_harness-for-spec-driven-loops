#!/usr/bin/env node
'use strict';
// Usage: node check.cjs <name>. The outside check behind one row of loop.md. It exits 1 on any fault.
const L = require('../008-loop-board-build/checks/lib.cjs');
const R = require('../008-loop-board-build/checks/rest.cjs');
const { fs, path, ok, read, has, run, FEATURE, ROOT, SKILLS, HUB, MODE, BOARD } = L;
const DOC = path.join(SKILLS, 'sk-doc'), HERE = __dirname, SYSTEM = path.join(MODE, 'assets/system');
const COMMAND = path.join(ROOT, '.skilled/commands/design/board.md');
const P = 'specs/demo/001-big';
// The built pages, as paths below specs. Each stands beside the spec of its board.
const pages = (root) => (has(path.join(root, 'specs')) ? fs.readdirSync(path.join(root, 'specs'), { recursive: true }).filter((f) => /^board(-live)?\.html$/.test(path.basename(f))).sort() : []);
const size = (f) => (has(f) ? fs.statSync(f).size : Infinity);
const passes = (name, cmd, args) => { const r = run(cmd, args); ok(name, r.code === 0, (r.out + r.err).trim().split('\n').slice(-3).join(' | ')); return r; };
const walk = (d) => (has(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

// 160 invented phases with the status texts real packets use. The state behind each one was set by hand.
const FORMS = [
  ['Complete', 'done'], ['Done: closed on 2027-01-02 in the first lane, manual checks deferred', 'done'], ['Landed in `91a8fce3`, records closed later', 'done'],
  ['Implemented within the night run; docs pass', 'done'], ['Superseded: replaced by 012-other, closed on 2027-01-02', 'done', 'superseded'],
  ['Withdrawn by the operator on 2027-01-03: the part was removed', 'done', 'withdrawn'], ['In progress. Slice 0 stands, not compiled', 'running'],
  ['In Progress: five rounds landed', 'running'], ['Planned', 'open'], ['Draft', 'open'], ['Review round 4 fixes built and verified', 'review'],
  ['Complete the import first', 'unknown'], [null, 'unknown'], ['Done: closed on 2027-01-04', 'done', null, { t: ['x', ' '] }], ['Not done yet', 'unknown'], ['Closed on 2027-01-05', 'done'],
  ['Completed', 'done'], ['In review', 'review'], ['Pending', 'open'], ['Ready', 'open'],
];
const want = {};
function big() {
  const files = {}, rows = [];
  for (let n = 1; n <= 160; n++) {
    const [status, state, proof, opt] = FORMS[(n - 1) % FORMS.length], id = String(n).padStart(3, '0'), dir = `${P}/${id}-part-of-work-${n}`;
    Object.assign(files, L.phase(dir, `Part of work ${n}`, status, opt));
    files[dir + '/spec.md'] = files[dir + '/spec.md'].replace('---\n', `---\ndescription: "Part ${n} moves the old files. It has a second sentence."\n`);
    want[id] = { state, proof }; rows.push(`| ${n} | ${id}-part-of-work-${n}/ | Moves files. | Planned |`);
  }
  Object.assign(files, L.phase(`${P}/007-part-of-work-7/001-first-step`, 'First step', 'Complete'), L.phase(`${P}/007-part-of-work-7/002-second-step`, 'Second step', 'Planned', { g: ' ', t: [' '], a: ['Unmet'] }));
  files[P + '/spec.md'] = L.spec('Big work', 'In Progress') + '\n## PHASE DOCUMENTATION MAP\n\n| Phase | Folder | Focus | Status |\n|---|---|---|---|\n' + rows.join('\n') + '\n';
  return L.repo(files);
}
const reader = (root, dir) => { const at = Date.now(), r = run('node', ['-e', `const r=require(${JSON.stringify(path.join(MODE, 'scripts/lib/records.cjs'))});process.stdout.write(JSON.stringify(r.readBoard(${JSON.stringify(path.join(root, dir))},{notes:{},repoRoot:${JSON.stringify(root)}})))`], { cwd: root }); try { return { data: JSON.parse(r.out), ms: Date.now() - at }; } catch { ok('the reader answers', false, r.err); return { data: { groups: [] }, ms: 0 }; } };
// What a worker session really read, ran and answered, from the journal its runtime wrote.
function session(name) {
  const d = path.join(HERE, 'scratch/runs', name, 'out'), all = new Map(), out = { ok: false, bytes: 0, calls: '', results: '', said: '', asked: '', tools: [] }; if (!has(path.join(d, 'export.json'))) return out;
  const e = JSON.parse(read(path.join(d, 'export.json'))), raw = walk(path.join(d, 'session/journal')).map(read).join('\n');
  for (const l of raw.split('\n').filter(Boolean)) { const j = JSON.parse(l); if (j.type === 'projection_delta') for (const x of j.payload.delta) if (x.entry) all.set(x.entry.id, x.entry); }
  for (const x of all.values()) { const words = (x.content || []).map((c) => c.text || '').join('\n'); if (x.type === 'message' && x.role === 'user') out.asked += words; if (x.type === 'message' && x.role === 'assistant') { out.said += words + '\n'; out.bytes += Buffer.byteLength(words); } if (x.type === 'reasoning') out.bytes += Buffer.byteLength(x.text || ''); if (x.type === 'effect' && x.detail && x.detail.kind === 'tool') { const i = JSON.stringify(x.detail.input || {}), o = JSON.stringify(x.state || {}); out.tools.push(x.detail.toolName || ''); out.calls += i + '\n'; out.results += o + '\n'; out.bytes += Buffer.byteLength(i + o); } }
  out.ok = e.outcome === 'finished' && e.exit_code === 0 && e.config.active_model === 'mistral-5-flash' && /"reasoning_effort":\s*"high"/.test(raw) && !/"reasoning_effort":\s*"(low|medium|max)"/.test(raw); return out;
}
const byId = (d) => Object.fromEntries(L.itemsOf(d).map((i) => [String(i.id).slice(0, 3), i]));

function states() {
  const { data, ms } = reader(big(), P), items = L.itemsOf(data), at = byId(data);
  ok('160 phases are 160 items', items.length === 160, items.length);
  FORMS.forEach(([status], n) => { const id = String(n + 1).padStart(3, '0'), i = at[id] || {}, w = want[id]; ok(`"${status}" is ${w.state}`, i.state === w.state, i.state); if (w.proof) ok(`"${status}" says ${w.proof}`, new RegExp(w.proof, 'i').test(i.proof || ''), i.proof); if (w.state === 'unknown') ok(`"${status}" says why`, (i.reason || '').length > 10, i.reason); });
  ok('an open box is counted', (at['014'] || {}).open === 1, (at['014'] || {}).open); ok('no open box is no count', !(at['001'] || {}).open, (at['001'] || {}).open);
  ok('every state is right', items.every((i) => i.state === (want[String(i.id).slice(0, 3)] || {}).state)); ok('reading takes under 2 seconds', ms < 2000, ms);
}
function loopRepo() {
  const files = L.loopPacket(P, ['alpha', 'beta', 'gamma']);
  files[P + '/loop.md'] = files[P + '/loop.md'].replace('| alpha | | local agent |', '| alpha | | Mistral 5 Flash max through Vibe |').replace('| beta | | local agent |', '| beta | alpha | GPT-6.3 Astra medium through Codex |').replace('| gamma | | local agent |', '| gamma | alpha, beta | the lead of this loop |');
  return L.repo(files);
}
function details() {
  const one = byId(reader(big(), P).data), done = one['001'] || {}, parent = one['007'] || {};
  ok('a note comes from the record', done.note === 'Part 1 moves the old files.', done.note); ok('the title is the folder name', done.title === '001-part-of-work-1', done.title); ok('the label is the spec title', /^Part of work 1$/.test(done.label || ''), done.label);
  ok('a child folder is a part', (parent.parts || []).map((p) => p.state).join() === 'done,open', JSON.stringify(parent.parts)); ok('the documents are named', (done.files || []).includes('spec.md'), done.files);
  const root = loopRepo(); fs.mkdirSync(path.join(root, 'done'), { recursive: true }); L.loop(root, P, 'rebind', '--no-review'); L.loop(root, P, 'next'); L.loop(root, P, 'start', '--item', 'alpha', '--owner', 'x');
  const flight = Object.fromEntries(L.itemsOf(reader(root, P).data).map((i) => [i.id, i])), a = ((flight.alpha || {}).agents || [])[0] || {}, b = ((flight.beta || {}).agents || [])[0] || {};
  ok('the agent of a loop item', a.model === 'Mistral 5 Flash' && a.effort === 'max' && a.cli === 'Vibe', JSON.stringify(a)); ok('it runs now', a.on === true); ok('the second agent', b.model === 'GPT-6.3 Astra' && b.effort === 'medium' && b.cli === 'Codex' && !b.on, JSON.stringify(b));
  ok('the lead is no agent', ((flight.gamma || {}).agents || [1]).length === 0, JSON.stringify((flight.gamma || {}).agents)); ok('the order', ((flight.gamma || {}).after || []).join() === 'alpha,beta', JSON.stringify((flight.gamma || {}).after));
  fs.writeFileSync(path.join(root, 'done/alpha'), 'x'); const rec = L.loop(root, P, 'record', '--run', '--item', 'alpha'); ok('the invented loop really ran', rec.code === 0 && /verified/.test(rec.out), rec.out + rec.err); const d = reader(root, P).data, ev = (d.events || []).filter((e) => e.id === 'alpha').map((e) => e.to).join();
  ok('the history of an item', ev === 'running,done', JSON.stringify(d.events)); const g = L.repo({ [P + '/spec.md']: L.spec('Small', 'In Progress'), ...L.phase(P + '/001-one', 'One', 'Complete') }); L.board(g, P, 'set', '--answer', 'local'); const r = L.board(g, P, 'build'); ok('a packet without notes builds', r.code === 0 && pages(g).length > 0, r.out + r.err);
}
function measure() {
  const dir = path.join(FEATURE, '012-board-design-system/scratch/measure'), E = path.join(FEATURE, '010-board-redesign/scratch/designs/e-final'), fresh = L.temp(), data = path.join(dir, 'data.json'); ok('the data of the drawing is kept', has(data)); if (!has(data)) return;
  // The approved drawing is drawn again here. The graph settles with a small difference, so its bytes may differ.
  run('bash', [path.join(E, 'build.sh')], { env: { ...process.env, DATA: data, OUT: path.join(fresh, 'index.html') } }); const r = run('node', [path.join(E, 'shot.cjs'), fresh]); ok('the drawing has no fault', r.out.trim() === 'done', r.out + r.err);
  for (const v of ['overview', 'board', 'list', 'graph', 'decisions']) for (const t of ['dark', 'light']) for (const w of ['desk', 'phone']) { const f = `${w}-${t}-${v}.png`, a = path.join(dir, f), b = path.join(fresh, f); ok(f, size(a) > 5000 && has(a) && has(b) && (v === 'graph' ? Math.abs(size(a) - size(b)) < size(b) * 0.05 : read(a) === read(b))); }
}
function parts() {
  const code = walk(SYSTEM).filter((f) => /\.(css|js)$/.test(f)), bytes = Buffer.byteLength(require(path.join(MODE, 'scripts/lib/page.cjs')).joinPage({}, 'board')); ok('the page code stays small', bytes > 20000 && bytes <= 90000, bytes);
  for (const f of code.filter((x) => x.endsWith('.css') && !x.includes('/tokens/'))) { const css = read(f).replace(/\/\*[\s\S]*?\*\//g, ''); ok('no raw colour in ' + path.basename(f), !/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i.test(css), (css.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i) || [])[0]); const flat = css.replace(/@(?:media|container)[^{]*\{/g, '{'), raw = /[^;{}]*(?<![\w.-])(?:[3-9]|\d{2,})(?:\.\d+)?px[^;}]*|[^;{}]*(?<![\w.-])\d*\.?\d+rem[^;}]*/.exec(flat), named = /[\s:,(](?:white|black|red|green|blue|gray|grey|orange|yellow|purple|teal)\b(?!-)(?=[^{}]*[;}])/i.exec(flat); ok('no named colour in ' + path.basename(f), !named, named && named[0]); ok('no raw size in ' + path.basename(f), !raw, raw && raw[0]); }
  const tokens = walk(path.join(SYSTEM, 'tokens')).filter((f) => f.endsWith('.css')).map(read).join('\n'); ok('the approved dark ground', /#09090b/i.test(tokens)); ok('dark and light', /light-dark\(|data-theme/.test(tokens));
  for (const d of [...new Set(code.filter((f) => /\/(atoms|molecules|organisms|pages)\/[^/]+\//.test(f)).map(path.dirname))]) { const l = fs.readdirSync(d); ok('README and picture of ' + path.basename(d), l.includes('README.md') && l.some((f) => f.endsWith('.png')), l.join()); }
  for (const old of ['roadmap', 'kanban']) ok(`the ${old} is gone`, run('grep', ['-rli', old, SYSTEM, path.join(MODE, 'scripts/lib')]).code === 1);
  for (const f of code.filter((x) => x.endsWith('.js'))) { const c = /['"`:\s](#[0-9a-f]{6}|#[0-9a-f]{3}|rgba?\(|hsla?\()(?![\w-])/i.exec(read(f)); ok('no raw colour in ' + path.basename(f), !c, c && c[1]); const len = /['"`:\s](?:[3-9]|\d{2,})px\b/.exec(read(f)); ok('no raw length in ' + path.basename(f), !len, len && len[0]); }
  for (const f of walk(SYSTEM).filter((x) => x.endsWith('.tmpl'))) ok('no raw value in ' + path.basename(f), !/#[0-9a-f]{6}\b|rgba?\(|(?:[3-9]|\d{2,})px/i.test(read(f))); passes('previews are current', 'node', [path.join(MODE, 'scripts/build-previews.cjs'), '--check']); ok('the preview shows the header with five views', ['Overview', 'Board', 'List', 'Graph', 'Decisions'].every((w) => read(path.join(MODE, 'assets/previews/sample-board.html')).includes(w)));
}
const show = (root, dir, ...a) => { const r = L.board(root, dir, 'show', ...a), v = (k) => (new RegExp('^' + k + ': (.*)$', 'm').exec(r.out) || [])[1] || ''; return { ...r, v, lines: r.out.trim().split('\n').length }; };
async function views() {
  const root = big(); L.board(root, P, 'set', '--answer', 'local'); L.board(root, P, 'build'); const file = pages(root).map((f) => path.join(root, 'specs', f)).find((f) => /overview|board/.test(f)) || ''; ok('a page is built', has(file)); if (!has(file)) return;
  const b = await L.chromium(); try { for (const [w, h] of [[1440, 900], [390, 844]]) for (const scheme of ['dark', 'light']) { const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: scheme === 'dark' ? 'light' : 'dark' }), bad = []; p.on('pageerror', (e) => bad.push(e.message)); await p.addInitScript((t) => { try { localStorage.setItem('board-theme', t); } catch {} }, scheme);
    for (const view of ['overview', 'board', 'list', 'graph', 'decisions']) { await p.goto('file://' + file + '#' + view); await p.reload(); await p.waitForTimeout(150); const s = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText, on: (document.querySelector('nav [aria-current]') || {}).innerText || '', cards: document.querySelectorAll('.card').length, ground: [...document.querySelectorAll('html, body')].map((e) => getComputedStyle(e).backgroundColor).filter((c) => !/, 0\)$/.test(c)).pop() || '' })); const n = `${view} ${w} ${scheme}`; ok(n + ' fits', s.over <= 1, s.over); const lum = (s.ground.match(/[\d.]+/g) || []).slice(0, 3).reduce((c, x) => c + Number(x), 0) / 3; ok(n + ' has its ground', scheme === 'dark' ? s.ground && lum < 40 : lum > 230, s.ground); ok(n + ' is open', s.on.toLowerCase().includes(view), s.on); if (view === 'board') { ok(n + ' shows folder names', /\d{3}-part-of-work-\d+/.test(s.text)); ok(n + ' has cards', s.cards >= 20, s.cards); } }
    ok(`no script error ${w} ${scheme}`, !bad.length, bad[0]); await p.close(); } } finally { await b.close(); }
}
function command() {
  const root = big(), out = L.temp(), before = L.git(root, 'status', '--porcelain', '--ignored'), r = show(root, P, '--out', out), n = Object.values(want).reduce((c, x) => ({ ...c, [x.state]: (c[x.state] || 0) + 1 }), {});
  ok('show works on a packet without a board', r.code === 0, r.out + r.err); ok('at most 10 lines', r.lines <= 10 && r.lines >= 4, r.lines); ok('the page stands in the out folder', has(r.v('page')) && r.v('page').startsWith(out), r.v('page')); ok('nothing changed in the packet', L.git(root, 'status', '--porcelain', '--ignored') === before);
  ok('the counts are right', ['done', 'running', 'review', 'open', 'unknown'].every((k) => new RegExp(`\\b${n[k]} ${k}\\b`).test(r.v('state'))) && /^160 items/.test(r.v('state')), r.v('state')); ok('no address yet', r.v('live') === 'none', r.v('live')); ok('it says what comes next', r.v('next').length > 10); ok('one page holds the data', L.itemsOf(has(r.v('page')) ? L.dataOf(r.v('page')) : null).length === 160);
  const s = show(root, P); ok('show without --out works', s.code === 0 && has(s.v('page')), s.err); ok('it is the yes', JSON.parse(has(path.join(root, P, 'board.json')) ? read(path.join(root, P, 'board.json')) : '{}').answer === 'live'); L.board(root, P, 'published', '--url', 'https://claude.ai/artifact/abc'); ok('it remembers the address', show(root, P).v('live').includes('artifact/abc'));
  const x = L.repo({ [P + '/spec.md']: L.spec('Small', 'In Progress') , ...L.phase(P + '/001-one', 'Key ' + 'sk-ant-api03-' + 'A1b2C3d4'.repeat(6), 'Complete') }), y = show(x, P, '--out', L.temp()); ok('a secret stops the page', y.code === 1 && !has(y.v('page') || '/none'), y.out);
  ok('the command is short', size(COMMAND) <= 2000, size(COMMAND)); const t = has(COMMAND) ? read(COMMAND) : ''; ok('it names the three calls', /board\.cjs show/.test(t) && /artifact/i.test(t) && /published --url/.test(t)); ok('it sends nobody to another file', !/\.(yaml|txt)|SKILL\.md|references\//.test(t));
}
function refresh() {
  const GC = path.join(SKILLS, 'system-spec-kit/runtime/cli/dist/continuity/generate-context.js'), one = 'specs/demo/001-first', input = JSON.stringify({ specFolder: one, sessionSummary: 'The first part of the demo is written and checked.', recent_action: 'Wrote the first part', next_safe_action: 'Write the second part', contextType: 'implementation' });
  const save = (root) => run('node', [GC, '--stdin', '--full-auto', '--session-id', 'check-1', '--runtime', 'claude', '--project-root', root, one], { cwd: root, input }), fresh = () => L.repo({ ...L.phase(one, 'First', 'Planned', { g: ' ', t: [' '], a: ['Unmet'] }), '.skilled/keep': '' });
  const none = fresh(), a = save(none); ok('a save without a board works', a.code === 0, a.err.slice(-200)); ok('and makes no board', !pages(none).length);
  const root = fresh(); L.board(root, one, 'set', '--answer', 'local'); L.board(root, one, 'build'); L.write(root, L.phase(one, 'First', 'Complete')); const b = save(root), d = pages(root)[0] && L.dataOf(path.join(root, 'specs', pages(root)[0])); ok('a save with a board works', b.code === 0, b.err.slice(-200)); ok('the page is new after a save', L.itemsOf(d).some((i) => i.state === 'done'), JSON.stringify(L.itemsOf(d).map((i) => i.state)));
  const broken = fresh(); L.board(broken, one, 'set', '--answer', 'local'); fs.writeFileSync(path.join(broken, one, 'board.json'), '{"answer":"local"'); const c = save(broken); ok('a broken board stops no save', c.code === a.code, c.err.slice(-200));
  // The words of a save must not tell that a board failed. Paths, times and hashes differ in any two saves.
  const plain = (x, root) => (x.out + x.err).split(fs.realpathSync(root)).join('R').split(root).join('R').replace(/\d{4}-\d\d-\d\d[T ][\d:.]+Z?/g, 'T').replace(/\b[0-9a-f]{7,64}\b/g, 'H').replace(/\d+(\.\d+)?/g, 'N'), again = fresh(); ok('two saves say the same', plain(save(again), again) === plain(a, none)); ok('a broken board changes no word', plain(c, broken) === plain(a, none), plain(c, broken).split('\n').find((l) => !plain(a, none).includes(l)));
}
function docs() {
  const plain = ['SKILL.md', 'ROUTER.md', 'sk-design-loop-artifact/SKILL.md', 'sk-design-loop-artifact/ROUTER.md', 'sk-design-loop-artifact/references/progress-board.md'].map((f) => path.join(HUB, f)), sum = plain.reduce((n, f) => n + size(f), 0); ok('the way to a board is short', sum <= 16000, sum); ok('the skill leads with the one command', /board\.cjs show/.test(read(path.join(MODE, 'SKILL.md')).slice(0, 3000)));
  const C = path.join(DOC, 'sk-create-skill/scripts'); for (const d of [HUB, MODE]) passes('package check ' + path.basename(d), 'python3', [path.join(C, 'package_skill.py'), d, '--check', '--strict']); for (const f of ['ci-leaf-manifest-freshness.cjs', 'ci-skill-root-metadata.cjs', 'ci-skill-derived-freshness.cjs']) passes(f, 'node', [path.join(C, f)]); passes('vocabulary', 'node', [path.join(C, 'ci-hub-vocabulary-source.cjs'), '--hub', 'sk-design']); passes('router reach', 'node', [path.join(C, 'ci-router-vocabulary-reach.cjs'), '--hub', 'sk-design']);
  passes('catalog', 'python3', [path.join(DOC, 'sk-create-skill/scripts/validate_catalog_package.py'), '--package', 'sk-design/sk-design-loop-artifact']); passes('playbook', 'node', [path.join(DOC, 'sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs'), '--package', 'sk-design/sk-design-loop-artifact']);
  const v = /^version: ([\d.]+)$/m.exec(read(path.join(MODE, 'SKILL.md'))), log = path.join(MODE, 'changelog', `v${v && v[1]}.md`); ok('a changelog of this version', v && v[1] !== '1.0.4.0' && has(log), log); if (has(log)) passes('its shape', 'python3', [path.join(DOC, 'sk-create-changelog/scripts/check_changelog_shape.py'), log]); ok('the old views are gone from the docs', !/roadmap/i.test(read(path.join(MODE, 'README.md'))));
}
function review() {
  const f = path.join(HERE, 'reviews/build.md'); ok('the review is there', has(f)); if (!has(f)) return; const s = read(f), last = (s.match(/^COUNTS.*$/gm) || []).pop(); ok('the reviewer is named', /^Reviewer: .*Mistral 5 Flash.*(high|max)/m.test(s)); ok('no P0 and no P1 is open', last === 'COUNTS p0=0 p1=0', last); ok('it read the present code', s.includes('tree ' + R.codeTree()), R.codeTree());
  const run = (/^Run: ([\w-]+)$/m.exec(s) || [])[1], j = session(run || 'none'); ok('the run of the reviewer is kept', j.ok, run); ok('the counts are its own words', j.said.includes(last || '-'), last); ok('it was told the present tree', (j.asked + j.results).includes(R.codeTree())); for (const f of ['board.cjs', 'records.cjs', 'page.cjs']) ok('it opened ' + f, j.calls.includes(f)); ok('it only read', j.tools.length > 0 && !j.tools.some((t) => /write|edit|patch|create|delete/i.test(t)), j.tools.join());
}
function suites() {
  const t = path.join(MODE, 'scripts/tests/board.test.cjs'), stub = path.join(L.temp(), 'silent.cjs'); fs.writeFileSync(stub, 'process.exit(0)'); const s = run('node', ['--test', '--test-reporter=tap', t], { env: { ...process.env, BOARD_SCRIPT: stub, NODE_TEST_CONTEXT: undefined } }), all = (s.out.match(/^\s*(?:not )?ok \d+ - \[/gm) || []).length, bad = (s.out.match(/^\s*not ok \d+ - \[/gm) || []).length; ok('the board cases fail without a generator', all >= 30 && bad >= all * 0.7, `${bad} of ${all}`);
  const T = (d) => fs.readdirSync(d).filter((f) => f.endsWith('.test.cjs')).map((f) => path.join(d, f)); for (const [n, d] of [['board', path.join(MODE, 'scripts/tests')], ['loop', path.join(SKILLS, 'system-deep-loop/deep-loop/scripts/tests')], ['goal', path.join(DOC, 'sk-create-goal/scripts/tests')]]) { const r = run('node', ['--test', ...T(d)], { timeout: 1500000 }); ok(n + ' suite', r.code === 0, r.out.split('\n').filter((l) => /✖|not ok/.test(l)).slice(0, 3).join(' | ') || r.out.slice(-200)); }
}
// Everything a fresh agent read, wrote and got back, counted from the journal of its runtime.
function proof() {
  const j = session('proof'); ok('the run is kept', j.ok); if (!j.ok) return; const tokens = Math.ceil(j.bytes / 4), page = (/page: ([^\s"\\]+)/.exec(j.results) || [])[1] || ''; ok('at most 3,000 tokens', tokens <= 3000, tokens); ok('it got a short order', j.asked.length < 600, j.asked.length); ok('it ran the one command', /board\.cjs show/.test(j.calls)); ok('it wrote no page code', !/<html|<style|<script/i.test(j.calls)); ok('the page is there', has(page), page);
  big(); const at = L.itemsOf(has(page) ? L.dataOf(page) : null); ok('160 items in the right state', at.length === 160 && at.every((i) => i.state === (want[String(i.id).slice(0, 3)] || {}).state), at.length);
}
const CHECKS = { states, details, measure, parts, views, command, refresh, docs, review, suites, proof };
const name = process.argv[2];
if (name === 'tree') { console.log(R.codeTree()); process.exit(0); }
if (name === 'packet') { const r = big(), to = path.resolve(process.argv[3]); fs.cpSync(r, to, { recursive: true }); console.log(path.join(to, P)); process.exit(0); }
if (!Object.hasOwn(CHECKS, name)) { console.error('usage: node check.cjs ' + Object.keys(CHECKS).join('|')); process.exit(2); }
Promise.resolve().then(CHECKS[name]).catch((e) => ok(name + ' ran to its end', false, e.stack.split('\n').slice(0, 3).join(' '))).then(L.finish);
