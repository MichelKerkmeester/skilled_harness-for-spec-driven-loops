'use strict';
// The generator, tested from outside on real repositories and the real loop runner.
const L = require('./lib.cjs'), { fs, path, ok, read, has, board, loop, repo, phase, loopPacket, spec, write, git, dataIn, itemsOf, pages } = L;
const P = 'specs/area/001-parent';
const parent = () => ({ [P + '/spec.md']: spec('Photo archive', 'Phase Parent'), [P + '/goal.md']: L.goal(' ') });
const item = (d, id) => itemsOf(d).find((i) => i.id === id);
const state = (d, id) => { const i = item(d, id); return i ? i.state + (i.flag ? '/' + i.flag : '') : 'missing'; };
const note = (r, dir, ...ids) => ids.forEach((id) => { const x = board(r, dir, 'note', '--item', id, '--text', 'Note for ' + id); ok('note ' + id, x.code === 0, x.err + x.out); });
const built = (name, r, dir) => { const x = board(r, dir, 'build'); ok(name + ' builds', x.code === 0, x.err + x.out); return dataIn(r); };
const lines = (s) => s.split('\n').filter((l) => l.trim()).length;

function asks() {
  const r = repo({ ...parent(), ...phase(P + '/001-one', 'One', 'Draft', { g: ' ', t: [' '], a: ['Unmet'] }), ...phase(P + '/002-two', 'Two', 'Draft', { g: ' ' }),
    'specs/area/005-plain/spec.md': spec('Plain', 'Draft'), 'specs/area/006-nogoal/spec.md': spec('N', 'Draft'), 'specs/area/006-nogoal/001-a/spec.md': spec('A', 'Draft') });
  const yes = (n, dir, want, ...a) => { const x = board(r, dir, 'ask', ...a); ok('ask ' + n, x.code === 0 && new RegExp('^ask: ' + want + '$', 'm').test(x.out) && /^reason: \S/m.test(x.out), x.out + x.err); };
  yes('parent with goals', P, true); yes('from a child', P + '/001-one', true); yes('plain packet', 'specs/area/005-plain', false); yes('phases without goals', 'specs/area/006-nogoal', false);
  yes('plain packet that starts a loop', 'specs/area/005-plain', true, '--starting', 'loop'); yes('starting a parent goal', 'specs/area/006-nogoal', true, '--starting', 'parent-goal');
  ok('ask writes nothing', git(r, 'status', '--porcelain') === '' && !pages(r).length);
  let x = board(r, P, 'build'); ok('no answer, no page', x.code === 0 && !pages(r).length && /board: none/.test(x.out), x.out + x.err);
  x = board(r, P + '/001-one', 'set', '--answer', 'local'); ok('set from a child', x.code === 0 && has(path.join(r, P, 'board.json')) && !has(path.join(r, P, '001-one/board.json')), x.err);
  ok('answer stored', JSON.parse(read(path.join(r, P, 'board.json'))).answer === 'local');
  yes('after an answer', P, false); yes('after an answer from a child', P + '/002-two', false, '--starting', 'loop');
  x = board(r, P, 'build'); ok('local writes four pages', x.code === 0 && pages(r).length === 4, x.err + pages(r)); ok('build says little', lines(x.out) <= 3, x.out);
  const st = git(r, 'status', '--porcelain', '-uall'); ok('git sees only board.json', st.trim() === '?? ' + P + '/board.json', st);
  board(r, P, 'set', '--answer', 'local'); const ex = read(path.join(r, '.git/info/exclude')).split('\n').filter((l) => /board/.test(l)); ok('ignore lines stand once', ex.length >= 2 && new Set(ex).size === ex.length, ex.join());
  x = board(r, P, 'set', '--answer', 'none'); ok('none removes the pages', x.code === 0 && !pages(r).length, x.err); ok('none keeps the notes', has(path.join(r, P, 'board-notes.json'))); yes('after none', P, false);
  x = board(r, P, 'build'); ok('none builds nothing', x.code === 0 && !pages(r).length);
  for (const [n, a] of [['answer', ['set', '--answer', 'maybe']], ['command', ['paint']], ['no answer', ['set']]]) { x = board(r, P, a[0], ...a.slice(1)); ok('wrong ' + n + ' is refused', x.code === 2 && x.err.trim(), x.code + x.err); }
  write(r, { 'elsewhere/spec.md': spec('E', 'Draft') }); x = board(r, 'elsewhere', 'set', '--answer', 'local'); ok('outside specs is refused', x.code === 2 && !has(path.join(r, 'elsewhere/board.json')), x.code);
  const wt = path.join(L.temp(), 'wt'); git(r, 'worktree', 'add', '-q', wt, '-b', 'side'); board(wt, P, 'set', '--answer', 'local'); x = board(wt, P, 'build'); ok('linked worktree builds', x.code === 0 && pages(wt).length === 4, x.err); ok('linked worktree stays clean', git(wt, 'status', '--porcelain', '-uall').trim() === '?? ' + P + '/board.json', git(wt, 'status', '--porcelain', '-uall'));
}

