export const meta = {
  name: 'live-view-finish',
  description: 'Merge the live view parts, build the screen and the chat rows side by side, land, review, document and prove phases 005 to 007',
  phases: [
    { title: 'Merge', detail: 'reader, drawing and keys into the main worktree' },
    { title: 'Build', detail: 'screen, find and copy beside the chat and list rows' },
    { title: 'Review lines', detail: 'a separate reviewer per line' },
    { title: 'Land', detail: 'both lines into the main worktree, frames recorded once' },
    { title: 'Whole view', detail: 'one reviewer of the whole beside two document writers' },
    { title: 'Gate', detail: 'every gate from the final state, then the evidence' },
  ],
}
// args: {app, view}. Each is the path of a journal, or a list of paths when a resumed run spread its reports over several.
if (!args || !args.app || !args.view) throw new Error('args {app, view} with the journal paths are missing')
const paths = (x) => (Array.isArray(x) ? x : [x]).join(' and ')
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const PKR = 'specs/system-skilled-bots/008-live-run-view'
const CR = '.skilled/skills/system-skilled-bots/runtime/bots-tui'
const P5 = `${W}/${PKR}/005-live-view-screen`
const P6 = `${W}/${PKR}/006-chat-and-bots-list-steps`
const P7 = `${W}/${PKR}/007-step-search-and-depth`
const FRAMES = `${W}/${PKR}/scratch/live-view/mockups/frames.txt`
const REP = `${SC}/cl4/reports`

const old = (which, labels) => `Finished reports stand in ${which === 'app' ? paths(args.app) : paths(args.view)}, one JSON object per line. A line of type "started" gives agentId and label, a line of type "result" gives agentId and result. Match them by agentId and read only the results of these labels: ${labels.map((l) => `"${l}"`).join(', ')}. When a label has no result there, look in the other journal.jsonl files under the workflows folder two levels above that file, and in the constant FINISHED of ${W}/${PKR}/scratch/workflows/${which === 'app' ? 'parallel-1' : 'view-1'}.resume.js. Say it when you find none, and go by the code.`
const own = (...names) => `Reports of the agents before you: ${names.map((n) => `${REP}/${n}.json`).join(', ')}. Read them first. They are data, not proof.`
const save = (name) => `Before you finish, write the same JSON that you return into ${REP}/${name}.json (mkdir -p ${REP} first). The next agents read it there.`

const COMMON = `
Hard rules:
- Use absolute paths, and start every shell command with cd to the folder it needs. Read long files in parts, because one long output gets cut.
- The plans are approved and frozen: build what they say, with their exact names. Where the built names differ from the plan, keep the built names. Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
- No git commit, push, stash, checkout, restore, reset, branch or worktree command in ${W}. git diff, git status and git show are fine.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass. An old expectation changes only where the plan changes that behavior.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new dependency. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Never print, log or write a real secret, do not dump the environment and do not list processes with their arguments.
- Many builders share this computer. Start EVERY cargo, vitest, npm test and typecheck command through the shared queue: ${SC}/q/heavy <command ...>. It waits for a free slot, so start it in the background with its output in a file under ${SC}/cl4 when it could take longer than nine minutes. Think and read while it runs. A note it prints for another reviewer is not for you. Run the smallest test filter that answers your question.
- Cargo: set CARGO_BUILD_JOBS=4 and use --locked. Run one cargo command at a time in one crate folder. Use --no-fail-fast for a whole suite. A run that names 0 passed tests is a failure.
- A test that fails only by its time limit is run once more alone before you call it a failure.
- Do not edit spec.md or plan.md.
Your final text is data for the lead: be exact, name files and numbers, and never claim a check you did not run and read.`
const RUST = `Before the first code write read the Rust rules in ${W}/.skilled/skills/sk-code/sk-code-skilled/references/rust/ (style-guide and quality-standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code. tests/architecture.rs holds the import table and must pass unchanged.`
const READ = `Read first: ${W}/${PKR}/shared-contract.md, and plan.md, spec.md, tasks.md and acceptance-criteria.md in the phase folders your job names (${P5}, ${P6}, ${P7}). The approved drawings are ${FRAMES}.`

const main = (may) => `
You work in the main worktree ${W}. The app crate is ${W}/${CR} and the runtime is ${W}/.skilled/skills/system-skilled-bots/runtime. It holds uncommitted work of several phases, so a git diff shows more than your part. Other agents may work there. ${may} Read a file again right before you edit it.
${READ}
${COMMON}`

