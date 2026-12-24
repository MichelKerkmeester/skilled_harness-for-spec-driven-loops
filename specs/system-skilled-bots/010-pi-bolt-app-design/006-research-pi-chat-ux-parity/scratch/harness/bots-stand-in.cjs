// A stand-in for the bots CLI: invented data in the shapes of the crate's own fixtures.
const a = process.argv.slice(2), S = process.env.SCENE || 'rest', verb = a[0], BOT = 'shop-helper';
const now = Date.now(), iso = (s) => new Date(now - s * 1000).toISOString(), RUN = '20261223T200000Z-5a6b7c8d', OLD = '20261223T190000Z-1a2b3c4d';
const busy = ['work', 'edit', 'command', 'think'].includes(S), asks = ['ask', 'askmany', 'approve'].includes(S);
const out = (v) => process.stdout.write(JSON.stringify(v));
const last = (id, when, reason) => ({ runId: id, dispatchedAt: iso(when), exitReason: reason, exitClass: null, needsYouItemId: null, delivery: [], branch: null, worktreePath: null });
const bots = [[BOT, busy ? null : 'completed', 60], ['release-notes', 'completed', 5400], ['price-watch', 'completed', 9000]];
const status = () => ({ version: 1, indexPath: '/x', builtAt: null, updatedAt: iso(1), stale: false, staleIdentities: [], duplicateRoots: [], notes: [],
  rows: bots.map(([id, r, w]) => ({ kind: 'bot', identity: 'storefront', botId: id, state: 'ok', flags: ['ok'], path: '/x', pathState: 'present', previousPath: null, installed: false, labels: [], launchd: [], reinstall: [], fix: null, heldBy: null, lastRun: last(id === BOT ? RUN : OLD, w, r) })) });
const step = { work: ['command', 'grep -rn applyDiscounts src', 1], edit: ['command', './scripts/test.sh', 1], command: ['command', './scripts/test.sh 3', 8], think: ['thinking', 'Thinking', 4] }[S];
const activity = () => ({ version: 1, groups: busy ? [{ id: 'working', title: 'Working', rows: [{ botId: BOT, identity: 'storefront', state: 'working', at: iso(20), actor: 'you', runId: RUN, schedule: null, progress: { step: { kind: step[0], title: step[1], since: iso(step[2]), running: true } } }] }] : [] });
const approve = { asks: 'approval', asked: 'Delete the old build folders?', question: 'Delete the old build folders?\nArguments: {"command":"rm -r dist/2025-*"}', args: { command: 'rm -r dist/2025-*' }, actionKind: 'delete', masked: false, commandKinds: ['delete'], kindShown: 'delete', where: { kind: 'copy', path: '~/storefront', branch: 'main' }, standing: { offer: true, kind: 'delete', covers: 'action', target: null, maxHours: 24 } };
const ask = { asks: 'answer', asked: 'How should two codes on one cart combine?', question: 'How should two codes on one cart combine?', options: ['Best code wins', 'Add them up', 'Refuse the second'], yesNo: false, masked: false, args: null, where: { kind: 'copy', path: '~/storefront', branch: 'main' }, standing: { offer: false, because: 'not-shown' } };
const item = () => ({ id: RUN, botId: BOT, kind: null, state: 'open', at: iso(20), createdAt: iso(20), expiresAt: iso(-86000), options: null, answer: null, ...(S === 'approve' ? approve : ask) });
const inbox = () => ({ version: 1, items: asks ? [item()] : [] });
const Q1 = 'The cart total is wrong when a code is entered twice. Find out why and fix it.';
const DONE = 'A code now counts once, even when it is entered twice.\n\n- **Changed:** `src/cart/discount.ts` keeps a set of the codes it has used.\n- **Checked:** all 66 tests pass.\n\nThe checkout still calculates the total two times. That is slow, not wrong, so I left it alone.';
const human = { work: Q1, edit: Q1, command: 'Run the whole suite again.', think: 'Look at the receipt mail.', ask: 'Ask me how two codes should combine.', approve: 'Clean up the build output.', rest: Q1, slash: Q1 }[S] || Q1;
const msg = (id, role, text, when, run) => ({ schemaVersion: 1, id, conversationId: BOT, botId: BOT, role, text, at: iso(when), runId: run, by: role === 'bot' ? 'bot' : 'you' });
const older = human === Q1 ? [] : [msg('m1', 'human', Q1, 900, null), msg('m2', 'bot', DONE, 780, OLD)];
const msgs = () => [...older, msg('m3', 'human', human, 30, null), ...(!busy && !asks ? [msg('m4', 'bot', DONE, 8, RUN)] : [])];
const runE = (id, when, state, d) => ({ kind: 'run', at: iso(when), runId: id, state, trigger: 'chat', durationMs: d, actor: 'you', reason: null, detail: null, progress: null });
const WHO = a[a.length - 1];
const show = () => { if (WHO !== BOT) return { version: 1, botId: WHO, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false, entries: [] }; const e = [{ kind: 'schedule', summary: null, nextFireAt: null }]; for (const m of msgs()) { const { conversationId, schemaVersion, botId, ...r } = m; e.push({ kind: 'message', ...r }); if (m.role === 'human' && !(asks && m.id === 'm3')) e.push(m.id === 'm1' ? runE(OLD, 899, 'done', 118000) : runE(RUN, 29, busy ? 'working' : asks ? 'needs_you' : 'done', busy || asks ? undefined : 21000)); }
  if (asks) e.push({ kind: 'item', itemKind: null, grants: null, ...item(), kind: 'item' }); return { version: 1, botId: BOT, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false, entries: e }; };
