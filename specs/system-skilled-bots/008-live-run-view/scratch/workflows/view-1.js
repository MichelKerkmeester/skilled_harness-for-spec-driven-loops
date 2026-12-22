export const meta = {
  name: 'live-view-parts',
  description: 'Build and review the drawing and the keys of the live view, side by side',
  phases: [
    { title: 'Build', detail: 'the step row and layout beside the keys and behavior' },
    { title: 'Review', detail: 'a separate reviewer per part' },
  ],
}
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const PKR = 'specs/system-skilled-bots/008-live-run-view'
const j = (x) => JSON.stringify(x)
const crate = (name) => {
  const R = `${SC}/cl3/${name}`
  return `
You work ONLY in the copy ${R}. The app crate is ${R}/.skilled/skills/system-skilled-bots/runtime/bots-tui. Its git base commit holds the finished step reader and step store of the live view (src/cli/follow.rs, src/state/live.rs, src/data.rs, src/model.rs). Their builder reported, as data: ${j(args)}
A reviewer checks those files at the same time in another copy and may repair small things there.
Read first: ${R}/${PKR}/005-live-view-screen/plan.md (section 3 is your contract), spec.md and tasks.md in the same folder, ${R}/${PKR}/shared-contract.md sections 1, 2, 4 and 5, and the approved drawings ${R}/${PKR}/scratch/live-view/mockups/frames.txt.
Before the first code write read the Rust rules in ${W}/.skilled/skills/sk-code/sk-code-skilled/references/rust/ (style-guide and quality-standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code.
Cargo: set CARGO_BUILD_JOBS=4 and use --locked. Run one cargo command at a time in your copy.
Other builders change other parts of this crate in other copies and the lead merges the copies file by file. Keep each edit small, do not move or reformat lines around it and do not rename anything the plan does not rename.

Hard rules:
- Use absolute paths, and start every shell command with cd to the folder it needs. Read long files in parts, because one long output gets cut.
- The plan is approved and frozen: build what it says, with its exact names. Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
- No git push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine. Never write into any folder under /Users/michelkerkmeester/worktrees: other teams work there. You may read there.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass. An old expectation changes only where the plan changes that behavior.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new dependency. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Never print, log or write a real secret, do not dump the environment and do not list processes with their arguments.
- Many builders share this computer. Start EVERY cargo command through the shared queue: ${SC}/q/heavy <command ...>. It waits for a free slot, so start it in the background with its output in a file under ${SC}/cl3 when it could take longer than nine minutes. Think and read while it runs. Run the smallest test filter that answers your question.
- A test that fails only by its time limit is run once more alone before you call it a failure.
- Do not record golden frames and do not tick tasks.md. Do not edit spec.md, plan.md, acceptance-criteria.md or implementation-summary.md. Do not commit. Your work is delivered as its difference to the base commit.
Your final text is data for the lead: be exact, name files and numbers, and never claim a check you did not run and read.`
}
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { done: list, notDone: list, deviations: list, files: { type: 'array', items: { type: 'string' }, description: 'every file changed or created, relative to the copy' }, checks: list, risks: list, notesForNext: { type: 'string' } }, required: ['done', 'notDone', 'deviations', 'files', 'checks', 'risks', 'notesForNext'] }
const REV = { type: 'object', properties: {
  findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } }, required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
  requirementsChecked: list, files: list, checks: list, open: list }, required: ['findings', 'requirementsChecked', 'files', 'checks', 'open'] }
const O = { model: 'opus', effort: 'medium', schema: OUT, phase: 'Build' }
const V = { model: 'opus', effort: 'medium', schema: REV, phase: 'Review' }
const REVIEW = 'You did not write this code. Read the diff to the base commit and the code around it, try to break it, and check that each new test would fail without its code. Fix every defect you can prove, test first and only inside the files of this unit. Report defects you did not fix. A finding needs a proof you ran.'

