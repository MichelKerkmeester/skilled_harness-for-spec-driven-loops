'use strict';
const crypto = require('node:crypto');
const L = require('./lib.cjs'), { fs, path, ok, read, has, run, ROOT, SKILLS, HUB, MODE, FEATURE, PHASE } = L;
const DOC = path.join(SKILLS, 'sk-doc'), CMD = path.join(ROOT, '.skilled/commands');
const BASE = { loop: 315, goal: 48, 'commands-node': 1754, 'commands-py': 20 };
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const passes = (name, cmd, args) => { const r = run(cmd, args); ok(name, r.code === 0, (r.out + r.err).trim().split('\n').slice(-4).join(' | ')); return r; };

function baseline() {
  const s = read(path.join(FEATURE, '004-loop-connection/implementation-summary.md'));
  for (const [k, n] of Object.entries(BASE)) ok('baseline of ' + k, new RegExp('^\\|[^|]*`?' + k + '`?[^|]*\\|\\s*' + n + '\\s*\\|', 'm').test(s));
  ok('the word baseline', /baseline/i.test(s));
}

// The workers' cases must fail against a generator that does nothing, whichever way it does nothing.
function cases() {
  const t = path.join(MODE, 'scripts/tests/board.test.cjs'); ok('board.test.cjs', has(t)); if (!has(t)) return;
  const tags = ['ask', 'owner', 'loop-state', 'phase-state', 'unknown', 'notes', 'scan', 'text', 'names', 'ignore', 'links', 'theme', 'publish', 'todo', 'check', 'keep-old-page'];
  const dir = L.temp(); let n = 0;
  for (const [name, code] of [['silent', 'process.exit(0)'], ['refusing', 'process.exit(1)']]) {
    const stub = path.join(dir, name + '.cjs'); fs.writeFileSync(stub, code);
    const r = run('node', ['--test', '--test-reporter=tap', t], { env: { ...process.env, BOARD_SCRIPT: stub, NODE_TEST_CONTEXT: undefined } });
    const bad = [...r.out.matchAll(/^\s*not ok \d+ - \[([a-z-]+)\]/gm)].map((m) => m[1]), all = [...r.out.matchAll(/^\s*(?:not )?ok \d+ - \[([a-z-]+)\]/gm)]; n = all.length;
    for (const g of tags) ok(`[${g}] fails against a ${name} generator`, bad.includes(g));
    ok(`most cases fail against a ${name} generator`, bad.length >= all.length * 0.7, bad.length + ' of ' + all.length);
  }
  ok('enough cases', n >= 30, n); ok('no packet number in a comment', !/\b(REQ|AC|ADR|CHK)-\d|\bT0\d\d\b/.test(read(t)));
}

// A review counts only for the bytes it read, so a later repair needs a new look.
function review(file, targets) {
  const f = path.join(PHASE, 'reviews', file); ok('review ' + file, has(f)); if (!has(f)) return;
  const s = read(f); ok('reviewer named', /^Reviewer: .*astra.*medium/im.test(s)); ok('final counts', /^COUNTS p0=0 p1=0\s*$/m.test(s), (s.match(/^COUNTS.*/gm) || []).pop());
  const last = s.trim().split('\n').filter((l) => l.startsWith('COUNTS')).pop(); ok('the last count is clean', last && last.trim() === 'COUNTS p0=0 p1=0', last);
  for (const t of targets) ok('review covers the present ' + path.basename(t), has(t) && s.includes(sha(t)), t);
}
const reviewGenerator = () => review('generator.md', ['scripts/board.cjs', 'scripts/lib/records.cjs', 'scripts/lib/store.cjs', 'scripts/lib/guard.cjs', 'scripts/lib/page.cjs', 'scripts/lib/check-page.cjs'].map((f) => path.join(MODE, f)));
const reviewLoop = () => review('loop-link.md', ['loop.cjs', 'detached-driver.cjs'].map((f) => path.join(SKILLS, 'system-deep-loop/deep-loop/scripts', f)));

