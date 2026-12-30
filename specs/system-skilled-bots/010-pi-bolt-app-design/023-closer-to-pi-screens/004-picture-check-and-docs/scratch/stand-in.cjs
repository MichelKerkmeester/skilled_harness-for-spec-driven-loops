// A stand-in for the bots CLI: invented data in the shapes the app reads.
// Every scene uses the invented names of the proposals: storefront, shop-helper,
// release-notes, price-watch. It answers only what the app asks and starts nothing.
const a = process.argv.slice(2);
const verb = a[0];
const BOT = 'shop-helper';
// The queued scene starts as an empty conversation. Its first line is typed live, and the times of
// its message, run and steps count from that send, as they do with a real turn.
const FLAG = `${process.env.TMPDIR || '/tmp'}/queued-sent.json`;
const sentAt = require('fs').existsSync(FLAG) ? require('fs').statSync(FLAG).mtimeMs : null;
const SCENE = process.env.SCENE || 'done';
const S = SCENE === 'queued' && sentAt === null ? 'empty' : SCENE;
const now = SCENE === 'queued' && sentAt !== null ? sentAt + 30_000 : Number(process.env.SCENE_NOW) || Date.now();
const iso = (s) => new Date(now - s * 1000).toISOString();
const RUN = '20261125T224200Z-1a2b3c4d';
const OLD = '20261125T222824Z-5d7e2a90';
const SUITE = '20261125T222824Z-9f8e7d6c';
const RUN_ID = '20261124T205000Z-aa11bb22';

const out = (v) => process.stdout.write(JSON.stringify(v));

// Which bot the app opens on: the checkout names the one last chatted with.
const sceneBot = () => {
  if (S === 'run') return 'price-watch';
  return BOT;
};

// A scene is busy while its run still works, and asks while an open item waits.
const busy = ['command', 'queued'].includes(S);
const asks = ['ask', 'askmany', 'approve', 'bots', 'health'].includes(S);
const parked = busy || asks;

// The last run a status row names.
const last = (id, when, reason, cls = null) => ({
  runId: id, dispatchedAt: iso(when), exitReason: reason, exitClass: cls,
  needsYouItemId: null, delivery: [], branch: null, worktreePath: null,
});

const lastRunOf = (id, r, w) => {
  if (id === BOT && S === 'empty') return null;
  if (id === BOT && S === 'failed') return last(RUN, w, 'error', 'environment');
  if (id === 'price-watch') return last(RUN_ID, w, 'postcheck-failed', 'environment');
  return last(id === BOT ? RUN : OLD, w, r);
};

// The bots and health lists show another bot at work while the shown one waits for its answer.
const listScene = S === 'bots' || S === 'health';

// The three bots of the proposals, with the states the screens show.
const bots = [
  [BOT, busy ? null : asks ? 'needs_you' : S === 'failed' ? 'failed' : 'completed', 120],
  ['release-notes', 'completed', 5400],
  ['price-watch', 'failed', 240],
];

const status = () => ({
  version: 1,
  indexPath: '/x',
  builtAt: null,
  updatedAt: iso(1),
  stale: false,
  staleIdentities: [],
  duplicateRoots: [],
  notes: [],
  listeners: S === 'health' ? [
    { channel: 'telegram', state: 'down', since: iso(3600), detail: 'listener down: telegram' },
  ] : [],
  checkout: {
    identity: 'storefront',
    bots: [BOT, 'release-notes', 'price-watch'],
    lastBot: sceneBot(),
    waitingElsewhere: [],
    aliases: {},
  },
  rows: bots.map(([id, r, w]) => ({
    kind: 'bot',
    identity: 'storefront',
    botId: id,
    state: id === 'release-notes' && S === 'health' ? 'needs-reinstall' : 'ok',
    flags: [id === 'release-notes' && S === 'health' ? 'needs-reinstall' : 'ok'],
    path: '/x',
    pathState: 'present',
    previousPath: null,
    installed: id === 'release-notes' && S === 'health' ? true : false,
    labels: [],
    launchd: [],
    reinstall: id === 'release-notes' && S === 'health' ? ['pin-changed'] : [],
    fix: id === 'release-notes' && S === 'health' ? 'bots schedule install release-notes' : null,
    heldBy: null,
    lastRun: lastRunOf(id, r, w),
  })),
});

