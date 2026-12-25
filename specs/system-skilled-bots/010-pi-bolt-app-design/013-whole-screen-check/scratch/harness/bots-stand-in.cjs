// A stand-in for the bots CLI: invented data in the shapes of the crate's own fixtures.
const a = process.argv.slice(2), S = process.env.SCENE || 'rest', verb = a[0], BOT = 'shop-helper';
const now = Number(process.env.SCENE_NOW) || Date.now(), iso = (s) => new Date(now - s * 1000).toISOString(), RUN = '20261223T200000Z-5a6b7c8d', OLD = '20261223T190000Z-1a2b3c4d', RUN2 = '20261223T210000Z-9f8e7d6c';
// A scene is busy while its run still works, and asks while an open item of the shown bot waits.
// A parked run stopped at a question and gave no answer yet, failed or not.
const busy = ['work', 'edit', 'command', 'think', 'queued'].includes(S), asks = ['ask', 'askmany', 'approve', 'masked', 'long'].includes(S);
const parked = busy || asks || S === 'expired' || S === 'failed';
const out = (v) => process.stdout.write(JSON.stringify(v));
const last = (id, when, reason, cls = null) => ({ runId: id, dispatchedAt: iso(when), exitReason: reason, exitClass: cls, needsYouItemId: null, delivery: [], branch: null, worktreePath: null });
// The last run a status row names. A bot with no run yet names none, and a failed run names its class.
const lastRunOf = (id, r, w) => {
  if (id === BOT && S === 'empty') return null;
  if (id === BOT && S === 'failed') return last(RUN, w, 'error', 'environment');
  if (id === BOT && S === 'expired') return last(RUN, w, 'awaiting-decision');
  return last(id === BOT ? RUN : OLD, w, r);
};
const bots = [[BOT, busy ? null : 'completed', 60], ['release-notes', 'completed', 5400], ['price-watch', 'completed', 9000]];
const status = () => ({ version: 1, indexPath: '/x', builtAt: null, updatedAt: iso(1), stale: false, staleIdentities: [], duplicateRoots: [], notes: [],
  rows: bots.map(([id, r, w]) => ({ kind: 'bot', identity: 'storefront', botId: id, state: 'ok', flags: ['ok'], path: '/x', pathState: 'present', previousPath: null, installed: false, labels: [], launchd: [], reinstall: [], fix: null, heldBy: null, lastRun: lastRunOf(id, r, w) })) });
