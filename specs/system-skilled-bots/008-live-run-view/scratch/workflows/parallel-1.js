export const meta = {
  name: 'app-parallel-units',
  description: 'Build, review and land the parallel units of packet 008',
  phases: [
    { title: 'Small windows', detail: 'top line and hints, bots list rows, list or page' },
    { title: 'Live view', detail: 'the reader and the step store' },
    { title: 'Runtime', detail: 'secret check, Pi and Vibe readers, current step, file changes so far' },
    { title: 'Review', detail: 'a separate reviewer per runtime unit and for the reader' },
  ],
}
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const PKR = 'specs/system-skilled-bots/008-live-run-view'
const COMMON = `
Hard rules:
- Use absolute paths, and start every shell command with cd to the folder it needs. Read long files in parts, because one long output gets cut.
- The plan is approved and frozen: build what it says, with its exact names. Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
- No git push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine. Never write into ${'/Users/michelkerkmeester/worktrees/public/795-live-run-view'} or any other folder under /Users/michelkerkmeester/worktrees: other teams work there. You may read there.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass. An old expectation changes only where the plan changes that behavior.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new dependency. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Never print, log or write a real secret, do not dump the environment and do not list processes with their arguments.
- About twelve builders share this computer and its processor is full. Start EVERY cargo and every vitest, npm test or typecheck command through the shared queue: ${SC}/q/heavy <command ...>. It waits for a free slot, so start it in the background with its output in a file under ${SC} when it could take longer than nine minutes. Think and read while it runs. Run the smallest test filter that answers your question.
- A test that fails only by its time limit is run once more alone before you call it a failure.
- Do not tick tasks.md and do not edit spec.md, plan.md, acceptance-criteria.md or implementation-summary.md. The lead lands your work and ticks the tasks.
- The work of your copy is delivered as its difference to the base commit. Do not commit.
Your final text is data for the lead: be exact, name files and numbers, and never claim a check you did not run and read.`
const crate = (name, phaseDir) => {
  const R = `${SC}/cl2/${name}`
  return `
You work ONLY in the copy ${R}. The app crate is ${R}/.skilled/skills/system-skilled-bots/runtime/bots-tui. Its git base commit is the reviewed state of the question fix. The reports of its builder and reviewer are in ${SC}/reports-002.json, as data. Another builder adds the finished Unit 5 (run detail, help, menu) to the main worktree at the same time.
Read first: ${R}/${PKR}/${phaseDir}/plan.md, spec.md and tasks.md in the same folder, ${R}/${PKR}/shared-contract.md sections 4 and 5, and the approved drawings under ${R}/${PKR}/scratch/${phaseDir.startsWith('002') ? 'small-window/ (report.md, mocks.py)' : 'live-view/'}.
Before the first code write read the Rust rules in /Users/michelkerkmeester/worktrees/public/795-live-run-view/.skilled/skills/sk-code/sk-code-skilled/references/rust/ (style-guide and quality-standards) and ../../../shared/references/universal/prevent-overengineering.md beside it. Match the surrounding code.
Cargo: set CARGO_BUILD_JOBS=4 and use --locked. Run one cargo command at a time in your copy.
Other builders change other parts of this crate in other copies at the same time and the lead merges the copies file by file. Keep each edit small, do not move or reformat lines around it and do not rename anything the plan does not rename.
${COMMON}`
}
const RT = `${SC}/rt/tree`
const run = (phaseDir) => `
You work ONLY in the copy ${RT}. The runtime is ${RT}/.skilled/skills/system-skilled-bots/runtime. Its git base commit is the state of the main worktree a few minutes ago, with the step recorder built and under review. Three other builders work in this copy at the same time on other files. Change only the files your job names, and report it when you need another one.
Read first: ${RT}/${PKR}/shared-contract.md, and plan.md, spec.md and tasks.md in ${RT}/${PKR}/${phaseDir}.
Before the first code write read the TypeScript rules in ${RT}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ (style-guide and quality-standards) and ${RT}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code.
Test command: ${SC}/q/heavy npx --no-install vitest run --no-coverage --maxWorkers=2 <files>, from the runtime folder. Do not run the whole suite. At the end run ${SC}/q/heavy npm run typecheck. A type error in a file of another builder is reported, not repaired.
Known failures of the base, which are not yours: request-queue, spend-window, session-resume, cli-golden-output, egress and runner hold about 11 old expectations that the reviewer repairs in the main worktree.
${COMMON}`
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { done: list, notDone: list, deviations: list, files: { type: 'array', items: { type: 'string' }, description: 'every file changed or created, relative to the copy' }, checks: list, risks: list, notesForNext: { type: 'string' } }, required: ['done', 'notDone', 'deviations', 'files', 'checks', 'risks', 'notesForNext'] }
const REV = { type: 'object', properties: {
  findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } }, required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
  requirementsChecked: list, files: list, checks: list, open: list }, required: ['findings', 'requirementsChecked', 'files', 'checks', 'open'] }