// The working step a busy scene reports.
const step = {
  command: ['command', './scripts/test.sh 3', 8],
  queued: ['command', 'grep -rn applyDiscounts src', 1],
}[S];

const activity = () => ({
  version: 1,
  groups: listScene ? [{
    id: 'working',
    title: 'Working',
    rows: [{
      botId: 'release-notes', identity: 'storefront', state: 'working', at: iso(60), actor: 'you',
      runId: OLD, schedule: null,
      progress: { step: { kind: 'command', title: './scripts/test.sh', since: iso(41), running: true } },
    }],
  }] : busy ? [{
    id: 'working',
    title: 'Working',
    rows: [{
      botId: sceneBot(),
      identity: 'storefront',
      state: 'working',
      at: iso(20),
      actor: 'you',
      runId: S === 'command' ? SUITE : RUN,
      schedule: null,
      progress: { step: { kind: step[0], title: step[1], since: iso(step[2]), running: true } },
    }],
  }] : [],
});

// The permission the approve scenes show.
const approve = {
  asks: 'approval',
  asked: 'Delete the old build folders?',
  question: 'Delete the old build folders?\nArguments: {"command":"rm -r dist/2025-*"}',
  args: { command: 'rm -r dist/2025-*' },
  actionKind: 'delete',
  masked: false,
  commandKinds: ['delete'],
  kindShown: 'delete',
  where: { kind: 'copy', path: '~/storefront', branch: 'main' },
  standing: { offer: true, kind: 'delete', covers: 'action', target: null, maxHours: 24 },
};

// The single question the ask scenes show. The app adds its own "Something else"
// option, so only the three named choices are sent. Descriptions ride on the
// batch format: one question in the questions array carries its options with
// their descriptions.
const ask = {
  asks: 'answer',
  asked: 'How should two codes on one cart combine?',
  question: 'How should two codes on one cart combine?',
  options: [],
  yesNo: false,
  masked: false,
  args: null,
  where: { kind: 'copy', path: '~/storefront', branch: 'main' },
  standing: { offer: false, because: 'not-shown' },
  questions: [
    {
      id: 'q1',
      text: 'How should two codes on one cart combine?',
      required: true,
      options: [
        { label: 'Best code wins', description: 'Only the code that saves the customer most is applied.' },
        { label: 'Add them up', description: 'Every code counts once, on the full price.' },
        { label: 'Refuse the second', description: 'The cart keeps the first code and says why.' },
      ],
      asks: 'answer',
    },
  ],
};

// The three questions the ask-many scenes show, as one batch item.
// The app adds its own "Something else" option to each question.
const askMany = {
  asks: 'answer',
  asked: 'Three questions about the discount.',
  question: 'Three questions about the discount.',
  options: [],
  yesNo: false,
  masked: false,
  args: null,
  where: { kind: 'copy', path: '~/storefront', branch: 'main' },
  standing: { offer: false, because: 'not-shown' },
  questions: [
    {
      id: 'q1',
      text: 'How should two codes on one cart combine?',
      required: true,
      options: [
        { label: 'Best code wins', description: 'Only the code that saves the customer most is applied.' },
        { label: 'Add them up', description: 'Every code counts once, on the full price.' },
        { label: 'Refuse the second', description: 'The cart keeps the first code and says why.' },
      ],
      asks: 'answer',
    },
    {
      id: 'q2',
      text: 'Where should the discount show first?',
      required: true,
      options: [
        { label: 'Cart page', description: 'Under the item list.' },
        { label: 'Checkout', description: 'Above the total.' },
        { label: 'Receipt mail', description: 'As its own line.' },
      ],
      asks: 'answer',
    },
    {
      id: 'q3',
      text: 'Which line should the customer read?',
      required: true,
      options: [
        { label: 'Short', description: 'One line, no code.' },
        { label: 'Long', description: 'Every code and what it did.' },
      ],
      asks: 'answer',
    },
  ],
};

