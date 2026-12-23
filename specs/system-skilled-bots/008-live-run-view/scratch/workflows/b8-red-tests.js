export const meta = {
  name: 'b8-red-tests',
  description: 'Settle the red runtime tests of the live view after the new approval rules, one worker per group of test files',
  phases: [{ title: 'Settle' }],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const P8 = W + '/specs/system-skilled-bots/008-live-run-view/008-design-perfection'
const G = '/private/tmp/claude-501/s/624818730837/scratchpad/gate795'
const GROUPS = [
  { k: 'ladder and command line', f: ['approval-ladder', 'cli-run', 'import-closure'], log: 'bots-1.log' },
  { k: 'chats one', f: ['channel-link', 'channel-list-alignment', 'channel-imessage'], log: 'bots-1.log and bots-2.log' },
  { k: 'chats two', f: ['channel-matrix', 'channel-webpush'], log: 'bots-3.log' },
  { k: 'runs', f: ['resume', 'isolation', 'delegate', 'command-assets'], log: 'bots-3.log, bots-2.log and bots-1.log' },
]
const S = { type: 'object', required: ['ready', 'perTest', 'checks', 'open'], properties: {
  ready: { type: 'boolean' },
  perTest: { type: 'array', items: { type: 'object', required: ['test', 'wrong', 'why', 'repair'], properties: { test: { type: 'string' }, wrong: { enum: ['test', 'code', 'load', 'unknown'] }, why: { type: 'string' }, repair: { type: 'string' } } } },
  checks: { type: 'array', items: { type: 'string' } }, open: { type: 'array', items: { type: 'string' } } } }
const out = await parallel(GROUPS.map(g => () => agent(`Work in ${W}, folder .skilled/skills/system-skilled-bots/runtime. Tonight the runtime got new approval rules: a question asks for an approval or an answer, grants are bound to one action or one place with ids such as <bot>.<kind>.<12 hex>, a chat may refuse a yes to an action it could not show in full, and inbox rows carry many new fields. A run of the whole runtime suite then showed red tests. You settle these files: ${g.f.map(x => 'tests/' + x + '.vitest.ts').join(', ')}. The failures with their output are in ${G}/${g.log} (strip the colour codes).

For each red test decide with evidence which side is wrong. Read what the design says first: ${P8}/design/drawings.md section 2 (questions and approvals), ${P8}/scratch/build-graph.md and the diff of the library file involved (git diff HEAD -- lib/<file>). Never weaken a test to make it green: when a test guarded a refusal, a roster check, a single-use token or a tier rule, the same guard must still be proven after your change, with an item of the shape the runtime writes now. When the code is wrong, repair the code at its source and keep the test. A test that is only red under load passes alone: prove that by running it alone, and say so.

Rules: other agents work in this worktree at the same time, on other test files, so touch only your test files, plus a file in lib/ or a document only for a proven fault of the code or a list that a test compares with the documents, with small exact edits. Shared helpers tests/runner-support.ts and tests/support.ts: only additions that change nothing for others. The files under bots-tui belong to other builders, do not touch them. No git stash, checkout, reset or commit. Delete nothing. Never use pkill or killall, stop only your own process by its stored pid. No spec paths, task ids or phase numbers in code comments. Run your own test files with: /private/tmp/claude-501/s/069924933449/scratchpad/q/heavy npx --no-install vitest run --no-coverage tests/<file>.vitest.ts (at most 4 files a call, -t to narrow while you work), and npm run typecheck once at the end behind the same script. Do not run the whole suite. TypeScript standards: ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/. Ask nothing, take the best option and report it.`, { label: 'red tests: ' + g.k, phase: 'Settle', model: 'opus', effort: 'medium', schema: S })))
return GROUPS.map((g, i) => ({ group: g.k, result: out[i] }))