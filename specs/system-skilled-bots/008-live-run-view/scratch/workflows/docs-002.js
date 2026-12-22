export const meta = {
  name: 'app-002-documents',
  description: 'Bring the documents of the small window changes up to date, four writers side by side',
  phases: [{ title: 'Write', detail: 'design rules and READMEs, guides, playbook in two halves' }],
}
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const P = `${W}/specs/system-skilled-bots/008-live-run-view/002-small-window-fixes`
const S = `${W}/.skilled/skills/system-skilled-bots`
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { done: list, notDone: list, files: { type: 'array', items: { type: 'string' } }, claimsToCheckLater: { type: 'array', items: { type: 'string' }, description: 'file, sentence and the code it depends on, for every sentence about code that was not finished when you wrote it' }, checks: list, risks: list }, required: ['done', 'notDone', 'files', 'claimsToCheckLater', 'checks', 'risks'] }
const RULES = `
You are one of four writers who bring the documents of the bots terminal app up to date at the same time, each with other files. Work ONLY in the git worktree ${W} and only in the files your job names. Use absolute paths.
Read first: ${P}/plan.md (section 3 and the document tables of section 5), ${P}/spec.md, tasks T026 to T064 of ${P}/tasks.md, and the approved drawings ${W}/specs/system-skilled-bots/008-live-run-view/scratch/small-window/report.md. In the tasks $C is ${S}/runtime/bots-tui and $S is ${S}.
Before the first markdown edit read ${W}/.skilled/skills/sk-doc/ROUTER.md and load what it names for your kind of file.

Where the code stands. The question that stays on top, the question that opens by itself and takes a click, run detail, health, help, first run and the command menu are finished in ${S}/runtime/bots-tui. Three units are still being finished in copies: the top line and the key hints in ${SC}/cl2/u2, the list-or-page layout below 60 columns in ${SC}/cl2/u3 and the rows of the bots list in ${SC}/cl2/u4 (same path below each copy). Read those copies, never write there. Write the text for the state in which all of them are landed, and take exact words and keys from the code where they stand, else from the plan. The hint "Enter arm" is hidden while nothing is chosen, and the letter t is no shortcut at an open question any more: any letter starts a typed answer with that letter.

Hard rules:
- Markdown only. No change of code, tests, frames under tests/golden, mockups.md, chat-mockups.md or tasks.md.
- No git commit, push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine.
- Start no cargo, npm, vitest or other heavy command. The processor is full with the builds of others.
- Some of these files also hold unfinished changes of other work in this worktree. Read a file again right before you edit it, change only lines about the terminal app and keep every other change.
- Check each sentence you write against code or plan. Write short, plain sentences. No em dash, no semicolon and no comma before "and" or "or" in a list. Say what the reader sees and does, not what a packet or phase changed. Never name a spec path, packet, phase, task or requirement id in a document outside specs/.
- Keep each document's own structure and voice. Correct what no longer holds and add what is new. Do not rewrite the rest.
Your final text is data for the lead: be exact, name files, and never claim a check you did not run and read.`
const o = (label) => ({ model: 'sonnet', effort: 'medium', schema: OUT, label, phase: 'Write' })
const half1 = 'next-waiting-and-advance, inbox-pane-answers, more-below-marker, crisp-panes, mouse-click-targets, footer-row-action, claude-code-look, phone-grid, real-window-look, short-and-narrow-terminals and startup-chat-first'
const half2 = 'tabs-and-navigation, activity-fold, working-run-age-and-quiet-reason, bots-column-attention-order, failed-reason-and-fresh-done, every-defined-bot, health-page, help-and-command-menu, menu-answer-entries-and-initials and startup-welcome-and-last-bot, plus bot-identity/screen-alias-bots-column.md'
const PB = 'Read each scenario in full and correct every line that no longer matches: steps, expected signals, key names, words on screen, widths and the names of tests or code it points at. Check that each test or function it names exists with rg. A scenario that still matches stays as it is, and you say so.'
const res = await parallel([
  () => agent(`You write the design rules and the READMEs of the app crate.${RULES}

YOUR JOB: T058 and T059. Files: ${S}/runtime/bots-tui/design/DESIGN.md, ${S}/runtime/bots-tui/README.md and the folder READMEs under ${S}/runtime/bots-tui/src and tests that name a removed or changed part. The test tests/design_md.rs reads DESIGN.md: read that test first and keep every sentence and table it checks true. If it checks a value that the unfinished code will change, list it under claimsToCheckLater. Run the rg commands of both tasks.`, o('docs: design rules + READMEs')),
  () => agent(`You write the guides, the screen reference and the catalog.${RULES}

YOUR JOB: T060, T061, T062 and T063. Files: ${S}/USER-GUIDE.md (terminal screen section only), ${S}/ARCHITECTURE.md (bots panel paragraph), ${S}/skilled-bot-status/references/terminal-screen.md, ${S}/feature-catalog/terminal-screen/terminal-screen.md, ${S}/feature-catalog/feature-catalog.md and ${S}/feature-catalog/operator-loop/needs-you-answer.md. The guide must also say that a waiting question opens by itself and takes a click. Run the rg commands of the four tasks.`, o('docs: guides + catalog')),
  () => agent(`You correct the first half of the playbook scenarios of the terminal screen.${RULES}

YOUR JOB: the first half of T064. Files under ${S}/manual-testing-playbook/terminal-screen/: ${half1}. ${PB} phone-grid must also cover that a waiting question opens by itself and takes a typed number or a click, at 46x36, 92x12, 40x24 and 24x24, because the lead runs exactly that scenario in a real terminal afterwards. Do not touch the index manual-testing-playbook.md: return the new index line of each scenario whose summary changes under "risks", word for word, and another writer or the lead puts it in.`, o('docs: playbook half 1')),
  () => agent(`You correct the second half of the playbook scenarios of the terminal screen.${RULES}

YOUR JOB: the second half of T064. Files under ${S}/manual-testing-playbook/terminal-screen/: ${half2}. ${PB} You also own the index ${S}/manual-testing-playbook/manual-testing-playbook.md: correct the rows of the scenarios of your half and also those of this other half, after reading these scenario files at the end of your work, because another writer corrects them now: ${half1}. Run the rg command of T064 at the end.`, o('docs: playbook half 2 + index')),
])
return res