const base = () => ({
  id: RUN,
  botId: BOT,
  kind: null,
  state: 'open',
  at: iso(listScene ? 120 : 20),
  createdAt: iso(listScene ? 120 : 20),
  expiresAt: iso(-86000),
  options: null,
  answer: null,
});

// The item of the shown bot. An answer sent in this scene is kept beside the scene's clock.
const fs = require('fs');
const SENT = `${process.env.TMPDIR || '/tmp'}/answered-${now}.json`;
const sent = () => { try { return JSON.parse(fs.readFileSync(SENT, 'utf8')); } catch { return null; } };

const asked = () => {
  if (S === 'approve') return { ...base(), ...approve };
  if (S === 'askmany') return { ...base(), ...askMany };
  // ask, bots, health: the single question with descriptions.
  return { ...base(), ...ask };
};

const item = () => {
  const given = asks ? sent() : null;
  return given ? { ...asked(), state: 'answered', answer: given } : asked();
};

const inbox = () => ({
  version: 1,
  items: asks && !sent() ? [item()] : [],
});

// The conversation texts of the proposals.
const Q1 = 'The cart total is wrong when a code is entered twice. Find out why and fix it.';
const DONE = 'A code now counts once, even when it is entered twice.\n\n- **Changed:** `src/cart/discount.ts` keeps a set of the codes it has used.\n- **Checked:** all 66 tests pass.\n\nThe checkout still calculates the total two times. That is slow, not wrong, so I left it alone.';
const THOUGHT = 'The total is wrong only when the same code is entered twice. I should look at how the discounts are applied before I touch the checkout.';
const SECOND_THOUGHT = 'applyDiscounts walks the whole list and never asks whether a code was already used.';
const SAID = 'The loop applies every entry in the list, so the same code counts twice. I will count each code once.';

const human = {
  done: Q1,
  command: 'Run the whole suite again.',
  queued: Q1,
  failed: Q1,
  group: Q1,
  ask: 'Ask me how two codes should combine.',
  askmany: 'Ask me how two codes should combine.',
  approve: 'Clean up the build output.',
  bots: 'Ask me how two codes should combine.',
  health: 'Ask me how two codes should combine.',
  empty: null,
  run: null,
}[S] || Q1;

const msg = (id, role, text, when, run) => ({
  schemaVersion: 1, id, conversationId: BOT, botId: BOT, role, text,
  at: iso(when), runId: run, by: role === 'bot' ? 'bot' : 'you',
});

// The older finished turn, shown above the current work on ask-type and command scenes.
const olderFor = () => {
  if (S === 'empty' || S === 'run' || S === 'done' || S === 'group' || S === 'failed' || S === 'queued') return [];
  // command, ask, askmany, approve, bots, health: a finished turn stands above.
  return [msg('m1', 'human', Q1, 900, null), msg('m2', 'bot', DONE, 780, OLD)];
};

const msgs = () => {
  if (S === 'empty' || S === 'run') return [];
  if (S === 'queued') return [msg('m3', 'human', Q1, 29.5, null)];
  const old = olderFor();
  const cur = human ? [msg('m3', 'human', human, listScene ? 130 : 30, null)] : [];
  // A failed turn leaves no bot reply; a parked turn (busy or asking) has none yet.
  const reply = !parked && S !== 'failed' && human ? [msg('m4', 'bot', DONE, 8, RUN)] : [];
  return [...old, ...cur, ...reply];
};

const runE = (id, when, state, d, reason = null) => ({
  kind: 'run', at: iso(when), runId: id, state, trigger: 'chat',
  durationMs: d, actor: 'you', reason, detail: null, progress: null,
});

const runState = () => busy ? 'working' : asks ? 'needs_you' : S === 'failed' ? 'failed' : 'done';