function phases() {
  const f = parent(), want = {};
  const add = (n, word, opt, state) => { const id = String(n).padStart(3, '0'); Object.assign(f, phase(`${P}/${id}-p${n}`, 'Phase ' + n, word, opt)); want[id] = state; };
  add(1, 'Complete', {}, 'done'); add(2, 'Complete', { t: ['x', ' '] }, 'review'); add(3, 'Complete', { a: ['Met', 'Unmet'] }, 'review'); add(4, 'Complete', { g: ' ' }, 'review');
  add(5, 'In Progress', {}, 'running'); add(6, 'Draft', {}, 'open'); add(7, null, {}, 'unknown'); add(8, 'Blocked', {}, 'unknown'); add(9, 'In Review', {}, 'review');
  add(10, 'Complete (research)', {}, 'done'); add(11, 'COMPLETED', {}, 'done'); add(12, 'Incomplete', {}, 'unknown'); add(13, 'Not complete', {}, 'unknown'); add(14, 'Complete', { g: null, t: null, a: null }, 'review');
  add(15, 'Planned — not yet implemented', {}, 'open'); add(16, 'in_progress', {}, 'running'); add(17, 'Complete', { a: ['Met', 'Waived'] }, 'done'); add(18, 'Not Started', {}, 'open'); add(19, 'Complete', { t: ['X'], g: null }, 'done'); add(20, 'Implementation pending', {}, 'unknown');
  add(21, 'Completely unclear', {}, 'unknown'); add(22, 'Complete', { t: ['B'] }, 'review');
  const r = repo(f); board(r, P, 'set', '--answer', 'local');
  let x = board(r, P, 'build'); ok('missing notes stop the build', x.code === 1 && !pages(r).length, x.code); for (const id of ['001', '002', '005', '009']) ok('build names ' + id, x.err.includes(id), x.err); ok('build does not ask a note of an open one', !/\b006\b/.test(x.err));
  x = board(r, P, 'todo'); const need = Object.entries(want).filter(([, s]) => /done|running|review/.test(s)).map(([i]) => i), got = [...x.out.matchAll(/^(\d{3}): \S/gm)].map((m) => m[1]);
  ok('todo names exactly the ones without a note', need.join() === got.sort().join(), got.join() + ' for ' + need.join());
  note(r, P, ...need); ok('todo is empty', /nothing to write/.test(board(r, P, 'todo').out));
  const d = built('phases', r, P); for (const [id, s] of Object.entries(want)) ok('phase ' + id, state(d, id) === s, state(d, id) + ' is not ' + s);
  ok('phase proof', item(d, '001')?.proof === 'closed by its own records'); ok('phase title', item(d, '001')?.title === 'Phase 1', item(d, '001')?.title); ok('phase path', item(d, '001')?.path === P + '/001-p1'); ok('group', d?.groups.length === 1 && d.groups[0].path === P, JSON.stringify(d?.groups.map((g) => g.path)));
  x = board(r, P, 'status'); const c = (s) => Object.values(want).filter((v) => v === s).length; ok('status counts', x.out.includes(`${c('done')} done, ${c('review')} in review, ${c('running')} running, ${c('open')} open, ${c('unknown')} unknown`) && lines(x.out) === 3, x.out);
  x = board(r, P, 'note', '--item', '999', '--text', 'x'); ok('note on an unknown item is refused', x.code === 1 && x.err.includes('999')); x = board(r, P, 'note', '--item', '001', '--text', '  '); ok('empty note is refused', x.code !== 0);
}

