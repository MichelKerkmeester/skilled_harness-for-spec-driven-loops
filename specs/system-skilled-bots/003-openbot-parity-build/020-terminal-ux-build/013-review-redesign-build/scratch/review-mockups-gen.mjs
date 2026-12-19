import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/private/tmp/claude-501/s/381925393777/scratchpad/canvas';
const OUT = path.join(ROOT, 'project');
fs.mkdirSync(OUT, { recursive: true });

const ASTRA = {
  canvas: '#11151B', panel: '#171D25', raised: '#1D2631', sel: '#243B53', user: '#202D3B',
  ask: '#30271B', err: '#321F26', rule: '#3D4A5B', text: '#E8EDF4', secondary: '#B6C2D1',
  muted: '#91A1B5', focus: '#79B8FF', question: '#FFBE62', working: '#58D5E8', success: '#65D6A6',
  failure: '#FF818B', warning: '#F3D477', literal: '#A8DFB0',
};
const C = {
  canvas: '#1F1F1F', panel: '#1F1F1F', raised: '#1F1F1F', sel: '#2A2726', user: '#373737',
  ask: '#211E1D', err: '#221A1A', rule: '#3F3F46', text: '#F0F0F0', secondary: '#ACACAC',
  muted: '#8F8F8F', focus: '#F0F0F0', question: '#D77757', working: '#FACC15', success: '#10B981',
  failure: '#FF6568', warning: '#EAB308', literal: '#86EFAC',
};
const FG = { t: C.text, s: C.secondary, m: C.muted, f: C.text, q: C.question, w: C.working, ok: C.success, x: C.failure, warn: C.warning, lit: C.literal, r: C.rule, ink: C.canvas };
const BG = { panel: C.panel, raised: C.raised, sel: C.sel, user: C.user, ask: C.ask, err: C.err, focus: C.focus, q: '#3A2A24', white: '#F0F0F0' };

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Markup: {role}text{/} where role is "[!]fg[/bg]"; bare text is secondary ink.
function P(str) {
  const segs = [];
  const re = /\{([^}/][^}]*)\}(.*?)\{\/\}/g;
  let last = 0, m;
  while ((m = re.exec(str))) {
    if (m.index > last) segs.push({ fg: 's', text: str.slice(last, m.index) });
    let spec = m[1], bold = false;
    if (spec.startsWith('!')) { bold = true; spec = spec.slice(1); }
    const [fg, bg] = spec.split('/');
    segs.push({ fg, bg, bold, text: m[2] });
    last = re.lastIndex;
  }
  if (last < str.length) segs.push({ fg: 's', text: str.slice(last) });
  return segs;
}
const S = (x) => (typeof x === 'string' ? P(x) : x);
const len = (segs) => segs.reduce((n, s) => n + [...s.text].length, 0);
const warnings = [];
function pad(x, w, bg) {
  const segs = S(x), n = len(segs);
  if (n > w) warnings.push(`overflow ${n}>${w}: ${segs.map((s) => s.text).join('')}`);
  return n < w ? [...segs, { fg: 's', bg, text: ' '.repeat(w - n) }] : segs;
}
function fill(x, w, bg) { return pad(S(x).map((s) => ({ ...s, bg: s.bg ?? bg })), w, bg); }
function lr(a, b, w, bg) {
  const A = S(a), B = S(b), gap = w - len(A) - len(B);
  if (gap < 1) warnings.push(`lr overflow: ${A.map((s) => s.text).join('')}|${B.map((s) => s.text).join('')}`);
  return [...A, { fg: 's', bg, text: ' '.repeat(Math.max(1, gap)) }, ...B];
}
const cat = (...xs) => xs.flatMap(S);
const L = (segs, bg) => ({ segs: pad(segs, 98, bg), bg });

// Two-pane rows: a 30-column bots panel, a divider, a 67-column page.
const side = (x, bg = 'panel') => fill(x, 30, bg);
const row = (sideX, bodyX, opts = {}) => L(cat(side(sideX, opts.sideBg), [{ fg: 'r', bg: 'panel', text: '│' }], opts.bodyBg ? fill(bodyX, 67, opts.bodyBg) : pad(bodyX, 67)));
const ruleFull = (bg) => L([{ fg: 'r', text: '─'.repeat(98) }], bg);
const ruleSplit = () => L([{ fg: 'r', text: '─'.repeat(30) + '┼' + '─'.repeat(67) }]);
const botRow = (glyph, name, age, sel) => fill(lr(`${sel ? '{!t}❯{/}' : ' '} ${glyph} {${sel ? '!t' : 't'}}${name}{/}`, `{m}${age}{/}   `, 30), 30, sel ? 'sel' : 'panel');
const subRow = (txt, sel) => fill(`     {s}${txt}{/}`, 30, sel ? 'sel' : 'panel');
const header = () => L(lr(' {!t}BOTS{/}    {!f}Alt+N{/} {s}Next question{/}   {q}2 need you{/}', '{m}Updated 4s ago{/}     ', 98, 'panel'), 'panel');
const chip = (label, bg) => `{!t/${bg === 'q' ? 'q' : 'user'}} ${label} {/}`;
const cursor = '{t/user} {/}';

// Card helpers for the pinned decision.
const cardIn = 62;
const card = (inner) => cat(' ', [{ fg: 'q', bg: 'ask', text: '│' }], fill(inner, cardIn, 'ask'), [{ fg: 'q', bg: 'ask', text: '│' }], '  ');
const cardTop = () => cat(' ', [{ fg: 'q', bg: 'ask', text: '┌─ ' }, { fg: 'q', bg: 'ask', bold: true, text: 'DECISION' }, { fg: 'q', bg: 'ask', text: '  1 of 2 ' }], [{ fg: 'q', bg: 'ask', text: '─'.repeat(cardIn - 19) + '┐' }], '  ');
const cardBot = () => cat(' ', [{ fg: 'q', bg: 'ask', text: '└' + '─'.repeat(cardIn) + '┘' }], '  ');