const step = { work: ['command', 'grep -rn applyDiscounts src', 1], queued: ['command', 'grep -rn applyDiscounts src', 1], edit: ['command', './scripts/test.sh', 1], command: ['command', './scripts/test.sh 3', 8], think: ['thinking', 'Thinking', 4] }[S];
const activity = () => ({ version: 1, groups: busy ? [{ id: 'working', title: 'Working', rows: [{ botId: BOT, identity: 'storefront', state: 'working', at: iso(20), actor: 'you', runId: RUN, schedule: null, progress: { step: { kind: step[0], title: step[1], since: iso(step[2]), running: true } } }] }] : [] });
const approve = { asks: 'approval', asked: 'Delete the old build folders?', question: 'Delete the old build folders?\nArguments: {"command":"rm -r dist/2025-*"}', args: { command: 'rm -r dist/2025-*' }, actionKind: 'delete', masked: false, commandKinds: ['delete'], kindShown: 'delete', where: { kind: 'copy', path: '~/storefront', branch: 'main' }, standing: { offer: true, kind: 'delete', covers: 'action', target: null, maxHours: 24 } };
// A masked action carries the mark the runtime leaves where it took a stored secret out, so the
// card draws <secret hidden> and opens no yes.
const maskedApprove = { ...approve, masked: true, question: 'Delete the old build folders?\nArguments: {"command":"rm -r dist/2025-* --token=[redacted: SHOP_TOKEN]"}', args: { command: 'rm -r dist/2025-* --token=[redacted: SHOP_TOKEN]' } };
const ask = { asks: 'answer', asked: 'How should two codes on one cart combine?', question: 'How should two codes on one cart combine?', options: ['Best code wins', 'Add them up', 'Refuse the second'], yesNo: false, masked: false, args: null, where: { kind: 'copy', path: '~/storefront', branch: 'main' }, standing: { offer: false, because: 'not-shown' } };
// Six options, two of them longer than seventy cells, so the wrapping of a long option shows.
const longAsk = { asks: 'answer', asked: 'How should two codes on one cart combine when both take percent off?', question: 'How should two codes on one cart combine when both take percent off?', options: ['Best code wins', 'Add them up', 'Refuse the second code and keep the first one, then tell the customer which code was dropped and why the total changed', 'Ask the customer', 'Combine both codes into one percentage off, capped at the price of the most expensive item in the cart so the total never goes below zero', 'Refuse the second'], yesNo: false, masked: false, args: null, where: { kind: 'copy', path: '~/storefront', branch: 'main' }, standing: { offer: false, because: 'not-shown' } };
const base = () => ({ id: RUN, botId: BOT, kind: null, state: 'open', at: iso(20), createdAt: iso(20), expiresAt: iso(-86000), options: null, answer: null });
// The item of the shown bot. An expired one was asked by the newest run and its wait ran out five
// seconds ago, so its line stands under that run at the end of the page.
// An answer sent in this scene is kept beside the scene's clock, so the next read lists the
// question as answered and no longer as waiting, as the real runtime does.
const fs = require('fs'), SENT = `${process.env.TMPDIR || '/tmp'}/answered-${now}.json`;
const sent = () => { try { return JSON.parse(fs.readFileSync(SENT, 'utf8')); } catch { return null; } };
// A standing yes leaves a permission behind that the grants list then names, live until it ends.
// The answer itself names no grant: that field is for an answer an older permission gave.
const GRANT = 'grant-20261225T010000Z-5d21';
const grants = () => { const given = asks ? sent() : null; return given && given.scope === 'always' ? [{ grantId: GRANT, itemId: asked().id, botId: BOT, kind: 'delete', covers: 'action', action: approve.args.command, question: approve.asked, grantedBy: 'you', grantedAt: given.answeredAt, expiresAt: iso(-3600) }] : []; };
const item = () => { const given = asks ? sent() : null; return given ? { ...asked(), state: 'answered', answer: given } : asked(); };
const asked = () => S === 'masked' ? { ...base(), ...maskedApprove }
  : S === 'long' ? { ...base(), ...longAsk }
  : S === 'expired' ? { ...base(), state: 'expired', at: iso(20), createdAt: iso(20), expiresAt: iso(5), ...approve }
  : { ...base(), ...(S === 'approve' ? approve : ask) };
// An item of another bot, waiting while the shown bot's page is on screen.
const otherItem = () => ({ id: RUN2, botId: 'release-notes', kind: null, state: 'open', at: iso(15), createdAt: iso(15), expiresAt: iso(-86000), options: ['#releases', '#general'], answer: null, asks: 'answer', asked: 'Which channel should the notes go to?', question: 'Which channel should the notes go to?', yesNo: false, masked: false, args: null, where: { kind: 'copy', path: '~/storefront', branch: 'main' }, standing: { offer: false, because: 'not-shown' } });
const inbox = () => ({ version: 1, items: (asks && !sent()) || S === 'expired' ? [item()] : S === 'attention' ? [otherItem()] : [] });
const Q1 = 'The cart total is wrong when a code is entered twice. Find out why and fix it.';
const DONE = 'A code now counts once, even when it is entered twice.\n\n- **Changed:** `src/cart/discount.ts` keeps a set of the codes it has used.\n- **Checked:** all 66 tests pass.\n\nThe checkout still calculates the total two times. That is slow, not wrong, so I left it alone.';
const human = { work: Q1, edit: Q1, command: 'Run the whole suite again.', think: 'Look at the receipt mail.', ask: 'Ask me how two codes should combine.', approve: 'Clean up the build output.', masked: 'Clean up the build output.', expired: 'Clean up the build output.', long: 'Check how the codes combine before you change anything.', rest: Q1, slash: Q1 }[S] || Q1;
const msg = (id, role, text, when, run) => ({ schemaVersion: 1, id, conversationId: BOT, botId: BOT, role, text, at: iso(when), runId: run, by: role === 'bot' ? 'bot' : 'you' });
const older = human === Q1 ? [] : [msg('m1', 'human', Q1, 900, null), msg('m2', 'bot', DONE, 780, OLD)];
// A scene with no conversation yet has no messages at all.
const msgs = () => S === 'empty' ? [] : [...older, msg('m3', 'human', human, 30, null), ...(!parked ? [msg('m4', 'bot', DONE, 8, RUN)] : [])];
const runE = (id, when, state, d, reason = null) => ({ kind: 'run', at: iso(when), runId: id, state, trigger: 'chat', durationMs: d, actor: 'you', reason, detail: null, progress: null });
// The state word of the shown bot's run entry. A parked run that expired stopped at its question.
const runState = () => busy ? 'working' : asks ? 'needs_you' : S === 'expired' ? 'stopped' : S === 'failed' ? 'failed' : 'done';
const WHO = a[a.length - 1];
const show = () => { if (WHO !== BOT) return { version: 1, botId: WHO, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false, entries: [] }; const e = S === 'empty' ? [] : [{ kind: 'schedule', summary: null, nextFireAt: null }]; for (const m of msgs()) { const { conversationId, schemaVersion, botId, ...r } = m; e.push({ kind: 'message', ...r }); if (m.role === 'human' && !(asks && m.id === 'm3')) e.push(m.id === 'm1' ? runE(OLD, 899, 'done', 118000) : runE(RUN, 29, runState(), busy || asks ? undefined : 21000, S === 'expired' ? 'awaiting-decision' : null)); }
  if (asks || S === 'expired') e.push({ kind: 'item', itemKind: null, grants: null, ...item(), kind: 'item' }); return { version: 1, botId: BOT, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false, entries: e }; };