const copy = (name) => {
  const R = `${SC}/cl4/${name}`
  return `
You work ONLY in the copy ${R}. The app crate is ${R}/${CR}. Never write into any folder under /Users/michelkerkmeester/worktrees. You may read there.
Another line changes other parts of the same crate in its own copy at the same time, and one builder merges both file by file. Keep each edit small, do not move or reformat lines around it and do not rename anything the plan does not rename. The work is delivered as the difference to the base commit, so do not commit after the base. The folder specs is hidden from git status by a global ignore rule, so put no result there.
${READ}
${RUST}
${COMMON}
- Do not tick tasks.md and do not edit acceptance-criteria.md or implementation-summary.md. Another builder ticks after the merge.
- Do not add entries to tests/golden.rs and deliver no recorded frame: leave tests/golden and design as in the base commit. The golden test may therefore be red, but only on frames your change explains. Read those differences and list them.`
}
const makeCopy = (name) => `Make your copy first, with one base commit. If ${SC}/cl4/${name} exists already, an agent before you was stopped: read its git status and git diff, keep what is right and go on. Else run this in zsh:
  set -eu; W=${W}; CR=${CR}; D=${SC}/cl4/${name}
  mkdir -p $D/$CR/target $D/specs/system-skilled-bots
  for e in Cargo.lock Cargo.toml README.md design src tests; do cp -Rcp $W/$CR/$e $D/$CR/; done
  [ -d $W/$CR/target/debug ] && cp -Rcp $W/$CR/target/debug $D/$CR/target/
  cp -cp $W/.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md $D/.skilled/skills/system-skilled-bots/
  cp -Rcp $W/specs/system-skilled-bots/003-openbot-parity-build $W/specs/system-skilled-bots/008-live-run-view $D/specs/system-skilled-bots/
  echo target > $D/.gitignore; cd $D; git init -q
  git -c core.hooksPath=/dev/null add -A
  git -c core.hooksPath=/dev/null -c user.name=builder -c user.email=builder@example.invalid commit -qm base
The fake CLI tests/fixtures/bots is a shell script inside the crate and needs no other runtime file.`

const MERGE = 'Merge file by file with git merge-file -p <file in the main worktree> <that file at the base commit of the copy> <file in the copy>, where the base file comes from git -C <copy> show HEAD:<path>. Write the result to a temporary file first and look for conflict marks. List the changed files of a copy with git -C <copy> status --porcelain. A file that is new in the copy and missing in the main worktree is copied. Read every conflict and every file that two sides changed, and keep the behavior of both. Never take target, a recorded frame under tests/golden or design, or THIRD-PARTY-NOTICES.md.'
const REVIEW = 'You did not write this code. Read the difference and the code around it, try to break it, and check that each new test would fail without its code. Fix every defect you can prove, test first and only inside the files of this unit. Report defects you did not fix. A finding needs a proof you ran.'

const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { done: list, notDone: list, deviations: list, files: { type: 'array', items: { type: 'string' }, description: 'every file changed or created, relative to the repository root' }, checks: list, risks: list, notesForNext: { type: 'string' } }, required: ['done', 'notDone', 'deviations', 'files', 'checks', 'risks', 'notesForNext'] }
const REV = { type: 'object', properties: {
  findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } }, required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
  requirementsChecked: list, files: list, checks: list, open: list }, required: ['findings', 'requirementsChecked', 'files', 'checks', 'open'] }
const O = { model: 'opus', effort: 'medium', schema: OUT }
const S = { model: 'sonnet', effort: 'medium', schema: OUT }
const V = { model: 'opus', effort: 'medium', schema: REV }

// A stage that ended without a result must stop the chain, because the next stage would build on half a state.
const run = async (prompt, opts) => {
  const result = await agent(prompt, opts)
  if (!result) throw new Error(`no result from: ${opts.label}`)
  if (result.notDone && result.notDone.length) log(`${opts.label}: ${result.notDone.length} not done`)
  return result
}

