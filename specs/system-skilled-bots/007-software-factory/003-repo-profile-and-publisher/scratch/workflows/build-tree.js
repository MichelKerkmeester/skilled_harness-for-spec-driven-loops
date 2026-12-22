export const meta = {
  name: 'factory-003-tree-and-guard',
  description: 'Build and review the test world, the exact tree, the guard rules and the push, beside the other parts',
  phases: [
    { title: 'Tree and guard', detail: 'the exact tree, the rules on it and the push' },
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
- Other builders work in this worktree at the same time. Change only the files of your own tasks. When you need another unit's file, do not edit it, report it. Three teams build beside you: the locked bot start (fanout-run.cjs, dispatch.ts, sandbox.ts, definition.ts, posture.ts, run-record.ts, runner.ts, bot-check.cjs and the bot documents), the state folder with profile and program (factory-state.ts, profile.ts, factory.cjs) and the records, texts and GitHub client (records.ts, outgoing-text.ts, github-client.ts, github-app.ts, fake-github.ts). Never edit one of their files. Read them from disk for the real names, and read them again before you finish, because they may still change. The operator asked for the most work side by side, so your units start although tasks.md names another order.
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


const [tree, guard] = await parallel([
  () => build('the test world, the tree, the commit and the push', 'T013, T014, T015, T017. Your files: tests/support/factory-support.ts, factory/commit-build.ts and tests/factory-commit-build.vitest.ts. Another builder writes factory/diff-guard.ts with its test beside you: take the exact form of its input from plan.md section 3, and write in your report which form your change list has', null, { ...O, label: 'factory: tree + push', phase: 'Tree and guard' }),
  () => build('the guard rules on a change', 'T016. Your files: factory/diff-guard.ts and tests/factory-diff-guard.vitest.ts. Another builder writes factory/commit-build.ts and tests/support/factory-support.ts beside you, which make the change list that your rules read. Take the exact form from plan.md section 3, look at commit-build.ts on disk when it exists and agree with the real type before you finish', null, { ...O, label: 'factory: guard rules', phase: 'Tree and guard' }),
])
const review = await check('the tree, the guard and the commit (T013 to T017)', { tree, guard }, 'This is the wall between a bot and the repository, so spend most of your time on ways around it: renames, case changes, symbolic links, modes, submodules, git config, attributes, filters, hooks, replace refs, grafts, alternates, unusual file names, a tree that differs from what the guard read, and a remote head that moves between the read and the push. Two builders wrote the two halves, so first prove that the guard reads exactly the change list that the tree is built from.', { label: 'review: tree + guard', phase: 'Tree and guard' })
return { tree, guard, review }
