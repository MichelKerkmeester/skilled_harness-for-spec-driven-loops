// Proposal mockups of the live view. Each row is built from spans and must be exactly COLS cells wide.
// Invented data only. Glyphs come from the app's own set (src/style/sheet.rs:159-195).
import { writeFileSync } from 'node:fs';
const W = (s) => [...s].length;
const clip = (s, n) => (W(s) <= n ? s : n <= 1 ? '…'.slice(0, Math.max(n, 0)) : [...s].slice(0, n - 1).join('') + '…');
const len = (spans) => spans.reduce((a, [t]) => a + W(t), 0);
const sp = (n) => [' '.repeat(Math.max(0, n)), ''];
// left spans, right spans, exact width. The last left span is clipped, never the right side.
function row(cols, left, right = [], pad = 1) {
  const room = cols - pad * 2 - len(right) - (right.length ? 2 : 0);
  const out = []; let used = 0;
  for (const [t, c] of left) { const s = clip(t, room - used); if (s) out.push([s, c]); used += W(s); if (used >= room) break; }
  return [sp(pad), ...out, sp(cols - pad * 2 - used - len(right)), ...right, sp(pad)];
}
const rule = (c) => [['─'.repeat(c), 'rule']];
const blank = (c) => [sp(c)];
const wrap = (s, n) => { const o = []; let l = ''; for (const w of s.split(' ')) { if (W(l) + W(w) + (l ? 1 : 0) > n) { o.push(l); l = w; } else l += (l ? ' ' : '') + w; } if (l) o.push(l); return o; };
const G = { ok: ['✓', 'done'], failed: ['×', 'fail'], run: ['◐', 'work'], think: ['◦', 'faint'], say: ['●', 'text'], stop: ['⊘', 'faint'], ask: ['?', 'ask'], warn: ['↻', 'faint'] };
// ── one step, at any width ──
// From 60 cells a time column stands left. Below that the time goes, as space is dearer than minutes.
function step(cols, s) {
  const wide = cols >= 60, ind = wide ? 7 : 0, body = ind + 2, out = [];
  const time = wide ? [[`${s.at ?? '     '}  `, 'faint']] : [];
  const sel = s.sel ? ' sel' : '';
  const g = G[s.g];
  if (s.g === 'think' || s.g === 'say' || s.g === 'ask') {
    out.push(row(cols, [...time, g, [' ', ''], [s.head, s.g === 'say' ? 'text' : s.g === 'ask' ? 'ask' : 'dim']], s.right ? [[s.right, 'faint']] : []));
  } else {
    const verb = s.verb.padEnd(wide ? 6 : 5);
    out.push(row(cols, [...time, g, [' ', ''], [verb, 'dim'], [' ', ''], [s.title, (s.sel ? 'b' : 'text')]], s.right ? [[s.right, s.g === 'failed' ? 'err' : s.g === 'run' ? 'work' : 'faint']] : []));
  }
  if (s.sel) out[0] = out[0].map(([t, c]) => [t, `${c}${sel}`]);
  for (const l of s.lines ?? []) {
    const [t, c] = Array.isArray(l) ? l : [l, s.g === 'think' ? 'think' : s.g === 'say' ? 'text' : 'dim'];
    const list = s.g === 'think' || s.g === 'say' || s.wrap ? wrap(t, cols - 2 - body) : [clip(t, cols - 2 - body)];
    for (const x of list) out.push(row(cols, [sp(body), [x, c]]));
  }
  if (s.fold) out.push(row(cols, [sp(body), ['▸ ', 'faint'], [s.fold, 'faint']], s.sel ? [['Enter Open', 'dim']] : []));
  if (s.gap !== false) out.push(blank(cols));
  return out;
}
const steps = (cols, list) => list.flatMap((s) => step(cols, s));
const head = (c, bot, meta) => (c >= 60 ? row(c, [['LIVE', 'b'], ['    ', ''], [bot, 'text'], ['    ' + meta, 'faint']], [['Esc', 'dim'], [' Back to chat', 'faint']]) : row(c, [['LIVE', 'b'], ['  ', ''], [bot, 'text']], c >= 36 ? [['Esc', 'dim'], [' Back', 'faint']] : []));
const foot = (c, keys, right) => row(c, [['LIVE', 'chip'], ['  ', ''], ...keys.flatMap(([k, t], i) => [[(i ? '   ' : ' ') + k, 'dim'], [' ' + t, 'faint']])], right ?? []);
const strip = (c, items) => row(c, items.flatMap(([g, n, on], i) => [[i ? '   ' : '', ''], on ? [` ${g[0]} ${n} `, 'rev'] : [g[0], g[1]], on ? ['', ''] : [' ' + n, 'dim']]));
const fit = (name, cols, rows, top, body, bottom) => {
  const room = rows - top.length - bottom.length; let b = body.slice(-Math.max(room, 0)); while (b.length < room) b = [...b, blank(cols)];
  return { name, cols, rows, lines: [...top, ...b, ...bottom] };
};
const F = {};
const BOT = 'checkout-builder';
const S = {
  think: { at: '12:41', g: 'think', head: 'Thinking, summary', lines: ['The address form has no error state yet. I will check how the lookup client reports a timeout before I change the form.'] },
  read: { at: '12:41', g: 'ok', verb: 'Read', title: 'src/checkout/address-form.tsx', right: '212 lines', gap: false },
  grep: { at: '12:41', g: 'ok', verb: 'Search', title: 'timedOut in src/lookup', right: '3 lines' },
  test: { at: '12:42', g: 'ok', verb: 'Run', title: 'npm test -- address-form', right: 'exit 0 · 8.2s', lines: ['31 tests passed'], fold: '46 more lines' },
  edit: { at: '12:43', g: 'ok', verb: 'Edit', title: 'src/checkout/address-form.tsx', right: '+3 -1', lines: [['  42 - if (!result) return null;', 'err'], ['  42 + if (result.timedOut) {', 'add'], ['  43 +   return <AddressRetry />;', 'add'], ['  44 + }', 'add']] },
  lint: { at: '12:44', g: 'failed', verb: 'Run', title: 'npm run lint', right: 'exit 1 · 4.0s', lines: [["error  'retries' is assigned but never used", 'err']], fold: '23 more lines' },
  build: { at: '12:45', g: 'run', verb: 'Run', title: 'npm run build', right: 'running 41s', gap: false },
};
// 1. narrow 40x24
const narrow = (c, r) => fit(`A run in progress, ${c} columns`, c, r, [head(c, BOT), rule(c)], steps(c, [
  { ...S.think, lines: [c < 36 ? 'The form has no error state yet. I will check the lookup client first.' : 'The address form has no error state yet. I will check how the lookup client reports a timeout.'] },
  { ...S.read, title: 'address-form.tsx' }, { ...S.test, right: '8.2s', lines: undefined, fold: undefined, gap: false },
  { ...S.edit, title: 'address-form.tsx', lines: [['- if (!result) return null;', 'err'], ['+ if (result.timedOut) {', 'add']], fold: '2 more lines' },
  { ...S.lint, right: 'exit 1' }, { ...S.build, right: '41s' }]), [rule(c), row(c, [['◐', 'work'], [' working 12m', 'work'], [' · 38 steps', 'faint']], c >= 40 ? [['newest', 'faint']] : []), foot(c, c >= 40 ? [['Enter', 'Open'], ['Esc', 'Back']] : [['Esc', 'Back']])]);