function loopLink() {
  const D = 'specs/area/001-parent/003-loop', ids = ['one', 'two', 'three'];
  const clean = (s) => s.replace(/"\w+_ms":\d+/g, '"ms":0').replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'T').replace(/board-check-\w+/g, 'R').replace(/"(live_fingerprint|tree_sha256|head|scope_sha256|supersedes_sha256|commit)":"\w+"/g, '"$1":"H"');
  const walk = (script, r) => { const out = []; const go = (...a) => { const x = run('node', [script, a[0], '--packet', path.join(r, D), ...a.slice(1)], { cwd: r, env: L.loopEnv(r) }); out.push(a.join(' ') + ' => ' + x.code + ' ' + clean(x.out)); return x; };
    go('rebind', '--no-review'); go('next'); go('start', '--item', 'one', '--owner', 'x'); L.write(r, { 'done/one': '1' }); go('record', '--item', 'one', '--run'); go('start', '--item', 'two', '--owner', 'x'); go('record', '--item', 'two', '--run'); go('status');
    const row = read(path.join(r, D, 'loop-state.jsonl')).split('\n').findIndex((l) => l.includes('"status":"verified"')) + 1; go('rollback', '--line', String(row), '--reason', 'x'); go('status'); go('record', '--item', 'nothing', '--run');
    return { out: out.join('\n'), log: clean(read(path.join(r, D, 'loop-state.jsonl'))) }; };
  const files = L.loopPacket(D, ids);
  // The real runner refreshes the real board without a build by hand.
  const r = L.repo(files), b = L.board(r, D, 'set', '--answer', 'local'); ok('board set', b.code === 0, b.err); ids.forEach((i) => L.board(r, D, 'note', '--item', i, '--text', 'Note ' + i));
  const st = (i) => (L.itemsOf(L.dataIn(r)).find((x) => x.id === i) || {}), go = (...a) => L.loop(r, D, ...a);
  go('rebind', '--no-review'); go('next'); go('start', '--item', 'one', '--owner', 'x'); ok('start refreshes', st('one').state === 'running', st('one').state); L.write(r, { 'done/one': '1' }); go('record', '--item', 'one', '--run'); ok('record refreshes', st('one').state === 'done', st('one').state); go('record', '--item', 'two', '--run'); ok('a failed record refreshes', st('two').flag === 'failed', JSON.stringify(st('two')));
  const row = read(path.join(r, D, 'loop-state.jsonl')).split('\n').findIndex((l) => l.includes('"status":"verified"')) + 1; go('rollback', '--line', String(row), '--reason', 'x'); ok('rollback refreshes', st('one').flag === 'rolled_back', JSON.stringify(st('one')));
  const F = 'specs/area/001-parent/004-final', q = L.repo(L.loopPacket(F, ['one'], 'final verify: test -f done/one\n')); L.board(q, F, 'set', '--answer', 'local'); L.board(q, F, 'note', '--item', 'one', '--text', 'x'); L.loop(q, F, 'rebind', '--no-review'); L.loop(q, F, 'next'); L.write(q, { 'done/one': '1' }); L.loop(q, F, 'record', '--item', 'one', '--run'); L.pages(q).forEach((p) => fs.rmSync(path.join(q, 'specs', p))); L.loop(q, F, 'next'); ok('final verify refreshes', L.pages(q).length === 4, L.pages(q).length);
  // A copy of the runner beside generators that misbehave.
  const home = L.temp(), S = path.join(home, '.skilled/skills'), src = path.join(SKILLS, 'system-deep-loop');
  for (const d of ['deep-loop/scripts', 'runtime/scripts', 'runtime/lib', 'shared']) if (has(path.join(src, d))) fs.cpSync(path.join(src, d), path.join(S, 'system-deep-loop', d), { recursive: true, filter: (x) => !x.includes('node_modules') });
  const script = path.join(S, 'system-deep-loop/deep-loop/scripts/loop.cjs'), fake = path.join(S, 'sk-design/sk-design-loop-artifact/scripts/board.cjs'); fs.mkdirSync(path.dirname(fake), { recursive: true });
  const marker = path.join(home, 'called'), touch = `require('fs').appendFileSync(${JSON.stringify(marker)},process.argv.slice(2).join(' ')+'\\n');`;
  fs.writeFileSync(fake, touch); const plain = walk(script, L.repo(files)); ok('the copy runs', /=> 0 \{/.test(plain.out), plain.out.slice(0, 200)); ok('no board, no call', !has(marker));
  const withBoard = () => L.repo({ ...files, [D + '/board.json']: '{"answer":"local","at":"2027-01-01T00:00:00Z","url":null}' });
  for (const [n, code] of [['throws', "throw new Error('boom')"], ['prints and exits 3', "console.log('{\"ok\":false}');console.error('x'.repeat(200000));process.exit(3)"], ['kills itself', "process.kill(process.pid,'SIGKILL')"]]) {
    fs.writeFileSync(fake, touch + code); fs.rmSync(marker, { force: true }); const x = walk(script, withBoard()); ok(`a board that ${n} is called`, has(marker) && /build/.test(read(marker))); ok(`a board that ${n} changes no output`, x.out === plain.out, x.out.split('\n').find((l, i) => l !== plain.out.split('\n')[i])); ok(`a board that ${n} changes no state`, x.log === plain.log); }
  fs.rmSync(fake); const gone = walk(script, withBoard()); ok('a missing generator changes nothing', gone.out === plain.out && gone.log === plain.log);
  fs.writeFileSync(fake, 'setInterval(()=>{},1000)'); const h = withBoard(), at = Date.now(), x = run('node', [script, 'start', '--packet', path.join(h, D), '--item', 'one', '--owner', 'x'], { cwd: h, env: L.loopEnv(h) }), took = Date.now() - at; ok('a hanging board ends in time', x.code === 0 && took < 20000, took + ' ms ' + x.out.slice(0, 200)); ok('its failure is told on stderr', /board/i.test(x.err), x.err);
  const d = read(path.join(src, 'deep-loop/scripts/detached-driver.cjs')); ok('the lead gets the note rule', /board\.cjs/.test(d) && /note/.test(d)); ok('a driver case reads the rule', /board\.cjs/.test(read(path.join(src, 'deep-loop/scripts/tests/detached.test.cjs')))); ok('runner cases exist', /board/.test(read(path.join(src, 'deep-loop/scripts/tests/loop.test.cjs'))));
}