function nested() {
  const N = P + '/002-nested', r = repo({ ...parent(), ...phase(P + '/001-one', 'One', 'Complete'), [N + '/spec.md']: spec('Nested', 'Phase Parent'), ...phase(N + '/001-a', 'A', 'Complete'), ...phase(N + '/002-b', 'B', 'Draft') });
  board(r, P, 'set', '--answer', 'local'); note(r, P, '001', '002/001'); const d = built('nested', r, P);
  ok('nested parent is a group', d?.groups.some((g) => g.path === N && g.items.length === 2), JSON.stringify(d?.groups.map((g) => [g.path, g.items.length]))); ok('nested states', state(d, '002/001') === 'done' && state(d, '002/002') === 'open', state(d, '002/001')); ok('nested parent is no item', !itemsOf(d).some((i) => i.path === N));
}

function loops() {
  const D = P + '/003-loop', ids = ['import-files', 'share', 'sort', 'find-faces', 'last'];
  const r = repo({ ...parent(), ...phase(P + '/001-one', 'One', 'Complete'), ...phase(P + '/002-share', 'Share it', 'Draft'), ...loopPacket(D, ids, 'scope: sort done/sort\n') });
  board(r, P, 'set', '--answer', 'local');
  const L0 = (cmd, ...a) => { const x = loop(r, D, cmd, ...a); ok('fixture ' + cmd + ' ' + a.join(' '), x.code === 0, x.out + x.err); return x; };
  note(r, P, '001'); let d = built('loop without a log', r, P); for (const i of ids.filter((x) => x !== 'share')) ok('open before the start ' + i, state(d, i) === 'open', state(d, i));
  L0('rebind', '--no-review'); L0('next');
  const finish = (i) => { L0('next'); L0('start', '--item', i, '--owner', 'x'); write(r, { ['done/' + i]: 'v1' }); L0('record', '--item', i, '--run'); };
  finish('import-files'); finish('share'); finish('sort'); write(r, { 'done/sort': 'v2' }); L0('next'); L0('start', '--item', 'find-faces', '--owner', 'x');
  note(r, P, 'import-files', 'sort', 'find-faces', '002'); d = built('loop', r, P);
  ok('verified is done', state(d, 'import-files') === 'done', state(d, 'import-files')); ok('proof of the loop', item(d, 'import-files')?.proof === 'verified by the loop'); ok('time of the row', /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(item(d, 'import-files')?.at || '')); ok('changed after its check', state(d, 'sort') === 'review/stale', state(d, 'sort')); ok('in flight is running', state(d, 'find-faces') === 'running', state(d, 'find-faces')); ok('untouched is open', state(d, 'last') === 'open');
  ok('loop item decides its phase', state(d, '002') === 'done' && item(d, '002')?.proof === 'verified by the loop' && !item(d, 'share'), state(d, '002') + ' ' + !!item(d, 'share')); ok('loop title', item(d, 'import-files')?.title === 'Import files', item(d, 'import-files')?.title); ok('loop path', item(d, 'import-files')?.path === D);
  ok('loop folder is a group, no item', d?.groups.some((g) => g.path === D) && !itemsOf(d).some((i) => i.id === '003'), JSON.stringify(d?.groups.map((g) => g.path)));
  L0('record', '--item', 'find-faces', '--run'); d = built('failed loop', r, P); ok('failed', state(d, 'find-faces') === 'review/failed', state(d, 'find-faces'));
  L0('start', '--item', 'find-faces', '--owner', 'x'); d = built('failed again under way', r, P); ok('repair under way is running', state(d, 'find-faces') === 'running', state(d, 'find-faces'));
  const log = path.join(r, D, 'loop-state.jsonl'), row = read(log).trim().split('\n').findIndex((l) => { const o = JSON.parse(l); return o.item === 'import-files' && o.status === 'verified'; }) + 1;
  L0('rollback', '--line', String(row), '--reason', 'wrong'); d = built('rollback', r, P); ok('taken back', state(d, 'import-files') === 'review/rolled_back', state(d, 'import-files'));
  ok('tie items to a phase', board(r, P, 'note', '--item', 'last', '--text', 'x', '--phase', '001-one').code === 0); d = built('tied', r, P); ok('an open tied item takes Done away', state(d, '001') === 'open' && state(d, 'last') === 'open', state(d, '001'));
  const good = read(log); for (const [n, change] of [['a cut row', good.slice(0, -40)], ['no JSON', 'garbage\n'], ['another worktree', good.replaceAll(r, '/somewhere/else')], ['an empty object', good + '{}\n']]) {
    fs.writeFileSync(log, change); const x = board(r, P, 'build'); d = dataIn(r); const own = d?.groups.find((g) => g.path === D)?.items || [];
    if (n === 'an empty object') { ok('odd log never gives more than its records', x.code === 0 && !own.some((i) => i.state === 'done' && i.id === 'import-files')); continue; }
    ok(`${n}: all unknown`, x.code === 0 && own.length >= 3 && own.every((i) => i.state === 'unknown'), x.err + JSON.stringify(own.map((i) => i.state))); ok(`${n}: phase unknown`, state(d, '002') === 'unknown', state(d, '002')); }
  fs.writeFileSync(log, good); const md = path.join(r, D, 'loop.md'), was = read(md); fs.writeFileSync(md, was.replace('the file sort exists', 'something else')); board(r, P, 'build'); ok('changed contract is unknown', state(dataIn(r), 'sort') === 'unknown', state(dataIn(r), 'sort'));
  fs.writeFileSync(md, '# nothing\n'); const x = board(r, P, 'build'); ok('unreadable table gives one unknown row', x.code === 0 && (dataIn(r)?.groups.find((g) => g.path === D)?.items || []).map((i) => i.state).join() === 'unknown', x.err);
}