const mock1 = [
  header(),
  ruleFull(),
  row(' {!s}BOTS{/}  {m}4{/}', ` {!ink/white} ✓ archive × {/}   {s}hello ×{/}   {s}digest ×{/}`),
  ruleSplit(),
  row(' {!q}NEEDS YOU{/}  {q}2{/}', lr(' {m}Schedule{/}   {s}Weekdays 09:00 UTC   Next Mon 09:00{/}', '{f}e{/} {s}Edit{/}  {f}p{/} {s}Pause{/} ', 67)),
  row(botRow('{q}?{/}', 'hello', '8m'), ''),
  row(subRow('Ship the release?'), lr(' {m}Today{/}', '{f}PgUp{/}  {m}43 earlier{/} ', 67)),
  row(botRow('{q}?{/}', 'digest', '3m'), ''),
  row(subRow('Which channel?'), ' {m}09:00{/}  {ok}✓{/} {t}Scheduled run finished in 12s{/}'),
  row('', '          {s}Archived 18 files. No files skipped.{/}'),
  row(' {!x}FAILED{/}  {x}1{/}', ''),
  row(botRow('{x}×{/}', 'nightly-report', '12m'), ' {m}09:14{/}  {!f}You{/}', { bodyBg: 'user' }),
  row(subRow('Upload timed out'), '        {t}How did queue latency compare last week?{/}', { bodyBg: 'user' }),
  row('', ''),
  row(' {!ok}DONE{/}  {ok}1{/}', ' {m}09:15{/}  {!t}archive{/}'),
  row(botRow('{ok}✓{/}', 'archive', '1h', true), '        {t}Shadow traffic was faster at all three percentiles.{/}'),
  row(subRow('18 files archived', true), ''),
  row('', '        {m}Percentile      Legacy      Queue v2{/}'),
  row('', '        {t}p50             120 ms         96 ms{/}'),
  row('', '        {t}p95             410 ms        350 ms{/}'),
  row('', '        {t}p99             980 ms        890 ms{/}'),
  row('', ''),
  row('', '        {t}Wait for the canary results before calling this a win.{/}'),
  row('', ''),
  row('', ' {r}' + '─'.repeat(65) + '{/} '),
  row('', ` {!f}WRITE{/}  {s}archive{/} {!t}❯{/} {t}Summarize the canary results when ready.{/}${cursor}`, { bodyBg: 'raised' }),
  ruleFull(),
  L(cat(chip('WRITE', 'focus'), '   {!f}Enter{/} {t}Send to archive{/}    {f}Ctrl+J{/} {s}New line{/}    {f}Esc{/} {s}Leave{/}    {f}Tab{/} {s}Bots{/}    {f}Alt+N{/} {s}Next question{/}'), 'panel'),
];

const mock2 = [
  header(),
  ruleFull(),
  row(' {!s}BOTS{/}  {m}4{/}', ` {s}archive ×{/}   {!ink/white} ? hello × {/}   {s}digest ×{/}`),
  ruleSplit(),
  row(' {!q}NEEDS YOU{/}  {q}2{/}', ' {m}Schedule{/}   {s}On demand{/}'),
  row(botRow('{q}?{/}', 'hello', '8m', true), ''),
  row(subRow('Ship the release?', true), ' {m}Today{/}'),
  row(botRow('{q}?{/}', 'digest', '3m'), ''),
  row(subRow('Which channel?'), ' {m}09:12{/}  {!f}You{/}', { bodyBg: 'user' }),
  row('', '        {t}What changed on main since yesterday?{/}', { bodyBg: 'user' }),
  row(' {!x}FAILED{/}  {x}1{/}', ''),
  row(botRow('{x}×{/}', 'nightly-report', '12m'), ' {m}09:13{/}  {!t}hello{/}'),
  row(subRow('Upload timed out'), '        {s}Three merges: lint fix, changelog and CI cache update.{/}'),
  row('', ''),
  row(' {!ok}DONE{/}  {ok}1{/}', cardTop()),
  row(botRow('{ok}✓{/}', 'archive', '1h'), card(lr(' {s}hello asks{/}', '{warn}Expires in 12m{/} ', cardIn, 'ask'))),
  row(subRow('18 files archived'), card(' {!t}Ship the release?{/}')),
  row('', card('')),
  row('', card(cat(' ', fill('{!t}❯{/} {!t}1{/}  {!t}Approve once{/}', 60, 'sel'), ' '))),
  row('', card('   {m}2{/}  {t}Deny{/}')),
  row('', card('   {m}3{/}  {t}Type an answer{/}')),
  row('', card('')),
  row('', card(' {!q}REVIEW{/}   {t}Approve once for{/} {!t}hello{/}{t}. Nothing sent yet.{/}')),
  row('', card(' {!f}Enter{/}    {t}Send approval once{/}            {f}Esc{/}    {s}Change answer{/}')),
  row('', cardBot()),
  row('', ' {m}Draft saved for hello. Close the question to resume writing.{/}'),
  ruleFull(),
  L(cat(chip('REVIEW', 'q'), '   {!f}Enter{/} {t}Send approval once{/}    {f}Esc{/} {s}Change answer{/}    {f}Tab{/} {s}Back to bots{/}'), 'panel'),
];

const mock3 = [
  header(),
  ruleFull(),
  row(' {!s}BOTS{/}  {m}4{/}   {m}/{/}   {!f}SELECT{/}', ` {s}archive ×{/}   {s}hello ×{/}   {s}digest ×{/}`),
  ruleSplit(),
  row(' {!q}NEEDS YOU{/}  {q}2{/}', lr(' {!f}PREVIEW{/}   {!t}nightly-report{/}', '{f}Enter{/} {s}Open tab{/} ', 67)),
  row(botRow('{q}?{/}', 'hello', '8m'), ''),
  row(subRow('Ship the release?'), ' {x}×{/} {!x}Upload timed out{/}', { bodyBg: 'err' }),
  row(botRow('{q}?{/}', 'digest', '3m'), '   {t}Last run failed 12m ago. No retry in progress.{/}', { bodyBg: 'err' }),
  row(subRow('Which channel?'), ''),
  row('', ' {m}Schedule{/}   {s}Daily 02:00 UTC{/}'),
  row(' {!x}FAILED{/}  {x}1{/}', ' {m}Next run{/}   {s}Tomorrow 02:00 UTC{/}'),
  row(botRow('{x}×{/}', 'nightly-report', '12m', true), ''),
  row(subRow('Upload timed out', true), ' {!s}Last run{/}'),
  row('', '   {m}02:00{/}   {ok}✓{/} {t}Started on schedule{/}'),
  row(' {!ok}DONE{/}  {ok}1{/}', '   {m}02:01{/}   {ok}✓{/} {t}Generated report{/}'),
  row(botRow('{ok}✓{/}', 'archive', '1h'), '   {m}02:02{/}   {x}×{/} {x}Upload timed out after 60s{/}'),
  row(subRow('18 files archived'), ''),
  row('', ' {!s}Delivery{/}'),
  row('', '   {t}Report generated.{/} {warn}Delivery not confirmed.{/}'),
  row('', ''),
  row('', ' {!f}a{/}   {t}Ask nightly-report what went wrong{/}'),
  row('', '     {m}Opens a draft with the run ID and failure reason.{/}'),
  row('', ''),
  row('', ' {!f}Enter{/}   {t}Open timeline and run details{/}'),
  ruleFull(),
  L(cat(chip('BOTS', 'focus'), '   {f}Up/Down{/} {s}Move{/}    {!f}Enter{/} {t}Open{/}    {f}a{/} {s}Draft question{/}    {f}Alt+N{/} {s}Next question{/}    {f}?{/} {s}Help{/}'), 'panel'),
];

