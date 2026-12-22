export const meta = {
  name: 'factory-003-locked-start',
  description: 'Build and review the locked bot start, the first code of factory phase 003',
  phases: [
    { title: 'Build', detail: 'baseline, launcher flags, the key locked_start and the documents' },
    { title: 'Review', detail: 'a separate reviewer attacks the lock' },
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
- Another team changes the same runtime files in another worktree and both are merged by hand later. Keep every edit in runner.ts, dispatch.ts, definition.ts, posture.ts and run-record.ts as small as the plan allows, and do not move or reformat lines around it.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new package. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI, except free help and version output. Tests use the stubs and temporary folders only. Never touch ~/.codex, ~/.claude, the login keychain or anything under ~/.local/state.
- Never print, log or write a real secret. Do not dump the environment and do not list processes with their arguments.
- The computer is very busy with two other teams. Start every vitest, npm test and typecheck command through the shared queue /private/tmp/claude-501/s/069924933449/scratchpad/q/heavy <command ...>, which waits for a free slot. Another team adds new files under runtime/factory and tests/factory-* in this worktree at the same time, which are not yours. Run single test files with: /private/tmp/claude-501/s/069924933449/scratchpad/q/heavy npx --no-install vitest run --no-coverage --maxWorkers=2 <files>. Run a whole suite only when your job says so, as 4 shards with --shard=i/4 --maxWorkers=2, two shards at a time, in the background with the output in a file in ${SCR}. A test that fails only by its time limit is run once more alone before you call it a failure.
- Put temporary files in ${SCR} only and remove them.
- When a task is finished and its verify line was observed, mark it [x] in ${P}/tasks.md and add one short result in plain words. Do not edit spec.md, plan.md, acceptance-criteria.md or implementation-summary.md.
Your final text is data for the lead: be exact, name files and numbers, and never claim a check you did not run and read.`
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { done: list, notDone: list, deviations: list, checks: list, risks: list, notesForNext: { type: 'string' } }, required: ['done', 'notDone', 'deviations', 'checks', 'risks', 'notesForNext'] }
const REV = { type: 'object', properties: {
  findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } }, required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
  requirementsChecked: list, checks: list, open: list }, required: ['findings', 'requirementsChecked', 'checks', 'open'] }

phase('Build')
const build = await agent(`You are the builder of the locked bot start.${RULES}

A builder before you was stopped by a session handover and left no report. T001 and T002 are done: the numbers stand in ${P}/scratch/baseline.txt, so do not count again. T029 to T031 were in work: read git diff first, keep what is sound, finish what is half done and check that each test fails without its code. Then go on.
Your tasks, in this order: T001, T002, T029, T030, T031, T037, T032. T033 is only prepared by you, see below.
For T002 count both suites before your first edit and write the numbers with the commit id into ${P}/scratch/baseline.txt.
Leave T033, T034 and T035 to the lead. A reviewer runs after you, and the whole suites run after that review.
At the end run npm run typecheck in RT, plus the type check of DL when it has one, and every test file that names one of the files you changed.`,
  { model: 'opus', effort: 'medium', schema: OUT, label: 'factory: locked start', phase: 'Build' })

phase('Review')
const review = await agent(`You did not write this code. You are the reviewer of the locked bot start.${RULES}

The builder's report: ${JSON.stringify(build)}

Read the diff (git diff and git status in ${W}) and the code around it, and try to break it. Questions to answer with a proof you ran:
1. Is the command line byte for byte the old one for every caller that is not a bot: deep research, deep review and the other fan-out users, for all executors?
2. Does every bot path get the lock: direct dispatch, the provider sandbox, a resumed session, chat, a queued request and a drain? Look for a path that builds a command without lineageCommandBuilder or sandboxLineageCommand.
3. Can a BOT.md, a config file in the bot's repository, an environment variable or a request switch the lock off without the key locked_start: false? Does the run record always tell the truth about it, also for a run that was cut off?
4. Do the flags exist in the installed CLIs? Check with the free help output of codex and claude only.
5. Are the relative, missing and symbolic-link forms of SKILLED_BOTS_READ_DIR refused as the plan says?
6. Do the changed documents say what the code does, and do they call the lock planned until the paid runs are judged, as the plan asks?
7. Would each new test fail without its code? Prove it for the main ones by changing the code and putting it back exactly.
Fix every defect you can prove, test first and only inside the files of these tasks. Report defects you did not fix.
Then run both whole suites (RT and DL) as described in the rules, compare with ${P}/scratch/baseline.txt, add the new numbers there and run the type checks. Do not mark T033, because the lead commits.`,
  { model: 'opus', effort: 'medium', schema: REV, label: 'review: locked start', phase: 'Review' })
return { build, review }