const O = { model: 'opus', effort: 'medium', schema: OUT }
const S = { model: 'sonnet', effort: 'medium', schema: OUT }
const V = { model: 'opus', effort: 'medium', schema: REV, phase: 'Review' }
const j = (x) => JSON.stringify(x)
const REVIEW = 'You did not write this code. Read the diff to the base commit and the code around it, try to break it, and check that each new test would fail without its code. Fix every defect you can prove, test first and only inside the files of this unit. Report defects you did not fix. A finding needs a proof you ran.'
const P2 = '002-small-window-fixes'
const NOFRAMES = 'Add the golden entries your tasks name to tests/golden.rs, but deliver NO recorded frame file: record them in your copy, read each new frame and each changed frame against the drawings, then put the files under tests/golden and design back to the base with git show base-file > file. The lead records once after the merge. Finish with the whole crate suite apart from golden, plus fmt and clippy.'

const small = parallel([
  () => agent(`You are the builder of the top line, the key hints and the unread questions.${crate('u2', P2)}

YOUR JOB: Unit 2, T026 to T031, plus two decisions of the lead from the review of the question fix. First: hide the hint "Enter arm" while nothing is chosen, because Enter then does nothing. Second: words typed at an open question lose a first letter t, because t opens the typed line. Nothing the operator types may be lost, so drop t as a shortcut there: any letter starts the typed answer with that letter, and the hint says so in its own words. Change the old expectations of t followed by text, and list each one. Files for this: src/keys/overlay.rs, src/components/footer_keys.rs, src/update/overlay.rs and their tests. ${NOFRAMES}`, { ...S, label: 'unit 2: top line + hints', phase: 'Small windows' }),
  () => agent(`You are the builder of the rows of the bots list.${crate('u4', P2)}

YOUR JOB: Unit 4, T045 to T047. Phase 006 will later put the current step on the second line of a working bot, so leave that line easy to extend, without building it. ${NOFRAMES}`, { ...S, label: 'unit 4: bots list rows', phase: 'Small windows' }),
  () => agent(`You are the builder of the list-or-page layout.${crate('u3', P2)}

YOUR JOB: Unit 3, T032 to T044: below 60 columns the app shows the list or the page. The zone that holds the keys decides, there is no second field. Delete what the plan names for deletion and leave no dead code. Text starts at column 2 below 60 columns through one function that copying also uses. An open question below 80 columns must still take the whole page after your change. A waiting question of the shown bot opens by itself (REQ-022): on a narrow start with a waiting question decide from the spec which view shows, and say what you chose. ${NOFRAMES}`, { ...O, label: 'unit 3: list or page', phase: 'Small windows' }),
])

const live = (async () => {
  const b = await agent(`You are the builder of the step reader and the step store of the live view.${crate('live', '005-live-view-screen')}

YOUR JOB: T001 to T012 of phase 005: the baseline, the step record, the text cleaning, the follow child, the store, the messages and the worker. Put the notes of T001 in ${SC}/cl2/live/${PKR}/005-live-view-screen/scratch/built-names.md. The recorder and bots show --follow are built: read .skilled/bin/bots.cjs, runtime/lib/run-follow.ts and runtime/lib/run-steps.ts in ${RT}. If the real exit codes or words of --follow differ from the shared contract, say so and follow the real ones. The child and its whole process group must be gone within 1 second after a stop, also when the child ignores the signal, and a stop that arrives before the child has started must not be lost.
T010 to T012 leave the crate unable to build until the update module knows the new messages. Add the smallest match arms that make it build and test, and say which. Finish with the whole crate suite, fmt and clippy.`, { ...O, label: 'live view: reader + store', phase: 'Live view' })
  const r = await agent(`YOU ARE THE REVIEWER of the step reader and the step store of the live view (T001 to T012 of phase 005). ${REVIEW}${crate('live', '005-live-view-screen')}

The builder reported: ${j(b)}
Attack it: a line split in many pieces, a line of 5 MB, invalid UTF-8, a child that ignores the signal, that forks, that exits before it prints, that floods 100,000 lines, two jobs submitted at once, a stop before the start, a quit while the child hangs, a record with a wrong field type, an id used by two types, 2,001 steps, seq that goes back after a restart with --after. Is every string cleaned before it reaches the store? Finish with the whole crate suite, fmt and clippy.`, { ...V, label: 'review: reader + store' })
  return { b, r }
})()