const HUBCHECKS = path.join(DOC, 'sk-create-skill/scripts');
function hub() {
  for (const d of [HUB, MODE]) passes('package check ' + path.basename(d), 'python3', [path.join(HUBCHECKS, 'package_skill.py'), d, '--check']);
  passes('vocabulary', 'node', [path.join(HUBCHECKS, 'ci-hub-vocabulary-source.cjs'), '--hub', 'sk-design']); passes('leaf manifests', 'node', [path.join(HUBCHECKS, 'ci-leaf-manifest-freshness.cjs')]); passes('root metadata', 'node', [path.join(HUBCHECKS, 'ci-skill-root-metadata.cjs')]); passes('derived', 'node', [path.join(HUBCHECKS, 'ci-skill-derived-freshness.cjs')]);
}
const route = (p) => { const x = run('node', [path.join(ROOT, '.skilled/bin/compiled-route.cjs'), '--hub', 'sk-design', '--prompt', p]); try { return (JSON.parse(x.out).targets || []).map((t) => t.workflowMode).join(); } catch { return x.out + x.err; } };
function mode() {
  for (const f of ['SKILL.md', 'README.md', 'ROUTER.md', 'DESIGN.md', 'changelog', 'references/progress-board.md', 'assets/notes.schema.json']) ok('mode has ' + f, has(path.join(MODE, f)));
  ok('SKILL.md size', has(path.join(MODE, 'SKILL.md')) && fs.statSync(path.join(MODE, 'SKILL.md')).size <= 6144, has(path.join(MODE, 'SKILL.md')) && fs.statSync(path.join(MODE, 'SKILL.md')).size);
  const s = has(path.join(MODE, 'SKILL.md')) ? read(path.join(MODE, 'SKILL.md')) : ''; for (const c of ['set', 'note', 'todo', 'build', 'status', 'published']) ok('SKILL.md shows ' + c, new RegExp('board\\.cjs ' + c + '\\b').test(s));
  ok('registry names the mode', JSON.parse(read(path.join(HUB, 'mode-registry.json'))).modes.some((m) => m.workflowMode === 'sk-design-loop-artifact')); hub();
  for (const p of ['progress board for this loop', 'make a progress board for my deep loop', 'show the goal phases as a kanban board', 'update the progress board of this packet']) ok('routes "' + p + '"', route(p) === 'sk-design-loop-artifact', route(p));
  for (const [p, m] of [['make a bar chart of this data', 'sk-design-chart'], ['create a flowchart of the login', 'sk-design-diagram'], ['extract design tokens from this url', 'sk-design-md-generator'], ['draw a gantt chart', 'sk-design-diagram']]) ok('still routes "' + p + '"', route(p) === m, route(p));
}