const E = (x) => L(S(x), 'err');
const mock4 = [
  L(lr(' {!t}RUN DETAIL{/}    {s}hello{/}    {m}/{/}    {s}24 Nov 21:50{/}', '{f}Esc{/} {s}Back to hello{/} ', 98, 'panel'), 'panel'),
  ruleFull(),
  E(''),
  E(' {x}×{/} {!x}FAILED{/}    {!t}Git rejected the push{/}'),
  E('   {s}The remote branch changed while this run was working.{/}'),
  E(''),
  E('   {m}Local changes kept{/}     {t}2 files changed, 14 insertions{/}'),
  E('   {m}Delivery sent{/}          {ok}Telegram / ops / message 4411{/}'),
  E(''),
  ruleFull(),
  L(' {!s}WHAT HAPPENED{/}'),
  L('   {ok}✓{/}  {t}Started on schedule{/}'),
  L('   {ok}✓{/}  {t}Sent message 4411 to ops{/}'),
  L('   {x}×{/}  {x}Push rejected: remote branch moved{/}'),
  L('   {ok}✓{/}  {t}Kept the working tree for inspection{/}'),
  L(''),
  L(' {!s}WHERE TO LOOK{/}'),
  L('   {m}Tree{/}       {lit}/trees/hello-aa11bb22{/}'),
  L('   {m}Branch{/}     {lit}bots/hello-aa11bb22{/}'),
  L('   {m}Reason{/}     {t}executor-failed (git){/}'),
  L(''),
  L(' {!s}RUN RECORD{/}'),
  L('   {m}ID{/}         {s}20261124T205000Z-aa11bb22{/}'),
  L('   {m}Duration{/}   {s}4.2 min{/}       {m}Cost{/}   {s}$0.0123{/}       {m}Since approval{/}   {s}2 of 3 runs done{/}'),
  L(''),
  ruleFull(),
  L(cat(chip('RUN', 'focus'), '   {f}a{/} {s}Draft a question about this run{/}    {f}Up/Down{/} {s}Scroll{/}    {!f}Esc{/} {t}Back to hello{/}'), 'panel'),
];

// Rendering.
const LH = 20;
function termHtml(lines, title) {
  const rows = lines.map((ln) => {
    const spans = ln.segs.map((s) => {
      const st = [`color: ${FG[s.fg] ?? C.secondary}`];
      if (s.bg) st.push(`background: ${BG[s.bg]}`);
      if (s.bold) st.push('font-weight: 700');
      return `<span style="${st.join('; ')}">${esc(s.text)}</span>`;
    }).join('');
    return `<div style="height: ${LH}px; white-space: pre${ln.bg ? `; background: ${BG[ln.bg]}` : ''}">${spans}</div>`;
  }).join('\n');
  return `<div style="width: 840px; flex-shrink: 0; border: 1px solid ${C.rule}; border-radius: 10px; overflow: hidden; background: ${C.canvas}">
<div style="height: 30px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; background: #0C0F14; border-bottom: 1px solid ${C.rule}; font-family: 'JetBrains Mono', monospace; font-size: 12px; color: ${C.muted}"><span>${esc(title)}</span><span>100 × ${lines.length + 2}</span></div>
<div style="padding: 14px 0 14px 21px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 13.5px; line-height: ${LH}px; letter-spacing: 0">
${rows}
</div>
</div>`;
}

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=JetBrains+Mono:wght@400;700&amp;family=Space+Grotesk:wght@500;600;700&amp;display=swap" rel="stylesheet">`;