const board = () => ({ version: 1, identity: 'storefront', rows: bots.map(([id, r, w]) => ({ id, group: id === BOT ? (S === 'empty' ? 'idle' : busy ? 'working' : asks ? 'needs_you' : S === 'failed' ? 'failed' : 'done') : (S === 'attention' && id === 'release-notes' ? 'needs_you' : 'done'), openItems: (id === BOT && (asks || S === 'expired') ? (S === 'expired' ? 0 : 1) : 0) + (S === 'attention' && id === 'release-notes' ? 1 : 0), schedule: null, nextFireAt: null, lastRun: S === 'empty' && id === BOT ? null : { runId: id === BOT ? RUN : OLD, at: iso(w), state: id === BOT && busy ? 'working' : id === BOT && S === 'failed' ? 'failed' : id === BOT && S === 'expired' ? 'stopped' : 'done', reason: id === BOT && S === 'failed' ? 'error' : id === BOT && S === 'expired' ? 'awaiting-decision' : null } })) });
const PATCH = '@@ -3,11 +3,13 @@\n /** Applies every active discount to the cart total. */\n export function applyDiscounts(cart: Cart, discounts: Discount[]): number {\n   let total = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);\n+  const seen = new Set<string>();\n   for (const discount of discounts) {\n-    if (discount.active) {\n+    if (discount.active && !seen.has(discount.code)) {\n+      seen.add(discount.code);\n       total = total - total * discount.rate;\n     }\n   }';
// The longest shapes the stand-in holds: a thought of sixty lines, an output of two hundred
// lines and a patch of eighty changed lines.
const THOUGHT60 = Array.from({ length: 60 }, (_, i) => `Thought line ${i + 1}: the discount walk still counts every code in the list, so the same code takes percent off twice.`).join('\n');
const OUT200 = Array.from({ length: 200 }, (_, i) => ` ✓ tests/cart-${(i % 12) + 1}.test.ts (${12 + (i % 5)} tests) ${30 + (i % 7)}ms`).join('\n');
const PATCH80 = '@@ -1,40 +1,40 @@\n' + Array.from({ length: 40 }, (_, i) => `-  const total${i + 1} = oldTotal(${i + 1});`).join('\n') + '\n' + Array.from({ length: 40 }, (_, i) => `+  const total${i + 1} = newTotal(${i + 1});`).join('\n');
const T = '> storefront@2.4.0 test\n> vitest run\n\n ✓ tests/cart.test.ts (12 tests) 38ms\n ✓ tests/discount.test.ts (9 tests) 21ms';
const LINT = 'src/cart/discount.ts\n  18:9  error  \'retries\' is assigned but never used';
function steps() { const r = []; const add = (s, o) => r.push({ v: 1, seq: r.length + 1, at: iso(s), ...o });
  if (S === 'empty') return r;
  add(29, { type: 'run', runId: RUN, runtime: 'cli-pi', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } }); add(29, { type: 'task', text: human });
  const tool = (s, id, kind, title, o) => add(s, { type: 'tool', id, kind, title, state: 'ok', ...o });
  if (S === 'command') { add(10, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: 'The change touches every price, so the whole suite has to run.' }); tool(8, 'c', 'command', './scripts/test.sh 3', { state: 'running', output: T }); return r; }
  if (S === 'think') { add(4, { type: 'thinking', id: 't1', form: 'full', state: 'running', text: 'The receipt prints the discount after the tax line. For a gross price that is the wrong way round, because the tax is part of the price the customer sees. I need to know which of the two the shop shows before I move the line. The settings file names the price type, so' }); return r; }
  if (S === 'long') { add(27, { type: 'thinking', id: 't1', form: 'full', ms: 4000, text: THOUGHT60 }); tool(25, 'c1', 'command', './scripts/test.sh', { exit: 0, ms: 5000, output: OUT200 }); tool(15, 'e', 'edit', 'src/cart/discount.ts', { files: [{ path: 'src/cart/discount.ts', change: 'update', patch: PATCH80 }] }); add(12, { type: 'say', id: 's1', text: 'The change is in. One question stays before I finish.' }); add(8, { type: 'end', outcome: 'awaiting-decision' }); return r; }
  if (S === 'group') { add(27, { type: 'thinking', id: 't1', form: 'full', ms: 900, text: 'Four lookups first, then the suite, so the answer rests on what the code really does.' }); tool(25, 'r1', 'read', 'src/cart/discount.ts', { output: 'x\n'.repeat(18) }); tool(24, 'r2', 'read', 'src/cart/checkout.ts', { output: 'x\n'.repeat(8) }); tool(23, 'g1', 'search', 'applyDiscounts', { exit: 0, ms: 60, output: 'src/cart/checkout.ts:1:import { applyDiscounts } from "./discount";' }); tool(22, 'g2', 'search', 'seen.has', { exit: 0, ms: 40, output: 'src/cart/discount.ts:9:  if (seen.has(discount.code))' }); tool(20, 'f1', 'command', './scripts/test.sh', { state: 'failed', exit: 1, ms: 1500, output: T + '\n\n ✗ tests/discount.test.ts (9 tests)\n   × counts one code once' }); add(18, { type: 'say', id: 's1', text: DONE }); add(8, { type: 'end', outcome: 'completed' }); return r; }
  add(27, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: 'The total is wrong only when the same code is entered twice. I should look at how the discounts are applied before I touch the checkout.' });
  tool(25, 'r1', 'read', 'src/cart/discount.ts', { output: 'x\n'.repeat(18) }); tool(24, 'r2', 'read', 'src/cart/checkout.ts', { output: 'x\n'.repeat(8) });
  if (S === 'work' || S === 'queued') { tool(1, 'g', 'command', 'grep -rn applyDiscounts src', { state: 'running' }); return r; }
  tool(23, 'g', 'command', 'grep -rn applyDiscounts src', { exit: 0, ms: 90, output: 'src/cart/checkout.ts:1:import { applyDiscounts } from "./discount";\nsrc/cart/checkout.ts:5:  const total = applyDiscounts(cart, discounts);\nsrc/cart/discount.ts:4:export function applyDiscounts(' });
  add(20, { type: 'thinking', id: 't2', form: 'full', ms: 900, text: 'applyDiscounts walks the whole list and never asks whether a code was already used.' });
  add(18, { type: 'say', id: 's1', text: 'The loop applies every entry in the list, so the same code counts twice. I will count each code once.' });
  tool(15, 'e', 'edit', 'src/cart/discount.ts', { files: [{ path: 'src/cart/discount.ts', change: 'update', patch: PATCH }] });
  if (S === 'edit') { tool(1, 'c', 'command', './scripts/test.sh', { state: 'running' }); return r; }
  if (S === 'failed') { tool(12, 'f1', 'command', 'npm run lint', { state: 'failed', exit: 1, ms: 4000, output: LINT }); add(8, { type: 'end', outcome: 'failed', reason: 'error' }); return r; }
  tool(12, 'c', 'command', './scripts/test.sh', { exit: 0, ms: 1920, output: T + '\n\n Test Files  6 passed (6)\n      Tests  66 passed (66)' }); add(8, { type: 'end', outcome: 'completed' }); return r; }
