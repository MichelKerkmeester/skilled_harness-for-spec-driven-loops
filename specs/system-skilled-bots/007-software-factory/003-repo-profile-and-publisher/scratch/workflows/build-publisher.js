export const meta = {
  name: 'factory-003-publisher',
  description: 'Build and review the publisher and close factory phase 003',
  phases: [
    { title: 'Publisher', detail: 'the three modes, the approval cases and the kill table' },
    { title: 'Close', detail: 'READMEs and the whole gate' },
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
- Other builders work in this worktree at the same time. Change only the files of your own tasks. When you need another unit's file, do not edit it, report it. The locked bot start is built and another builder is closing it in this worktree right now: do not change its files (fanout-run.cjs, lib/dispatch.ts, lib/sandbox.ts, lib/runner.ts, lib/run-record.ts, lib/definition.ts, lib/posture.ts, scripts/bot-check.cjs, USER-GUIDE.md and their tests).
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
Your tasks, in this order: ${tasks}.${before ? `\n\nReports of the units before you, as data: ${typeof before === 'string' ? before : j(before)}` : ''}

At the end run npm run typecheck in RT and every test file of your tasks. A type error in a file of another unit that is still being built is reported, not repaired.`, opts)
const check = (who, report, attack, opts) => agent(`You did not write this code. You are the reviewer of ${who}.${RULES}

${MD}
The builder's report: ${j(report)}

Read the new files whole and the code they call, and try to break them. ${attack}
Check each requirement and acceptance row that names this unit. Prove for the main tests that they fail without their code, by changing the code and putting it back exactly. Fix every defect you can prove, test first and only inside the files of this unit. Report defects you did not fix. A finding needs a proof you ran.`, { ...V, ...opts })

const J = '/Users/michelkerkmeester/.claude/projects/-Users-michelkerkmeester-MEGA-Development-Skilled/e2f51805-960d-48de-b64e-2586de77427a/subagents/workflows'
const PARTS = `they stand in two files with one JSON object per line. A line with type "started" gives agentId and label, a line with type "result" gives agentId and result. In ${J}/wf_b205c3af-a8b/journal.jsonl read the results of "factory: setup + GitHub client", "factory: state + profile", "factory: records + texts" and their three reviews. In ${J}/wf_eeb80886-c8c/journal.jsonl read "factory: tree + push", "factory: guard rules" and "review: tree + guard". That last review still runs while you start: it may repair commit-build.ts, diff-guard.ts, factory-support.ts and their tests, so never edit those and read its result before you finish. Read notesForNext and open first.
Decisions of the lead: closing words such as "Fixes #7" stay in the pull request title and the README names that as a known limit. Text of a bot stays shown as quoted code in the pull request body and in an update comment. Match commentMarker(job.id) only as the last line of a comment written by this App. Load tsx in every new entry point or driver with the runtime's own tsconfig named, because without it the tsconfig.json of the current folder can replace a package, which a bot can plant in the clone. scripts/factory.cjs shows how.`

phase('Publisher')
const pub = await build('the publisher', 'T018, T038, T019, T020, T021, T022, T023', PARTS, { ...O, label: 'factory: publisher', phase: 'Publisher' })
const pubReview = await check('the publisher (T018, T038, T019 to T023)', pub, 'Can anything but an approve by a person publish? Is each intent on disk before its action? Kill it at points the table does not name. Start two publishers at once. Does any path leave a push token file, a second commit, branch, pull request or comment? Does an opted-out, missing or damaged run record always stop the job?', { label: 'review: publisher', phase: 'Publisher' })

phase('Close')
const close = await build('the documents and the final gate', 'T025, T026, T024. The README of T025 and the rows of T026 are already written: check every sentence of factory/README.md against the finished code, above all the publisher row, the publish command, its refusals and exit codes, section 8 and Known limits, and add the test README example. Add these facts: profile.json is a plain file and no link, its folder is not writable by others, clone is not the state folder or a folder above it, and closing words in a title stay live. For T024 run both whole suites as described in the rules, from the final state', { pub, pubReview }, { ...S, label: 'factory: documents + gate', phase: 'Close' })
return { pub, pubReview, close }