const draw = (async () => {
  const b = await agent(`You are the builder of the drawing of one step and of the areas of the live view.${crate('draw')}

YOUR JOB: T013, T014 and T026 of phase 005, plus T017 of ${PKR}/007-step-search-and-depth/tasks.md (the label "all changes so far"). Your files: src/style/metrics.rs, src/layout/live.rs, src/components/step_row.rs, the mod.rs line of each new module, tests/gallery.rs and tests/gallery/states.rs. Another builder writes the keys and the behavior beside you and calls your layout with exactly these forms: areas(state) -> LiveAreas {title, strip, steps, status} and step_rows(step, open, width) -> Vec<StepLine>, where a StepLine holds plain text and a kind. Keep them. When a new module makes the crate warn about unused code, allow nothing: say it and let the gallery and unit tests use it.
The operator reads this on a phone-sized window and in a large one, so draw 24, 40, 59, 80 and 120 columns and compare each with the drawings by eye. Test wide characters, combining marks, a right-to-left mark, an escape code in a file name, a line of 5,000 characters, an edit without a patch, a patch without @@, a command with empty output, cut output and an unknown kind. No row may be wider than its width and none may be empty by mistake.
Finish with the whole crate suite, fmt and clippy.`, { ...O, label: 'step row + areas' })
  const r = await agent(`YOU ARE THE REVIEWER of the step row and the areas of the live view (T013, T014, T026 of phase 005 and T017 of phase 007). ${REVIEW}${crate('draw')}

The builder of this unit reported: ${j(b)}
Attack it with 2,000 steps at 160 columns (how long does wrapping all of them take), every record kind and state at 24 to 120 columns, hostile text in every field, a title of only spaces, a plan of 40 items, a fact longer than the row, a running step whose clock runs backward, NO_COLOR=1 and ASCII mode. Compare what it draws with the drawings and with the table of section 3 part 8, row by row. Finish with the whole crate suite, fmt and clippy.`, { ...V, label: 'review: step row + areas' })
  return { b, r }
})()

const keys = (async () => {
  const b = await agent(`You are the builder of the keys and the behavior of the live view.${crate('keys')}

YOUR JOB: T015 to T022 of phase 005, plus T016 and T017 of ${PKR}/006-chat-and-bots-list-steps/tasks.md (Alt+J and Alt+K inside the live view, without the footer hint). Your files: src/keys/mod.rs, src/keys/live.rs, src/keys/shell.rs, src/keys/chat.rs, src/keys/health.rs, src/keys/tests.rs, src/state/context.rs, src/state/palette.rs, src/update/live.rs, src/update/mod.rs, src/update/shell.rs and their tests. Another builder writes src/layout/live.rs and src/components/step_row.rs beside you. You need two functions of it: areas(state) -> LiveAreas {title, strip, steps, status} and step_rows(step, open, width) -> Vec<StepLine>, where a StepLine holds plain text and a kind. Write a small layout/live.rs of your own with those forms so that you can build and test, and say clearly in your report that this file is NOT part of your delivery.
The screen comes later (src/screens and src/components/footer_keys.rs), so leave those alone.
Phase 002 changes the layout below 60 columns, the footer and the question that opens by itself in other copies. An open question always goes before the live view, and a question that opens by itself closes the view as REQ-006 says.
Write the flow tests that need no drawing as unit tests of update/live.rs: open and close, one reader at most, a held place while steps drop from the front, a new run while held, a failed reader that starts again with --after, an old CLI that is asked once, Alt+J in the view.
Finish with the whole crate suite, fmt and clippy.`, { ...O, label: 'keys + behavior' })
  const r = await agent(`YOU ARE THE REVIEWER of the keys and the behavior of the live view (T015 to T022 of phase 005, T016 and T017 of phase 006). ${REVIEW}${crate('keys')}

The builder of this unit reported: ${j(b)}
Attack it: Ctrl+T with a draft and a selection, from every context, a question that opens over the view, a resize across 60 and 100 columns while held, a held view while 2,000 steps drop from the front, a new run while held, a click and a drag where the hidden page has a target, a paste, fast typing of i and r, a run detail opened from the view and closed, the same bot with two runs, a bot that is removed while the view is open, Alt+J at the last bot, a message with an old id after a switch, a reader that ends at once in a loop. Is there any way to end up with two readers, or with a reader and no view that needs it? Is a draft ever lost? Check REQ-001 to REQ-009 of spec.md as far as this unit carries them, with evidence. Finish with the whole crate suite, fmt and clippy.`, { ...V, label: 'review: keys + behavior' })
  return { b, r }
})()
const [d, k] = await Promise.all([draw, keys])
return { draw: d, keys: k }