const board = () => ({ version: 1, identity: 'storefront', rows: bots.map(([id, r, w]) => ({ id, group: id === BOT ? (busy ? 'working' : asks ? 'needs_you' : 'done') : 'done', openItems: id === BOT && asks ? 1 : 0, schedule: null, nextFireAt: null, lastRun: { runId: id === BOT ? RUN : OLD, at: iso(w), state: id === BOT && busy ? 'working' : 'done', reason: null } })) });
const PATCH = '@@ -3,11 +3,13 @@\n /** Applies every active discount to the cart total. */\n export function applyDiscounts(cart: Cart, discounts: Discount[]): number {\n   let total = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);\n+  const seen = new Set<string>();\n   for (const discount of discounts) {\n-    if (discount.active) {\n+    if (discount.active && !seen.has(discount.code)) {\n+      seen.add(discount.code);\n       total = total - total * discount.rate;\n     }\n   }';
const T = '> storefront@2.4.0 test\n> vitest run\n\n ✓ tests/cart.test.ts (12 tests) 38ms\n ✓ tests/discount.test.ts (9 tests) 21ms';
function steps() { const r = []; const add = (s, o) => r.push({ v: 1, seq: r.length + 1, at: iso(s), ...o });
  add(29, { type: 'run', runId: RUN, runtime: 'cli-pi', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } }); add(29, { type: 'task', text: human });
  const tool = (s, id, kind, title, o) => add(s, { type: 'tool', id, kind, title, state: 'ok', ...o });
  if (S === 'command') { add(10, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: 'The change touches every price, so the whole suite has to run.' }); tool(8, 'c', 'command', './scripts/test.sh 3', { state: 'running', output: T }); return r; }
  if (S === 'think') { add(4, { type: 'thinking', id: 't1', form: 'full', state: 'running', text: 'The receipt prints the discount after the tax line. For a gross price that is the wrong way round, because the tax is part of the price the customer sees. I need to know which of the two the shop shows before I move the line. The settings file names the price type, so' }); return r; }
  add(27, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: 'The total is wrong only when the same code is entered twice. I should look at how the discounts are applied before I touch the checkout.' });
  tool(25, 'r1', 'read', 'src/cart/discount.ts', { output: 'x\n'.repeat(18) }); tool(24, 'r2', 'read', 'src/cart/checkout.ts', { output: 'x\n'.repeat(8) });
  if (S === 'work') { tool(1, 'g', 'command', 'grep -rn applyDiscounts src', { state: 'running' }); return r; }
  tool(23, 'g', 'command', 'grep -rn applyDiscounts src', { exit: 0, ms: 90, output: 'src/cart/checkout.ts:1:import { applyDiscounts } from "./discount";\nsrc/cart/checkout.ts:5:  const total = applyDiscounts(cart, discounts);\nsrc/cart/discount.ts:4:export function applyDiscounts(' });
  add(20, { type: 'thinking', id: 't2', form: 'full', ms: 900, text: 'applyDiscounts walks the whole list and never asks whether a code was already used.' });
  add(18, { type: 'say', id: 's1', text: 'The loop applies every entry in the list, so the same code counts twice. I will count each code once.' });
  tool(15, 'e', 'edit', 'src/cart/discount.ts', { files: [{ path: 'src/cart/discount.ts', change: 'update', patch: PATCH }] });
  if (S === 'edit') { tool(1, 'c', 'command', './scripts/test.sh', { state: 'running' }); return r; }
  tool(12, 'c', 'command', './scripts/test.sh', { exit: 0, ms: 1920, output: T + '\n\n Test Files  6 passed (6)\n      Tests  66 passed (66)' }); add(8, { type: 'end', outcome: 'completed' }); return r; }
const answer = { status, activity, inbox, routines: () => ({ version: 1, routines: [] }), list: board };
const w = a.indexOf('--with');
if (verb === 'inbox' && w > 0) { const parts = {}; for (const n of ['inbox', ...a[w + 1].split(',')]) parts[n] = { code: 0, stdout: JSON.stringify(answer[n]()), stderr: '' }; out({ version: 1, parts }); }
else if (verb === 'show' && a.includes('--follow')) { const at = a.indexOf('--after'), from = at > 0 ? Number(a[at + 1]) : 0; for (const s of steps()) if (s.seq > from) process.stdout.write(JSON.stringify(s) + '\n'); if (busy) setInterval(() => {}, 1000); }
else if (verb === 'show') out(show());
else if (verb === 'chat' && a.includes('--list')) out({ version: 1, botId: BOT, alias: null, conversations: [{ conversationId: BOT, lastMessageAt: iso(30), title: 'Cart total', titleSource: 'auto' }] });
else if (verb === 'chat') out({ version: 1, conversationId: WHO, messages: WHO === BOT ? msgs() : [] });
else if (verb === 'grants') out({ version: 1, grants: [] });
else if (verb === 'runs') { const f = JSON.parse(require('fs').readFileSync('/private/tmp/claude-501/s/289729554013/scratchpad/mock/bots-tui/tests/fixtures/payloads/run-show.json', 'utf8')); f.run.runId = WHO; f.run.botId = BOT; f.run.change = { state: 'read' }; out(f); }
else if (answer[verb]) out(answer[verb]());
else process.stdout.write('bots: done\n');