function alone() {
  const D = 'specs/area/009-solo', r = repo({ ...loopPacket(D, ['one', 'two']) }); board(r, D, 'set', '--answer', 'local'); const d = built('a loop alone', r, D); ok('a loop alone', itemsOf(d).map((i) => i.id).join() === 'one,two', JSON.stringify(itemsOf(d)));
  const A = P + '/001-a', B = P + '/002-b', q = repo({ ...parent(), ...loopPacket(A, ['same', 'x']), ...loopPacket(B, ['same', 'y']) }); board(q, P, 'set', '--answer', 'local'); const e = built('two loops', q, P), all = itemsOf(e).map((i) => i.id); ok('ids stay apart', all.includes('001/same') && all.includes('002/same') && new Set(all).size === all.length, all.join());
  const F = 'specs/other/003-build', s = repo({ ...parent(), ...phase(P + '/001-one', 'One', 'Draft'), ...loopPacket(F, ['far']) }); board(s, P, 'set', '--answer', 'local', '--include', F); const g = built('included packet', s, P); ok('included packet', state(g, 'far') === 'open', JSON.stringify(g?.groups.map((x) => x.path))); board(s, F, 'ask');
}

function guard() {
  const r = repo({ ...parent(), ...phase(P + '/001-one', 'One <script>alert(1)</script><b>bold</b>', 'Complete') }); board(r, P, 'set', '--answer', 'local');
  board(r, P, 'note', '--item', '001', '--text', 'Good $& $1 </script><img src=x onerror=alert(1)> \u2028 end'); let d = built('markup', r, P); const f = path.join(r, 'specs', pages(r)[0]), good = read(f);
  ok('text survives whole', item(d, '001')?.note.includes('$& $1 </script><img') && item(d, '001')?.title.includes('<script>'), JSON.stringify(item(d, '001'))); ok('no markup in the data', !/<img|<b>bold/.test(good) && (good.match(/<\/script>/g) || []).length === 1);
  const bad = { home: 'see /Users/anna/files/x', linux: 'see /home/anna/x', windows: 'see C:\\Users\\anna\\x', mail: 'ask anna.b@example.com now', private10: 'at 10.0.3.4', private192: 'at http://192.168.1.20:80', private172: 'at 172.20.1.1', github: 'ghp_' + 'a1B2'.repeat(9), openai: 'sk-' + 'aB3dE'.repeat(8), aws: 'AKIA' + 'ABCD1234EFGH5678', pem: '-----BEGIN RSA PRIVATE KEY-----', slack: 'xoxb-' + '1234567890-abcdefghij', url: 'https://bob:hunter22@example.com/x', local: 'http://localhost:3000/x' };
  const nf = path.join(r, P, 'board-notes.json'), keep = read(nf);
  for (const [n, t] of Object.entries(bad)) { const j = JSON.parse(keep); j.items['001'].note = t; fs.writeFileSync(nf, JSON.stringify(j)); const x = board(r, P, 'build'); ok('scan refuses ' + n, x.code === 1, x.code); ok('scan names the place of ' + n, /001/.test(x.err) && /note/.test(x.err), x.err); ok('scan does not repeat ' + n, !x.err.includes(t.replace(/^(see|ask|at) /, '').replace(/ now$/, '')) && !x.out.includes(t)); ok('old page stands after ' + n, read(f) === good); }
  for (const t of ['Version 1.10.0.3 is out', 'Ratio 10.5 and 192 files', 'Use @anna in chat', 'users/home folder', 'the task-force risk-aversion sk-design mode', 'https://github.com/a/b']) { const j = JSON.parse(keep); j.items['001'].note = t; fs.writeFileSync(nf, JSON.stringify(j)); const x = board(r, P, 'build'); ok('scan allows "' + t + '"', x.code === 0, x.err); }
  const j = JSON.parse(keep); j.need = [{ title: 'Which', detail: 'mail me@corp.io' }]; fs.writeFileSync(nf, JSON.stringify(j)); ok('scan reads questions too', board(r, P, 'build').code === 1);
  fs.writeFileSync(nf, '{broken'); let x = board(r, P, 'build'); ok('broken notes are refused by name', x.code === 1 && /board-notes\.json/.test(x.err), x.err); x = board(r, P, 'note', '--now', 'x'); ok('broken notes are not overwritten', x.code === 1 && read(nf) === '{broken'); fs.writeFileSync(nf, keep);
  const bj = path.join(r, P, 'board.json'), bk = read(bj); fs.writeFileSync(bj, '{broken'); x = board(r, P, 'build'); ok('broken answer is refused by name', x.code === 1 && /board\.json/.test(x.err), x.err); x = board(r, P, 'ask'); ok('a broken answer is not asked again', !/ask: true/.test(x.out)); fs.writeFileSync(bj, bk);
  const b = JSON.parse(bk); b.theme = { '--success': '#123456' }; fs.writeFileSync(bj, JSON.stringify(b)); x = board(r, P, 'build'); ok('theme colour', x.code === 0 && read(f).includes('#123456'), x.err); for (const th of [{ '--success': 'red;}</style><script>' }, { '--nothing': '#111111' }, { '--success': 'url(https://x.test/a)' }]) { b.theme = th; fs.writeFileSync(bj, JSON.stringify(b)); ok('theme refuses ' + JSON.stringify(th), board(r, P, 'build').code === 1); } fs.writeFileSync(bj, bk);
  git(r, 'add', '-f', 'specs/' + pages(r)[0]); x = board(r, P, 'build'); ok('a tracked page stops the build', x.code === 1, x.code + x.err); b.theme = {}; b.track = true; fs.writeFileSync(bj, JSON.stringify(b)); ok('unless the operator allows it', board(r, P, 'build').code === 0);
}