function page(title, w, h, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${FONTS}
<style>
body{margin:0}
a{color:${C.focus}}a:hover{color:#A9D1FF}
</style>
</helmet>
<div style="width: ${w}px; height: ${h}px; box-sizing: border-box; padding: 56px; background: ${C.canvas}; color: ${C.text}; font-family: Inter, system-ui, sans-serif; display: flex; flex-direction: column; gap: 28px; overflow: hidden">
${body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
}

const H = (kicker, title, sub) => `<div style="display: flex; flex-direction: column; gap: 10px">
<div style="font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.08em; color: ${C.focus}">${esc(kicker)}</div>
<h1 style="margin: 0; font-family: 'Space Grotesk', Inter, sans-serif; font-size: 40px; line-height: 46px; font-weight: 600; color: ${C.text}">${esc(title)}</h1>
${sub ? `<p style="margin: 0; max-width: 1100px; font-size: 17px; line-height: 27px; color: ${C.secondary}">${sub}</p>` : ''}
</div>`;

const label = (t) => `<div style="font-family: 'JetBrains Mono', monospace; font-size: 12px; letter-spacing: 0.08em; color: ${C.muted}">${esc(t)}</div>`;
const sw = (hex, name, size = 14) => `<div style="display: flex; align-items: center; gap: 10px"><span style="width: ${size}px; height: ${size}px; border-radius: 3px; background: ${hex}; border: 1px solid ${C.rule}; flex-shrink: 0"></span><span style="font-size: 14px; line-height: 20px; color: ${C.secondary}">${name}</span></div>`;

function mockBoard(n, title, intent, keyItems, notesTitle, notes, lines, termTitle) {
  const notesHtml = notes.map((t, i) => `<div style="display: flex; gap: 12px"><span style="font-family: 'JetBrains Mono', monospace; font-size: 13px; line-height: 21px; color: ${C.focus}; flex-shrink: 0">${i + 1}</span><span style="font-size: 14px; line-height: 21px; color: ${C.secondary}">${t}</span></div>`).join('\n');
  const body = `${H(`MOCKUP ${n} OF 4`, title, intent)}
<div style="display: flex; gap: 40px; align-items: flex-start">
${termHtml(lines, termTitle)}
<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 28px">
<div style="display: flex; flex-direction: column; gap: 12px">${label('COLOUR KEY')}
${keyItems.map(([h, t]) => sw(h, t)).join('\n')}
</div>
<div style="display: flex; flex-direction: column; gap: 14px">${label(notesTitle)}
${notesHtml}
</div>
</div>
</div>`;
  return body;
}

const files = {};
const BW = 1360, MH = 1060;

files['Mock1-Main-screen.dc.html'] = page('Main screen mockup', BW, MH, mockBoard(1, 'Main screen: conversation first',
  'Keep the operator writing while outstanding questions, the open bot and recent history stay visible. The header always offers the fastest route to waiting work.',
  [[C.focus, 'Focus, mode label, primary keys, You'], [C.question, 'Needs you: glyph, heading, waiting count'], [C.failure, 'Failed: glyph and heading'], [C.success, 'Done: glyph and heading'], [C.sel, 'Selected bot and active tab surface'], [C.user, 'Operator message band'], [C.raised, 'Composer surface'], [C.panel, 'Header, bots panel and footer']],
  'WHAT CHANGED',
  ['The header names the waiting count and <b style="color:#E8EDF4">Alt+N Next question</b> on every screen, so a question is never more than one key away.',
    'Status lives in the group heading and glyph. Each bot gets a stable two-line row whose second line carries the question or failure reason.',
    'The timeline fills the pane with earlier turns before padding, and <b style="color:#E8EDF4">PgUp 43 earlier</b> appears only when rows are really hidden.',
    'The footer starts with a mode chip and shows five keys, the primary one first and brightest.'],
  mock1, 'bots ui · archive'));

files['Mock2-Pinned-question.dc.html'] = page('Pinned question mockup', BW, MH, mockBoard(2, 'Pinned question: explicit decision and review',
  'Sending a message and approving an action can no longer share a key. The card takes the keyboard, the composer steps aside and the draft is kept.',
  [[C.ask, 'Decision card surface'], [C.question, 'Card border, DECISION, REVIEW'], [C.sel, 'Selected answer'], [C.focus, 'Answer marker and Enter / Esc'], [C.warning, 'Expiry, only when it is close'], [C.muted, 'Saved-draft notice']],
  'ANSWER FLOW',
  ['<b style="color:#E8EDF4">Choose.</b> The card opens with no answer selected, so Enter alone never picks approval.',
    '<b style="color:#E8EDF4">Select.</b> 1, 2, 3 or the arrow keys pick an answer, and a pick enters review.',
    '<b style="color:#E8EDF4">Review.</b> The card names the exact answer, the bot and the scope. Enter commits only that reviewed answer.',
    '<b style="color:#E8EDF4">Send.</b> The action line turns to <span style="color:#58D5E8">Sending approval to hello…</span> and repeated keys are ignored.',
    '<b style="color:#E8EDF4">Receipt.</b> <span style="color:#65D6A6">+ Approved once for hello</span>, the draft comes back and Alt+N offers the next question.'],
  mock2, 'bots ui · hello'));

files['Mock3-Bots-panel.dc.html'] = page('Bots panel mockup', BW, MH, mockBoard(3, 'Bots panel: triage and preview',
  'Scan requests and failures, see what a bot needs, and decide whether to open it without disturbing the open tabs.',
  [[C.focus, 'SELECT mode, focus marker, keys'], [C.sel, 'Selected two-line row'], [C.err, 'Failure summary surface'], [C.failure, 'Failed heading, glyph and reason'], [C.success, 'Done heading and finished steps'], [C.warning, 'Unconfirmed delivery']],
  'RESPONSIVE PANEL',
  ['<b style="color:#E8EDF4">120 columns and up:</b> a 34 to 40 column panel with full question previews.',
    '<b style="color:#E8EDF4">90 to 119:</b> the 30 column panel drawn here.',
    '<b style="color:#E8EDF4">60 to 89:</b> a 24 column compact panel. Status words go and ages shorten before questions are cut.',
    '<b style="color:#E8EDF4">Below 60:</b> switch between a full-width list and a full-width bot page, with a one-line return hint and the waiting count.'],
  mock3, 'bots ui · panel focused'));

files['Mock4-Run-detail.dc.html'] = page('Run detail mockup', BW, MH, mockBoard(4, 'Run detail: diagnosis before metadata',
  'Answer what failed, what was delivered and what can be recovered before any identifier or execution statistic.',
  [[C.err, 'Outcome block surface'], [C.failure, 'FAILED and the failed step'], [C.success, 'Finished steps, confirmed delivery'], [C.literal, 'Paths and branch names'], [C.muted, 'Field labels and run metadata'], [C.focus, 'Primary keys']],
  'ORDER OF THE SHEET',
  ['<b style="color:#E8EDF4">Outcome.</b> One line saying what failed, one line saying why.',
    '<b style="color:#E8EDF4">Consequences.</b> What was kept and what was already sent.',
    '<b style="color:#E8EDF4">What happened.</b> The steps in order, the failed one in red.',
    '<b style="color:#E8EDF4">Where to look.</b> Tree, branch and reason for recovery.',
    '<b style="color:#E8EDF4">Run record.</b> The ID, duration and cost come last.'],
  mock4, 'bots ui · run detail'));

// Main: verdict and findings.
const findings = [
  [1, 'High', 'Approval and composition compete for Enter', 'The armed card says Enter sends the approval while the composer beneath says Enter to type. The first Enter arms Approve once and the second commits it.', 'Give the card exclusive focus, swap the composer for a draft-kept notice, require an explicit pick and show a review state before sending.', 'state/overlay.rs default_row · 118-card-armed', 'code',
    'Checked: the first Enter arming Approve once is a deliberate two-press safety in default_row. The redesign trades that speed for an explicit pick.'],
  [2, 'High', 'Keyboard focus is weaker than tab selection', 'The active tab gets strong reverse video, focused and unfocused pane rules share one grey, and focus, overlay and prompt markers all use the same glyph.', 'Use one persistent focus colour, a labelled footer mode and a distinct selected-row surface. The strongest highlight goes to whatever takes keys.', 'style/sheet.rs roles · 05-activity-rows', 'code', 'Checked: pane_rule and pane_rule_focus are the same role in sheet.rs.'],
  [3, 'High', 'Failed reads look like empty conversations', 'The page says “No messages yet. The last read failed.” while the real diagnostic sits apart, above the composer.', 'Show a dedicated failure state: Could not load digest, what came back instead, r Retry and d Details. Keep the draft and block sending until the destination checks out.', 'components/empty_state.rs · 122-bot-page-digest', 'code', 'Checked: CHAT_ERROR_NOTE carries that exact copy.'],
  [4, 'High', 'The bots panel spends columns repeating status', 'Needs-you rows repeat glyph and subtitle, so at 80 columns the question shrinks to “Ship …”. Row height changes as selection moves.', 'Stable two-line rows. Status goes in the group heading and glyph, the whole second line carries the question or failure reason, ages right-aligned.', '05-activity-rows · 120-stacked-list', 'astra'],
  [5, 'Med', 'The start screen favours instructions over work', 'The captured start opens a finished bot while two questions and a failure wait elsewhere. Alt+N, which reaches the oldest question, is not shown.', 'Show Alt+N Next question whenever questions exist, and replace generic welcome copy with a last-run summary and context actions.', '05-activity-rows · terminal-screen.md', 'astra'],
  [6, 'Med', 'Timeline space goes unused', 'The markdown capture reports 43 hidden lines above the exchange while much of the pane is blank, because the renderer pads above its window.', 'Fill the height with earlier turns before padding. Keep the earlier-content marker only for rows that are really hidden.', 'screens/bot_page.rs · 105-chat-fixture', 'astra'],
  [7, 'Med', 'Diagnostic sheets lack hierarchy', 'Health sits under welcome content, settings is a long run of equal labels, and run detail leads with a machine ID.', 'Give sheets the full page height and lead with outcome, then consequences, recovery and metadata in aligned fields.', '114-health-page · 128-run-detail-sheet', 'astra'],
  [8, 'Med', 'The footer reads like a keyboard manual', 'The armed card footer lists ten shortcut groups and the digest page nine, keys and words in neighbouring greys.', 'Start with the mode, give the primary action the most weight, show three to five keys and move the rest behind ? Help.', 'style/sheet.rs footer_key · 118-card-armed', 'astra'],
  [9, 'Low', 'Status colours do not match urgency', 'Questions use muted terracotta, work bright yellow and failures two reds. A yellow “expires in 26642d” outshines the approval itself.', 'Amber for questions, cyan for work, coral for failures, green for success. Colour deadlines only near expiry and show distant ones as dates.', 'style/sheet.rs inks · 118-card-armed', 'code', 'Checked: the current hexes match sheet.rs exactly.'],
];
const sevColor = { High: C.failure, Med: C.question, Low: C.working };
const cardsHtml = findings.map(([n, sev, title, prob, fix, ev, src, check]) => `<div style="display: flex; flex-direction: column; gap: 12px; padding: 24px; background: ${C.panel}; border: 1px solid #263140; border-radius: 12px; box-sizing: border-box">
<div style="display: flex; align-items: center; justify-content: space-between">
<span style="font-family: 'JetBrains Mono', monospace; font-size: 13px; color: ${C.muted}">0${n}</span>
<span style="font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; color: ${sevColor[sev]}; border: 1px solid ${sevColor[sev]}; border-radius: 999px; padding: 2px 10px">${sev.toUpperCase()}</span>
</div>
<h2 style="margin: 0; font-family: 'Space Grotesk', Inter, sans-serif; font-size: 20px; line-height: 26px; font-weight: 600; color: ${C.text}">${esc(title)}</h2>
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${C.secondary}">${esc(prob)}</p>
<div style="display: flex; flex-direction: column; gap: 6px">${label('REDESIGN')}
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${C.text}">${esc(fix)}</p></div>
${check ? `<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${C.success}">${esc(check)}</p>` : `<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${C.muted}">Astra's reading of the captures, not rechecked in code.</p>`}
<div style="margin-top: auto; font-family: 'JetBrains Mono', monospace; font-size: 12px; line-height: 18px; color: ${C.muted}">${esc(ev)}</div>
</div>`).join('\n');

const pillar = (k, t, d) => `<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; padding: 18px 20px; border-top: 2px solid ${k}"><div style="font-family: 'Space Grotesk', Inter, sans-serif; font-size: 18px; font-weight: 600; color: ${C.text}">${t}</div><div style="font-size: 14px; line-height: 21px; color: ${C.secondary}">${d}</div></div>`;

files['Main.dc.html'] = page('Bots terminal redesign', BW, 2000, `${H('SKILLED BOTS · TERMINAL SCREEN REVIEW', 'Bots terminal redesign',
  'The grouped bots panel, open tabs and bottom-anchored conversation are a sound base for running many agents from the keyboard. The weakness is priority: an approval, a failed read and an ordinary chat all compete for the same attention. Keep the single screen and redesign it around three states the operator can read at a glance.')}
<div style="display: flex; gap: 20px">
${pillar(C.question, 'What needs attention', 'Waiting questions and failures lead the panel and the header, with one key to reach them.')}
${pillar(C.focus, 'What I am looking at', 'One focus colour marks whatever takes keys, separate from which tab is open.')}
${pillar(C.success, 'What my next key does', 'A mode chip and a short footer name the primary action before anything else.')}
</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px">
${cardsHtml}
</div>
<div style="font-size: 13px; line-height: 19px; color: ${C.muted}">Review by Astra 6.3 (openai/gpt-6.3-astra, medium) over the bots-tui source and its captures. Green notes mark claims rechecked against the code.</div>`);

// Palette board.
const current = [['#F0F0F0', 'Primary text, inline code, keywords'], ['#ACACAC', 'Secondary text, headings, footer keys'], ['#8F8F8F', 'Faint meta, times, scheduled, stopped'], ['#4493F8', 'Accent, links, prompt rules'], ['#EAB308', 'Stale data'], ['#FF6568', 'Errors, failed text'], ['#D77757', 'Needs-you glyphs and labels'], ['#FACC15', 'Working state and progress'], ['#10B981', 'Completed runs'], ['#EF4444', 'Failed-run glyph'], ['#86EFAC', 'Code literals'], ['#81B88B', 'Added code'], ['#3F3F46', 'Rules and dividers'], ['#373737', 'Operator-message band'], ['#211E1D', 'Inline-code fill'], ['#2A2726', 'Selected-row band']];
const proposedRaw = [['canvas', ASTRA.canvas, 'Conversation background'], ['panel', ASTRA.panel, 'Bots panel, footer, chrome'], ['raised', ASTRA.raised, 'Cards, sheets, composer'], ['selected', ASTRA.sel, 'Selected bot, tab, option'], ['user_band', ASTRA.user, 'Operator messages'], ['ask_surface', ASTRA.ask, 'Pinned question and review'], ['error_surface', ASTRA.err, 'Failed reads and summaries'], ['rule', ASTRA.rule, 'Structural dividers'], ['text', ASTRA.text, 'Primary content'], ['secondary', ASTRA.secondary, 'Labels, inactive tabs'], ['muted', ASTRA.muted, 'Ages, timestamps, meta'], ['focus', ASTRA.focus, 'Keyboard focus, primary keys'], ['question', ASTRA.question, 'Needs you, review, decisions'], ['working', ASTRA.working, 'Running jobs and retries'], ['success', ASTRA.success, 'Completed runs, delivery'], ['failure', ASTRA.failure, 'Failed runs and errors'], ['warning', ASTRA.warning, 'Stale data, near expiry'], ['literal', ASTRA.literal, 'Literals and additions']];
const proposed = proposedRaw;
const palRow = (hex, name, role) => `<div style="display: flex; align-items: center; gap: 14px; height: 40px"><span style="width: 36px; height: 36px; border-radius: 6px; background: ${hex}; border: 1px solid #2C3644; flex-shrink: 0"></span><div style="display: flex; flex-direction: column; min-width: 0"><span style="font-family: 'JetBrains Mono', monospace; font-size: 13px; line-height: 18px; color: ${C.text}; white-space: nowrap">${name}</span><span style="font-size: 13px; line-height: 18px; color: ${C.secondary}; white-space: nowrap">${esc(role)}</span></div></div>`;
const rules = [[C.text, 'Bold white means control', 'The element that takes keys gets bold white and the ❯ marker, never a colour of its own.'], [C.question, 'Orange means a human decision', 'Claude orange stays reserved for questions and their review state.'], [C.working, 'Yellow means the machine is working', 'Deadlines lose yellow until they are close, so work and urgency stop colliding.'], [C.failure, 'Red means a failed outcome', 'The glyph and its explanation share one ink.'], [C.secondary, 'Colour reinforces text', 'Glyphs, state labels, bold selection and ASCII fallbacks stay.']];
files['Palette.dc.html'] = page('Palette', BW, 1160, `${H('PALETTE', 'Claude Code dark stays', 'The mockups keep the current sheet: an unfilled near-black page, three greys, Claude orange for what needs you and bold white for keys. Astra proposed a graphite and blue palette, kept here only as an alternative.')}
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px">
<div style="display: flex; flex-direction: column; gap: 4px">${label('IN USE · style/sheet.rs')}<div style="height: 8px"></div>
${current.map(([h, r]) => palRow(h, h, r)).join('\n')}
</div>
<div style="display: flex; flex-direction: column; gap: 4px">${label('ASTRA ALTERNATIVE · NOT USED')}<div style="height: 8px"></div>
${proposed.map(([n, h, r]) => palRow(h, `${n} · ${h}`, r)).join('\n')}
</div>
<div style="display: flex; flex-direction: column; gap: 20px">${label('APPLICATION RULES')}
${rules.map(([k, t, d]) => `<div style="display: flex; flex-direction: column; gap: 6px; padding: 16px 18px; background: ${C.panel}; border-radius: 10px; border-top: 2px solid ${k}"><div style="font-family: 'Space Grotesk', Inter, sans-serif; font-size: 17px; font-weight: 600; color: ${C.text}">${t}</div><div style="font-size: 14px; line-height: 21px; color: ${C.secondary}">${d}</div></div>`).join('\n')}
</div>
</div>`);

// Before and after board.
const ba = [
  ['Approval and composer offer competing Enter actions.', 'Exclusive decision mode with explicit pick, review and receipt.', 'L'],
  ['Focus uses neutral rules while the active tab dominates.', 'Blue focus treatment, selected-row surface and a persistent mode label.', 'M'],
  ['Failed reads share the empty-conversation copy.', 'Dedicated failure state with destination check, retry and details.', 'M'],
  ['Repeated status labels eat the question previews.', 'Stable two-line rows, compact ages, content-first previews.', 'M'],
  ['Generic welcome copy sits beside outstanding work.', 'Last-run summary and a visible next-question action.', 'S'],
  ['Hidden history coexists with unused space.', 'Backfill earlier turns before padding the timeline.', 'M'],
  ['Diagnostics sit under the page and lead with metadata.', 'Full-height sheets, outcome first, then recovery actions.', 'L'],
  ['Long shortcut lists of equal weight.', 'Mode-aware footer with three to five ranked actions and ? Help.', 'M'],
  ['Muted questions and a loud distant expiry.', 'Semantic palette and urgency-aware deadline formatting.', 'S'],
];
const effColor = { S: C.success, M: C.question, L: C.failure };
const cell = (t, c, extra = '') => `<div style="font-size: 15px; line-height: 22px; color: ${c}; ${extra}">${esc(t)}</div>`;
files['Before-after.dc.html'] = page('Before and after', BW, 1080, `${H('BEFORE AND AFTER', 'Nine changes, ranked by finding', 'S, M and L are Astra\'s effort estimates for the bots-tui crate. The two L items change interaction, the rest are rendering and copy.')}
<div style="display: flex; flex-direction: column; border: 1px solid #263140; border-radius: 12px; overflow: hidden">
<div style="display: grid; grid-template-columns: 60px minmax(0, 1fr) minmax(0, 1fr) 90px; gap: 24px; padding: 14px 24px; background: ${C.panel}">${label('#')}${label('CURRENT')}${label('PROPOSED')}${label('EFFORT')}</div>
${ba.map(([cur, pro, eff], i) => `<div style="display: grid; grid-template-columns: 60px minmax(0, 1fr) minmax(0, 1fr) 90px; gap: 24px; padding: 16px 24px; border-top: 1px solid #222B37; align-items: start">${cell(`0${i + 1}`, C.muted, "font-family: 'JetBrains Mono', monospace")}${cell(cur, C.secondary)}${cell(pro, C.text)}<div><span style="font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; color: ${effColor[eff]}; border: 1px solid ${effColor[eff]}; border-radius: 6px; padding: 2px 10px">${eff}</span></div></div>`).join('\n')}
</div>`);

// Index.
const boards = {
  'Main.dc.html': { x: 0, y: 0, w: BW, h: 2000, title: 'Review and findings' },
  'Palette.dc.html': { x: 1440, y: 0, w: BW, h: 1160, title: 'Palette' },
  'Before-after.dc.html': { x: 2880, y: 0, w: BW, h: 1080, title: 'Before and after' },
  'Mock1-Main-screen.dc.html': { x: 0, y: 2400, w: BW, h: MH, title: 'Mockup 1 · Main screen' },
  'Mock2-Pinned-question.dc.html': { x: 1440, y: 2400, w: BW, h: MH, title: 'Mockup 2 · Pinned question' },
  'Mock3-Bots-panel.dc.html': { x: 2880, y: 2400, w: BW, h: MH, title: 'Mockup 3 · Bots panel' },
  'Mock4-Run-detail.dc.html': { x: 4320, y: 2400, w: BW, h: MH, title: 'Mockup 4 · Run detail' },
};
const index = {
  v: 3, createdOnFiles: { v: 1, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') }, title: 'Bots terminal redesign',
  launch: { view: 'canvas' }, pages: [], boards, order: Object.keys(boards),
  notes: { mockups: { x: 0, y: 2140, text: 'Redesign mockups · 100-column terminal grid', kind: 'title1', maxW: 5680 } },
  designSystems: [],
};
fs.writeFileSync(path.join(OUT, 'canvas.json'), JSON.stringify(index, null, 2));
for (const [f, html] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), html);
console.log(Object.keys(files).join('\n'));
console.log('rows', mock1.length, mock2.length, mock3.length, mock4.length);
console.log(warnings.length ? warnings.join('\n') : 'no overflow');

// Review page in the review-board format: mockups and findings, each pickable.
const shot = (lines) => `<div class="shot"><div class="term">${lines.map((ln) => `<div${ln.bg ? ` style="background:${BG[ln.bg]}"` : ''}>${ln.segs.map((s) => {
  const st = [`color:${FG[s.fg] ?? C.secondary}`];
  if (s.bg) st.push(`background:${BG[s.bg]}`);
  if (s.bold) st.push('font-weight:700');
  return `<span style="${st.join(';')}">${esc(s.text)}</span>`;
}).join('')}</div>`).join('')}</div></div>`;
const pick = (id, title) => `<div class="pick" data-id="${id}">${['build', 'maybe', 'skip'].map((c) => `<button data-c="${c}" aria-pressed="false">${c[0].toUpperCase() + c.slice(1)}</button>`).join('')}</div><textarea id="n-${id}" placeholder="Note for this item" aria-label="Note for ${esc(title)}"></textarea>`;
const ul = (xs) => `<ul>${xs.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const mocks = [
  ['m1', 'Main screen: conversation first', mock1, 'Keep the operator writing while waiting questions, the open bot and recent history stay visible.',
    ['The header always shows the waiting count and Alt+N Next question.', 'Status moves into the group heading and glyph. Each bot gets a stable two-line row with the question on line two.', 'The timeline fills the pane with earlier turns before padding; "43 earlier" shows only when rows are really hidden.', 'The footer opens with a mode chip and shows five keys, the primary one first.'], 'Answers findings 2, 4, 5, 6 and 8'],
  ['m2', 'Pinned question: explicit decision and review', mock2, 'Sending a message and approving an action no longer share a key.',
    ['The card opens with no answer selected, so Enter alone never picks approval.', '1, 2, 3 or the arrows pick an answer, and a pick enters review.', 'Review names the answer, the bot and the scope. Enter commits only that.', 'While sending, repeated keys are ignored. The receipt restores the draft and offers Alt+N.', 'Trade-off: today the first Enter arms Approve once on purpose (two-press safety in overlay.rs). This swaps speed for an explicit pick.'], 'Answers findings 1, 8 and 9'],
  ['m3', 'Bots panel: triage and preview', mock3, 'Scan requests and failures and preview a bot without disturbing the open tabs.',
    ['A SELECT mode label and the ❯ marker show the panel holds the keys.', 'The preview leads with the failure, then schedule, last run, delivery and actions.', 'Responsive: 34 to 40 columns at 120+, 30 at 90 to 119, a 24-column compact panel at 60 to 89, list and page switching below 60.'], 'Answers findings 2, 3 and 4'],
  ['m4', 'Run detail: diagnosis before metadata', mock4, 'Say what failed, what was delivered and what can be recovered before any ID.',
    ['Outcome first: what failed and why, on a faint red band.', 'Then consequences: what was kept, what was already sent.', 'Then the steps in order, where to look, and the run record last.'], 'Answers finding 7'],
];
const caps = { m1: ['05-activity-rows.png', 'Today: the start screen opens a finished bot with generic key help, while two questions and a failure wait in the panel.'], m2: ['118-card-armed.png', 'Today: the armed card and the composer both offer Enter, and a distant expiry is the loudest thing on screen.'], m3: ['120-stacked-list.png', 'Today at 80 columns: repeated "Needs you" labels squeeze the questions to "Ship …" and "Which…".'], m4: ['128-run-detail-sheet.png', 'Today: the run detail sheet leads with the machine ID and spreads the failure across blocks.'] };
const compare = (id, lines) => `<div class="cmp"><div class="lbl">Current <span>${esc(caps[id][1])}</span></div><div class="shot"><img src="shots/${caps[id][0]}" alt="Current bots screen: ${esc(caps[id][0])}" loading="lazy"></div><div class="lbl">Proposed <span>The redesign, drawn on a 100-column grid in the same palette and glyphs.</span></div>${shot(lines)}</div>`;
const mockSections = mocks.map(([id, title, lines, intent, notes, answers]) => `<article class="card wide" data-id="${id}">${compare(id, lines)}<div class="meta"><h4>${esc(title)}</h4><small>${esc(intent)} ${esc(answers)}.</small><div class="why"><div><h3>Design rationale</h3>${ul(notes.map(esc))}</div></div>${pick(id, title)}</div></article>`).join('\n');
const findingCards = findings.map(([n, sev, title, prob, fix, ev, src, check]) => `<article class="card" data-id="f${n}"><div class="meta"><div class="sev ${sev.toLowerCase()}">${sev} · finding ${n}</div><h4>${esc(title)}</h4><p>${esc(prob)}</p><p><b>Redesign.</b> ${esc(fix)}</p><small class="${check ? 'ok' : ''}">${esc(check || "Astra's reading of the captures, not rechecked in code.")}</small><small class="ev">${esc(ev)}</small>${pick(`f${n}`, title)}</div></article>`).join('\n');

const reviewHtml = `<title>Bots terminal review</title>
<meta name="claude:search" content="A review board of redesign mockups and audit findings for the Skilled Bots terminal screen. Each terminal mockup is drawn in a dark terminal style beside its rationale, and each finding is a card. The reader marks every item Build, Maybe or Skip with a short note, like a design critique gallery or proposal picker.">
<meta name="claude:viewport-fit-sides" content="cover">
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&amp;family=JetBrains+Mono:wght@400;700&amp;display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--bg:light-dark(#e9eaec,#141517);--card:light-dark(#fff,#1c1d20);--ink:light-dark(#141517,#ececee);--mute:light-dark(#5b5e66,#9a9ca3);--line:light-dark(#d4d6da,#2c2e33);--acc:#ff4f00;--ok:#1f9d55;--may:#c98a00}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{background:var(--bg);color:var(--ink);font:16px/1.55 Geist,system-ui,sans-serif;overflow-x:clip;margin:0}
.band{padding-block:clamp(24px,4vw,56px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px));max-width:1340px;margin:0 auto}
h1{font-size:clamp(32px,5vw,48px);line-height:1.05;margin:0 0 12px;font-weight:600}
h2{font-size:26px;margin:0 0 6px;font-weight:600}
.lead{color:var(--mute);max-width:70ch;margin:0}
.tally{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}
.pill{border:1px solid var(--line);border-radius:999px;padding:6px 14px;font-size:14px;background:var(--card)}
.pill b{font-weight:600}
.nav{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-top:20px}
.nav a{flex:none;color:var(--ink);text-decoration:none;font-size:14px;border:1px solid var(--line);border-radius:8px;padding:6px 10px;background:var(--card)}
.nav a:focus-visible,button:focus-visible,textarea:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
section.group{border-top:1px solid var(--line);padding-top:32px;margin-top:32px}
.kind{font-size:13px;color:var(--acc);font-weight:600}
.why{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px}
.why div{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.why h3{font-size:15px;margin:0 0 8px;font-weight:600}
.why ul{margin:0;padding-left:18px;color:var(--mute);font-size:14.5px}
.why li{margin-bottom:6px}
.boards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr));gap:20px;margin-top:20px}
.boards.mocks{grid-template-columns:minmax(0,1fr)}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.card.build{border-color:var(--ok)}.card.maybe{border-color:var(--may)}.card.skip{opacity:.6}
.shot{background:#0b0b0c;overflow-x:auto;padding:20px}
.cmp{background:#0b0b0c}
.lbl{padding:14px 20px 0;color:#f0f0f0;font-weight:600;font-size:15px}
.lbl span{display:block;color:#9a9ca3;font-weight:400;font-size:14px}
.shot img{display:block;width:100%;max-width:980px;height:auto;margin:0 auto;border:1px solid #3f3f46;border-radius:8px}
.term{width:max-content;margin:0 auto;background:#1F1F1F;border:1px solid #3f3f46;border-radius:8px;padding:12px 16px;font:13px/19px 'JetBrains Mono',ui-monospace,monospace;white-space:pre}
.term div{min-height:19px}
.meta{padding:14px 16px;display:flex;flex-direction:column;gap:10px;flex:1}
.meta h4{margin:0;font-size:17px;font-weight:600}
.meta p{margin:0;font-size:14.5px;color:var(--mute)}
.meta p b{color:var(--ink);font-weight:600}
.meta small{color:var(--mute);font-size:13px}
.meta small.ok{color:var(--ok)}
.meta small.ev{font-family:'JetBrains Mono',monospace;font-size:13px}
.sev{font-size:13px;font-weight:600}.sev.high{color:#d4380d}.sev.med{color:var(--may)}.sev.low{color:var(--mute)}
.pick{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto}
.pick button{font:inherit;font-size:14px;min-height:44px;padding:0 16px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer}
.pick button[aria-pressed=true][data-c=build]{background:var(--ok);border-color:var(--ok);color:#fff}
.pick button[aria-pressed=true][data-c=maybe]{background:var(--may);border-color:var(--may);color:#fff}
.pick button[aria-pressed=true][data-c=skip]{background:var(--mute);border-color:var(--mute);color:var(--bg)}
textarea{font:inherit;font-size:16px;width:100%;min-height:44px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);padding:8px 10px;resize:vertical}
.status{font-size:13px;color:var(--mute)}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>

<div class="band">
  <h1>Bots terminal review</h1>
  <p class="lead">GPT-6.3 Astra's review of the Skilled Bots terminal screen, with four redesign mockups drawn in the current Claude Code dark look. Mark each mockup and finding Build, Maybe or Skip, and add a note. Your picks save to this page and Claude reads them back to plan the build.</p>
  <div class="tally" id="tally"></div>
  <p class="status" id="st">Picks save automatically once you are signed in.</p>
  <nav class="nav"><a href="#mockups">Mockups · 4</a><a href="#findings">Findings · 9</a></nav>

  <section class="group" id="mockups">
    <div class="kind">Redesign</div>
    <h2>Mockups</h2>
    <p class="lead">Each mockup puts a capture of today's screen above the proposed redesign. The redesign keeps the current palette and glyphs: dark unfilled page, three greys, Claude orange ? for what needs you, red × for a failure, bold white keys. Scroll a proposed grid sideways on a narrow screen.</p>
    <div class="boards mocks">
${mockSections}
    </div>
  </section>

  <section class="group" id="findings">
    <div class="kind">Audit</div>
    <h2>Findings</h2>
    <p class="lead">Ranked by severity. Green notes mark the claims Claude rechecked against the bots-tui source.</p>
    <div class="boards">
${findingCards}
    </div>
  </section>
</div>

<script>
{
const ids=[...document.querySelectorAll('.card[data-id]')].map(c=>c.dataset.id);
const picks={};let db=null;
const st=document.getElementById('st');
function tally(){const n={build:0,maybe:0,skip:0};for(const id of ids){const c=picks[id]?.choice;if(n[c]!=null)n[c]++}
document.getElementById('tally').innerHTML='<span class="pill"><b>'+ids.length+'</b> items</span><span class="pill"><b>'+n.build+'</b> build</span><span class="pill"><b>'+n.maybe+'</b> maybe</span><span class="pill"><b>'+n.skip+'</b> skip</span><span class="pill"><b>'+(ids.length-n.build-n.maybe-n.skip)+'</b> open</span>'}
function paint(id){const card=document.querySelector('.card[data-id="'+CSS.escape(id)+'"]');if(!card)return;const p=picks[id]||{};
card.className='card'+(card.classList.contains('wide')?' wide':'')+(p.choice?' '+p.choice:'');
for(const b of card.querySelectorAll('.pick button'))b.setAttribute('aria-pressed',String(b.dataset.c===p.choice));
const t=card.querySelector('textarea');if(document.activeElement!==t)t.value=p.note||''}
async function save(id){if(!db){st.textContent='Picks cannot be saved in this view.';return}
 try{await db.doc('picks/'+id).set({item:id,choice:picks[id]?.choice||'',note:picks[id]?.note||''});st.textContent='Saved.'}catch(e){st.textContent='Could not save: '+(e?.message||'error')}}
document.addEventListener('click',e=>{const b=e.target.closest('.pick button');if(!b)return;const id=b.closest('.card').dataset.id;const p=picks[id]||(picks[id]={});p.choice=p.choice===b.dataset.c?'':b.dataset.c;paint(id);tally();save(id)});
const timers={};
document.addEventListener('input',e=>{if(e.target.tagName!=='TEXTAREA')return;const id=e.target.closest('.card').dataset.id;(picks[id]||(picks[id]={})).note=e.target.value;clearTimeout(timers[id]);timers[id]=setTimeout(()=>save(id),700)});
tally();
(async()=>{db=await window.claude?.use?.('db');if(!db){st.textContent='Viewing only. Picks need a signed-in view.';return}
 const t=setTimeout(()=>{st.textContent='Saved picks are slow to load.'},10000);
 db.collection('picks').onSnapshot(s=>{clearTimeout(t);for(const d of s.docs){const v=d.data();if(!v.item)continue;picks[v.item]={choice:v.choice,note:v.note};paint(v.item)}tally();st.textContent='Picks save automatically.'},()=>{clearTimeout(t);st.textContent='Could not load saved picks.'})})();
}
</script>
`;
fs.mkdirSync('/private/tmp/claude-501/s/381925393777/scratchpad/review', { recursive: true });
fs.writeFileSync('/private/tmp/claude-501/s/381925393777/scratchpad/review/bots-terminal-review.html', reviewHtml);
console.log('review written', reviewHtml.length);