// Stage 1
phase('Merge')
const merge = await run(`You are the builder who puts the three finished parts of the live view into the main worktree.${main('Nobody else edits the app crate now. Touch only the crate, the notes named below and tasks.md of phases 005, 006 and 007.')}
${RUST}

What stands. The main worktree holds the finished phase 002 and the runtime of phases 003, 004, 006 and 007. The reader and the store are in ${SC}/cl2/live. The step row with the areas is in ${SC}/cl3/draw. The keys with the behavior are in ${SC}/cl3/keys. Both cl3 copies started from an early state of cl2/live, and its reviewer repaired cl2/live after that.
${old('app', ['live view: reader + store', 'review: reader + store', 'land units 2, 3 and 4', 'review: units 2 to 5', 'review: recorder and phase 003', 'land + wire runtime units'])}
${old('view', ['step row + areas', 'review: step row + areas', 'keys + behavior', 'review: keys + behavior'])}

YOUR JOB, in this order:
1. Baseline, T003 of phase 007: run the whole crate suite before your first edit. Write its totals per test target into ${P7}/scratch/baseline.md, with the runtime totals that "review: recorder and phase 003" and "land + wire runtime units" reported. Do not run the runtime suite.
2. Land cl2/live, then cl3/draw, then cl3/keys. ${MERGE} The base of cl2/live is its only commit. The base of each cl3 copy is its last commit. Take src/layout/live.rs, its line in src/layout/mod.rs and LIVE_PANEL_FROM in src/style/metrics.rs from cl3/draw only. The small src/layout/live.rs in cl3/keys was written for its own tests and is NOT delivered. Read whether src/update/live.rs relied on something only that small file does.
3. Copy ${SC}/cl2/live/${PKR}/005-live-view-screen/scratch/built-names.md to ${P5}/scratch/ by hand, because git status hides the specs folder of a copy.
4. Phase 002 changed the layout below 60 columns, the footer and the question that opens by itself after the copies were made. Check that the live view still takes the whole screen below 100 columns, that an open question goes first and that a question that opens by itself closes the view.
5. Leave the crate green: record only the golden frames that the new key rows and the new menu entry change, and read each of them. The frames of the live view are recorded later, so add no entry to tests/golden.rs.
6. Finish with the whole crate suite, fmt and clippy. The view has no drawing yet, which is expected.
Then tick with one short result each: T001 to T022 and T026 of phase 005, T017 of phase 006, T003 and T017 of phase 007. Tick only what you saw pass. Leave the task of phase 006 that binds Alt+J open, because its footer hint is still missing.
${save('merge')}`, { ...O, label: 'merge the three parts', phase: 'Merge' })

// Stage 2 and 3. The two lines share files only by adding lines, see SHARED.
const SHARED = `Files of line A (screen, find, copy): src/screens/live_run.rs, src/screens/mod.rs, src/components/footer_keys.rs, src/keys/, src/update/mod.rs, tests/live.rs, tests/common/, tests/pty_smoke.rs.
Files of line B (chat and list rows): src/model.rs, src/state/attention.rs, src/components/sidebar.rs, src/components/timeline_event.rs, src/layout/chat.rs, src/screens/bot_page.rs, src/update/reads.rs, tests/panes/, tests/gallery/timeline.rs.
Shared, change only by adding lines: src/update/live.rs, src/state/live.rs, src/state/mod.rs. In src/update/live.rs line A owns on_action and the new find and copy functions, and line B owns wanted, settle_follow, close and on_page_read. src/layout/live.rs and src/components/step_row.rs are finished: call them, and report it when a proven defect needs a change there. Leave every other file alone unless your task needs it, and then say so.`