function names() {
  const A = 'specs/a/x/001-same', B = 'specs/a--x/001-same', C = 'specs/b/001-same', E = 'specs/a/x--001-same', r = repo(Object.fromEntries([A, B, C, E].map((d) => [d + '/spec.md', spec('S', 'Draft')])));
  for (const d of [A, B, C, E]) { board(r, d, 'set', '--answer', 'local'); const x = board(r, d, 'build'); ok('names ' + d, x.code === 0, x.err); } ok('no packet overwrites another', pages(r).length === 16, pages(r).join('\n')); ok('plain names stay plain', has(path.join(r, 'specs/board--b--001-same--kanban.html')));
  board(r, C, 'set', '--answer', 'none'); ok('none takes only its own pages', pages(r).length === 12, pages(r).length);
}

function links() {
  const make = (url) => { const r = repo({ ...parent(), ...phase(P + '/001-one', 'One', 'Draft') }), bare = L.temp(); git(bare, 'init', '-q', '--bare'); if (url) { git(r, 'remote', 'add', 'origin', bare); git(r, 'push', '-q', '-u', 'origin', 'main'); git(r, 'remote', 'set-url', 'origin', url); } write(r, phase(P + '/002-new', 'New', 'Draft')); board(r, P, 'set', '--answer', 'live'); const x = board(r, P, 'build'); ok('live builds ' + url, x.code === 0, x.err); return r; };
  for (const [url, base] of [['git@github.com:me/repo.git', 'https://github.com/me/repo/tree/main/'], ['https://token123@github.com/me/repo.git', 'https://github.com/me/repo/tree/main/'], ['https://gitlab.com/g/s/repo.git', 'https://gitlab.com/g/s/repo/-/tree/main/']]) {
    const r = make(url), live = dataIn(r, 'live'), local = dataIn(r); ok('five pages', pages(r).length === 5, pages(r).join()); ok('base ' + url, live?.base === base, live?.base); ok('local base', local?.base === '../', local?.base); ok('no token in a page', !pages(r).some((p) => read(path.join(r, 'specs', p)).includes('token123')));
    ok('pushed folder links', item(live, '001') && !item(live, '001').nolink); ok('unpushed folder does not', item(live, '002')?.nolink === true, JSON.stringify(item(live, '002'))); ok('local links both', !item(local, '001').nolink && !item(local, '002').nolink);
  }
  const r = make(null); ok('no remote, no base', dataIn(r, 'live') && !dataIn(r, 'live').base, dataIn(r, 'live')?.base);
  let x = board(r, P, 'status'); ok('live page none', /^live page: none$/m.test(x.out) && /^address: none$/m.test(x.out), x.out);
  for (const u of ['http://claude.ai/x', 'javascript:alert(1)', 'nonsense']) ok('address refuses ' + u, board(r, P, 'published', '--url', u).code !== 0);
  x = board(r, P, 'published', '--url', 'https://claude.ai/artifact/abc', '--version', '1'); ok('published', x.code === 0, x.err); x = board(r, P, 'status'); ok('live page current', /^live page: current$/m.test(x.out) && x.out.includes('https://claude.ai/artifact/abc'), x.out);
  board(r, P, 'build'); ok('the same content stays current', /^live page: current$/m.test(board(r, P, 'status').out)); board(r, P, 'note', '--now', 'Something new'); x = board(r, P, 'build'); ok('build says where to publish', /^publish: .*--live\.html/m.test(x.out) && x.out.includes('https://claude.ai/artifact/abc'), x.out); ok('behind after a change', /^live page: behind$/m.test(board(r, P, 'status').out));
  ok('one address', board(r, P, 'published', '--url', 'https://claude.ai/artifact/other').code === 1); board(r, P, 'set', '--answer', 'live'); ok('set keeps the address', JSON.parse(read(path.join(r, P, 'board.json'))).url === 'https://claude.ai/artifact/abc');
}