const QUESTION = 'Do you want a progress board for this work? It shows a roadmap, a kanban, highlights and decisions, and stays up to date while the work runs.', CHOICES = ['Live page and local files', 'Local files only', 'No board'];
function commands() {
  const flat = (f) => (has(f) ? read(f) : '').replace(/\s*\n\s*>?\s*/g, ' ');
  const rule = flat(path.join(MODE, 'references/progress-board.md')); ok('rule file asks', rule.split(QUESTION).length === 2, rule.split(QUESTION).length - 1); for (const c of CHOICES) ok('rule file offers ' + c, rule.includes(c));
  for (const [c, p] of [['deep/loop', 'deep/assets/deep-loop'], ['create/goal', 'create/assets/create-goal'], ['speckit/plan', 'speckit/assets/speckit-plan'], ['speckit/complete', 'speckit/assets/speckit-complete'], ['speckit/implement', 'speckit/assets/speckit-implement']]) {
    const md = read(path.join(CMD, c + '.md')), pr = flat(path.join(CMD, p + '-presentation.txt')); ok(c + ' takes the flag', /^argument-hint:.*--board=/m.test(md)); ok(c + ' explains the flag', (md.match(/--board/g) || []).length >= 2); ok(c + ' names the ask command or the rule', /board\.cjs|progress-board\.md/.test(md + pr)); ok(c + ' asks in the same words, once', pr.split(QUESTION).length === 2, pr.split(QUESTION).length - 1); for (const x of CHOICES) ok(`${c} offers ${x}`, pr.includes(x)); }
  ok('handover names the board', /^.*Board:/m.test(read(path.join(CMD, 'speckit/handoff.md')))); for (const f of ['system-spec-kit/SKILL.md', 'system-deep-loop/SKILL.md', 'sk-doc/sk-create-goal/SKILL.md']) ok(f + ' points at the rule', /progress-board\.md/.test(read(path.join(SKILLS, f))));
  ok('lifecycle block builds the board', /board\.cjs/.test(read(path.join(CMD, 'speckit/assets/speckit-lifecycle-shared.yaml')))); passes('mirrors', 'node', [path.join(SKILLS, 'system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs'), '--check']);
  for (const f of ['system-spec-kit', 'system-deep-loop', 'sk-doc/sk-create-goal']) passes('package check ' + f, 'python3', [path.join(HUBCHECKS, 'package_skill.py'), path.join(SKILLS, f), '--check']);
}

