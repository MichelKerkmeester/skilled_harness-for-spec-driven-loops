---
title: "system-skilled-bots: Manual Testing Playbook"
description: "Operator index for system-skilled-bots: hub routing across its five bot modes, the terminal screen on throwaway bots, the setup and help of the CLI and the software factory, with a table that leads to the playbook of each mode."
version: 1.3.82.0
---

# system-skilled-bots: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. Operators run the actual commands, read the real output and record it. The one stand-in is the model: the runtime scenarios put the shipped test executor, `backend/tests/fixtures/stub-executor`, first on PATH, so the real runner, recursion guard, records, queue, worktree, delivery, installer and status code run end to end and no model is called. BOT-087 and BOT-088 are the exception: they talk to a real model. The cloud scenarios, which use the operator's own server, stand in the [cloud playbook](../skilled-bot-cloud/manual-testing-playbook/manual-testing-playbook.md). The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

This is the operator index for the bots hub. It holds the scenarios that serve several modes, from the hub routing to the terminal screen, the CLI's setup and help, the capability report and the software factory. The scenarios of one mode stand in the playbook of that mode, and the table under Mode playbooks leads to all five.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| hub-routing | BOT-001 | [New bot request routes to create](hub-routing/author-new-bot.md) | A bot request landing on create. | single |
| hub-routing | BOT-002 | [Run request for a named bot routes to run](hub-routing/run-named-bot.md) | A bot request landing on run. | single |
| hub-routing | BOT-003 | [Weekday schedule request routes to schedule](hub-routing/schedule-weekday-bot.md) | A bot request landing on schedule. | single |
| hub-routing | BOT-004 | [Status and last run request routes to status](hub-routing/status-last-run.md) | A bot request landing on status. | single |
| hub-routing | BOT-005 | [Bot inbox request routes to status](hub-routing/status-bot-inbox.md) | A bot request landing on status. | single |
| hub-routing | BOT-006 | [Answer to an open bot question routes to run](hub-routing/run-answer-question.md) | A bot request landing on run. | single |
| hub-routing | BOT-007 | [Bot request with no mode defers](hub-routing/hub-only-defer.md) | A request the hub must not route. | single |
| hub-routing | BOT-008 | [Out-of-domain inbox request defers](hub-routing/out-of-domain-defer.md) | A request the hub must not route. | single |
| hub-routing | BOT-209 | [Server task request routes to cloud](hub-routing/cloud-request-routes-to-cloud.md) | A server task request landing on the cloud mode. | single |
| hub-routing | BOT-198 | [The bots command assets match the CLI](hub-routing/command-assets-match-cli.md) | This scenario runs the command asset suite and checks that every workflow command parses, owned options are covered and drift mutations fail. | single |
| foundations | BOT-183 | [The capability report reads pass only when every listed test passed, fail on a failure and not run otherwise](foundations/capability-report-rows.md) | The capability report reads pass only when every listed test passed, fail on a failure, and not run otherwise. | single |
| foundations | BOT-201 | [A declined first-run setup step returns one waiting result](foundations/first-run-setup-declined-step-waits.md) | Declining the config write and getting the exact waiting line with exit 5, without the no-tty `nothing changed` line. | single |
| foundations | BOT-202 | [The short help names the daily verbs and help all names every verb](foundations/short-help-and-help-all.md) | `bots --help` fitting in 40 lines with the daily verbs, `bots help all` naming every verb, and an unknown verb answered with the short help. | single |
| foundations | BOT-203 | [An old read name prints one notice and the same rows](foundations/old-verb-names-notice.md) | An old read name prints one stderr notice that names `bots list`, the same stdout, and no notice under `--json`. | single |
| conversations | BOT-077 | [The first chat send draws the human turn, the working line and the reply](conversations/chat-first-send-and-reply.md) | A first chat send draws the operator's turn, the working line and the reply, and the read holds two messages. | single |
| conversations | BOT-078 | [A send out draws the working line and the waiting draft sends once the reply lands](conversations/chat-working-then-reply.md) | A send out draws the working line while the composer stays empty, and the waiting line sends once the reply lands. | single |
| conversations | BOT-079 | [A long markdown reply draws its blocks, scrolls and rewraps](conversations/chat-long-markdown-reply.md) | A long markdown reply draws its blocks as structure, scrolls, searches, and rewraps at a narrower width. | single |
| conversations | BOT-080 | [A send to a disabled bot draws the refused turn's closing line and the send's exit line, and the next send after enable works](conversations/chat-refused-send.md) | A send to a disabled bot is refused by the run, draws the stopped turn's closing line, and sends after enable. | single |
| conversations | BOT-081 | [A failed chat send draws the failed turn's closing line and the notice row, and the resend lands the reply](conversations/chat-failed-send.md) | A failed chat send draws the failed turn's closing line and the notice row, and the resend lands the reply. | single |
| conversations | BOT-082 | [Several chat turns, the history walk and the clear that keeps its line](conversations/chat-multi-turn-and-history.md) | Three sends stack six messages that fill the 18-row window, Up and Down walk the sent lines, and the read after exit counts ten messages. | single |
| conversations | BOT-083 | [Switching bots in the chat gives each bot its own conversation](conversations/chat-switch-bot.md) | Switching bots in the chat gives each bot its own conversation and draft, and an `@pb-two` line typed in `pb-chat` draws on `pb-two`'s page. | single |
| conversations | BOT-084 | [A copied reply returns through the composer as text or as one chip](conversations/chat-select-and-copy-reply.md) | A triple click copies the reply's text and a double click a path as one word, with the copy named on the footer. | single |
| conversations | BOT-085 | [A scrolled conversation keeps its place and Jump to bottom returns](conversations/chat-scroll-and-jump-to-bottom.md) | A scrolled conversation keeps its place under an earlier marker, and End returns it to the newest reply. | single |
| conversations | BOT-086 | [The conversation fixtures render their transcript rows as built](conversations/chat-fixture-transcripts-render.md) | Each shipped conversation fixture draws the transcript rows the built screen draws, seeded into the world. | single |
| conversations | BOT-087 | [The first live conversation through the screen](conversations/live-bot-first-conversation.md) | A first chat send to a real model draws the working line with a counting elapsed label and lands one non-empty bot turn in the transcript. | single |
| conversations | BOT-088 | [A live bot draws a markdown reply, the follow-up carries the turn before and the drag copies the code block](conversations/live-bot-multi-turn-markdown.md) | A live bot's reply draws as markdown, the follow-up carries the turn before, and a drag copies the code block. | single |
| conversations | BOT-089 | [A failed send's line returns only to the conversation it was sent from](conversations/chat-failed-line-stays-with-its-conversation.md) | A failed send's line returns only to the conversation it was sent from and stays recallable from history. | single |
| conversations | BOT-105 | [A markdown link in a reply draws its text and then its target, and the target opens](conversations/chat-markdown-links.md) | A markdown link in a reply draws as its text then its target, across two turns of one conversation. | single |
| terminal-screen | BOT-043 | [The ui verb refuses a missing crate and a missing binary, and the crate is MIT and Apache-2.0](terminal-screen/screen-refuses-without-binary.md) | bots ui refuses a missing crate as ui-unavailable and a missing binary as ui-not-built, both with exit 4, and the licence is MIT AND Apache-2.0. | single |
| terminal-screen | BOT-044 | [The inbox pane answers by number and Enter and a closed input writes nothing](terminal-screen/inbox-pane-answers.md) | The inbox pane answers a question by number and Enter, and a closed input writes nothing. | single |
| terminal-screen | BOT-045 | [Every bound key is drawn in the frame that binds it](terminal-screen/banner-and-overlay.md) | Every bound key is drawn in the frame that binds it or listed in the help panel for the same place. | single |
| terminal-screen | BOT-059 | [Start-up opens on the bot page with the composer focused](terminal-screen/startup-chat-first.md) | start-up opens on the bot page with the composer focused, and the typing path keeps every character. | single |
| terminal-screen | BOT-060 | [The welcome block, the first run page and the bot last chatted with](terminal-screen/startup-welcome-and-last-bot.md) | A repository with no bot draws the first-run page, a second visit opens on the first bot, and a later visit reopens on the bot last chatted with. | single |
| terminal-screen | BOT-061 | [The composer edits, stashes and holds a draft without sending it](terminal-screen/composer-editing-and-stash.md) | The composer edits, stashes and recalls a draft with its line feed and readline keys, and caps its rows at nine. | single |
| terminal-screen | BOT-062 | [A send out draws the working line and a refusal holds the composer](terminal-screen/composer-held-and-sending.md) | A send out draws the working line while the composer stays empty, and a held refusal names its next step. | single |
| terminal-screen | BOT-063 | [The notice row above the composer names a failed send and a failed read](terminal-screen/notice-row.md) | The notice row above the composer names a failed send and a failed read, each with the key that acts on it. | single |
| terminal-screen | BOT-064 | [Every switch key reaches its bot and a question opens on the bot's page](terminal-screen/tabs-and-navigation.md) | Every switch key reaches its bot, and a waiting question opens on the bot's page. | single |
| terminal-screen | BOT-065 | [The help panel lists the focused zone's keys and the command menu runs nothing until a confirm line is confirmed](terminal-screen/help-and-command-menu.md) | The help panel lists the focused zone's keys, and the menu runs a verb only after its confirm line. | single |
| terminal-screen | BOT-066 | [The menu's fields entry docks the conversation's fields and d or Esc closes them](terminal-screen/detail-view.md) | The menu's fields entry docks the conversation's fields above the input, and d or Esc closes them. | single |
| terminal-screen | BOT-068 | [Mono and ASCII sources](terminal-screen/mono-and-ascii-sources.md) | The four mono sources draw the frame with no colour, and `--ascii` draws the table's fallback for every symbol. | single |
| terminal-screen | BOT-069 | [A reply's markdown and fenced code draw as structure, and Alt+H drops the code colour](terminal-screen/markdown-and-code-rendering.md) | A reply's markdown and fenced code draw as structure, and Alt+H drops the code colour alone. | single |
| terminal-screen | BOT-070 | [The footer's first line, the bell and the terminal title](terminal-screen/status-signals-and-bell.md) | The footer's first line, the bell and the terminal title each signal what waits or what finished. | single |
| terminal-screen | BOT-071 | [The wheel moves one step at a time and the terminal keeps its own selection](terminal-screen/mouse-capture-and-wheel.md) | The captured wheel scrolls the transcript one line per notch, and the terminal keeps its own selection. | single |
| terminal-screen | BOT-072 | [Every mouse click target answers where the pointer names it](terminal-screen/mouse-click-targets.md) | Every mouse click target answers where the pointer names it, from the key hints to the menu and the list rows. | single |
| terminal-screen | BOT-073 | [Every selection the body marks is copied, and the footer's first line names the path it took](terminal-screen/selection-and-copy-paths.md) | Every selection the body marks is copied on release, and the footer's first line names the path it took. | single |
| terminal-screen | BOT-074 | [A modified click opens a reply's link and a missing opener says why](terminal-screen/link-cmd-click.md) | A modified click opens a reply's link in the browser, and a missing opener says why on the footer's first line. | single |
| terminal-screen | BOT-075 | [Every size from the floor to a wide desktop draws its own frame](terminal-screen/short-and-narrow-terminals.md) | Every size from the floor to a wide desktop draws its own frame, and a typed draft survives every resize. | single |
| terminal-screen | BOT-076 | [At phone sizes the bots list opens in the place of the input and a waiting question takes a number or a click](terminal-screen/phone-grid.md) | At phone sizes the bots list opens in the place of the input and a waiting question takes a number or a click. | single |
| terminal-screen | BOT-090 | [A long link costs one OSC 8 pair per row, not one per cell](terminal-screen/link-bytes-per-row.md) | A long link costs one OSC 8 pair per row of link cells, not one per cell, with every open closed. | single |
| terminal-screen | BOT-094 | [The desktop-grade look reads in a real terminal window at the desktop size and both phone grids](terminal-screen/real-window-look.md) | The desktop-grade look reads in a real terminal window at the desktop size and at both phone grids. | single |
| terminal-screen | BOT-095 | [The seven main screens captured by hand from a real terminal window](terminal-screen/real-window-captures.md) | The seven main screens can be captured by hand from a real terminal window at the desktop size. | single |
| terminal-screen | BOT-100 | [One key opens the next question that waits, and an answer moves on to the one after](terminal-screen/next-waiting-and-advance.md) | `Ctrl+N` opens the next waiting question, and an answer moves on to the one after. | single |
| terminal-screen | BOT-101 | [The bots list puts the bot that needs you first, and a click or Alt+J and Alt+K switch bots](terminal-screen/bots-column-attention-order.md) | The bots list puts the bot that needs you first, and a click or Alt+J and Alt+K switch the shown bot. | single |
| terminal-screen | BOT-102 | [A run that ends while you look elsewhere is marked new until you look at its bot](terminal-screen/unseen-run-mark.md) | A run that ends while you look elsewhere is marked new until you look at its bot. | single |
| terminal-screen | BOT-103 | [A notice names the bot and the question that waits, and a failed run posts its own under --bell-failed](terminal-screen/notices-by-item.md) | A notice names the bot and the question that waits, and a failed run posts its own under `--bell-failed`. | single |
| terminal-screen | BOT-104 | [The conversation foot draws two quiet lines, and the bots list names its own keys](terminal-screen/footer-row-action.md) | The conversation foot draws the input between two rules with two quiet footer lines, and no key legend bar. | single |
| terminal-screen | BOT-120 | [The conversation draws over the whole terminal and the bots list opens in the place of the input](terminal-screen/crisp-panes.md) | The conversation draws over the whole terminal and the bots list opens in the place of the input. | single |
| terminal-screen | BOT-121 | [The bots list keeps the picked row in view and counts the rows a short terminal hides](terminal-screen/activity-fold.md) | The bots list keeps the picked row in view when the list outgrows the window and counts the rows it hides. | single |
| terminal-screen | BOT-123 | [The bots list lists every defined bot and a bot that never ran stands last](terminal-screen/every-defined-bot.md) | The bots list lists every defined bot, and a bot that never ran stands last with the idle mark. | single |
| terminal-screen | BOT-124 | [A failed row names its reason, and a new run renews the done row](terminal-screen/failed-reason-and-fresh-done.md) | A failed row names its reason behind its status word, and a new run renews the done row's age. | single |
| terminal-screen | BOT-125 | [The no-motion switch holds the working mark still](terminal-screen/no-motion.md) | A chat send under --no-motion or BOTS_NO_MOTION=1 holds the working line's star still instead of stepping it, and that without the switch the star steps. | single |
| terminal-screen | BOT-126 | [A chat reply draws quotes, task items, tables and rules as structure](terminal-screen/markdown-structure.md) | A chat reply draws quotes, task items, tables and rules as structure, in colour and under ASCII. | single |
| terminal-screen | BOT-128 | [A reply taller than the transcript shows its end and counts the lines above](terminal-screen/more-below-marker.md) | A chat reply taller than the transcript at 80x24 shows its last lines at rest, counts the lines above them on its first row and reads whole in the viewer. | single |
| terminal-screen | BOT-129 | [A colour-scheme report the screen never asked for costs no key](terminal-screen/theme-follow.md) | A colour-scheme report the screen never asked for costs no key, and the frame stays as it was. | single |
| terminal-screen | BOT-130 | [The command menu stops a run, a working row says what it is doing, and waits elsewhere are counted](terminal-screen/run-progress-elsewhere-and-stop.md) | The command menu stops a run, a working row says what it is doing, and waits elsewhere are counted. | single |
| terminal-screen | BOT-152 | [bots ui --bell-failed and --no-motion pass their switches to the screen binary](terminal-screen/ui-bell-failed-passthrough.md) | The `--bell-failed` and `--no-motion` switches travelling from `bots ui` to the `bots-ui` binary, and only when asked. | single |
| terminal-screen | BOT-182 | [bots ui --download installs a verified release binary after a typed yes, and refuses a tampered one with nothing installed](terminal-screen/ui-download-verified-release.md) | `bots ui --download` installs a verified release binary after a typed yes and refuses a tampered one. | single |
| terminal-screen | BOT-185 | [The chat draws as an open transcript with a ruled input and two quiet footer lines](terminal-screen/claude-code-look.md) | The chat draws as an open transcript with a ruled input and two quiet footer lines, and no tab row. | single |
| terminal-screen | BOT-186 | [Ctrl+C and Enter stop the chat's own send, draw it as stopped by you and leave another bot's run alone](terminal-screen/chat-stop-send.md) | `Ctrl+C` and Enter stop the chat's own send, draw it as stopped by you, and leave another bot's run alone. | single |
| terminal-screen | BOT-187 | [The chat's working line counts its run and leaves nothing of the progress behind](terminal-screen/chat-send-progress.md) | The working line counts the run's seconds and leads to its steps, with the progress kept out of every notice. | single |
| terminal-screen | BOT-188 | [bots ui draws in the current terminal and opens a window only for a named terminal](terminal-screen/ui-own-window.md) | Plain `bots ui` draws in the current terminal and opens a window only for a named terminal. | single |
| terminal-screen | BOT-189 | [The setup check names JetBrainsMono Nerd Font and offers its install only after a yes](terminal-screen/setup-font-row.md) | `bots setup --check --json` names JetBrainsMono Nerd Font in its font row and offers the install only after a yes. | single |
| terminal-screen | BOT-190 | [Alt+E opens a health page that names what each bot needs and reads calm when nothing does](terminal-screen/health-page.md) | Alt+E opens a health page that names what each bot needs and reads calm when nothing does. | single |
| terminal-screen | BOT-191 | [The screen keeps a run new while you look away, and rings only when you are not looking](terminal-screen/focus-aware-bell-and-seen.md) | The screen keeps a run new while its pane is out of focus and rings only when the operator is not looking. | single |
| terminal-screen | BOT-192 | [A working run's age stands on its list row and a held bot says it needs a look](terminal-screen/working-run-age-and-quiet-reason.md) | A working run's age stands on its list row, and a held bot says it needs a look. | single |
| terminal-screen | BOT-193 | [The command menu offers each waiting question as an answer entry and finds a key by its first letters](terminal-screen/menu-answer-entries-and-initials.md) | The command menu offers each waiting question as an answer entry and finds a key by its first letters. | single |
| terminal-screen | BOT-194 | [A failed run offers `ask why` in the command menu and opens Chat with an unsent question, setting a typed draft aside](terminal-screen/failed-run-ask-draft.md) | The menu's `ask why` entry opens Chat on a failed run with an unsent question and sets a typed draft aside. | single |
| terminal-screen | BOT-199 | [The chat notice prefers the quarantine cause](terminal-screen/quarantine-cause-line.md) | This scenario runs the focused TUI test and verifies the quarantine cause line wins over an earlier generic chat warning. | single |
| bot-identity | BOT-170 | [The bots list names a bot by its alias](bot-identity/screen-alias-bots-column.md) | The terminal screen's bots list draws each bot by its alias, and that a bot with no alias keeps its id. | single |
| bot-identity | BOT-171 | [The bots list, the open question and the footer lines name a bot by its alias and the Detail panel keeps the id](bot-identity/screen-alias-rows-and-notices.md) | The bots list, the open question and the footer lines name a bot by its alias, and the Detail panel keeps its id. | single |
| bot-identity | BOT-172 | [The Chat page names its bot by alias and its conversation by title](bot-identity/screen-chat-alias-and-title.md) | The chat page names its bot by alias on the first footer line and its conversation by title in the fields. | single |
| bot-identity | BOT-173 | [The command menu lists a conversation by its name and its title](bot-identity/screen-picker-conversation-titles.md) | The command menu lists a named conversation of the shown bot as `<name>: <title>`, and that running that entry reads the conversation by name. | single |
| bot-identity | BOT-174 | [A hostile, long or wide conversation title draws safely on the page](bot-identity/screen-untrusted-title.md) | A hostile or wide conversation title draws as plain text, cut with an ellipsis inside the page's columns. | single |
| bot-identity | BOT-175 | [The menu's rename entry renames the conversation on screen and Esc cancels](bot-identity/screen-rename-key.md) | The menu's rename entry renames the conversation through the CLI, the fields follow, and Esc cancels. | single |
| bot-identity | BOT-176 | [A refused rename shows the CLI's reason on the notice row and keeps the title](bot-identity/screen-rename-refusals.md) | A rename the CLI refuses shows its reason on the notice row and keeps the conversation's title. | single |
| bot-identity | BOT-177 | [The at-sign list offers bot aliases and ids before the files](bot-identity/screen-at-alias-completion.md) | Typing `@` and a letter lists the matching bot aliases and ids before the files, and Enter inserts the picked name. | single |
| bot-identity | BOT-178 | [A scripted conversation addresses bots by alias and id from the screen](bot-identity/screen-alias-test-conversation.md) | A scripted conversation reaches bots by `@<alias>` and `@<id>` and draws each turn on the addressed bot's page. | single |
| bot-identity | BOT-179 | [A scripted conversation names itself, is renamed from the screen and keeps the name](bot-identity/screen-title-test-conversation.md) | A scripted conversation takes its first message as its title, keeps a rename, and counts its messages. | single |
| factory | BOT-204 | [A declined factory proposal in a Python checkout writes nothing](factory/declined-proposal-python.md) | `bots setup factory` proposes settings for a Python checkout, shows them whole and writes nothing when the operator answers no. | single |
| factory | BOT-205 | [A wrong field in the factory settings is named and left alone](factory/wrong-settings-field.md) | `bots setup factory --check` names a field that has no place in the factory settings and changes nothing. | single |
| factory | BOT-206 | [A bot is made from a recipe in a private folder](factory/private-recipe-folder.md) | A recipe folder of your own, outside the gallery, makes a bot that passes the definition checker and keeps your own text. | single |
| factory | BOT-207 | [Every factory recipe passes the recipe gate](factory/factory-recipes-pass-the-gate.md) | The gate fills each factory recipe with its samples and that the definition checker accepts every copy. | single |

Scenarios: 92 across 6 categories. Next free ID: BOT-210.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. An operator phrases a bot request the way a user would.
2. For a routing scenario, the advisor picks the hub and the hub's router picks a mode or defers.
3. For a runtime scenario, the operator builds the throwaway world the scenario gives and runs its commands from a plain terminal.
4. The operator records each command, its output and its exit status.
5. The scenario passes only when every expected signal appears and nothing contradicts it.

### Command notation

- Each routing scenario runs the two stage commands below on the prompt exactly as the scenario gives it.
- Each runtime scenario gives one bash block, run in order in one shell. The block builds the world in step 1, commits it and defines its helpers in step 2 and removes the world in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world, plus `--skilled-tree` when the scenario needs a skill tree. The live-model scenarios BOT-087 and BOT-088 are the exception: they keep the operator's own HOME and no stub on PATH, because the real `pi` CLI reads its opencode-go login from that home, and their state root and skill tree keep every bots write inside the world.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

### Run order

- Wave 1: the 9 routing scenarios. They are read-only and parallel-safe.
- Wave 2: BOT-204 to BOT-207. Each builds its own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.
- Wave 3: BOT-043 to BOT-045, which need `cargo` and the crate.
- Wave 4: the stub runs of the other screen, conversation and bot name scenarios, one operator per terminal, each in its own temp world. A scenario that needs an interactive terminal is recorded `SKIP` with that blocker by a runner without a tty.
- Wave 5: BOT-087 and BOT-088, the live bot conversations, and every `VARIANT=external` run, one at a time, because each calls a real model through opencode-go on a scratch state root.
- The waves of each mode stand in its own playbook. The scheduling scenarios that write into the launchd domain and the cloud scenarios on the server run after all waves of this playbook.
- No wave may run from inside an AI runtime session, because the CLI refuses `run`, `drain` and `answer` from a bot child with exit 2.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `manual-testing-playbook/z_benchmark/README.md` section 4, which passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

## Rules

### Preconditions

- The working directory is the repository root.
- The advisor index includes `system-skilled-bots`. Routing scenarios need nothing else.
- Runtime scenarios need macOS, node, git and the runtime's installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`. BOT-201 needs an interactive terminal to decline the first-run config step.
- BOT-198 needs `pnpm` and the installed runtime dependencies but no interactive terminal. BOT-199 needs `cargo` and the crate but no interactive terminal. Each focused command sets `SKILLED_BOTS_STATE_ROOT` inside its temporary folder.
- BOT-204 to BOT-207 need no model, account or network. BOT-204 needs `/usr/bin/expect`, which answers the setup questions.
- BOT-043 to BOT-045 need `cargo` and the crate at `.skilled/skills/system-skilled-bots/app`. BOT-059 to BOT-090, BOT-094, BOT-095, BOT-100 to BOT-105 and BOT-120 to BOT-130 need the same and an interactive terminal, because an operator presses the keys and reads the screen. A turn that names tmux, a resize or a mouse action needs that too.
- BOT-087 and BOT-088 also need the `pi` CLI logged in to opencode-go and network access, and each send costs one short DeepSeek V4.1 Flash call.
- BOT-070, BOT-075, BOT-089, BOT-090, BOT-100 to BOT-105, BOT-120, BOT-152, BOT-170 to BOT-179, BOT-182, BOT-183, BOT-185 to BOT-187 and BOT-190 run once with the stub executor and once with `VARIANT=external`, whose run needs the same `pi` login.
- BOT-170 to BOT-179 and BOT-190 to BOT-192 need `cargo`, the crate and an interactive terminal or tmux. BOT-191 needs an attached tmux session, whose `focus-events` option its block turns on. BOT-185 to BOT-187 need `cargo`, the crate and tmux but no display.
- BOT-182 needs macOS or Linux and `expect`, which types the yes at a pseudo-terminal. It puts stand-in `gh` folders first on `PATH`, so it reaches no network and needs no `gh` login.
- BOT-188 and BOT-189 need macOS but no `cargo`, no display and no `pi` login, because they start no bot: BOT-188 puts a stand-in in place of the screen binary and BOT-189 reads the setup check on throwaway homes.
- BOT-194 needs the release binary already built from the crate and an interactive terminal or tmux. BOT-193 needs that binary and tmux but no display, because it drives a private tmux server. Neither block runs `cargo`. BOT-191 to BOT-194 run once, with the stub executor, and need no `pi` login.
- Run the runtime scenarios from a plain terminal, never from inside an AI runtime session. The CLI refuses `run`, `drain` and `answer` from a bot child before the runtime loads, with `bots: child-write-refused` and exit 2, and the recursion guard refuses a dispatch whose ancestry or environment names an executor, which `bots run` reports with exit 3 and a drain or a chat send reports as a failed run. That is a setup `SKIP`, not a product `FAIL`.
- Neither the repository path nor any temp path may contain an executor word: `claude`, `codex`, `opencode` or `vibe`.
- Every runtime scenario uses the throwaway identity `local/bots-playbook`, a `pb-` bot id and a state root inside its own temp folder, so it never touches a real bot's state.

### Evidence

- Routing scenarios, stage one: `python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py "<prompt>" --threshold 0.5`, with the first result and its score.
- Routing scenarios, stage two: the intent the root `ROUTER.md` keyword block selects for the same prompt, and the full JSON `compiled-route.cjs` prints, with its `effectivePolicyHash`.
- Runtime scenarios: the full terminal transcript of the scenario's command block, with every `exit=` line, plus whatever its Evidence section names, such as a `records` line, a folder listing or a status output.

### Review

- A routing scenario passes only when stage one returns `system-skilled-bots` above threshold and stage two selects the gold mode, or both miss for an out-of-domain prompt.
- A routing drift is a finding for the routing owner. The prompt and the gold stay as they are.
- A runtime scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A runtime `SKIP` names its blocker: the platform, a missing tool or an executor word in the environment.

## Release

- The hub is ready only when `node .skilled/bin/compiled-route-admission.cjs --hub system-skilled-bots` reports no drift and no stale gold.
- The runtime is ready only when no scenario of this playbook and of the five mode playbooks is `FAIL`.

## Overview

This playbook holds the routing scenarios BOT-001 to BOT-008 and BOT-209, and the scenarios of the screen, the setup and the factory. The package validator counts BOT-001 to BOT-006 and BOT-209 as routing gold, because their frontmatter carries a non-empty `expected_workflow_mode` and at least one `expected_leaf_resources` pair. BOT-007 and BOT-008 are the two defer scenarios with an empty leaf list, so the routing-gold signature does not match and the validator counts them as operator scenarios. The other scenarios carry no routing fields. The admission check keys on `expected_workflow_mode`, so it replays all nine routing prompts through the compiled router.

A scenario id is unique across this playbook and the five mode playbooks, so a new scenario takes a free number of the whole hub.

## Hub routing

Nine routing scenarios: one or two per mode, the defer contract and one out-of-domain prompt. Seven of the nine carry routing gold in their frontmatter. BOT-007 and BOT-008 declare the defer mode with an empty leaf list, so the routing-gold signature does not match and the package validator counts them as operator scenarios. BOT-198 checks the command assets against the CLI parser. The admission check keys on `expected_workflow_mode`, so it replays all nine prompts through the compiled router.

## Foundations

These check the interactive first-run setup contract when the operator declines a step, the CLI's short help, the old verb names that keep working and the capability report that joins the feature catalogs to a test run.

## Conversations

These are conversations an operator holds in the terminal screen: the first send, the working state, a long markdown reply, a reply holding a link, a refused and a failed send, several turns, switching bots, copying a reply, scrolling a long thread, the seeded fixture transcripts and two live bot conversations on a real model. The `bots chat` scenarios of the CLI stand in the execution mode.

## Terminal screen

49 scenarios. BOT-043 to BOT-045 cover the `ui` refusal, the inbox pane keys and the drawn key set and run without a tty. BOT-059 to BOT-076 have an operator open `bots-ui` and press the keys: start-up, the welcome forms, the composer, the notice row, the open bots order, help and the command menu, the detail view, mono and ASCII, markdown, status signals, the mouse, selection and copy, links, small terminals and the phone sizes. BOT-090 checks that a long link costs one OSC 8 pair per row. BOT-094 and BOT-095 are the two real-window checks the operator runs, each with a headless part an agent runner can run, so a run with no display records the window turns `SKIP` and reports the frames it read. BOT-100 to BOT-104 cover the keys that take the operator to what needs them: the next-waiting key and the answer that leaves its receipt, the bots list in attention order with its click and keys, the unseen-run mark, the notice that names the item and the foot of the conversation page with the list's own key row. BOT-120 checks the frame itself: the transcript opening on a blank row with the day line under it, the input between two rules at the foot when no question holds the keys and the two footer lines under it, with no header line, no bots column, no tab row and no status bar, at two sizes and under mono and ASCII. BOT-121 keeps the picked row in view when the list outgrows the window and counts the rows it hides and BOT-123 lists every defined bot with a never-run bot last. BOT-124 checks the reason a failed row names and the age a new run gives the done row, BOT-125 the no-motion switch and BOT-126 the quotes, task items, tables and rules a chat reply draws. BOT-128 checks the marker under a reply taller than the transcript, BOT-129 that a colour-scheme report the screen never asked for costs no key, BOT-130 the stop verb, the working row's progress and the count of what waits elsewhere, BOT-182 the verified release download of `bots ui --download` and BOT-185 the open-transcript chat look read headless from tmux in Claude Code's dark style: the ruled input, the two footer lines, the band behind your own line, no tab row at all, the icons and the ASCII stand-ins. BOT-186 checks that Esc stops the chat's own send, draws it as stopped by you and leaves another bot's run alone and BOT-187 that the working line names the step the send's run reached beside the seconds. BOT-188 checks that plain `bots ui` draws in the current terminal, that a window opens only for a named terminal at a desktop and that a named terminal runs in place inside tmux, without a TTY, over SSH and inside a window it opened and BOT-189 the setup check's font row and its install after a yes. BOT-190 checks the health page `Alt+E` opens, with its calm line and the block a held bot gets and BOT-191 the focus reports that keep a run new and the bell quiet while the operator looks at the screen. BOT-192 checks the span a working run has worked and the `needs a look` of a dead run's leftover child, BOT-193 the command menu's `answer` entries for waiting questions and its first-letters match, BOT-194 the menu's `ask why` entry that opens Chat on a failed run with an unsent question and sets a typed draft aside and BOT-199 that the quarantine cause line takes priority over an earlier generic chat warning.

## Bot identity

These carry a bot's alias and a conversation's title onto the terminal screen: the bots list and its rows, the detail heads, the first footer line, the command menu's conversation entries, a hostile title, the rename from the menu and its refusals, the at-sign bot names and two scripted conversations. Each runs once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash.

## Software factory

Four scenarios on setting the software factory up and on its recipes. None starts a bot. No scenario runs a design check or a check of the coding rules, because those need a Figma account, a ClickUp list or a model run. The approval of a rule issue by label is therefore not covered here either.

## Automated test cross-reference

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The terminal screen's alias and title draws, the rename prompt and its refusals, and the at-sign bot names | BOT-170, BOT-171, BOT-172, BOT-173, BOT-174, BOT-175, BOT-176, BOT-177, BOT-178, BOT-179 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/cli-ui.vitest.ts` | The ui refusal and the build command | BOT-043 |
| `.skilled/skills/system-skilled-bots/app/tests/cli_client.rs` | The client and the stub binary | BOT-043 |
| `.skilled/skills/system-skilled-bots/app/tests/answer_flow.rs` | The inbox pane keys | BOT-044 |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | The drawn key set | BOT-045 |
| `.skilled/skills/system-skilled-bots/app/tests/panes.rs` | The frame's bands, the header line on the views that keep it, the composer between two rules and the first-run page | BOT-045 |
| `.skilled/skills/system-skilled-bots/app/src/state/health.rs` | The health page's blocks, its down-listener lines, its calm line and the calm words it shares with the bots list, an older payload and its printable text | BOT-190 |
| `.skilled/skills/system-skilled-bots/app/tests/end_to_end.rs` | The bell that waits for the terminal to lose focus | BOT-191 |
| `.skilled/skills/system-skilled-bots/app/src/components/activity_row.rs` | The working row's age cell | BOT-192 |
| `.skilled/skills/system-skilled-bots/app/src/update/attention_tests.rs` | The menu's `answer` entries oldest first and the landing `Alt+N` gives. The failed-run question, its bot and the set-aside draft | BOT-193, BOT-194 |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | The first-letters rank and the arrow that arms it. The footer, help and menu rows for `a Ask why` | BOT-193, BOT-194 |
| `.skilled/skills/system-skilled-bots/backend/tests/ui-release.vitest.ts` | The release manifest, its verify refusals and the typed yes of `bots ui --download` | BOT-182 |
| `.skilled/skills/system-skilled-bots/backend/tests/capability-report.vitest.ts` | Every report verdict, the exit codes and the shipped catalog read | BOT-183 |
| `.skilled/skills/system-skilled-bots/backend/tests/command-assets.vitest.ts` | Workflow commands, owned options and deliberate drift | BOT-198 |
| `.skilled/skills/system-skilled-bots/app/src/cli/mod.rs` | Choosing the quarantine cause over a generic chat warning | BOT-199 |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-setup.vitest.ts` | The factory setup steps, their questions and refusals | BOT-204, BOT-205 |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-profile.vitest.ts` | The closed-key parser of the factory settings | BOT-205 |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | The recipe gate over the shipped gallery | BOT-206, BOT-207 |


## Mode playbooks

Each mode holds the scenarios of its own work. A scenario id is unique across this playbook and the five below.

| Mode | Scenarios | What It Tests | Playbook |
|---|---|---|---|
| `skilled-bot-cloud` | 16 | Setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits and switching the Claude app | [skilled-bot-cloud/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-cloud/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-creation` | 7 | Writing a `BOT.md` and proving it with the definition checker before anything runs it | [skilled-bot-creation/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-creation/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-execution` | 86 | Running, queueing and draining a bot, answering its questions, chatting with it, linking a channel, and what a run can reach | [skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-scheduling` | 17 | Previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot | [skilled-bot-scheduling/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-scheduling/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-status` | 16 | Reading the list, a timeline, status, the inbox and activity, in text and in JSON | [skilled-bot-status/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-status/manual-testing-playbook/manual-testing-playbook.md) |


## Feature catalog cross-reference

The hub's feature inventory lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Each scenario maps to the catalog entry it exercises most directly, and every row names that entry. Repository config and identity and state layout have no dedicated scenario. `identity.vitest.ts`, `repo-config.vitest.ts` and `state-root.vitest.ts` cover them.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-001 | New bot request routes to create | Hub Routing | [BOT-001](hub-routing/author-new-bot.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-002 | Run request for a named bot routes to run | Hub Routing | [BOT-002](hub-routing/run-named-bot.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-003 | Weekday schedule request routes to schedule | Hub Routing | [BOT-003](hub-routing/schedule-weekday-bot.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-004 | Status and last run request routes to status | Hub Routing | [BOT-004](hub-routing/status-last-run.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-005 | Bot inbox request routes to status | Hub Routing | [BOT-005](hub-routing/status-bot-inbox.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-006 | Answer to an open bot question routes to run | Hub Routing | [BOT-006](hub-routing/run-answer-question.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-007 | Bot request with no mode defers | Hub Routing | [BOT-007](hub-routing/hub-only-defer.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-008 | Out-of-domain inbox request defers | Hub Routing | [BOT-008](hub-routing/out-of-domain-defer.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-043 | The ui verb refuses a missing crate and a missing binary, and the crate is MIT and Apache-2.0 | Terminal Screen | [BOT-043](terminal-screen/screen-refuses-without-binary.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-044 | The inbox pane answers by number and Enter and a closed input writes nothing | Terminal Screen | [BOT-044](terminal-screen/inbox-pane-answers.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-045 | Every bound key is drawn in the frame that binds it | Terminal Screen | [BOT-045](terminal-screen/banner-and-overlay.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-059 | Start-up opens on the bot page with the composer focused | Terminal Screen | [BOT-059](terminal-screen/startup-chat-first.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-060 | The welcome block, the first run page and the bot last chatted with | Terminal Screen | [BOT-060](terminal-screen/startup-welcome-and-last-bot.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-061 | The composer edits, stashes and holds a draft without sending it | Terminal Screen | [BOT-061](terminal-screen/composer-editing-and-stash.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-062 | A send out draws the working line and a refusal holds the composer | Terminal Screen | [BOT-062](terminal-screen/composer-held-and-sending.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-063 | The notice row above the composer names a failed send and a failed read | Terminal Screen | [BOT-063](terminal-screen/notice-row.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-064 | Every switch key reaches its bot and a question opens on the bot's page | Terminal Screen | [BOT-064](terminal-screen/tabs-and-navigation.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-065 | The help panel lists the focused zone's keys and the command menu runs nothing until a confirm line is confirmed | Terminal Screen | [BOT-065](terminal-screen/help-and-command-menu.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-066 | The menu's fields entry docks the conversation's fields and d or Esc closes them | Terminal Screen | [BOT-066](terminal-screen/detail-view.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-068 | Mono and ASCII sources | Terminal Screen | [BOT-068](terminal-screen/mono-and-ascii-sources.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-069 | A reply's markdown and fenced code draw as structure, and Alt+H drops the code colour | Terminal Screen | [BOT-069](terminal-screen/markdown-and-code-rendering.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-070 | The footer's first line, the bell and the terminal title | Terminal Screen | [BOT-070](terminal-screen/status-signals-and-bell.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-071 | The wheel moves one step at a time and the terminal keeps its own selection | Terminal Screen | [BOT-071](terminal-screen/mouse-capture-and-wheel.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-072 | Every mouse click target answers where the pointer names it | Terminal Screen | [BOT-072](terminal-screen/mouse-click-targets.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-073 | Every selection the body marks is copied, and the footer's first line names the path it took | Terminal Screen | [BOT-073](terminal-screen/selection-and-copy-paths.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-074 | A modified click opens a reply's link and a missing opener says why | Terminal Screen | [BOT-074](terminal-screen/link-cmd-click.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-075 | Every size from the floor to a wide desktop draws its own frame | Terminal Screen | [BOT-075](terminal-screen/short-and-narrow-terminals.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-076 | At phone sizes one view shows at a time and a waiting question takes a number or a click | Terminal Screen | [BOT-076](terminal-screen/phone-grid.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-077 | The first chat send draws the human turn, the working line and the reply | Conversations | [BOT-077](conversations/chat-first-send-and-reply.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-078 | A send out draws the working line and the waiting draft sends once the reply lands | Conversations | [BOT-078](conversations/chat-working-then-reply.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-079 | A long markdown reply draws its blocks, scrolls and rewraps | Conversations | [BOT-079](conversations/chat-long-markdown-reply.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-080 | A send to a disabled bot draws the refused run's row and the send's exit line, and the next send after enable works | Conversations | [BOT-080](conversations/chat-refused-send.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-081 | A failed chat send draws the failed run's row and the notice row, and the resend lands the reply | Conversations | [BOT-081](conversations/chat-failed-send.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-082 | Several chat turns, the history walk and the clear that keeps its line | Conversations | [BOT-082](conversations/chat-multi-turn-and-history.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-083 | Switching bots in the chat gives each bot its own conversation | Conversations | [BOT-083](conversations/chat-switch-bot.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-084 | A copied reply returns through the composer as text or as one chip | Conversations | [BOT-084](conversations/chat-select-and-copy-reply.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-085 | A scrolled conversation keeps its place and Jump to bottom returns | Conversations | [BOT-085](conversations/chat-scroll-and-jump-to-bottom.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-086 | The conversation fixtures render their transcript rows as built | Conversations | [BOT-086](conversations/chat-fixture-transcripts-render.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-087 | The first live conversation through the screen | Conversations | [BOT-087](conversations/live-bot-first-conversation.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-088 | A live bot draws a markdown reply, the follow-up carries the turn before and the drag copies the code block | Conversations | [BOT-088](conversations/live-bot-multi-turn-markdown.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-089 | A failed send's line returns only to the conversation it was sent from | Conversations | [BOT-089](conversations/chat-failed-line-stays-with-its-conversation.md) | [bot-conversations](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-090 | A long link costs one OSC 8 pair per row, not one per cell | Terminal Screen | [BOT-090](terminal-screen/link-bytes-per-row.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-094 | The desktop-grade look reads in a real terminal window at the desktop size and both phone grids | Terminal Screen | [BOT-094](terminal-screen/real-window-look.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-095 | The seven main screens captured by hand from a real terminal window | Terminal Screen | [BOT-095](terminal-screen/real-window-captures.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-100 | One key opens the next question that waits, and an answer moves on to the one after | Terminal Screen | [BOT-100](terminal-screen/next-waiting-and-advance.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-101 | The bots list puts the bot that needs you first, and a click or Alt+J and Alt+K switch bots | Terminal Screen | [BOT-101](terminal-screen/bots-column-attention-order.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-102 | A run that ends while you look elsewhere is marked new until you look at its bot | Terminal Screen | [BOT-102](terminal-screen/unseen-run-mark.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-103 | A notice names the bot and the question that waits, and a failed run posts its own under --bell-failed | Terminal Screen | [BOT-103](terminal-screen/notices-by-item.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-104 | The conversation foot draws two quiet lines, and the bots list names its own keys | Terminal Screen | [BOT-104](terminal-screen/footer-row-action.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-105 | A markdown link in a reply draws its text and then its target, and the target opens | Conversations | [BOT-105](conversations/chat-markdown-links.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-120 | The conversation draws the whole terminal with no header line, bots column, tab row or status bar | Terminal Screen | [BOT-120](terminal-screen/crisp-panes.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-121 | The bots list keeps the picked row in view and counts the rows a short terminal hides | Terminal Screen | [BOT-121](terminal-screen/activity-fold.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-123 | The bots list lists every defined bot and a bot that never ran stands last | Terminal Screen | [BOT-123](terminal-screen/every-defined-bot.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-124 | A failed row names its reason, and a new run renews the done row | Terminal Screen | [BOT-124](terminal-screen/failed-reason-and-fresh-done.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-125 | The no-motion switch holds the working mark still | Terminal Screen | [BOT-125](terminal-screen/no-motion.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-126 | A chat reply draws quotes, task items, tables and rules as structure | Terminal Screen | [BOT-126](terminal-screen/markdown-structure.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-128 | A reply taller than the transcript shows its end and counts the lines above | Terminal Screen | [BOT-128](terminal-screen/more-below-marker.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-129 | A colour-scheme report the screen never asked for costs no key | Terminal Screen | [BOT-129](terminal-screen/theme-follow.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-130 | The command menu stops a run, a working row says what it is doing, and waits elsewhere are counted | Terminal Screen | [BOT-130](terminal-screen/run-progress-elsewhere-and-stop.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-152 | bots ui --bell-failed and --no-motion pass their switches to the screen binary | Terminal Screen | [BOT-152](terminal-screen/ui-bell-failed-passthrough.md) | [run-control-and-recovery](../skilled-bot-execution/references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-170 | The bots list names a bot by its alias | Bot Identity | [BOT-170](bot-identity/screen-alias-bots-column.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-171 | The bots list, the open question and the footer lines name a bot by its alias and the Detail panel keeps the id | Bot Identity | [BOT-171](bot-identity/screen-alias-rows-and-notices.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-172 | The Chat pane names its bot by alias and its conversation by title | Bot Identity | [BOT-172](bot-identity/screen-chat-alias-and-title.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-173 | The command menu lists a conversation by its name and its title | Bot Identity | [BOT-173](bot-identity/screen-picker-conversation-titles.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-174 | A hostile, long or wide conversation title draws safely inside the pane | Bot Identity | [BOT-174](bot-identity/screen-untrusted-title.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-175 | The menu's rename entry renames the conversation on screen and Esc cancels | Bot Identity | [BOT-175](bot-identity/screen-rename-key.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-176 | A refused rename shows the CLI's reason on the notice row and keeps the title | Bot Identity | [BOT-176](bot-identity/screen-rename-refusals.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-177 | The at-sign list offers bot aliases and ids before the files | Bot Identity | [BOT-177](bot-identity/screen-at-alias-completion.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-178 | A scripted conversation addresses bots by alias and id from the screen | Bot Identity | [BOT-178](bot-identity/screen-alias-test-conversation.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-179 | A scripted conversation names itself, is renamed from the screen and keeps the name | Bot Identity | [BOT-179](bot-identity/screen-title-test-conversation.md) | [bot-identity-and-titles](../skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-182 | bots ui --download installs a verified release binary after a typed yes, and refuses a tampered one with nothing installed | Terminal Screen | [BOT-182](terminal-screen/ui-download-verified-release.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-183 | The capability report reads pass only when every listed test passed, fail on a failure and not run otherwise | Foundations | [BOT-183](foundations/capability-report-rows.md) | [capability-report](../references/feature-catalog/features--foundations.md#capability-report) |
| BOT-185 | The chat draws as an open transcript with a ruled input and two quiet footer lines, and no tab row | Terminal Screen | [BOT-185](terminal-screen/claude-code-look.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-186 | Ctrl+C and Enter stop the chat's own send, draw it as stopped by you and leave another bot's run alone | Terminal Screen | [BOT-186](terminal-screen/chat-stop-send.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-187 | The chat's working line counts its run and leaves nothing of the progress behind | Terminal Screen | [BOT-187](terminal-screen/chat-send-progress.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-188 | bots ui draws in the current terminal and opens a window only for a named terminal | Terminal Screen | [BOT-188](terminal-screen/ui-own-window.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-189 | The setup check names JetBrainsMono Nerd Font and offers its install only after a yes | Terminal Screen | [BOT-189](terminal-screen/setup-font-row.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-190 | Alt+E opens a health page that names what each bot needs and reads calm when nothing does | Terminal Screen | [BOT-190](terminal-screen/health-page.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-191 | The screen keeps a run new while you look away, and rings only when you are not looking | Terminal Screen | [BOT-191](terminal-screen/focus-aware-bell-and-seen.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-192 | A working run's age stands on its row in the bots list and a held bot says it needs a look | Terminal Screen | [BOT-192](terminal-screen/working-run-age-and-quiet-reason.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-193 | The command menu offers each waiting question as an answer entry and finds a key by its first letters | Terminal Screen | [BOT-193](terminal-screen/menu-answer-entries-and-initials.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-194 | A failed run offers `a Ask why` and opens Chat with an unsent question, setting a typed draft aside | Terminal Screen | [BOT-194](terminal-screen/failed-run-ask-draft.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-198 | The bots command assets match the CLI | Hub Routing | [BOT-198](hub-routing/command-assets-match-cli.md) | [four-mode-hub-routing](../references/feature-catalog/features--foundations.md#five-mode-hub-routing) |
| BOT-209 | Server task request routes to cloud | Hub Routing | [BOT-209](hub-routing/cloud-request-routes-to-cloud.md) | [cloud-agent-work](../skilled-bot-cloud/references/feature-catalog/features.md#cloud-agent-work) |
| BOT-199 | The chat notice prefers the quarantine cause | Terminal Screen | [BOT-199](terminal-screen/quarantine-cause-line.md) | [terminal-screen](../references/feature-catalog/features--terminal-screen.md#terminal-screen) |
| BOT-201 | A declined first-run setup step returns one waiting result | Foundations | [BOT-201](foundations/first-run-setup-declined-step-waits.md) | [first-run-setup](../references/feature-catalog/features--foundations.md#first-run-setup) |
| BOT-202 | The short help names the daily verbs and help all names every verb | Foundations | [BOT-202](foundations/short-help-and-help-all.md) | [cli-short-help-and-aliases](../references/feature-catalog/features--foundations.md#cli-short-help-and-verb-aliases) |
| BOT-203 | An old read name prints one notice and the same rows | Foundations | [BOT-203](foundations/old-verb-names-notice.md) | [cli-short-help-and-aliases](../references/feature-catalog/features--foundations.md#cli-short-help-and-verb-aliases) |
| BOT-204 | A declined factory proposal in a Python checkout writes nothing | Software Factory | [BOT-204](factory/declined-proposal-python.md) | [software-factory](../references/feature-catalog/features--software-factory.md#software-factory) |
| BOT-205 | A wrong field in the factory settings is named and left alone | Software Factory | [BOT-205](factory/wrong-settings-field.md) | [software-factory](../references/feature-catalog/features--software-factory.md#software-factory) |
| BOT-206 | A bot is made from a recipe in a private folder | Software Factory | [BOT-206](factory/private-recipe-folder.md) | [software-factory](../references/feature-catalog/features--software-factory.md#software-factory) |
| BOT-207 | Every factory recipe passes the recipe gate | Software Factory | [BOT-207](factory/factory-recipes-pass-the-gate.md) | [recipe-gallery](../skilled-bot-creation/references/feature-catalog/features.md#recipe-gallery) |