function extras() {
  const r = repo({ ...parent(), ...phase(P + '/001-one', 'One', 'Draft') }); board(r, P, 'set', '--answer', 'local'); const n = (...a) => board(r, P, 'note', ...a).code;
  ok('done without evidence is refused', n('--other', 'Release', '--state', 'done', '--text', 'x') === 1); ok('other work', n('--other', 'Release', '--state', 'done', '--text', 'Out', '--kind', 'Release', '--evidence', 'v1.2') === 0); n('--other', 'Release', '--state', 'done', '--text', 'Out now', '--evidence', 'v1.3'); ok('question', n('--ask', 'Which name?', '--text', 'Two fit', '--advice', 'The short one', '--group', '001 One') === 0); ok('decision', n('--decision', 'Short name', '--text', 'It is easier') === 0); ok('finding', n('--found', 'Slow disk', '--text', 'Twice as slow') === 0); ok('now', n('--now', 'Working on names') === 0); ok('purpose', n('--purpose', 'Why we do it') === 0);
  let d = built('extras', r, P); ok('all of it on the page', d && d.other.length === 1 && d.other[0].note === 'Out now' && d.need.length === 1 && d.made.length === 1 && d.found.length === 1 && d.now === 'Working on names' && d.purpose === 'Why we do it' && /^\d{4}-/.test(d.made[0].at || ''), JSON.stringify(d).slice(0, 900)); n('--answered', 'Which name?'); d = built('answered', r, P); ok('answered', d?.need.length === 0);
}
async function opens() {
  const r = repo({ ...parent(), ...phase(P + '/001-one', 'One <b>bold</b>', 'Draft') }); board(r, P, 'set', '--answer', 'local'); board(r, P, 'build'); const b = await L.chromium();
  for (const p of pages(r)) { const g = await b.newPage(), e = []; g.on('pageerror', (x) => e.push(x.message)); await g.goto('file://' + path.join(r, 'specs', p)); const tab = p.replace(/.*--|\.html/g, ''); ok('opens on ' + tab, (await g.locator('nav a[aria-current]').getAttribute('data-v')) === tab && !e.length, e[0]); if (tab === 'roadmap') { const row = g.locator('.tg').first(); if (await row.getAttribute('aria-expanded') !== 'true') await row.click(); const h = await g.evaluate(() => [...document.querySelectorAll('a.folder')].map((a) => a.href)); ok('local link leads to the folder', h.length > 0 && h.every((u) => has(decodeURIComponent(new URL(u).pathname))), h.join()); ok('title is text', await g.locator('b').count() === 0); } await g.close(); }
  await b.close();
  let x = board(r, P, 'check'); ok('check passes on a good page', x.code === 0, x.out + x.err); const f = path.join(r, 'specs', pages(r).find((p) => p.endsWith('--overview.html'))); fs.writeFileSync(f, read(f).replace(/--text-label:[^;]+;/, '--text-label:light-dark(#d8d8d8,#333);')); x = board(r, P, 'check'); ok('check finds a planted contrast fault', x.code === 1 && /contrast/i.test(x.out + x.err), x.out + x.err);
}
function ownTests(minutes = true) { const t = path.join(L.MODE, 'scripts/tests/board.test.cjs'); if (!has(t)) return ok('board.test.cjs', false, 'missing'); const x = L.run('node', ['--test', '--test-reporter=tap', t]); const n = +(/^# pass (\d+)/m.exec(x.out) || [])[1] || 0; ok('own tests pass', x.code === 0 && /^# fail 0$/m.test(x.out) && n >= 30, (x.out.match(/^not ok.*/gm) || []).join(' ') + ' pass ' + n); }
const parts = { asks, phases, nested, loops, alone, guard, names, links, extras, opens, ownTests };
module.exports = async (only) => { for (const [n, f] of Object.entries(parts)) { if (only && !only.split(',').includes(n)) continue; try { await f(); } catch (e) { ok(n + ' ran to its end', false, e.stack.split('\n').slice(0, 3).join(' ')); } } };
