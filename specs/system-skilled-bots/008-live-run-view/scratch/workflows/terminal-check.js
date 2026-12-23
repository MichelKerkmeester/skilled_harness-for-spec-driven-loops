export const meta = {
  name: 'live-view-terminal-check',
  description: 'Open the bots app in a real terminal at the sizes the packet names and answer a question there',
  phases: [{ title: 'Terminal' }],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const P8 = W + '/specs/system-skilled-bots/008-live-run-view'
const APP = W + '/.skilled/skills/system-skilled-bots/runtime/bots-tui'
const Q = '/private/tmp/claude-501/s/069924933449/scratchpad/q/heavy'
const D = '/private/tmp/claude-501/s/483486067090/scratchpad/term'
phase('Terminal')
return await agent(`SAFETY RULES OF THE LEAD, first of all: no pkill, killall or kill by name or pattern, stop only a process you started by its exact pid. No rm -r, no wildcard delete. No git command that writes. Use your OWN tmux server on a socket file of your own (tmux -S ${D}/sock ...) and end only that one with kill-server on the same -S socket. Never touch the default tmux server. The operator sleeps: if a command is refused, go on without it, never wait for an answer. No paid model run and no real bot: only the fake command.

You check the terminal app of the bots skill in a real terminal. Work in the git worktree ${W}. APP is ${APP}. The fake CLI is APP/tests/fixtures/bots (read it and how the tests point the app at it). Read the open checks: ${P8}/005-live-view-screen/tasks.md T039 and T040, ${P8}/008-design-perfection/tasks.md T033, ${P8}/002-small-window-fixes (the row on a question of 260 characters at 24x24), and the drawings in ${P8}/008-design-perfection/design/drawings.md.

Other agents edit the app code right now, so you change NO file of the app, its tests or the packet. Write your scripts, copies and captures only in ${D} (make it).
1. Build once: ${Q} cargo build --release --locked --manifest-path APP/Cargo.toml. When it does not compile because someone is in the middle of an edit, wait a minute and try again, at most six times. Copy the binary to ${D}/bots-tui-check and use the copy, so a later build does not change it under you.
2. Write ${D}/check.sh, a repeatable script that takes the binary as argument, opens the app in your tmux server and stores each capture (tmux capture-pane -p) as a text file with size and step in its name. Cover:
   a. the live view at 40x24, 80x24 and 120x36: Ctrl+T, Up, Enter, End, Esc, with LIVE in the footer at each size and the page as before after Esc.
   b. a question at 80x24 and 46x24: read it, choose Yes, change, choose No with words, send and take back. The capture shows "Enter Send No" before and "Ctrl+X Take back" after it at both sizes.
   c. a question of 260 characters at 24x24: every word of it can be read, by scrolling when needed.
   d. thinking of a run shown and folded, and the page of standing permissions at 46x24.
   When the fake CLI has no payload for a case, build one in a copy of the fixture folder under ${D}.
3. Run it, read every capture whole and judge it as a picky designer and as the operator: cut words, wrong or missing keys, two things that say different, a border that breaks, a line that jumps. Compare with the drawings.
4. After your run check that no fake child of yours is left and end your tmux server.
Write ${D}/report.md: each check with its result and the file that shows it, then each fault with size, steps to see it, the capture lines and the file and line of the app code you suspect. Your answer holds the short fields only. Never claim a check you did not see.`, {
  label: 'terminal: real sizes', phase: 'Terminal', model: 'opus', effort: 'medium',
  schema: { type: 'object', properties: {
    report: { type: 'string' }, script: { type: 'string' },
    passed: { type: 'array', items: { type: 'string' } },
    faults: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, what: { type: 'string' }, where: { type: 'string' } }, required: ['severity', 'what', 'where'] } },
    notRun: { type: 'array', items: { type: 'string' } },
  }, required: ['report', 'script', 'passed', 'faults', 'notRun'] },
})