const WHO = a.includes('--bot') ? a[a.indexOf('--bot') + 1] : (a.includes('--') ? a[a.indexOf('--') + 1] : a[a.length - 1]);

const show = () => {
  const bot = WHO || sceneBot();
  // Only the scene's own bot holds data; any other bot reads empty.
  if (bot !== sceneBot()) {
    return { version: 1, botId: bot, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false, entries: [] };
  }
  if (S === 'empty') {
    return { version: 1, botId: bot, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false, entries: [] };
  }
  if (S === 'run') {
    // The run screen stands on a fixed day, not on the capture's clock, so its
    // dates read the same in every capture.
    const at = (s) => s;
    return {
      version: 1, botId: 'price-watch', transcript: 'ok', runs: 'ok', items: 'ok', truncated: false,
      entries: [
        { kind: 'schedule', summary: 'Every night at 21:50', nextFireAt: '2026-11-25T21:50:00.000Z' },
        { kind: 'run', at: '2026-11-24T21:50:00.000Z', runId: RUN_ID, state: 'failed',
          trigger: 'schedule', durationMs: 252000, actor: 'schedule',
          reason: 'postcheck-failed', detail: null, progress: null },
      ],
    };
  }
  if (S === 'queued') {
    const { conversationId, schemaVersion, botId, ...r } = msgs()[0];
    return {
      version: 1, botId: bot, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false,
      entries: [{ kind: 'schedule', summary: null, nextFireAt: null }, { kind: 'message', ...r }, runE(RUN, 29, 'working')],
    };
  }
  const e = [{ kind: 'schedule', summary: null, nextFireAt: null }];
  const currentRunId = S === 'command' ? SUITE : RUN;
  for (const m of msgs()) {
    const { conversationId, schemaVersion, botId, ...r } = m;
    e.push({ kind: 'message', ...r });
    if (m.role === 'human' && !(asks && m.id === 'm3')) {
      e.push(m.id === 'm1'
        ? runE(OLD, 899, 'done', S === 'command' ? 60000 : 21000)
        : runE(currentRunId, 29, runState(), busy || asks ? undefined : 21000));
    }
  }
  if (asks) e.push({ kind: 'item', itemKind: null, grants: null, ...item(), kind: 'item' });
  return { version: 1, botId: bot, transcript: 'ok', runs: 'ok', items: 'ok', truncated: false, entries: e };
};

// The board list for the bots and health screens.
const board = () => {
  const shopGroup = asks ? 'needs_you' : busy ? 'working' : S === 'failed' ? 'failed' : 'done';
  const releaseGroup = S === 'health' ? 'needs_you' : (S === 'bots' || busy) ? 'working' : 'done';
  const releaseState = (S === 'bots' || busy) ? 'working' : 'done';
  return {
    version: 1,
    identity: 'storefront',
    rows: [
      {
        id: BOT,
        group: shopGroup,
        openItems: asks ? 1 : 0,
        schedule: null,
        nextFireAt: null,
        lastRun: S === 'empty' ? null : {
          runId: RUN, at: iso(120),
          state: asks ? 'done' : busy ? 'working' : S === 'failed' ? 'failed' : 'done',
          reason: S === 'failed' ? 'error' : null,
        },
      },
      {
        id: 'release-notes',
        group: releaseGroup,
        openItems: 0,
        schedule: S === 'health' ? 'Every day at 09:00' : null,
        nextFireAt: null,
        lastRun: {
          runId: OLD, at: iso(2700),
          state: releaseState,
          reason: null,
        },
      },
      {
        id: 'price-watch',
        group: 'failed',
        openItems: 0,
        schedule: null,
        nextFireAt: null,
        lastRun: {
          runId: RUN_ID, at: iso(240),
          state: 'failed',
          reason: 'postcheck-failed',
        },
      },
    ],
  };
};

// The patch the edit tool shows.
const PATCH = '@@ -6,6 +6,7 @@\n+  const seen = new Set<string>();\n   for (const discount of discounts) {\n-    if (discount.active) {\n+    if (discount.active && !seen.has(discount.code)) {\n+      seen.add(discount.code);\n       total = total - total * discount.rate;\n     }\n   }';

