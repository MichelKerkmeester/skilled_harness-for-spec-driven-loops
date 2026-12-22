export const meta = {
  name: 'build-small-window-fixes',
  description: 'Build and review the five small-window changes of the bots terminal app (phase 002)',
  phases: [
    { title: 'Setup', detail: 'baseline and line breaks' },
    { title: 'Build', detail: 'early answer, units 1 to 5' },
    { title: 'Review', detail: 'separate reviewer per group' },
    { title: 'Docs', detail: 'design frames, documents, whole gate' },
  ],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const P = `${W}/specs/system-skilled-bots/008-live-run-view/002-small-window-fixes`
const CL = '/private/tmp/claude-501/s/415266061443/scratchpad/u5-clone'
const SCR = '/private/tmp/claude-501/s/415266061443/scratchpad'
const RULES = `
You are one builder in a chain. Work ONLY in the git worktree ${W} (branch worktrees/795-live-run-view) unless told otherwise. Use absolute paths, and start every shell command with cd to the folder it needs.
Read first, in this order: ${P}/plan.md, ${P}/spec.md, ${P}/tasks.md, ${W}/specs/system-skilled-bots/008-live-run-view/shared-contract.md sections 4 and 5, and the approved drawings ${W}/specs/system-skilled-bots/008-live-run-view/scratch/small-window/ (report.md, mocks.py). The plan is approved and frozen: build what it says. Line numbers in it may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
Before the first code write, read the Rust rules: ${W}/.skilled/skills/sk-code/sk-code-skilled/references/rust/style-guide/, .../quality-standards/ and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code.
Hard rules:
- No git commit, push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine. Another line of work edits ${W}/.skilled/skills/system-skilled-bots/runtime/lib, runtime/tests, .skilled/bin/bots.cjs and phase folders 001, 003 and 004 at the same time. Never touch those and ignore them in git status.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass. Changing an old expectation is allowed only when the approved plan changes that behavior.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new crate dependency. No paid model run. No bot run outside a test world.
- Cargo: set CARGO_BUILD_JOBS=8. Run one cargo command at a time. During work run the targeted tests, and split long commands into independent parts where that does not make two cargo builds of the same target folder wait on each other. In zsh $T does not split into words, so write the cargo command out.
- Put temporary files in ${SCR} only, never in the repository.
- When you finish a task, mark it [x] in ${P}/tasks.md with one short result line in plain words. Do not edit spec.md, plan.md, acceptance-criteria.md or implementation-summary.md unless your job says so.
- Golden frames: record only with BOTS_GOLDEN_WRITE=1, then read the diff of EVERY changed frame and judge it against the drawings. Report any frame that looks worse than before.
Your final text is data for the lead: be exact, name files and numbers, and never claim a check you did not run and read.`
const OUT = {
  type: 'object',
  properties: {
    done: { type: 'array', items: { type: 'string' }, description: 'task ids finished with their verify line observed' },
    notDone: { type: 'array', items: { type: 'string' }, description: 'task ids not finished and why' },
    deviations: { type: 'array', items: { type: 'string' } },
    checks: { type: 'array', items: { type: 'string' }, description: 'command and the result you read' },
    risks: { type: 'array', items: { type: 'string' } },
    notesForNext: { type: 'string' },
  },
  required: ['done', 'notDone', 'deviations', 'checks', 'risks', 'notesForNext'],
}
const REV = {
  type: 'object',
  properties: {
    findings: { type: 'array', items: { type: 'object', properties: {
      severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string', description: 'test or command output that shows it' }, fixed: { type: 'boolean' }, how: { type: 'string' } },
      required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
    requirementsChecked: { type: 'array', items: { type: 'string' }, description: 'REQ id, met or not, and the evidence' },
    checks: { type: 'array', items: { type: 'string' } },
    open: { type: 'array', items: { type: 'string' } },
  },
  required: ['findings', 'requirementsChecked', 'checks', 'open'],
}
const S = { model: 'sonnet', effort: 'medium', schema: OUT }
const O = { model: 'opus', effort: 'medium', schema: OUT }
const j = (x) => JSON.stringify(x)

phase('Setup')
const setup = await agent(`${RULES}

YOUR JOB: Phase 1 Setup of tasks.md, T003 and T004. T001 and T002 are done, the baseline is 1,258 passed, 0 failed, 1 ignored and stands in ${P}/implementation-summary.md. An earlier builder was stopped in the middle of T003: src/text/mod.rs holds its unfinished edit that was never compiled (git diff shows it: the function wide_words, the changed wrap_joined and the test a_long_path_breaks_at_a_slash). Read that edit first and judge it, keep what is right and simplify what is not. Its test was never seen failing, so prove it: run the new test against the old wrap_joined (put the old body back for one run by hand, never with git) and then against the new one. Then T004: correct only those old tests that pin the old break inside a path. Finish with the whole crate suite.`, { ...S, label: 'setup: line breaks', phase: 'Setup' })

// Unit 5 has files of its own. It is built in a copy so a half-written file of another unit never breaks its compile.
const unit5 = agent(`${RULES}

YOUR JOB: Unit 5 of plan.md, tasks T048 to T055. NOT T056, which records frames later.
SPECIAL PLACE: do not build this in the worktree. Build it in the copy ${CL}, whose crate is ${CL}/.skilled/skills/system-skilled-bots/runtime/bots-tui, with its own target folder. The copy has no .git. First copy the current src/text/mod.rs from the worktree crate over the one in the copy, plus any test file that the setup step changed: ${j(setup && setup.done)} ${j(setup && setup.notesForNext)}.
Before your first edit, make a plain folder copy of the crate's src and tests to ${SCR}/u5-before so that a diff can be made later.
You may change only: src/state/health.rs, src/state/palette.rs, src/layout/palette.rs, src/components/health_page.rs, src/components/help_panel.rs, src/components/first_run.rs, src/components/pane_frame.rs, src/components/palette_panel.rs, and old test expectations that this unit's approved behavior changes. If another file is needed, keep it to the smallest hunk and name it in the report.
In the copy run the tests of your units and then the whole crate suite. Golden frames of menu, help, run detail, health and first run will differ: do not record them, list which tests differ and why.
Do not tick tasks.md. In notesForNext write the exact list of changed files, and save a unified diff (diff -ru of ${SCR}/u5-before against the copy, for src and tests) at ${SCR}/u5.patch with paths relative to the crate folder.`, { ...S, label: 'unit 5: whole values (copy)', phase: 'Build' })

const unit1 = await agent(`${RULES}

The setup step reported: ${j(setup)}

YOUR JOB: the part "Early answer" (T005 to T008) and then Unit 1 (T009 to T025). This is the hardest unit. An answer must never be sent before every line of the question was drawn and while the whole chosen answer is on the screen. "Seen means drawn": the record is made after a frame was drawn without error, never in the reducer. Read all of the Unit 1 text in plan.md section 3 and the invariant in the affected surfaces section before you write.
Before the end run the whole crate suite, cargo fmt --check and clippy with --all-targets -- -D warnings.`, { ...O, label: 'early answer + unit 1', phase: 'Build' })

const unit6 = await agent(`${RULES}

The unit before you reported: ${j(unit1)}

YOUR JOB: tasks T068 to T071, requirement REQ-022 in spec.md, added after the plan froze because the operator hit the bug in the real app. Proven facts: with a waiting question on the shown page and the message box in typing mode, which is how the app starts, 1 and Enter write "chat --message" to the bot, and a click on the drawn answer does nothing. After Alt+N the same number, click and Enter answer correctly. A throwaway replay stands in ${SCR}/repro/tree/.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/repro.rs (it needs state.mouse = true for clicks). Read it first, and use open_card, waiting_walk, page_items and card_reply_at rather than a second path.
Rules of the behavior: the oldest waiting question of the SHOWN bot opens by itself, never one of another bot, so the page never jumps to another bot. It never opens over a draft with words, an open menu, help, health, run detail, rename, search or while the list holds the keys. A key already in the queue when the question opens must not answer it: seen means drawn, as in unit 1, and choosing alone sends nothing. Esc closes it for that question only. The two steps, pick and then send, stay. Text of a grant or an approval keeps its confirm line. Keep the Alt+N walk working.
Many old tests start with the composer focused while a question waits. Change such an expectation only where this requirement changes the behavior, and list each one with the reason.
Finish with the whole crate suite, fmt and clippy.`, { ...O, label: 'unit 6: question opens by itself', phase: 'Build' })

const review1 = await agent(`${RULES}

YOU ARE THE REVIEWER of the setup, the early answer fix, Unit 1 and Unit 6 (T068 to T071). You did not write this code. The builders reported:
${j(setup)}
${j(unit1)}
${j(unit6)}
Read the whole diff with git diff -- .skilled/skills/system-skilled-bots/runtime/bots-tui and the code around it. Try to break it. Hostile cases you must try yourself with tests or a throwaway test you remove again: a burst of Enter before a draw, a resize between choose and send, a question whose text changes while open, a failed draw, a mouse click on an answer, a typed answer longer than the area, questions with combining or wide characters, 24x8, 40x12, 80x12, Alt+N pressed twice before the read, Alt+N with an old draft, a read that fails and then succeeds, an owed question while the operator leaves the bot, a question that arrives in the middle of a typed word or between a word and Enter, a question that arrives while a message is being sent, two questions of one bot, a question that closes elsewhere, a click on an answer with a draft in the box, a click on an answer at 24, 57 and 120 columns. Check REQ-001, 002, 003, 006, 007, 008 and 022 one by one against the code and the tests, and check that each new test would fail without its fix.
Fix every defect you can prove, test first, inside the files of these units. Report defects you did not fix. A finding needs a proof. Finish with the whole crate suite, fmt and clippy.`, { model: 'opus', effort: 'medium', schema: REV, label: 'review: early answer + unit 1', phase: 'Review' })

const u5 = await unit5
const unit24 = await agent(`${RULES}

Reports so far. Unit 1: ${j(unit1)}. Unit 6: ${j(unit6)}. Its review: ${j(review1)}. Unit 5, built in the copy ${CL}: ${j(u5)}.

YOUR JOB, in this order:
1. Land Unit 5. Its diff is ${SCR}/u5.patch, with paths relative to the crate folder. Look at each hunk, apply it to the worktree crate with patch, and merge by hand where unit 1 changed the same file. Then run the tests of that unit in the worktree, do T056 (golden entries, read every changed frame) and tick T048 to T056.
2. Unit 2, T026 to T031.
3. Unit 4, T045 to T047.
Finish with the whole crate suite, fmt and clippy.`, { ...S, label: 'land unit 5, units 2 + 4', phase: 'Build' })

const unit3 = await agent(`${RULES}

Report of the units before you: ${j(unit24)}. Open points of the first review: ${j(review1 && review1.open)}.

YOUR JOB: Unit 3, T032 to T044: below 60 columns the app shows the list or the page. The zone that holds the keys decides, there is no second field. Delete what the plan names for deletion and leave no dead code. Text starts at column 2 below 60 columns through one function that copying also uses. An open question below 80 columns must still take the whole page after your change.
Finish with the whole crate suite, fmt and clippy.`, { ...O, label: 'unit 3: list or page', phase: 'Build' })

const review2 = await agent(`${RULES}

YOU ARE THE REVIEWER of units 2, 3, 4 and 5. You did not write this code. The builders reported:
${j(unit24)}
${j(unit3)}
${j(u5)}
Read the whole diff with git diff -- .skilled/skills/system-skilled-bots/runtime/bots-tui and the code around it. Try to break it: a click where the hidden view would be, copying by mouse at 24, 40, 59 and 60 columns, a resize across 60 and across 80 with each zone and with an open question, no bots, one bot, 30 bots, long names with the same start or the same ending, wide characters in names, a failed first read, a failed later read, a very long answer in run detail with the scroll end, a 24x8 window, NO_COLOR=1. Read the changed golden frames as an operator would, and compare them with the drawings of scratch/small-window. Check REQ-004, 005, 009 to 016 and 022 one by one, and check that each new test would fail without its fix. Check that no name the plan deletes is left under src.
Fix every defect you can prove, test first. Report defects you did not fix. A finding needs a proof. Finish with the whole crate suite, once more with NO_COLOR=1, fmt and clippy.`, { model: 'opus', effort: 'medium', schema: REV, label: 'review: units 2 to 5', phase: 'Review' })

const docs = await agent(`${RULES}

All five units are built and reviewed. Reports: ${j(unit24)} ${j(unit3)} ${j(review1)} ${j(review2)}

YOUR JOB: T057 to T065 and T067 of tasks.md: design frames, DESIGN.md, READMEs, user guide, architecture, screen reference, catalog and every playbook scenario in the table of plan.md section 5. Not T066, the lead runs the real terminal. The guide and the playbook must also say that a waiting question opens by itself and takes a click (REQ-022).
Before the first markdown write read ${W}/.skilled/skills/sk-doc/ROUTER.md and load what it names for README, catalog and playbook files. Write short, plain sentences. No em dash, no semicolon and no comma before "and" or "or" in a list.
USER-GUIDE.md, ARCHITECTURE.md and the playbook index may also hold changes of the runtime line. Read each again right before your edit, change only lines about the app and keep every other change.
Check each statement you write against the code. Then run the crate gate of plan.md section 5 from the final state, the two design file comparisons and the greps of the tasks. Then fill ${P}/implementation-summary.md (keep its template headings and the baseline numbers) and mark each row of ${P}/acceptance-criteria.md Met only when you saw its evidence yourself. Write the evidence in the row. Leave the packet status alone.`, { ...S, label: 'documents and whole gate', phase: 'Docs' })
return { setup, unit1, unit6, review1, u5, unit24, unit3, review2, docs }