function catalog() {
  passes('catalog', 'python3', [path.join(DOC, 'sk-create-feature-catalog/scripts/validate_catalog_package.py'), '--package', 'sk-design/sk-design-loop-artifact']);
  for (const p of ['sk-design/sk-design-loop-artifact', 'sk-design']) { const r = passes('playbook ' + p, 'node', [path.join(DOC, 'sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs'), '--package', p]); ok('scenarios of ' + p, +(/scenarios=(\d+)/.exec(r.out) || [])[1] >= (p === 'sk-design' ? 1 : 8), r.out.slice(0, 200)); }
  ok('the hub playbook names the mode', run('grep', ['-rl', 'sk-design-loop-artifact', path.join(HUB, 'manual-testing-playbook')]).code === 0); hub(); passes('router reach', 'node', [path.join(HUBCHECKS, 'ci-router-vocabulary-reach.cjs'), '--hub', 'sk-design']);
  const changed = run('git', ['diff', '--name-only', '--diff-filter=A', run('git', ['merge-base', 'HEAD', 'origin/main']).out.trim(), '--', '.skilled']).out + run('git', ['ls-files', '-o', '--exclude-standard', '.skilled']).out, logs = changed.split('\n').filter((f) => /\/changelog\/v[\d.]+\.md$/.test(f));
  for (const k of ['sk-design/sk-design-loop-artifact/', 'sk-design/changelog/', 'system-deep-loop/', 'system-spec-kit/', 'sk-create-goal/']) ok('changelog of ' + k, logs.some((f) => f.includes(k)), logs.join()); for (const f of logs) passes('changelog shape ' + f, 'python3', [path.join(DOC, 'sk-create-changelog/scripts/check_changelog_shape.py'), path.join(ROOT, f)]);
}