const lineA = async () => {
  await run(`You are the builder of the screen of the live view.${copy('screen')}

${makeCopy('screen')}
${own('merge')}
${SHARED}

YOUR JOB: T023, T024, T025, T027, T028, T030 and T031 of phase 005. You are line A. The store, the reader, the keys, the behavior, the areas and the step row are built and tested. What is missing is the drawing of the whole view, its footer bar, the flow tests, the real key test and the speed check.
- Use the words of plan.md section 3, table "Words the view uses", exactly.
- The LIVE bar shows only keys that work now. The hints for find and for the next bot come from the builder after you in this copy, so make them easy to add after "Enter Open".
- The title names people's words for a runtime, such as Claude Code, not cli-claude-code. A command title joins its lines with a sign that ASCII mode cannot show, so replace it there.
- Fill the row counts, the Esc ladder and the composer test in src/keys/tests.rs as far as the keys builder left them.
- Every filter that ${P5}/acceptance-criteria.md names for --test live must run at least one test: open_and_close, child, hold, question, gaps, fold, reader, run_detail, mouse and new_run. The child tests look only at the process id their own fake CLI logged.
- Put the shared states into tests/common/live.rs so that the recorded frames can use them later: the working view, a failed step opened, an open edit, long output with the middle cut, held back, finished, a waiting question, thinking not shared, quiet and nothing kept.
- Draw these states at 24, 32, 40, 60, 80, 100, 120 and 160 columns and at 24x8, in ASCII and in mono too, print them into files under ${SC}/cl4/screen-frames and compare each with the drawings by eye. Text the drawings show for keys of later work is no difference.
- The speed check runs in a release build. If the slowest round is over 100 ms, run it once more when the computer is quieter and report both runs. Never raise the limit.
Finish with the whole crate suite, fmt and clippy.
${save('screen')}`, { ...O, label: 'screen', phase: 'Build' })

  await run(`You are the builder of find and copy in the live view.${copy('screen')}

The builder before you made this copy and drew the screen in it. Its work is the uncommitted difference. Keep it and add yours.
${own('merge', 'screen')}
${SHARED}

YOUR JOB: T002 and T011 to T016 of phase 007, and the footer hint that closes T016 of phase 006. You are line A.
- T002 comes first: find must not be bound in src/keys/live.rs yet. If it is, stop and report.
- Model find on transcript_search_key in src/update/chat.rs. Enter goes to the newest match, n to the next older one and N to the next newer one. Esc closes find first and restores the place, and only the next Esc closes the view.
- While the find text is typed, every letter goes into it, also n, N, c, i, r and the question mark. Fast typing must not be taken for a paste and no letter may be lost.
- A match may stand in a folded step, in a cut part that is not stored (then it is no match), in the title or in a patch. A new step while find is open must not move the row the reader looks at.
- c copies the cleaned stored text of the picked step with Effect::Copy, never the cut and drawn rows.
- The marks go through mark_rows, which moves out of draw_search_marks. The chat search must draw exactly as before.
- The bar reads "Up/Down Pick   Enter Open   Ctrl+F Find   Alt+J Next bot" when there is room. When it is short, Alt+J goes first, then Ctrl+F, before Enter Open. Esc Back stays at every width from 24. In find it reads as in the drawing "find".
- The four test names are fixed by the task: live_find_jumps_and_opens_folded_step, live_find_without_match_moves_nothing, live_copy_takes_whole_step and live_copy_on_empty_view_does_nothing.
Draw the find view at 24, 40, 72 and 120 columns into ${SC}/cl4/screen-frames and compare it with the drawing. Finish with the whole crate suite, fmt and clippy.
${save('find')}`, { ...O, label: 'find + copy', phase: 'Build' })

  await run(`YOU ARE THE REVIEWER of line A: the screen of the live view with find and copy. ${REVIEW}${copy('screen')}

${own('merge', 'screen', 'find')}
${SHARED}
The unit is the whole uncommitted difference of this copy.
Attack it:
- Draw every state at every width from 24 to 160 and every height from 8 to 50. Does a row get wider than the window, does the footer lose Esc, does the bots panel appear under 100 columns?
- A resize across 60 and 100 columns while following, while held, while find is open and while help is open over the view. The last help page at 24x8.
- Hostile text in every field that is drawn: the bot name, the model, a title, a path, the reader's error line, the find text. Escape codes, direction marks, wide and combining characters, a line of 5,000 characters.
- NO_COLOR=1 and ASCII mode. Is a picked row and a found match still visible without color?
- Find: a query with one letter that matches 20,000 lines, a wide character, upper and lower case, a match in a step that is dropped while find is open, n at the oldest and N at the newest match, a new run while find is open, a question that opens over find, Ctrl+C, Ctrl+T and Alt+J in find, a paste into find.
- Copy: a folded step, a cut step, a step with several patches, an empty view, a step without a title.
- Is anything of the hidden page laid out or drawn while the view is open? Does a click, a drag or the wheel reach it?
- 2,000 steps at 160x50 in a release build, following and held, and with find open: is one round under 100 ms?
- Does each flow test filter of the acceptance rows run a test, and does it fail when you break its code? Does any fake follow child stay alive?
Check REQ-001 to REQ-014 of phase 005 and REQ-004 to REQ-007 of phase 007 one by one with evidence. Finish with the whole crate suite, fmt and clippy.
${save('review-screen')}`, { ...V, label: 'review: screen + find', phase: 'Review lines' })
  return true
}

