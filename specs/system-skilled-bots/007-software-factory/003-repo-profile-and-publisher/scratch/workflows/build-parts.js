export const meta = {
  name: 'factory-003-parts',
  description: 'Build and review the profile, the state folder, the records, the texts and the GitHub client',
  phases: [
    { title: 'Parts', detail: 'state, profile, records, texts and the GitHub client, each with its own review' },
  ],
}
const W = '/Users/michelkerkmeester/worktrees/public/792-software-factory'
const PK = `${W}/specs/system-skilled-bots/007-software-factory`
const P = `${PK}/003-repo-profile-and-publisher`
const RT = `${W}/.skilled/skills/system-skilled-bots/runtime`
const DL = `${W}/.skilled/skills/system-deep-loop/runtime`
const SCR = '/private/tmp/claude-501/s/069924933449/scratchpad/f003'
const RULES = `
Work ONLY in the git worktree ${W} (branch worktrees/792-software-factory). Use absolute paths, and start every shell command with cd to the folder it needs. RT is ${RT} and DL is ${DL}.
Read first, in this order: ${P}/spec.md, ${P}/plan.md (all of it), ${P}/tasks.md, ${P}/acceptance-criteria.md and ${PK}/shared-contract.md section 9 plus the sections those name. Read files in parts, because one long output gets cut. The plan is approved and frozen: build what it says, with its exact names. Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
Before the first code write, read the rules in ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ and javascript/ (style guide and quality standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code. Before a README or guide edit, read ${W}/.skilled/skills/sk-doc/ROUTER.md and what it resolves for that document.
Hard rules:
- No git commit, push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine.
- Other builders work in this worktree at the same time. Change only the files of your own tasks. When you need another unit's file, do not edit it, report it. Another builder works on the locked bot start in this worktree right now: fanout-run.cjs, dispatch.ts, sandbox.ts, definition.ts, posture.ts, run-record.ts, runner.ts, bot-check.cjs, bot-template.txt, both loop-protocol.md files, USER-GUIDE.md and run-queue-and-answer.md with their tests are theirs. That lock is committed alone before your work, so never edit one of those files. For T004 give the lead the text for USER-GUIDE.md instead of writing it. The operator asked for the most work side by side, so your units start before the lock is committed although tasks.md names another order.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new package. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI, except free help and version output. Tests use the stubs and temporary folders only. Never touch ~/.codex, ~/.claude, the login keychain or anything under ~/.local/state.
- Never print, log or write a real secret. Do not dump the environment and do not list processes with their arguments.
- The computer is very busy with two other teams. Start every vitest, npm test and typecheck command through the shared queue /private/tmp/claude-501/s/069924933449/scratchpad/q/heavy <command ...>, which waits for a free slot. Run single test files with: /private/tmp/claude-501/s/069924933449/scratchpad/q/heavy npx --no-install vitest run --no-coverage --maxWorkers=2 <files>. Run a whole suite only when your job says so, as 4 shards with --shard=i/4 --maxWorkers=2, two shards at a time, in the background with the output in a file in ${SCR}. A test that fails only by its time limit is run once more alone before you call it a failure.
- Put temporary files in ${SCR} only and remove them.
- When a task is finished and its verify line was observed, mark it [x] in ${P}/tasks.md and add one short result in plain words. Do not edit spec.md, plan.md, acceptance-criteria.md or implementation-summary.md.
Your final text is data for the lead: be exact, name files and numbers, and never claim a check you did not run and read.`
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { done: list, notDone: list, deviations: list, checks: list, risks: list, notesForNext: { type: 'string' } }, required: ['done', 'notDone', 'deviations', 'checks', 'risks', 'notesForNext'] }
const REV = { type: 'object', properties: {
  findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } }, required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
  requirementsChecked: list, checks: list, open: list }, required: ['findings', 'requirementsChecked', 'checks', 'open'] }


const O = { model: 'opus', effort: 'medium', schema: OUT }
const S = { model: 'sonnet', effort: 'medium', schema: OUT }
const V = { model: 'opus', effort: 'medium', schema: REV }
const j = (x) => JSON.stringify(x)
const MD = 'Mark only your own lines in tasks.md, and read a line again right before you change it, because others edit that file too.'
const build = (who, tasks, before, opts) => agent(`You are the builder of ${who}.${RULES}

${MD}
Your tasks, in this order: ${tasks}.${before ? `\n\nReports of the units before you: ${j(before)}` : ''}

At the end run npm run typecheck in RT and every test file of your tasks. A type error in a file of another unit that is still being built is reported, not repaired.`, opts)
const check = (who, report, attack, opts) => agent(`You did not write this code. You are the reviewer of ${who}.${RULES}

${MD}
The builder's report: ${j(report)}

Read the new files whole and the code they call, and try to break them. ${attack}
Check each requirement and acceptance row that names this unit. Prove for the main tests that they fail without their code, by changing the code and putting it back exactly. Fix every defect you can prove, test first and only inside the files of this unit. Report defects you did not fix. A finding needs a proof you ran.`, { ...V, ...opts })

phase('Parts')
const [setup, base, texts] = await parallel([
  async () => {
    const a = await build('the setup and the GitHub client', 'T003, T004, T005, T012', null, { ...S, label: 'factory: setup + GitHub client', phase: 'Parts' })
    const r = await check('the setup and the GitHub client (T003, T004, T005, T012)', a, 'Can a token get a wider grant than its purpose, or reach a log, an error text or a process list? What happens on a slow, cut-off, paged or wrong answer of the API? Can a comment or pull request of another account be taken for our own?', { label: 'review: GitHub client', phase: 'Parts' })
    return { a, r }
  },
  async () => {
    const a = await build('the state folder, the profile and the program', 'T006, T008, T009, T036, T010', null, { ...O, label: 'factory: state + profile', phase: 'Parts' })
    const r = await check('the state folder, the profile and the program (T006, T008, T009, T036, T010)', a, 'Race two holders for the lock, reuse a pid, kill a holder half way through a write. Can the checkout, a bot, an environment variable or a symbolic link choose the profile, the state folder or the key? Does check print a value it should not?', { label: 'review: state + profile', phase: 'Parts' })
    return { a, r }
  },
  async () => {
    const a = await build('the records and the outgoing texts', 'T007, T011', null, { ...S, label: 'factory: records + texts', phase: 'Parts' })
    const r = await check('the records and the outgoing texts (T007, T011)', a, 'Can text of a ticket or a bot start an action on GitHub, such as a mention, a closing word, a skip-ci mark, a trailer, HTML or a link that hides its target? Does the plan digest change when anything but the status row changes? Does the secret scan find a stored value that is split, encoded or cut by a line break, as far as the plan promises it?', { label: 'review: records + texts', phase: 'Parts' })
    return { a, r }
  },
])

return { setup, base, texts }