F.n40 = narrow(40, 24); F.n32 = narrow(32, 24);
// 2. medium 80x30
const bots80 = [[G.run, BOT, true], [G.run, 'docs-sweep'], [G.ask, 'release-notes']];
const status = (c, extra, right) => row(c, [['◐', 'work'], [' working 12m', 'work'], [' · 38 steps' + (extra ?? ''), 'faint']], right);
const keys80 = [['Up/Down', 'Pick'], ['Enter', 'Open'], ['Ctrl+F', 'Find'], ['Alt+J', 'Next bot']];
F.m80 = fit('A run in progress, 80 columns', 80, 32, [head(80, BOT, 'Claude Code · 12m'), rule(80), strip(80, bots80), blank(80)], steps(80, [S.think, S.read, S.grep, S.test, S.edit, S.lint, S.build]), [rule(80), status(80, '', [['following the newest', 'faint']]), foot(80, keys80)]);
// 3. wide 120x36 with the bots list
const PW = 36, RW = 120 - PW - 1;
const panelRows = [
  row(PW, [['BOTS', 'dim'], ['  7', 'faint']]), 'RULE',
  row(PW, [['WORKING', 'dim'], ['  3', 'faint']]),
  row(PW, [G.run, [' ' + BOT, 'b']], [['12m', 'faint']]).map(([t, c]) => [t, c + ' sel']), row(PW, [sp(3), ['Run npm run build', 'dim']]),
  row(PW, [G.run, [' docs-sweep', 'text']], [['4m', 'faint']]), row(PW, [sp(3), ['Edit docs/install.md', 'dim']]),
  row(PW, [G.run, [' api-reviewer', 'text']], [['31m', 'faint']]), row(PW, [sp(3), ['No new step for 2m', 'faint']]), blank(PW),
  row(PW, [['NEEDS YOU', 'dim'], ['  1', 'faint']]), row(PW, [G.ask, [' release-notes', 'text']], [['21m', 'faint']]), row(PW, [sp(3), ['Publish the v4.3.0 notes?', 'ask']]), blank(PW),
  row(PW, [['▸ SCHEDULED', 'dim'], ['  1', 'faint']]), blank(PW), row(PW, [['▸ DONE', 'dim'], ['  2', 'faint']]),
];
{
  const right = [head(RW, BOT, 'Claude Code · 12m'), 'RULE', ...steps(RW, [S.think,
    { at: '12:41', g: 'say', head: 'Says', lines: ['I found the cause. The form drops a timed out lookup without telling the guest. I will add a retry state and a test for it.'] },
    S.read, S.grep, { at: '12:42', g: 'ok', verb: 'Plan', title: '2 of 4 done', lines: [['✓ Read the lookup client', 'dim'], ['✓ Reproduce the empty form', 'dim'], ['◐ Add a retry state', 'text'], ['◌ Cover it with a test', 'faint']] },
    S.edit, S.lint, S.build])];
  const n = 31; const L = panelRows, R = right; const lines = [];
  for (let i = 0; i < n; i += 1) {
    if (L[i] === 'RULE') { lines.push([['─'.repeat(PW), 'rule'], ['┼', 'rule'], ['─'.repeat(RW), 'rule']]); continue; }
    lines.push([...(L[i] ?? blank(PW)), ['│', 'rule'], ...(R[i] ?? blank(RW))]);
  }
  F.w120 = { name: 'Three bots at work, 120 columns', cols: 120, rows: 36, lines: [row(120, [['BOTS', 'b'], ['    Alt+N', 'dim'], [' Next question', 'faint'], ['   1 needs you', 'ask']], [['Updated 1s ago', 'faint']]), rule(120), ...lines, rule(120), status(120, '', [['following the newest', 'faint']]), foot(120, [...keys80, ['Ctrl+T', 'Close']])] };
}
// 4. states
const C = 72;
const st = (name, body, bottomStatus, c = C, r = 14, bot = BOT, meta = 'Claude Code · 12m', keys = keys80) => fit(name, c, r, [head(c, bot, meta), rule(c)], body, [rule(c), bottomStatus, foot(c, keys)]);
F.failed = st('A failed step, opened', steps(C, [{ ...S.lint, sel: true, fold: undefined, lines: [['src/checkout/address-form.tsx', 'text'], ["  18:9   error  'retries' is assigned but never used", 'err'], ['  61:3   warn   Unexpected console statement', 'dim'], ['', ''], ['1 error, 1 warning', 'err']], gap: true }, S.build]), status(C, '', [['following the newest', 'faint']]));
F.diff = st('An edit, opened as a diff', steps(C, [{ ...S.edit, sel: true, right: '+3 -1', lines: [['@@ 40,5 → 40,7 @@', 'faint'], ['  40   const result = await lookup(postcode);', 'dim'], ['  41', 'dim'], ['  42 - if (!result) return null;', 'err'], ['  42 + if (result.timedOut) {', 'add'], ['  43 +   return <AddressRetry />;', 'add'], ['  44 + }', 'add'], ['  45   return <AddressFields value={result} />;', 'dim']], gap: false }]), status(C, '', [['following the newest', 'faint']]));
F.long = st('Long output, opened, with the middle cut', steps(C, [{ ...S.test, sel: true, fold: undefined, right: 'exit 0 · 8.2s', lines: [['✓ shows the fields for a known postcode', 'dim'], ['✓ keeps the typed house number', 'dim'], ['… 1,204 lines left out, 96 KB. The start and end stay …', 'faint'], ['✓ caps the retries at 3', 'dim'], ['31 tests passed', 'text']], gap: true }, { ...S.lint, fold: '23 more lines' }]), status(C, '', [['following the newest', 'faint']]), C, 16, BOT, 'Codex · 12m');
F.back = st('Scrolled back while the bot keeps working', steps(C, [S.think, S.read, { ...S.grep, sel: true }, { ...S.test, gap: false }]), row(C, [['◐', 'work'], [' working 12m', 'work'], [' · step 3 of 38', 'faint']], [['↓ 14 new steps', 'accent'], ['   End', 'dim'], [' Newest', 'faint']]));
F.find = st('Search', steps(C, [{ ...S.grep, title: 'timedOut in src/lookup', sel: true }, { ...S.edit, lines: [['  42 + if (result.timedOut) {', 'add']], fold: '3 more lines' }]), row(C, [['Find', 'dim'], ['  timedOut', 'text'], ['▏', 'accent']], [['1 of 5', 'text'], ['   n', 'dim'], [' Next', 'faint'], ['   N', 'dim'], [' Previous', 'faint']]), C, 12, BOT, 'Claude Code · 12m', [['Enter', 'Go'], ['Esc', 'Close find']]);
F.done = st('A finished run', steps(C, [{ ...S.lint, at: '12:44', fold: undefined, gap: false }, { at: '12:46', g: 'ok', verb: 'Run', title: 'npm run lint', right: 'exit 0 · 3.8s' }, { at: '12:50', g: 'say', head: 'Final answer', lines: ['The form now shows a retry state when the lookup times out. 32 tests pass.'], gap: false }]), row(C, [['✓', 'done'], [' done in 17m', 'text'], [' · 61 steps · 1 failed step · 88k tokens', 'faint']], [['end of run', 'faint']]), C, 14, BOT, 'Claude Code · 17m');
F.ask = st('A run that stopped to ask', steps(C, [{ ...S.lint, fold: undefined, gap: true }, { at: '12:52', g: 'stop', verb: 'Stop', title: 'the bot asked you something, so the run ended', right: '', gap: true }, { g: 'ask', head: 'checkout-builder asks: widen the scope or split it?', gap: false }]), row(C, [['?', 'ask'], [' waits for your answer', 'ask'], [' · 44 steps', 'faint']], [['Alt+N', 'dim'], [' Answer', 'faint']]), C, 14, BOT, 'Claude Code · 19m');
F.hidden = st('Thinking that is not shared', steps(C, [{ at: '12:33', g: 'think', head: 'This model does not share its thinking.', gap: true }, { ...S.read, title: '3 files: address-form.tsx, retry.tsx, retry.test.tsx', verb: 'Edit', right: '' }, { ...S.test, gap: false }]), row(C, [['◐', 'work'], [' working 12m', 'work'], [' · 38 steps', 'faint']], [['following the newest', 'faint']]), C, 12, BOT, 'Codex · 12m');
F.quiet = st('A runtime that reports a step only when it ends', steps(C, [{ ...S.edit, title: 'docs/install.md', right: '+9 -4', lines: undefined }, { at: '12:45', g: 'run', verb: 'Busy', title: 'no step reported for 1m 12s', lines: [['OpenCode reports a step only when it has finished.', 'faint']], gap: false }]), row(C, [['◐', 'work'], [' working 4m', 'work'], [' · 11 steps · 9k tokens', 'faint']], [['following the newest', 'faint']]), C, 10, 'docs-sweep', 'OpenCode · 4m');
F.old = st('A run from before this feature', [blank(C), row(C, [sp(7), ['No steps were kept for this run.', 'text']]), row(C, [sp(7), ['It ran before the live view existed. Its answer and', 'dim']]), row(C, [sp(7), ['outcome are in the run detail.', 'dim']])], row(C, [['✓', 'done'], [' done in 9m', 'text']], [['i', 'dim'], [' Run detail', 'faint']]), C, 10, 'archive', '21 Dec 09:14', [['Esc', 'Back']]);
// 5. the chat block, page area of an 80 column terminal and a 40 column one
const chat = (c) => { const i = c >= 50 ? 7 : 2, b = (l, r) => row(c, [sp(i), ...l], r); return [
  row(c, [['12:33  ', 'faint'], ['◐', 'work'], [' working 12m', 'work'], ...(c >= 50 ? [[' · 38 steps', 'faint']] : [])], [['Ctrl+T', 'dim'], [' Live', 'faint']]),
  ...(c >= 50 ? [b([['◦', 'faint'], [' I will check how the lookup client reports…', 'think']])] : []),
  b([['✓', 'done'], [' Edit  address-form.tsx', 'dim']], [['+3 -1', 'faint']]), b([['×', 'fail'], [' Run   npm run lint', 'dim']], [['exit 1', 'err']]), b([['◐', 'work'], [' Run   npm run build', 'text']], [['41s', 'work']])]; };