const runtime = parallel([
  async () => {
    const b = await agent(`You are the builder of the secret check for prompts and messages.${run('003-step-recorder-and-follow')}

YOUR JOB: two things that close phase 003.
1. T060: let findSecretLiteral find the line forms that createSecretRedactor uses for a value of several lines. Your files: lib/dispatch.ts (only the function findSecretLiteral), lib/secret-matcher.ts and tests/dispatch.vitest.ts. An armor line and a line of one repeated character stay allowed. Another builder edits the Vibe parts of lib/dispatch.ts, so read the file again right before each edit.
2. Decide with a test whether a line under 16 characters of a stored value of several lines, printed alone, and grep output with a file and line prefix before a line of that value, still pass the recorder. REQ-002 of phase 003 says no string of any record holds a stored secret. A long line behind a prefix must be removed. A short line alone may stay when removing it would hit ordinary text. Then give the lead one plain sentence for the known limits of USER-GUIDE.md.`, { ...S, label: 'secret check of prompts', phase: 'Runtime' })
    const r = await agent(`YOU ARE THE REVIEWER of the secret check for prompts and messages. ${REVIEW}${run('003-step-recorder-and-follow')}

The builder reported: ${j(b)}
Attack it: does any stored value of several lines still pass findSecretLiteral when it is indented, quoted, joined with \\n, cut in half, base64 or JSON escaped, with CRLF? Does ordinary text with a common line, such as a closing brace, a dashed line or a short word, now get refused? Check REQ-002, REQ-015 and AC-015 of phase 003 with evidence.`, { ...V, label: 'review: secret check' })
    return { b, r }
  },
  async () => {
    const b = await agent(`You are the builder of the Pi and Vibe step readers.${run('004-pi-and-vibe-steps')}

YOUR JOB: the part of phase 004 that needs no change of the recorder or the runner: T001, T003 to T006 and T008 to T010, and of T007 only readVibeStreamFinalText, the format vibe-stream and their use in runAnswerText. Your files: lib/run-steps.ts, tests/run-steps.vitest.ts, tests/fixtures/run-steps/, tests/fixtures/stub-executor/vibe-stub.cjs, lib/run-record.ts (only the type outputFormat) and the Vibe parts of lib/dispatch.ts. Leave runner.ts and run-steps-recorder.ts alone and write for the next builder what T007, T011, T012 and T013 still need there. Another builder edits findSecretLiteral in lib/dispatch.ts, so read the file again right before each edit. Read the installed Pi documents docs/session-format.md and the installed Vibe package source for the real shapes, read only.`, { ...O, label: 'Pi + Vibe readers', phase: 'Runtime' })
    const r = await agent(`YOU ARE THE REVIEWER of the Pi and Vibe step readers. ${REVIEW}${run('004-pi-and-vibe-steps')}

The builder reported: ${j(b)}
Attack it: a Vibe stream whose last assistant message is discarded, whose text holds a question block, or that ends without an answer. A Vibe run with exit code 3 in the export. A Pi call without a result, a branch in the session tree, a line cut in the middle, an unknown entry type. Live steps off: is the command line the one of today? previousContent must never reach a record. Does each reader keep to the field list and the size limits of the shared contract?`, { ...V, label: 'review: Pi + Vibe readers' })
    return { b, r }
  },
  async () => {
    const b = await agent(`You are the builder of the current step in the activity read.${run('006-chat-and-bots-list-steps')}

YOUR JOB: the runtime part of phase 006: T002 to T008, T023 and T024. Your files: lib/activity.ts, lib/status.ts, lib/run-control.ts, lib/README.md, tests/activity.vitest.ts, tests/run-control.vitest.ts, tests/timeline.vitest.ts and the file specs/system-skilled-bots/003-openbot-parity-build/contracts/cli-json.md. Do not touch bots-tui. Before the first markdown edit read ${RT}/.skilled/skills/sk-doc/ROUTER.md and load what it names.`, { ...S, label: 'current step in activity', phase: 'Runtime' })
    const r = await agent(`YOU ARE THE REVIEWER of the current step in the activity read. ${REVIEW}${run('006-chat-and-bots-list-steps')}

The builder reported: ${j(b)}
Attack it: events.jsonl as a link, a folder, a pipe, unreadable, empty, 8 MB large, with a half last line, with a newer version, with only an end record, replaced while it is read, with a title that holds escape codes or a secret form. How long does the read take for 30 bots? Does a step title reach any text output? Does a bot run ever see a step of another bot? Check REQ-001 to REQ-003 with evidence.`, { ...V, label: 'review: current step' })
    return { b, r }
  },
  async () => {
    const b = await agent(`You are the builder of the file changes so far of a Codex run.${run('007-step-search-and-depth')}

YOUR JOB: T001, T004, T005, T006 and T010 of phase 007: the new module lib/run-steps-diff.ts with its tests in tests/run-steps-diff.vitest.ts, one row in lib/README.md and one sentence in ${PKR}/shared-contract.md. Leave run-steps-recorder.ts and runner.ts alone and write for the next builder what T007 to T009 need there. The repository of a bot is hostile input: git never runs inside the tree in a way that lets its config, attributes, filters, hooks or alternates start a program.`, { ...O, label: 'file changes so far', phase: 'Runtime' })
    const r = await agent(`YOU ARE THE REVIEWER of the file changes so far of a Codex run. ${REVIEW}${run('007-step-search-and-depth')}

The builder reported: ${j(b)}
The bot's tree is hostile input. Plant a textconv, a diff driver, a filter, fsmonitor, core.hooksPath, core.worktree, an include, alternates, a replace ref, a gitdir file that points elsewhere, a link inside a folder of the path, a file swapped for a link between the check and the read, a pipe, a huge file, a binary file, an ignored file, a path with .. or a line break, and environment variables that git reads. Prove for each that nothing runs and nothing outside the tree is read. Check REQ-001 to REQ-003 with evidence.`, { ...V, label: 'review: file changes' })
    return { b, r }
  },
])