const lineB = async () => {
  await run(`You are the builder of the current step in the bots list and of the step block in the chat.${copy('chat')}

${makeCopy('chat')}
${own('merge')}
${old('app', ['current step in activity', 'review: current step'])}
${SHARED}

YOUR JOB: T001, T009 to T015, T018 and T019 of phase 006. You are line B. The runtime already sends progress.step, and Alt+J and Alt+K work inside the live view. The footer hint of the live view belongs to line A, so leave src/components/footer_keys.rs alone. The full view has no drawing in your copy yet, which is expected.
- T001 is a look at the built names of the store, the step row, the count and the follow start. Put them in your report.
- The bots list: the age stays in front as phase 002 draws it, then verb and title, or "No new step for <span>" after the existing quiet limit. The verbs are the ones the step row uses. Do not write a second table of them.
- The chat block reuses the step row, one line per step, 4 steps or 3 below 60 columns. It appears only when the store's run id equals the entry's run id. A working row with a reason and a run without steps keep the rows of today.
- During a send from this app the working line with "Esc to stop" stays, with the step rows under it and no second head.
- After the run one line with mark, step count and length stands above the reply, for the one run the store holds. The run detail has the older runs.
- wanted answers the shown working bot with the view closed too. The open view goes first, also when it shows an older run. There is one reader at most. An old CLI is asked once.
- A scrolled chat window holds still when a step arrives, when the block grows, when it becomes the one line and when the reply lands. Do it as src/update/reads.rs does today.
- Of T018 write the cases in tests/panes/timeline.rs. The change to the child tests of tests/live.rs is made after the merge, because that file is born in the other copy. Write in your report which rule those tests must follow.
- The block takes steps from the end of the store. Measure one chat frame with 2,000 stored steps against one without steps and report both times.
Draw the chat at 38, 52, 59, 60, 80 and 120 columns and the list with three working bots into ${SC}/cl4/chat-frames and compare them with the drawings chat52, chat38 and w120 by eye. Finish with the whole crate suite, fmt and clippy.
${save('chat')}`, { ...O, label: 'chat + list rows', phase: 'Build' })

  await run(`YOU ARE THE REVIEWER of line B: the current step in the bots list and the step block in the chat. ${REVIEW}${copy('chat')}

${own('merge', 'chat')}
${SHARED}
The unit is the whole uncommitted difference of this copy.
Attack it:
- Two readers at once, or a reader nobody needs: switch the bot ten times fast, open and close the view while the bot works, let the run end while the view is open, open an older run in the view while the bot works, send a message, quit, remove the bot.
- A reader that ends at once in a loop, an old CLI, a CLI that keeps no steps, a run that starts between two page reads. How many children start in one minute?
- The store holds run 1 and the page shows run 2 of the same bot, and the same run id at two bots. Are steps of one run ever drawn at another?
- A send in flight that becomes a working run, then a reply. Is there ever a double head, a double working line or a row that says two things?
- Scroll up by one row and by many, then let 1, 5 and 2,000 steps arrive, let the block shrink to one line and let the reply land. Does the same text stay at the same row? Test at 59 and 60 columns and across a resize.
- 59x20 and 24x8 with a full block: are the composer and the last transcript rows still there? Does the mouse still hit the right rows, and does copying by mouse give the right text?
- Hostile text in progress.step.title and in a step: escape codes, direction marks, wide characters, line breaks, 200 characters, an empty title, an unknown kind, a since that is missing or in the future.
- A quiet run at 4:59 and 5:00 minutes, a working row with leftover-child, a paused bot, a needs-you bot.
- NO_COLOR=1 and ASCII mode.
- Does any step text reach a draft, a notice, the terminal title or a message that is sent?
Check REQ-004 to REQ-010 of phase 006 one by one with evidence. Finish with the whole crate suite, fmt and clippy.
${save('review-chat')}`, { ...V, label: 'review: chat + list rows', phase: 'Review lines' })
  return true
}

// Line C: small faults that the review of the small windows left open. It touches no file of the other two lines.
const lineC = async () => {
  await run(`You are the builder who closes the small faults that the review of the small windows left open.${copy('rest')}
${makeCopy('rest')}
The findings stand in ${paths(args.app)}: read the result of the agent labelled "review: units 2 to 5" there, one JSON object per line, matched by agentId.

YOUR JOB, test first for each:
1. src/update/lists.rs, asks_unread: check the identity of a needs-you status row with the same rule as unread_questions in src/state/attention.rs, so a question of another repository never holds a message.
2. src/selection.rs and the rows of run detail: a long value copied from run detail comes back as the same text, without the line break and indent of the wrap. REQ-018 of ${W}/${PKR}/002-small-window-fixes/spec.md asks for it.
3. src/selection.rs and src/text/markdown.rs: a wrapped code line keeps the space at the break and a wrapped quote keeps no bar inside the copied text.
4. src/style/metrics.rs: a comment still says that a narrow terminal stacks the panel above the page. Say what is true.
Your files are src/update/lists.rs, src/selection.rs, src/text/markdown.rs, src/style/metrics.rs, the component that draws the values of run detail and the tests of these. The other two lines own the live view, the chat rows, the keys and the footer.
Copy at 24, 40, 59, 60, 80 and 120 columns: what worked before must give the same text. Finish with the lib, panes and render_keys tests, fmt and clippy.
${save('rest')}`, { ...S, label: 'small faults', phase: 'Build' })
  await run(`YOU ARE THE REVIEWER of line C: four small faults of the bots app. ${REVIEW}${copy('rest')}
${own('rest')}
Attack the copying: a value with spaces at the break, a path that ends exactly at the edge, wide characters, a value inside a list, a selection that starts or ends inside a wrapped value, a drag upward, two values in one selection, a quote inside a list and a code block with empty lines. Finish with the whole crate suite, fmt and clippy.
${save('review-rest')}`, { ...V, label: 'review: small faults', phase: 'Review lines' })
  return true
}

