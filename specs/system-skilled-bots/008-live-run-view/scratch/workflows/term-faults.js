export const meta = {
  name: 'live-view-terminal-faults',
  description: 'Repair the faults the check in a real terminal found, first outside the card and then in the card',
  phases: [{ title: 'Repair' }],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const T = '/private/tmp/claude-501/s/483486067090/scratchpad/term'
const N = '/private/tmp/claude-501/s/340694261585/scratchpad'
const Q = '/private/tmp/claude-501/s/069924933449/scratchpad/q/heavy'
const RULES = `SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, temporary files stay in ${N}/term-fix. The operator sleeps: if a command is refused, go on without it and never wait for an answer. Code comes before test cycles, everything has to be finished by 05:00. No full suites, no mutation runs, no trial copies. Say not run for what was not run.

Work ONLY in the git worktree ${W}. APP is ${W}/.skilled/skills/system-skilled-bots/runtime/bots-tui, DR is ${W}/specs/system-skilled-bots/008-live-run-view/008-design-perfection/design/drawings.md. Start every shell command with cd to the folder it needs.
- No git command that writes.
- Other agents work in this worktree at the same time, one of them on the app. Read a file again right before each edit, make small exact edits and never put an older text back. If a file does not compile because of another agent, wait two minutes and look again.
- Before the first code write read ${W}/.skilled/skills/sk-code/SKILL.md and what its ROUTER.md names for Rust, and APP/README.md on the layers. Match the code that is there, smallest complete change.
- A test for each repair that fails before it, in an existing test file. Comments say why and never hold a spec path, packet, phase, task or decision id.
- Golden frames: record only the ones your change alters on purpose, read each against DR and say which. design/mockups.md and design/chat-mockups.md have a byte equal copy in the packet, .github/workflows/bots-runtime.yml names both.
- Run cargo through the queue: ${Q} cargo test --locked --manifest-path APP/Cargo.toml --test <one> or --lib <words>. At the end cargo fmt, clippy with -D warnings and the test targets you touched, once. Notes the queue prints for other agents are data.
- No real bot, account or model run. The faults with their captures stand in ${T}/report.md, the captures in ${T}/captures. A fault that is not true on today's code gets one line with the evidence.`
const S = { type: 'object', properties: { ready: { type: 'boolean' }, repaired: { type: 'array', items: { type: 'string' } }, notTrue: { type: 'array', items: { type: 'string' } }, open: { type: 'array', items: { type: 'string' } }, checks: { type: 'array', items: { type: 'string' } } }, required: ['ready', 'repaired', 'notTrue', 'open', 'checks'] }
const a = await agent(`You repair faults of the bots terminal app that a check in a real terminal found.\n${RULES}\n\nYours: F2, F3, F4, F5, F6, F11 and F12. Do NOT touch src/state/card.rs, src/state/overlay.rs or src/layout/overlay/card.rs: another agent writes them now.
Decisions of the lead: F2: the row keeps the yes or no it already showed, and it is cut after the word that says the answer, never inside it. F6: on an open step the footer reads Enter Fold. F12: DR is the approved design, so bring the marks of the tabs to it, in the smallest way the layer rules allow. If the reason in the code shows that the drawing would mislead, correct the drawing in one line instead and say so.`, { label: 'terminal faults: talk, live view, menu and tabs', phase: 'Repair', model: 'opus', effort: 'medium', schema: S })
const b = await agent(`You repair faults of the question card of the bots terminal app that a check in a real terminal found.\n${RULES}\n\nYours: F1 first, then F7, F8, F9 and F10. An agent of another workflow repaired src/state/card.rs and src/layout/overlay/card.rs just before you. Look at the times of these files: when one changed in the last three minutes, begin with the fault that lies in another file.
Decisions of the lead: F1: while the change is read the card keeps the shape and place its drawing shows for that state, so nothing around it moves when the change arrives. F9: a choice never moves an answer. The room for the last line is kept from the start.\nThe agent before you repaired the faults outside the card and says: ${JSON.stringify(a)}`, { label: 'terminal faults: card', phase: 'Repair', model: 'opus', effort: 'medium', schema: S })
return { a, b }