const PASSED = '> storefront@2.4.0 test\n> vitest run\n\n ✓ tests/cart.test.ts (12 tests) 38ms\n ✓ tests/discount.test.ts (9 tests) 21ms\n\n Test Files  6 passed (6)\n      Tests  66 passed (66)';
const BROKEN = '> storefront@2.4.0 test\n> vitest run\n ✓ tests/cart.test.ts (12 tests) 38ms\n ✗ tests/discount.test.ts (9 tests)\n   × counts one code once\n\n Test Files  1 failed | 5 passed (6)\n      Tests  1 failed | 65 passed (66)';
const LINT = "src/cart/checkout.ts\n  5:9  error  'retries' is assigned but never used";
const CHECKOUT = 'import { applyDiscounts } from "./discount";\nimport type { Cart, Discount } from "./types";\n\nexport function checkout(cart: Cart, discounts: Discount[]) {\n  const total = applyDiscounts(cart, discounts);\n  return { total, lines: cart.items.length };\n}\n// end';
const DISCOUNT = 'import type { Cart, Discount } from "./types";\n\n/** Applies every active discount to the cart total. */\nexport function applyDiscounts(cart: Cart, discounts: Discount[]): number {\n  let total = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);\n  for (const discount of discounts) {\n    if (discount.active) {\n      total = total - total * discount.rate;\n    }\n  }\n  return total;\n}';