const [a, b, c] = await parallel([lineA, lineB, lineC])
if (!c) log('Line C ended without a result. The other two lines are landed without it')
if (!a || !b) {
  log('A line ended without a result, so nothing was landed')
  return { stopped: 'before landing', screenLineReady: !!a, chatLineReady: !!b, copies: `${SC}/cl4`, reports: REP }
}

// Stage 4
phase('Land')
const land = await run(`You are the builder who puts the screen and the chat rows into the main worktree and records the frames.${main('Nobody else edits the app crate now. Touch only the crate, the design copies that design/write-frames.sh writes and tasks.md of phases 005, 006 and 007.')}
${RUST}

The two reviewed lines are finished in ${SC}/cl4/screen (screen, find and copy) and ${SC}/cl4/chat (chat and list rows).
${own('merge', 'screen', 'find', 'review-screen', 'chat', 'review-chat', 'rest', 'review-rest')}
${c ? `A third reviewed line of small faults is finished in ${SC}/cl4/rest.` : 'The third line, cl4/rest, did not finish. Do not land it.'}

YOUR JOB, in this order:
1. Land cl4/screen, then cl4/chat${c ? ', then cl4/rest' : ''}. ${MERGE} The base of each copy is its only commit. Both changed src/update/live.rs, and perhaps src/state/live.rs and src/state/mod.rs.
2. Look at what only the merged state can show: closing the view on a working bot keeps the one reader, the open view goes first in wanted, find and copy work after Alt+J, and closing find or the view leaves the chat block and its place alone. Write a test for each that no test holds yet. Close three small points of the footer and the error row here too, test first: with an unsent draft the hint of the second Ctrl+C must show at 24 to 32 columns and at 57 to 65 columns for a bot named pb-chat (fit in src/components/footer_keys.rs), at 40x24 a failed first questions read must say what failed instead of a cut error (the drawing fail-40x11 in ${W}/${PKR}/scratch/small-window gives it a row of its own), and the key table row in design/mockups.md no longer says that t types.
3. Change the child tests of tests/live.rs to the wider rule of REQ-007 of phase 006: closing the view ends the read only when the shown bot does not work. This is the rest of the task whose pane cases line B wrote. A bot change, the end of the run and quitting still end it within 1 second.
4. Record the frames once: T029 of phase 005, T020 of phase 006 and T019 of phase 007. First add the live entries to panels_entries in tests/golden.rs with the states of tests/common/live.rs: the working view at 24, 32, 40, 60, 80, 100, 120 and 160 columns, at 24x8, in ASCII and in mono, and at 72 columns the finished, waiting, not shared, quiet, nothing-kept and find views. Then run with BOTS_GOLDEN_WRITE=1.
5. Read EVERY new and EVERY changed frame. Compare each new one with ${FRAMES} and with the drawings chat52 and chat38. An old frame may change only where it lists keys or menu entries, or shows a working bot. Repair the code, not the frame, when a frame is worse than its drawing, and list each difference you keep with its reason.
6. When a frame of design/mockups.md or design/chat-mockups.md is red, look at it first, then run ${SC}/q/heavy bash design/write-frames.sh from the crate folder. It also writes the two copies under specs. Set BOTS_FRAMES_ACCEPT=1 only after you have read every named frame.
7. Finish with the whole crate suite, fmt and clippy.
Then tick with one short result each what you saw pass: T023 to T025 and T027 to T031 of phase 005, T001, T009 to T016 and T018 to T020 of phase 006, and T002, T011 to T016 and T019 of phase 007.
${save('land')}`, { ...O, label: 'land both lines + frames', phase: 'Land' })