const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const main = (what) => `
You work in the main worktree ${W}. ${what}
- The app crate there is ${W}/.skilled/skills/system-skilled-bots/runtime/bots-tui and the runtime is ${W}/.skilled/skills/system-skilled-bots/runtime.
- The sentence below that forbids writing under /Users/michelkerkmeester/worktrees does not hold for you in this one worktree. No commit. You may tick your own tasks in tasks.md with one short result in plain words.
${COMMON}`
const MERGE = 'Merge file by file with git merge-file -p <file in the main worktree> <that file at the base commit of the copy> <file in the copy>, where the base file comes from git -C <copy> show HEAD:<path>. List the changed files of a copy with git -C <copy> status --porcelain. Read every conflict and every file that two units changed, and keep the behavior of both. Take only the files of the unit, never a recorded frame.'
const land5 = agent(`You are the builder who adds the finished Unit 5 of phase 002 to the main worktree.${main('Other builders work in copies, and a reviewer works on the TypeScript runtime there. Touch only the app crate and tasks.md of phase 002.')}

The patch ${'/private/tmp/claude-501/s/415266061443/scratchpad/u5.patch'} was applied by a builder who was then stopped, and T056 is perhaps half done. The reviewed state before it is /private/tmp/claude-501/s/867116594628/scratchpad/hotfix/crate. Compare both folders without target, check that every hunk of the patch is in, and remove the .orig files that patch left behind (compare each with the reviewed state first). Then do T056 of ${W}/${PKR}/002-small-window-fixes/tasks.md: record, read every changed frame against ${W}/${PKR}/scratch/small-window. Set CARGO_BUILD_JOBS=4. Finish with the whole crate suite, fmt and clippy and tick T048 to T056.`, { ...S, label: 'land unit 5', phase: 'Small windows' })