// The records of the older finished turn, for the read of one finished run's steps.
function oldSteps() { const r = []; const add = (s, o) => r.push({ v: 1, seq: r.length + 1, at: iso(s), ...o });
  add(899, { type: 'run', runId: OLD, runtime: 'cli-pi', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } }); add(899, { type: 'task', text: Q1 });
  add(890, { type: 'thinking', id: 'ot1', form: 'full', ms: 700, text: 'The total is wrong only when a code is entered twice. I will read how the discounts are applied.' });
  add(885, { type: 'tool', id: 'or1', kind: 'read', title: 'src/cart/discount.ts', state: 'ok', output: 'x\n'.repeat(6) });
  add(782, { type: 'say', id: 'os1', text: DONE }); add(781, { type: 'end', outcome: 'completed' }); return r; }
// The runs this scene holds, each with its records and whether it still works. A follow names
// one run; a run the scene does not hold is no run at all.
const sceneRuns = () => {
  if (S === 'empty' || WHO !== BOT) return {};
  const runs = { [RUN]: { records: steps(), working: busy } };
  if (older.length > 0) runs[OLD] = { records: oldSteps(), working: false };
  return runs;
};
const answer = { status, activity, inbox, routines: () => ({ version: 1, routines: [] }), list: board };
const w = a.indexOf('--with');
if (verb === 'inbox' && w > 0) { const parts = {}; for (const n of ['inbox', ...a[w + 1].split(',')]) parts[n] = { code: 0, stdout: JSON.stringify(answer[n]()), stderr: '' }; out({ version: 1, parts }); }
else if (verb === 'show' && a.includes('--follow')) {
  // One run's steps, from the start or from the record after --after. A finished run prints its
  // records and exits at its last one; a run still working keeps the follow open.
  const ri = a.indexOf('--run'), named = ri > 0 ? a[ri + 1] : null;
  const ai = a.indexOf('--after'), from = ai > 0 ? Number(a[ai + 1]) : 0;
  const run = sceneRuns()[named || RUN];
  if (!run) { process.stderr.write('bots: no-runs\n'); process.exit(4); }
  for (const s of run.records) if (s.seq > from) process.stdout.write(JSON.stringify(s) + '\n');
  if (run.working) setInterval(() => {}, 1000);
}
else if (verb === 'show') out(show());
// The list names the bot it was asked for, and only the shown bot holds a conversation; a list
// that named another bot would fail the read it answers.
else if (verb === 'chat' && a.includes('--list')) out({ version: 1, botId: WHO, alias: null, conversations: WHO === BOT && S !== 'empty' ? [{ conversationId: BOT, lastMessageAt: iso(30), title: 'Cart total', titleSource: 'auto' }] : [] });
else if (verb === 'chat' && a.includes('--message')) {
  // A send reads its draft from stdin. While the queued scene is on, the line is held open for
  // twenty seconds, so a send stays out and a second line queues behind it.
  try { require('fs').readFileSync(0, 'utf8'); } catch {}
  if (S === 'queued') Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20000);
  process.exit(0);
}
else if (verb === 'chat') out({ version: 1, conversationId: WHO, messages: WHO === BOT ? msgs() : [] });
else if (verb === 'grants') out({ version: 1, grants: grants() });
else if (verb === 'runs') { if (S === 'empty') { process.stderr.write('bots: no-runs\n'); process.exit(4); } const f = JSON.parse(require('fs').readFileSync('/Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build/.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/payloads/run-show.json', 'utf8')); f.run.runId = WHO; f.run.botId = BOT; f.run.change = { state: 'read' }; out(f); }
else if (verb === 'answer') {
  const end = a.indexOf('--'), scope = a.indexOf('--scope');
  if (a.includes('--take-back')) { fs.rmSync(SENT, { force: true }); out({ version: 1, result: 'reopened' }); }
  else { fs.writeFileSync(SENT, JSON.stringify({ text: a[end + 2], answeredAt: new Date().toISOString(), by: 'you', scope: scope > 0 ? a[scope + 1] : 'once', grantId: null, surface: 'terminal' })); process.stdout.write('bots: done\n'); }
}
else if (answer[verb]) out(answer[verb]());
else process.stdout.write('bots: done\n');
