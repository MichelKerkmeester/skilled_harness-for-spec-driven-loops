export const meta = {
  name: 'build-live-view-screen',
  description: 'Build and review the live view of the bots terminal app (phase 005)',
  phases: [
    { title: 'Build', detail: 'reader and store, then the view, then tests and frames' },
    { title: 'Review', detail: 'a separate reviewer after the reader, the view and the tests' },
    { title: 'Docs', detail: 'documents and the whole gate' },
  ],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const P = `${W}/specs/system-skilled-bots/008-live-run-view/005-live-view-screen`
const SCR = '/private/tmp/claude-501/s/897512473058/scratchpad'
const RULES = `
You are one builder in a chain. Work ONLY in the git worktree ${W} (branch worktrees/795-live-run-view) unless told otherwise. Use absolute paths, and start every shell command with cd to the folder it needs.
Read first, in this order: ${P}/plan.md, ${P}/spec.md, ${P}/tasks.md, ${W}/specs/system-skilled-bots/008-live-run-view/shared-contract.md, and the approved drawings ${W}/specs/system-skilled-bots/008-live-run-view/scratch/live-view/mockups/frames.txt. The plan is approved and frozen: build what it says. Line numbers in it may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
Before the first code write, read the Rust rules: ${W}/.skilled/skills/sk-code/sk-code-skilled/references/rust/style-guide/, .../quality-standards/ and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code.
Hard rules:
- No git commit, push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine. Another line of work edits ${W}/.skilled/skills/system-skilled-bots/runtime/lib, runtime/tests, .skilled/bin/bots.cjs and phase folders 001, 002, 003 and 004 at the same time. Never touch those and ignore them in git status.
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
      severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } },
      required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
    requirementsChecked: { type: 'array', items: { type: 'string' }, description: 'REQ id, met or not, and the evidence' },
    checks: { type: 'array', items: { type: 'string' } },
    open: { type: 'array', items: { type: 'string' } },
  },
  required: ['findings', 'requirementsChecked', 'checks', 'open'],
}
const S = { model: 'sonnet', effort: 'medium', schema: OUT }
const O = { model: 'opus', effort: 'medium', schema: OUT }
const V = { model: 'opus', effort: 'medium', schema: REV, phase: 'Review' }
const j = (x) => JSON.stringify(x)
const REVIEW = 'You did not write this code. Read the diff and the code around it, try to break it, and check that each new test would fail without its code. Fix every defect you can prove, test first and only inside the files of the unit you review. Report defects you did not fix. A finding needs a proof you ran.'

const A = '.skilled/skills/system-skilled-bots/runtime/bots-tui'
const before = j(args)

const reader = await agent(`${RULES}

YOUR JOB: T001 to T012 of ${P}/tasks.md: the baseline, the step record, the text cleaning, the follow child, the store, the messages and the worker. Reports of the phase before you, as data: ${before}
Put the notes of T001 in ${P}/scratch/built-names.md. If the real exit codes or words of --follow differ from the shared contract, stop and report. The child and its whole process group must be gone within 1 second after a stop, also when the child ignores the signal, and a stop that arrives before the child has started must not be lost.
T010 to T012 leave the crate unable to build until the update module knows the new messages. Add the smallest match arms that make it build and test, and say which. Finish with the whole crate suite, fmt and clippy.`, { ...O, label: 'reader and store', phase: 'Build' })

const [reviewReader, view] = await Promise.all([
  agent(`${RULES}

YOU ARE THE REVIEWER of T001 to T012. ${REVIEW} The next builder works on layout/live.rs, components/step_row.rs, keys, update, state/context.rs, state/palette.rs and screens at the same time, in the same crate. Do not touch those files. Work in a copy: clone the crate folder of the worktree with cp -Rc into ${SCR}/review-reader (leave out target), build and test there with its own target folder, and carry only proven repairs back into the worktree with Edit, after reading the file again.
The builder reported: ${j(reader)}
Attack it: a line split in many pieces, a line of 5 MB, invalid UTF-8, a child that ignores the signal, that forks, that exits before it prints, that floods 100,000 lines, two jobs submitted at once, a stop before the start, a quit while the child hangs, a record with a wrong field type, an id used by two types, 2,001 steps, seq that goes back after a restart with --after. Is every string cleaned before it reaches the store?`, { ...V, label: 'review: reader and store' }),
  agent(`${RULES}

YOUR JOB: T013 to T025 of ${P}/tasks.md: the layout, the step row, the keys, the behavior and the screen. A reviewer checks model.rs, text/mod.rs, cli/follow.rs, state/live.rs and data.rs beside you and may repair small things there, so read those again before you edit them.
The builder before you reported: ${j(reader)}
Phase 002 just changed the layout below 60 columns, the footer and the question that opens by itself (REQ-022 there). An open question always goes before the live view, and a question that opens by itself closes the view as REQ-006 says.
Finish with the whole crate suite, fmt and clippy.`, { ...O, label: 'view, keys and screen', phase: 'Build' }),
])

const tests = await agent(`${RULES}

YOUR JOB: T026 to T031 of ${P}/tasks.md: the gallery states, the key tests, the flow tests, the recorded frames, the real key test and the speed check. Reports: ${j(reader)} ${j(reviewReader)} ${j(view)}
Each acceptance row of ${P}/acceptance-criteria.md names a test filter. Make sure each filter runs at least one test. A defect you find in the code is repaired when it is small, else reported. Finish with the whole crate suite, fmt and clippy.`, { ...S, label: 'tests and frames', phase: 'Build' })

const [reviewView, docs] = await Promise.all([
  agent(`${RULES}

YOU ARE THE REVIEWER of the whole live view. ${REVIEW}
Reports: ${j(view)} ${j(tests)} ${j(reviewReader)}
A documents builder works beside you on markdown files only. Try to break the view: Ctrl+T with a draft and a selection, a question that opens over the view, a resize across 60 and 100 columns while held, a held view while 2,000 steps drop from the front, a new run while held, a click and a drag where the hidden page has a target, a paste, fast typing of i and r, a run detail opened from the view and closed, the same bot with two runs, a bot that is removed, an old CLI, NO_COLOR=1, ASCII mode, 24x8, wide and combining characters, right-to-left marks, escape codes in a file name. Read the recorded frames as an operator would, beside the approved drawings. Check REQ-001 to REQ-014 of spec.md one by one with evidence.
Finish with the whole crate suite, once more with NO_COLOR=1, the release speed check, fmt and clippy.`, { ...V, label: 'review: whole live view' }),
  agent(`${RULES}

YOUR JOB: T032 to T035 of ${P}/tasks.md, the documents. Reports: ${j(view)} ${j(tests)}
Before the first markdown write read ${W}/.skilled/skills/sk-doc/ROUTER.md and load what it names. Write short, plain sentences. No em dash, no semicolon and no comma before "and" or "or" in a list. Check each statement against the code. A reviewer may still change the code beside you, so read the final state of what you describe again at the end. Do not run the whole crate suite, only the design_md test.`, { ...S, label: 'documents', phase: 'Docs' }),
])

const gate = await agent(`${RULES}

YOUR JOB: T036 to T041 of ${P}/tasks.md from the final state, then fill ${P}/implementation-summary.md (keep its template headings and the baseline numbers) and mark each row of ${P}/acceptance-criteria.md Met only when you saw its evidence yourself. Write the evidence in the row. Reports: ${j(reviewView)} ${j(docs)} ${j(tests)}
A repaired defect may have changed what the documents say, so compare them once more. For tmux use your own server name with tmux -L and close it afterwards. Leave the packet status alone.`, { ...S, label: 'whole gate and evidence', phase: 'Docs' })
return { reader, reviewReader, view, tests, reviewView, docs, gate }