// The step records of the shown run, for the follow stream.
// Matches the shape of the app's own proposal scenes: a run record, then the work
// records, then the end record. No task record; the human message carries the task.
function doneTurnSteps(runId, began) {
  const r = [];
  const add = (s, o) => r.push({ v: 1, seq: r.length + 1, at: iso(s), ...o });
  add(began, { type: 'run', runId, runtime: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash#high', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } });
  const tool = (s, id, kind, title, o) => add(s, { type: 'tool', id, kind, title, state: 'ok', ...o });
  add(27, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: THOUGHT });
  tool(25, 'r1', 'read', 'src/cart/checkout.ts', { output: CHECKOUT });
  tool(24, 'r2', 'read', 'src/cart/discount.ts', { output: DISCOUNT });
  tool(23, 'c1', 'command', 'grep -rn applyDiscounts src', { exit: 0, ms: 1000, output: 'src/cart/checkout.ts:1:import { applyDiscounts } from "./discount";\nsrc/cart/checkout.ts:5:  const total = applyDiscounts(cart, discounts);\nsrc/cart/discount.ts:4:export function applyDiscounts(' });
  add(20, { type: 'thinking', id: 't2', form: 'full', ms: 900, text: SECOND_THOUGHT });
  add(18, { type: 'say', id: 's1', text: SAID });
  tool(15, 'e', 'edit', 'src/cart/discount.ts', { files: [{ path: 'src/cart/discount.ts', change: 'update', patch: PATCH }] });
  tool(12, 'c2', 'command', './scripts/test.sh', { exit: 0, ms: 2000, output: PASSED });
  add(10, { type: 'usage', id: 'usage', scope: 'run', in: 74000, out: 214, costUsd: 0.04 });
  add(8, { type: 'end', outcome: 'completed' });
  return r;
}

function steps() {
  const r = [];
  const add = (s, o) => r.push({ v: 1, seq: r.length + 1, at: iso(s), ...o });
  if (S === 'empty' || S === 'run') return r;

  const tool = (s, id, kind, title, o) => add(s, { type: 'tool', id, kind, title, state: 'ok', ...o });

  if (S === 'command') {
    // The current run: a thinking step and a command still running.
    add(29, { type: 'run', runId: SUITE, runtime: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash#high', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } });
    add(10, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: 'The change touches every price, so the whole suite has to run.' });
    tool(8, 'c', 'command', './scripts/test.sh 3', { state: 'running', output: 'one\ntwo\nthree\nfour\nfive' });
    add(5, { type: 'usage', id: 'usage', scope: 'run', in: 18000, out: 52, costUsd: 0.01 });
    return r;
  }

  if (S === 'queued') {
    add(29, { type: 'run', runId: RUN, runtime: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash#high', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } });
    add(27, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: THOUGHT });
    tool(25, 'r1', 'read', 'src/cart/checkout.ts', { output: CHECKOUT });
    tool(24, 'r2', 'read', 'src/cart/discount.ts', { output: DISCOUNT });
    tool(1, 'g', 'command', 'grep -rn applyDiscounts src', { state: 'running' });
    add(0, { type: 'usage', id: 'usage', scope: 'run', out: 52 });
    return r;
  }

  if (S === 'group') {
    add(29, { type: 'run', runId: RUN, runtime: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash#high', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } });
    add(27, { type: 'thinking', id: 't1', form: 'full', ms: 900, text: 'Four lookups first, then the suite, so the answer rests on what the code really does.' });
    tool(25, 'r1', 'read', 'src/cart/checkout.ts', { output: CHECKOUT });
    tool(24, 'r2', 'read', 'src/cart/discount.ts', { output: DISCOUNT });
    tool(23, 'g1', 'search', 'applyDiscounts', { exit: 0, ms: 60, output: 'src/cart/checkout.ts:1:import { applyDiscounts } from "./discount";' });
    tool(22, 'g2', 'search', 'discount.active', { exit: 0, ms: 40, output: 'src/cart/discount.ts:8:    if (discount.active) {' });
    tool(20, 'f1', 'command', './scripts/test.sh', { state: 'failed', exit: 1, ms: 1500, output: BROKEN });
    tool(15, 'e', 'edit', 'src/cart/discount.ts', { files: [{ path: 'src/cart/discount.ts', change: 'update', patch: PATCH }] });
    tool(12, 'c', 'command', './scripts/test.sh', { exit: 0, ms: 1900, output: PASSED });
    add(10, { type: 'say', id: 's1', text: DONE });
    add(8, { type: 'usage', id: 'usage', scope: 'run', in: 74000, out: 214, costUsd: 0.04 });
    add(8, { type: 'end', outcome: 'completed' });
    return r;
  }

  if (S === 'failed') {
    add(29, { type: 'run', runId: RUN, runtime: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash#high', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } });
    add(27, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: THOUGHT });
    tool(25, 'r1', 'read', 'src/cart/checkout.ts', { output: CHECKOUT });
    tool(24, 'r2', 'read', 'src/cart/discount.ts', { output: DISCOUNT });
    tool(23, 'c1', 'command', 'grep -rn applyDiscounts src', { exit: 0, ms: 1000, output: 'src/cart/checkout.ts:1:import { applyDiscounts } from "./discount";\nsrc/cart/checkout.ts:5:  const total = applyDiscounts(cart, discounts);\nsrc/cart/discount.ts:4:export function applyDiscounts(' });
    add(20, { type: 'thinking', id: 't2', form: 'full', ms: 900, text: SECOND_THOUGHT });
    add(18, { type: 'say', id: 's1', text: SAID });
    tool(15, 'e', 'edit', 'src/cart/discount.ts', { files: [{ path: 'src/cart/discount.ts', change: 'update', patch: PATCH }] });
    tool(12, 'f1', 'command', 'npm run lint', { state: 'failed', exit: 1, ms: 4000, output: LINT });
    add(10, { type: 'usage', id: 'usage', scope: 'run', in: 55000, out: 102, costUsd: 0.02 });
    add(8, { type: 'end', outcome: 'failed', reason: 'error' });
    return r;
  }

  if (asks) {
    const ago = listScene ? 100 : 0;
    // The current run stopped at its question: a sentence, then the end record.
    add(29 + ago, { type: 'run', runId: RUN, runtime: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash#high', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } });
    add(10 + ago, { type: 'say', id: 's1', text: S === 'approve' ? 'The build folders are old. I should ask before I delete them.' : 'Two codes on one cart can be handled in more than one way, so I need your choice.' });
    add(8 + ago, { type: 'end', outcome: 'awaiting-decision' });
    return r;
  }

  // done: the full finished turn as the current run.
  return doneTurnSteps(RUN, 29);
}

// The older run's steps: the full finished turn the proposals draw above the current work.
function oldSteps() {
  if (S !== 'command') return doneTurnSteps(OLD, 899);
  // The command screen draws a shorter turn above its work: one read, one edit and one run.
  const r = [];
  const add = (s, o) => r.push({ v: 1, seq: r.length + 1, at: iso(s), ...o });
  add(899, { type: 'run', runId: OLD, runtime: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash#high', source: 'a stand-in', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'end' } });
  const tool = (s, id, kind, title, o) => add(s, { type: 'tool', id, kind, title, state: 'ok', ...o });
  add(897, { type: 'thinking', id: 't1', form: 'full', ms: 1000, text: 'The total is wrong only when a code is entered twice. I will read how the discounts are applied.' });
  tool(890, 'r1', 'read', 'src/cart/discount.ts', { output: DISCOUNT.split('\n').slice(0, 6).join('\n') });
  tool(875, 'e', 'edit', 'src/cart/discount.ts', { files: [{ path: 'src/cart/discount.ts', change: 'update', patch: PATCH }] });
  tool(860, 'c', 'command', './scripts/test.sh', { exit: 0, ms: 2000, output: PASSED });
  add(842, { type: 'say', id: 's1', text: DONE });
  add(840, { type: 'usage', id: 'usage', scope: 'run', in: 74000, out: 214, costUsd: 0.04 });
  add(839, { type: 'end', outcome: 'completed' });
  return r;
}

const sceneRuns = () => {
  if (S === 'empty' || S === 'run') return {};
  const bot = WHO || sceneBot();
  if (bot !== sceneBot()) return {};
  const runs = {};
  // The current run: RUN for most scenes, SUITE for the command scene.
  const currentId = S === 'command' ? SUITE : RUN;
  runs[currentId] = { records: steps(), working: busy };
  // The older finished turn, for scenes that show one above.
  if (olderFor().length > 0) runs[OLD] = { records: oldSteps(), working: false };
  return runs;
};

// The run detail for the run screen, and a minimal one for ask-type scenes where
// the app reads the run that asked, keyed by the item's id.
const runDetail = (requestedId) => {
  const id = requestedId || RUN_ID;
  if (id === RUN_ID) {
    return {
      version: 1,
      run: {
        runId: RUN_ID,
        botId: 'price-watch',
        source: 'schedule',
        dispatchedAt: '2026-11-24T21:50:00.000Z',
        exit: {
          reason: 'postcheck-failed',
          class: 'environment',
          detail: 'The remote branch changed while this run was working.',
        },
        durationMinutes: 4.2,
        costUsd: 0.0123,
        noUpdate: false,
        delivery: [
          { channel: 'telegram', target: 'ops', state: 'delivered', evidence: 'message 4411' },
        ],
        worktree: {
          path: '/trees/price-watch-aa11bb22',
          branch: 'bots/price-watch-aa11bb22',
          keptReason: 'dirty',
          diffStat: '2 files changed, 14 insertions(+)',
        },
        answer: null,
        sinceApproval: {
          approvedAt: '2026-11-20T10:00:00.000Z',
          done: 2,
          failed: 1,
        },
        injectionWarnings: [],
        change: { state: 'read', files: [], folders: [], added: 14, removed: 0 },
      },
    };
  }
  // Any other run: a minimal detail whose change reads as none, so the card shows no change block.
  return {
    version: 1,
    run: {
      runId: id,
      botId: sceneBot(),
      source: 'chat',
      dispatchedAt: iso(30),
      exit: { reason: 'awaiting-decision', class: null, detail: null },
      durationMinutes: null,
      costUsd: null,
      noUpdate: false,
      delivery: [],
      runFolder: '/runs/' + id,
      worktree: null,
      answer: null,
      sinceApproval: null,
      injectionWarnings: [],
      change: { state: 'read', files: [], folders: [], added: 0, removed: 0 },
    },
  };
};

const answer = { status, activity, inbox, routines: () => ({ version: 1, routines: [] }), list: board };

// The merged read: inbox with the named parts beside it.
const w = a.indexOf('--with');
if (verb === 'inbox' && w > 0) {
  const parts = {};
  for (const n of ['inbox', ...a[w + 1].split(',')]) {
    parts[n] = {
      code: 0,
      stdout: JSON.stringify(
        n === 'show' ? show()
        : n === 'chat' ? { version: 1, conversationId: WHO || sceneBot(), messages: (WHO || sceneBot()) === sceneBot() ? msgs() : [] }
        : n === 'list' ? board()
        : answer[n] ? answer[n]()
        : {},
      ),
      stderr: '',
    };
  }
  out({ version: 1, parts });
} else if (verb === 'show' && a.includes('--follow')) {
  // One run's steps as a JSONL stream. A working run keeps the follow open.
  const ri = a.indexOf('--run');
  const named = ri > 0 ? a[ri + 1] : null;
  const ai = a.indexOf('--after');
  const from = ai > 0 ? Number(a[ai + 1]) : 0;
  const run = sceneRuns()[named || RUN];
  if (!run) { process.stderr.write('bots: no-runs\n'); process.exit(4); }
  // A step that lies ahead comes when its time does.
  for (const s of run.records) {
    if (s.seq <= from) continue;
    const wait = Date.parse(s.at) - Date.now();
    if (wait > 0 && run.working) setTimeout(() => process.stdout.write(JSON.stringify(s) + '\n'), wait);
    else process.stdout.write(JSON.stringify(s) + '\n');
  }
  if (run.working) setInterval(() => {}, 1000);
} else if (verb === 'show') {
  out(show());
} else if (verb === 'chat' && a.includes('--list')) {
  const bot = WHO || sceneBot();
  out({
    version: 1,
    botId: bot,
    alias: null,
    conversations: bot === sceneBot() && S !== 'empty' && S !== 'run'
      ? [{ conversationId: bot, lastMessageAt: iso(30), title: 'Cart total', titleSource: 'auto' }]
      : [],
  });
} else if (verb === 'chat' && a.includes('--message')) {
  // A send reads its draft from stdin. The queued scene holds the first send open
  // so a second line typed while it is out queues behind it.
  try { require('fs').readFileSync(0, 'utf8'); } catch {}
  if (SCENE === 'queued' && sentAt === null) {
    fs.writeFileSync(FLAG, '1');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000);
  }
  process.exit(0);
} else if (verb === 'chat') {
  const bot = WHO || sceneBot();
  out({ version: 1, conversationId: bot, messages: bot === sceneBot() ? msgs() : [] });
} else if (verb === 'grants') {
  out({ version: 1, grants: [] });
} else if (verb === 'runs') {
  const ri = a.indexOf('--');
  const requestedId = ri > 0 ? a[ri + 1] : null;
  out(runDetail(requestedId));
} else if (verb === 'answer') {
  const end = a.indexOf('--');
  const scope = a.indexOf('--scope');
  if (a.includes('--take-back')) {
    fs.rmSync(SENT, { force: true });
    out({ version: 1, result: 'reopened' });
  } else {
    const answersIdx = a.indexOf('--answers');
    const record = answersIdx > 0
      ? { answers: JSON.parse(a[answersIdx + 1]), answeredAt: new Date().toISOString(), by: 'you', scope: scope > 0 ? a[scope + 1] : 'once', grantId: null, surface: 'terminal' }
      : { text: a[end + 2], answeredAt: new Date().toISOString(), by: 'you', scope: scope > 0 ? a[scope + 1] : 'once', grantId: null, surface: 'terminal' };
    fs.writeFileSync(SENT, JSON.stringify(record));
    process.stdout.write('bots: done\n');
  }
} else if (answer[verb]) {
  out(answer[verb]());
} else {
  process.stdout.write('bots: done\n');
}