F.chat52 = { name: 'In the chat, 80 column terminal', cols: 52, rows: 0, lines: [row(52, [['12:33  ', 'faint'], ['You', 'dim']]), row(52, [sp(7), ['Fix the empty address form', 'text']]), blank(52), ...chat(52)] };
F.chat38 = { name: 'In the chat, 40 column terminal', cols: 38, rows: 0, lines: [row(38, [['12:33  ', 'faint'], ['You', 'dim']]), row(38, [sp(2), ['Fix the empty address form', 'text']]), blank(38), ...chat(38)] };
// ── check ──
const ALLOWED = new Set([...'?◐◌✓⊘×↻◇❯●─│·⎿→↑↓…◦▎○▸▾╌‹›┼▏']);
let bad = 0;
for (const [k, f] of Object.entries(F)) {
  f.lines.forEach((l, i) => { const t = l.map((x) => x[0]).join(''); if (W(t) !== f.cols) { bad += 1; console.log('WIDTH', k, i, W(t), f.cols, t); } for (const ch of t) if (ch.codePointAt(0) > 126 && !ALLOWED.has(ch)) { bad += 1; console.log('GLYPH', k, i, ch); } });
  if (f.rows && f.lines.length !== f.rows) { bad += 1; console.log('ROWS', k, f.lines.length, f.rows); } f.rows = f.lines.length;
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
for (const f of Object.values(F)) f.html = f.lines.map((l) => l.filter((x) => x[0]).map(([t, c]) => (c.trim() ? `<b class="${c.trim()}">${esc(t)}</b>` : esc(t))).join('')).join('\n');
writeFileSync('frames.json', JSON.stringify(F)); writeFileSync('frames.txt', Object.entries(F).map(([k, f]) => `== ${k} (${f.cols}x${f.rows}) ${f.name}\n${f.lines.map((l) => l.map((x) => x[0]).join('')).join('\n')}`).join('\n\n'));
console.log(`${Object.keys(F).length} frames, ${Object.values(F).reduce((a, f) => a + f.lines.length, 0)} rows, ${bad} problems`);
process.exit(bad ? 1 : 0);