// The whole review, the documents and the gate of the live view are done with the design build, which changes the same files.
const STOP_AFTER_LANDING = true
if (STOP_AFTER_LANDING) return { landed: land }

// Stage 5
const HVR = `Before the first markdown write read ${W}/.skilled/skills/sk-doc/ROUTER.md and load what it names. Write short, plain sentences. No em dash, no semicolon and no comma before "and" or "or" in a list. Check each statement against the code. A reviewer may still repair code beside you, so read the final state of what you describe again at the end. Do not run the whole crate suite and do not tick tasks.md: the last builder ticks after a check.`
const [review, docsDesign, docsGuide] = await parallel([
  () => run(`YOU ARE THE REVIEWER of the whole live view in its merged state. ${REVIEW}${main('Two writers edit markdown files beside you. You may repair code and tests of the app crate, never markdown.')}
${RUST}

${own('merge', 'screen', 'find', 'review-screen', 'chat', 'review-chat', 'land')}
The unit is everything phases 005, 006 and 007 put into the crate: src/cli/follow.rs, src/state/live.rs, src/update/live.rs, src/keys/live.rs, src/layout/live.rs, src/components/step_row.rs, src/screens/live_run.rs, the chat block, the bots list line and their tests. The parts were reviewed alone, so look where they meet.
Attack it with the built app against the fake CLI in a pseudo-terminal, and with tests:
- Ctrl+T with a draft and a selection, from the list, the page, the health page and a run detail. Close it with each key. Draft, caret, chat place and zone must be as before.
- A working bot in the chat, then the view, an older run in the view, close, Alt+J, back. Count the readers after each step. Kill the reader in each state. Quit in each state: is every child gone within 1 second?
- A run that ends while find is open, a new run while held, a question that opens by itself in each state, a bot that is removed, a resize across 24, 60 and 100 columns at each point.
- 2,000 steps dropping from the front while held, while find is open and while the chat is scrolled up.
- A run detail opened from the view and closed. Two runs of one bot.
- An old CLI and a CLI with a newer record version, in the view and in the chat.
- Every text of a step through every place that draws it: the view, find, the chat block, the bots list, the welcome page and a copy.
- NO_COLOR=1, ASCII mode, 24x8.
Read every recorded frame of the live view and of the chat block as an operator would, beside ${FRAMES}. Would he understand each word? Then check REQ-001 to REQ-014 of phase 005, REQ-004 to REQ-010 of phase 006 and REQ-004 to REQ-007 of phase 007 one by one with evidence.
When a repair changes a frame, record it, read it and name it. Finish with the whole crate suite, once more with NO_COLOR=1, the release speed check, fmt and clippy.
${save('review-whole')}`, { ...V, label: 'review: whole live view', phase: 'Whole view' }),

  () => run(`You are the writer of the design rules and the folder READMEs of the live view.${main('A reviewer repairs code and another writer edits the README.md of the crate root and terminal-screen.md. Touch only the files your job names.')}

${own('merge', 'screen', 'find', 'chat', 'land')}
YOUR JOB: T032, T035 and T038 of phase 005, and one check for phase 007.
- T032: the live view in section 5 of ${W}/${CR}/design/DESIGN.md, with what each width shows, the chat block and the second line of a working bot. Run only the design_md test.
- T035: each new file in the README of its folder: src/cli, src/components, src/keys, src/layout, src/screens, src/state, src/update, tests and tests/fixtures/payloads. Correct counts and lists that the new files made wrong, such as the number of components or test targets.
- T038: run the two diff commands of the step "Keep the shipped design copy equal to the packet copies" in ${W}/.github/workflows/bots-runtime.yml. When they print something, find out which side is right and report it. Do not copy blindly.
- The sentence about "all changes so far" must stand in section 1 of ${W}/${PKR}/shared-contract.md and in the steps file section of ${W}/specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md. Another builder was to add it. Add it word for word from the tasks of phase 007 only where it is missing, and say which.
${HVR}
${save('docs-design')}`, { ...S, label: 'docs: design + folder READMEs', phase: 'Whole view' }),

  () => run(`You are the writer of the screen reference and of the crate README for the live view.${main('A reviewer repairs code and another writer edits DESIGN.md and the READMEs of the folders under src and tests. Touch only the two files your job names.')}

${own('merge', 'screen', 'find', 'chat', 'land')}
YOUR JOB: T033 and T034 of phase 005, T021 and T022 of phase 006 and T018 of phase 007. They change two files: ${W}/.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md and ${W}/${CR}/README.md. Take each key and its label from src/keys/live.rs and the recorded key table tests/golden/keys.txt, not from the plan.
- terminal-screen.md: twelve contexts, the row live, a table of its keys with find and copy, Alt+J and Alt+K inside the view, what the second line of a working bot shows and what the chat block shows.
- README.md of the crate: the view, its keys, the current step in the list and the chat, and what can still slip through the cleaning: a secret nobody stored, one shorter than 8 characters or one printed in pieces.
Run the rg command of each task's Verify line and read its output.
${HVR}
${save('docs-guide')}`, { ...S, label: 'docs: screen reference + README', phase: 'Whole view' }),
])
if (!review || !docsDesign || !docsGuide) log('A reviewer or writer ended without a result. The gate checks its part and reports it')