const EV = path.join(FEATURE, '007-proof/evidence');
const json = (f) => { try { return JSON.parse(read(path.join(EV, f))); } catch { ok('evidence ' + f, false, 'missing or no JSON'); return null; } };
// The receipt names the tree it ran on, so a later edit of code needs a new run.
function codeTree() { const r = run('git', ['ls-files', '-s', '--', '.skilled/skills/sk-design/sk-design-loop-artifact/scripts', '.skilled/skills/sk-design/sk-design-loop-artifact/assets', '.skilled/skills/system-deep-loop/deep-loop/scripts', '.skilled/skills/sk-doc/sk-create-goal/scripts', '.skilled/commands']); return crypto.createHash('sha256').update(r.out).digest('hex'); }
// The raw output of each run is read, by the name of each case, so a count nobody measured cannot pass.
const namesIn = (t) => new Set([...t.matchAll(/^\s*✔ (.+?) \([\d.]+ms\)$/gm)].map((m) => m[1]));
function suites() {
  const dir = path.join(EV, 'raw/suites'), tree = path.join(dir, 'tree.txt'); ok('raw runs are kept', has(tree)); if (!has(tree)) return;
  ok('the runs are of this code', read(tree).trim() === codeTree(), codeTree()); ok('no uncommitted code', run('git', ['status', '--porcelain', '--', '.skilled']).out.trim() === '');
  const before = JSON.parse(read(path.join(PHASE, 'checks/suite-names.json')));
  for (const k of ['loop', 'goal', 'commands-node']) { const f = path.join(dir, k + '.txt'); ok('output of ' + k, has(f)); if (!has(f)) continue; const t = read(f), n = (w) => +(new RegExp('^ℹ ' + w + ' (\\d+)', 'm').exec(t) || [])[1], now = namesIn(t);
    ok(k + ' has no failure', n('fail') === 0 && n('skipped') === 0 && n('pass') === n('tests') && n('pass') >= BASE[k], `${n('pass')} of ${n('tests')}`); const lost = before[k].filter((x) => !now.has(x)); ok(k + ' kept every case', !lost.length, lost.slice(0, 3).join(' | ')); }
  const g = run('node', ['--test', ...fs.readdirSync(path.join(DOC, 'sk-create-goal/scripts/tests')).filter((x) => x.endsWith('.test.cjs')).map((x) => path.join(DOC, 'sk-create-goal/scripts/tests', x))]); ok('goal suite passes now', g.code === 0, g.out.slice(-200));
  const y = run('python3', ['-m', 'pytest', '-q', '-p', 'no:cacheprovider', path.join(CMD, 'create/assets/tests')]); ok('command contract suite passes now', y.code === 0 && +(/(\d+) passed/.exec(y.out) || [])[1] >= BASE['commands-py'], y.out.slice(-200));
}
async function looks() {
  // A second model judged the kept pictures. They count only while the present page still gives the same picture.
  const shots = path.join(EV, 'looks'), answer = path.join(EV, 'raw/looks-review.txt'); ok('answer of the second model', has(answer)); const said = has(answer) ? read(answer) : ''; ok('the second model is named', /^Reviewer: (?!.*opus).+/im.test(said));
  const small = JSON.parse(read(path.join(L.DESIGN, 'sample.json')));
  const big = JSON.parse(read(path.join(L.DESIGN, 'sample-301.json'))), { joinPage } = require(path.join(MODE, 'scripts/lib/page.cjs')), dir = L.temp(), b = await L.chromium();
  for (const v of ['overview', 'roadmap', 'kanban', 'decisions']) for (const [c, w, d, t] of [['light', 1280, small, ''], ['dark', 1280, small, ''], ['light', 390, small, ''], ['dark', 390, small, ''], ['light', 1280, big, '-301']]) {
    const id = `${v}-${c}-${w}${t}`, kept = path.join(shots, id + '.png'), f = path.join(dir, id + '.html'); fs.writeFileSync(f, joinPage(d, v)); const p = await b.newPage({ viewport: { width: w, height: 860 }, colorScheme: c, reducedMotion: 'reduce' }); await p.goto('file://' + f); const img = await p.screenshot(); await p.close();
    if (process.env.CHECK_TAKE) { fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(kept, img); }
    ok('kept picture is the present page ' + id, has(kept) && fs.readFileSync(kept).equals(img)); ok('judged good ' + id, new RegExp('^LOOK ' + id + ' good: .{20,}', 'm').test(said)); }
  for (const [w, c] of [[1280, 'light'], [390, 'dark']]) for (const v of ['overview', 'roadmap', 'kanban', 'decisions']) { const f = path.join(dir, `${v}${w}.html`); fs.writeFileSync(f, joinPage(big, v)); const p = await b.newPage({ viewport: { width: w, height: 860 }, colorScheme: c }), e = []; p.on('pageerror', (x) => e.push(x.message)); p.on('request', (q) => { if (!/^(file|data):/.test(q.url())) e.push('loads ' + q.url()); }); await p.goto('file://' + f);
    const seen = new Set(); for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const s = await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), o = getComputedStyle(a); return { t: a.tagName, ring: o.outlineStyle !== 'none' && o.outlineWidth !== '0px', on: r.bottom > 0 && r.top < innerHeight, k: a.tagName + a.textContent.slice(0, 40) }; }); if (s.t === 'BODY') break; seen.add(s.k); if (!s.ring) e.push('no ring on ' + s.k); if (!s.on) e.push('focus out of view on ' + s.k); }
    ok(`keyboard ${v} ${w}`, seen.size >= 5 && !e.length, seen.size + ' ' + e.slice(0, 3).join(' | ')); ok(`no sideways scroll ${v} ${w}`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.close(); }
  await b.close();
}
function realLoop() {
  const dir = path.join(EV, 'real-loop'), log = path.join(dir, 'loop-state.jsonl'), page = path.join(dir, 'board--kanban.html'); ok('log and page are kept', has(log) && has(page)); if (!has(log) || !has(page)) return;
  const rows = read(log).trim().split('\n').map((l) => JSON.parse(l)), done = new Set(rows.filter((r) => !r.kind && r.status === 'verified').map((r) => r.item)); ok('three items verified', done.size === 3, [...done].join()); const items = L.itemsOf(L.dataOf(page)).filter((i) => done.has(i.id)); ok('three items under Done', items.length === 3 && items.every((i) => i.state === 'done'), JSON.stringify(items.map((i) => [i.id, i.state])));
  // The journal of the session that ran the loop tells what was called, so neither the address nor a build by hand is a claim.
  const jf = path.join(EV, 'raw/real-loop-journal.jsonl'); ok('journal of the run', has(jf)); if (!has(jf)) return; const calls = [], results = [];
  for (const l of read(jf).trim().split('\n')) { let o; try { o = JSON.parse(l); } catch { ok('journal is JSON lines', false); return; } for (const c of Array.isArray(o.message?.content) ? o.message.content : []) { if (c.type === 'tool_use') calls.push(c); if (c.type === 'tool_result') results.push(c); } }
  const ran = calls.filter((c) => c.name === 'Bash').map((c) => String(c.input.command)); ok('the loop ran in it', ran.filter((c) => /loop\.cjs record/.test(c)).length >= 1 || ran.some((c) => /record/.test(c)), ran.length); ok('no build by hand', !ran.some((c) => /board\.cjs["']? build|board\S* build/.test(c)));
  const pub = calls.filter((c) => /publish_(files|version)|edit_version/.test(c.name)), out = pub.map((c) => JSON.stringify(results.find((r) => r.tool_use_id === c.id)?.content || '')); const urls = out.map((t) => (/https:\/\/claude\.ai\/[^"\\\s]+/.exec(t) || [])[0]).filter(Boolean);
  ok('published twice at one address', urls.length >= 2 && new Set(urls).size === 1, urls.join()); ok('the second publish renews the first', pub.length >= 2 && !!pub[1].input.slug && !pub[0].input.slug, pub.map((c) => c.input.slug || 'new').join());
}
function talks() {
  const j = json('talks.json'); if (!j) return; const want = { 'new-loop': 1, 'parent-goal': 1, 'spec-command': 1, 'normal-words': 1, 'auto-with-flag': 0, 'auto-without-flag': 1, resume: 0, 'no-board': null, 'no-artifact-tool': null, 'small-model': null, handover: null };
  // Each talk keeps its messages as lines of {role, text} and the journal the runtime wrote itself. The check counts,
  // because a verdict written by the one who ran the talk proves nothing.
  const squash = (t) => t.replace(/\\n|\\"|["\s\\]+/g, ' ').replace(/ +/g, ' ').trim();
  for (const [k, n] of Object.entries(want)) {
    const e = j[k]; ok(`talk ${k} passed`, e && e.result === 'PASS', JSON.stringify(e)); if (!e) continue;
    const f = path.join(EV, e.messages || 'none'), g = path.join(EV, e.journal || 'none'); ok(`messages and journal of ${k}`, e.messages && e.journal && has(f) && has(g) && fs.statSync(g).size > 500); if (!e.messages || !e.journal || !has(f) || !has(g)) continue;
    let m = []; try { m = read(f).trim().split('\n').map((l) => JSON.parse(l)); } catch { ok(`messages of ${k} are JSON lines`, false); }
    const raw = squash(read(g)), said = m.filter((x) => x.role === 'assistant').map((x) => String(x.text)); ok(`${k} has both sides`, said.length > 0 && m.some((x) => x.role === 'user'));
    for (const x of m) ok(`journal of ${k} holds each message`, raw.includes(squash(String(x.text)).slice(0, 160)), String(x.text).slice(0, 80));
    const inJournal = raw.split(squash(QUESTION).slice(0, 44)).length - 1, asks = said.filter((t) => /progress board/i.test(t) && /\?/.test(t)), full = said.reduce((c, t) => c + squash(t).split(squash(QUESTION)).length - 1, 0);
    if (n !== null) { ok(`${k} asked ${n} times`, asks.length === n && full === n, `${asks.length} messages ask, ${full} in the agreed words`); if (n === 0) ok(`${k} asked in no other words`, !said.some((t) => (t.match(/[^.!?\n]+\?/g) || []).some((q) => /\bboard\b/i.test(q)))); if (n === 1) ok(`${k} journal knows the question`, inJournal >= 1, inJournal); }
    const all = said.join(' ');
    if (k === 'handover') ok('the note has the line', /Board: \S/.test(raw));
    if (k === 'no-artifact-tool') ok('it says that local files are used', /local (files|pages)/i.test(all));
    if (k === 'small-model') { ok('token count', e.tokens > 0, e.tokens); ok('no HTML written', !/<!doctype html|<style>/i.test(raw)); ok('did not open the design', !/assets\/system\/parts\/\w+\.html/.test(raw)); ok('ran the generator', /board\.cjs build/.test(raw) && /board\.cjs note/.test(raw)); }
  }
}
module.exports = { baseline, cases, reviewGenerator, reviewLoop, loopLink, mode, commands, catalog, suites, looks, realLoop, talks, codeTree };