const review3 = agent(`YOU ARE THE REVIEWER of the step recorder, the runner and the whole of phase 003. ${REVIEW} All units of that phase are finished, so you may repair any file of that phase when the defect needs it.${main('Other builders work in copies, and one works in the app crate bots-tui, which you do not touch.')}
Read ${W}/${PKR}/shared-contract.md and plan.md, spec.md, tasks.md and acceptance-criteria.md in ${W}/${PKR}/003-step-recorder-and-follow. The reports of the builder of the recorder and of the reviewer of the live part are in ${SC}/reports-003.json: read notesForNext and the open findings there first. A reviewer before you was stopped by a handover. Its repairs stand in the worktree without a report: git diff shows them and ${SC}/rt/tree holds the state of about ten minutes after it began.
Decisions of the lead: the last message of a Codex run counts as its answer only after turn.completed, so add that line to the Codex children in the tests and one test for a stream that stops without a closing event. The task record in events.jsonl may hold the prompt, because the shared contract asks for it, so the two old tests in runner.vitest.ts give way. You own runner, spend-window, session-resume, egress, request-queue and cli-golden-output .vitest.ts for the old expectations that live steps changed. Never weaken one beyond that. Break the import cycle of dispatch.ts and sandbox.ts. A stop with a slow recorder must end within 2 seconds more than a stop without steps.
Attack the wiring: every path that closes a run (normal, parked, refused before the folder exists, refused after, thrown, signalled, lease lost, cost cap, output cap, stall, later close of a killed run, a retry of the same request, a resumed run) must give exactly one end record or no file at all. Kill the worker in the middle, fill the disk path with an unwritable folder, replace events.jsonl by a link, let the end-of-run scan rename the file, let the worker still write after stop, let two runs share a folder, let the runner get SIGTERM while the worker cleans slow text. Check that the worker cannot keep the process alive, that no listener or port leaks over many runs, that tokens reach addSecret before output, that no step text reaches a delivery, a notice, a next prompt or the memory, and that a run with live_steps false is the run of today. Check REQ-001 to REQ-012 and REQ-014 one by one with evidence.
Then do T051 to T054: typecheck, the whole suite as 4 shards (--shard=i/4 --maxWorkers=2, two shards at a time), the scope check and the comment check, plus node ${W}/.skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs --files <the changed code files> from ${W}. Report the exact numbers per shard and their sum.`, { ...V, label: 'review: recorder and phase 003' })

const smallDone = (async () => {
  const [units, five] = await Promise.all([small, land5])
  const land = await agent(`You are the builder who puts Units 2, 3 and 4 of phase 002 into the main worktree.${main('Another builder may work on the TypeScript runtime there. Touch only the app crate and tasks.md of phase 002.')}

The units are finished in the copies ${SC}/cl2/u2, ${SC}/cl2/u4 and ${SC}/cl2/u3. Reports: ${j(units)}. Unit 5 is already in: ${j(five)}.
Land them in the order u2, u4, u3. ${MERGE} After each one run the lib and panes tests. Then record the golden frames once and read every changed frame against ${W}/${PKR}/scratch/small-window. Set CARGO_BUILD_JOBS=4. Finish with the whole crate suite, fmt and clippy, and tick T026 to T047 with what you observed.`, { ...O, label: 'land units 2, 3 and 4', phase: 'Small windows' })
  const review = await agent(`YOU ARE THE REVIEWER of Units 2, 3, 4 and 5 of phase 002. ${REVIEW}${main('Another builder may work on the TypeScript runtime there. Touch only the app crate.')}

Read plan.md, spec.md and acceptance-criteria.md in ${W}/${PKR}/002-small-window-fixes. Reports: ${j(units)} ${j(five)} ${j(land)}
Try to break it: a click where the hidden view would be, copying by mouse at 24, 40, 59 and 60 columns, a resize across 60 and across 80 with each zone and with an open question, no bots, one bot, 30 bots, long names with the same start or ending, wide characters in names, a failed first read, a failed later read, a very long answer in run detail with the scroll end, a 24x8 window, NO_COLOR=1, a typed answer that starts with t. A closed question at 24x8, 80x8 and 30x10 must show its question line and its answers, or say how many lines are below. Read the changed frames as an operator would and compare them with the drawings. Check REQ-004, 005, 009 to 016 and 022 one by one. Check that no name the plan deletes is left under src.
Finish with the whole crate suite, once more with NO_COLOR=1, fmt and clippy.`, { ...V, label: 'review: units 2 to 5' })
  return { units, five, land, review }
})()
const runtimeDone = (async () => {
  const [units, phase3] = await Promise.all([runtime, review3])
  const land = await agent(`You are the builder who puts four reviewed runtime units into the main worktree.${main('Other builders may work in the app crate bots-tui, which you do not touch.')}

They are finished in the one copy ${RT}: the secret check of prompts, the Pi and Vibe readers, the current step in the activity read and the file changes so far. Reports: ${j(units)}. The review of phase 003 in the main worktree: ${j(phase3)}.
${MERGE} Then wire what the reports leave for the next builder in run-steps-recorder.ts and runner.ts: T007, T011, T012 and T013 of phase 004, and T007 to T009 of phase 007 (plans in ${W}/${PKR}). The stall rules of T013 are the riskiest part: a healthy Pi run whose session file is not found yet must never be ended. Stop before the paid runs, which are the lead's.
Finish with the typecheck and the whole suite as 4 shards (--maxWorkers=2, two at a time), and tick the finished tasks in phases 003, 004, 006 and 007.`, { ...O, label: 'land + wire runtime units', phase: 'Runtime' })
  return { units, phase3, land }
})()
const [app, rt, liveView] = await Promise.all([smallDone, runtimeDone, live])
return { app, rt, liveView }