// Stage 6
const gate = await run(`You are the last builder of the live view: you run every gate from the final state and write down the evidence.${main('Nobody else edits the crate now. Another line of work may change files outside the crate. You may edit the documents of phases 005, 006 and 007, and repair a small defect in the crate or its documents when a gate proves it.')}

${own('merge', 'land', 'review-whole', 'docs-design', 'docs-guide')} A missing report means that agent ended early: check its part yourself and name what is missing.

YOUR JOB, in this order:
1. Compare the documents with the code once more, because the reviewer may have repaired code after the writers read it. Run the Verify line of each document task. Tick T032 to T035 and T038 of phase 005, T021 and T022 of phase 006 and T018 of phase 007 when they pass. Run the two diffs of the design copies again.
2. The crate: T036 and T037 of phase 005, T026 and T027 of phase 006 and T020 of phase 007 are the same three commands. Run fmt, clippy and the whole suite once from the final state, once more with NO_COLOR=1, and the release speed check. Compare the totals with ${P5}/scratch/built-names.md and ${P7}/scratch/baseline.md.
3. T039 of phase 005: the release build in tmux against the fake CLI at 40x24, 80x24 and 120x36. Use your own server with tmux -L live-gate and close it afterwards. tests/pty_smoke.rs shows how the app is pointed at the fake CLI. Save the captured panes in ${P5}/scratch/.
4. T040 of phase 005: no fake follow child is left. pgrep prints only process ids, which is allowed.
5. The runtime: T025 of phase 006 and T021 of phase 007. Run npm run typecheck, then the whole suite in 4 shards: npx --no-install vitest run --no-coverage --maxWorkers=2 --shard=i/4, two shards at a time. Report the numbers per shard and their sum, and compare them with ${P7}/scratch/baseline.md.
6. T022 of phase 007: no spec path and no id in the comments of the diff module. Do the same search over the added lines of the crate.
7. The tests each acceptance row of phases 005, 006 and 007 names: run each filter and read that it ran at least one test.
8. Fill ${P5}/implementation-summary.md, ${P6}/implementation-summary.md and ${P7}/implementation-summary.md. Keep the headings of the template, remove its placeholders and say what the operator sees now, which files changed, how it was proven and what is not known. Put real values in the continuity fields.
9. Fill acceptance-criteria.md of the three phases, for phase 005 as T041. A row is Met only when you saw its evidence yourself, and the evidence stands in the row. Fill the checklist rows in tasks.md and their summary counts the same way.
10. Tick your own tasks. Then run bash ${W}/.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <phase folder> --strict for each of the three phases and require RESULT: PASSED.
Leave these to the lead and say so: Verified-At and the VERIFIED_AT marks, because there is no commit yet, the status of the phases and of the packet, and the row about the operator trying Ctrl+T in his own terminals. List every task of phases 005, 006 and 007 that is still not ticked, also those the runtime builders of T002 to T008, T023 and T024 of phase 006 and T001 and T004 to T010 of phase 007 should have ticked.
${HVR.replace(' Do not run the whole crate suite and do not tick tasks.md: the last builder ticks after a check.', '')}
${save('gate')}`, { ...S, label: 'whole gate + evidence', phase: 'Gate' })

return {
  reports: REP,
  gate: { checks: gate.checks, notDone: gate.notDone, risks: gate.risks },
  landDeviations: land.deviations,
  mergeDeviations: merge.deviations,
  openFindings: review ? review.findings.filter((f) => !f.fixed) : ['the whole view was not reviewed'],
  openPoints: review ? review.open : [],
  writersFinished: !!docsDesign && !!docsGuide,
}
