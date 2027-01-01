---
title: "system-skilled-bots: Manual Testing Playbook"
description: "Operator index for system-skilled-bots: hub routing across its five bot modes, the terminal screen on throwaway bots, the setup and help of the CLI and the software factory, with a table that leads to the playbook of each mode."
version: 1.3.81.0
---

# system-skilled-bots: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. Operators run the actual commands, read the real output and record it. The one stand-in is the model: the runtime scenarios put the shipped test executor, `backend/tests/fixtures/stub-executor`, first on PATH, so the real runner, recursion guard, records, queue, worktree, delivery, installer and status code run end to end and no model is called. BOT-087 and BOT-088 are the exception: they talk to a real model. The cloud scenarios, which use the operator's own server, stand in the [cloud playbook](../skilled-bot-cloud/manual-testing-playbook/manual-testing-playbook.md). The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `manual-testing-playbook/z_benchmark/README.md` section 4, which passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for the bots hub. It holds the scenarios that serve several modes. The routing scenarios check which mode the hub picks for a request and run nothing. The other scenarios play conversations and bot names in the terminal screen, drive the screen itself and check the CLI's setup and help, the capability report and the software factory. The scenarios of one mode stand in the playbook of that mode, and the table under MODE PLAYBOOKS leads to all five.

---

## 1. OVERVIEW

This playbook holds the routing scenarios BOT-001 to BOT-008 and BOT-209, and the scenarios of the screen, the setup and the factory. The package validator counts BOT-001 to BOT-006 and BOT-209 as routing gold, because their frontmatter carries a non-empty `expected_workflow_mode` and at least one `expected_leaf_resources` pair. BOT-007 and BOT-008 are the two defer scenarios with an empty leaf list, so the routing-gold signature does not match and the validator counts them as operator scenarios. The other scenarios carry no routing fields. The admission check keys on `expected_workflow_mode`, so it replays all nine routing prompts through the compiled router.

A scenario id is unique across this playbook and the five mode playbooks, so a new scenario takes a free number of the whole hub.

### Realistic Test Model

1. An operator phrases a bot request the way a user would.
2. For a routing scenario, the advisor picks the hub and the hub's router picks a mode or defers.
3. For a runtime scenario, the operator builds the throwaway world the scenario gives and runs its commands from a plain terminal.
4. The operator records each command, its output and its exit status.
5. The scenario passes only when every expected signal appears and nothing contradicts it.

---

## 2. GLOBAL PRECONDITIONS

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

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- Routing scenarios, stage one: `python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py "<prompt>" --threshold 0.5`, with the first result and its score.
- Routing scenarios, stage two: the intent the root `ROUTER.md` keyword block selects for the same prompt, and the full JSON `compiled-route.cjs` prints, with its `effectivePolicyHash`.
- Runtime scenarios: the full terminal transcript of the scenario's command block, with every `exit=` line, plus whatever its Evidence section names, such as a `records` line, a folder listing or a status output.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Each routing scenario runs the two stage commands above on the prompt exactly as the scenario gives it.
- Each runtime scenario gives one bash block, run in order in one shell. The block builds the world in step 1, commits it and defines its helpers in step 2 and removes the world in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world, plus `--skilled-tree` when the scenario needs a skill tree. The live-model scenarios BOT-087 and BOT-088 are the exception: they keep the operator's own HOME and no stub on PATH, because the real `pi` CLI reads its opencode-go login from that home, and their state root and skill tree keep every bots write inside the world.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A routing scenario passes only when stage one returns `system-skilled-bots` above threshold and stage two selects the gold mode, or both miss for an out-of-domain prompt.
- A routing drift is a finding for the routing owner. The prompt and the gold stay as they are.
- A runtime scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A runtime `SKIP` names its blocker: the platform, a missing tool or an executor word in the environment.
- The hub is ready only when `node .skilled/bin/compiled-route-admission.cjs --hub system-skilled-bots` reports no drift and no stale gold.
- The runtime is ready only when no scenario of this playbook and of the five mode playbooks is `FAIL`.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- Wave 1: the 9 routing scenarios. They are read-only and parallel-safe.
- Wave 2: BOT-204 to BOT-207. Each builds its own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.
- Wave 3: BOT-043 to BOT-045, which need `cargo` and the crate.
- Wave 4: the stub runs of the other screen, conversation and bot name scenarios, one operator per terminal, each in its own temp world. A scenario that needs an interactive terminal is recorded `SKIP` with that blocker by a runner without a tty.
- Wave 5: BOT-087 and BOT-088, the live bot conversations, and every `VARIANT=external` run, one at a time, because each calls a real model through opencode-go on a scratch state root.
- The waves of each mode stand in its own playbook. The scheduling scenarios that write into the launchd domain and the cloud scenarios on the server run after all waves of this playbook.
- No wave may run from inside an AI runtime session, because the CLI refuses `run`, `drain` and `answer` from a bot child with exit 2.

---

## 7. HUB ROUTING

Nine routing scenarios: one or two per mode, the defer contract and one out-of-domain prompt. Seven of the nine carry routing gold in their frontmatter. BOT-007 and BOT-008 declare the defer mode with an empty leaf list, so the routing-gold signature does not match and the package validator counts them as operator scenarios. BOT-198 checks the command assets against the CLI parser. The admission check keys on `expected_workflow_mode`, so it replays all nine prompts through the compiled router.

### BOT-001 | New bot request routes to create

#### Description
Route a request to write a new bot definition to create.

#### Scenario Contract
Prompt summary: `author a bot that summarizes open pull requests every morning`

Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-creation` under `skillId: "system-skilled-bots"`

#### Test Execution
> **Feature File:** [BOT-001](hub-routing/author-new-bot.md)

### BOT-002 | Run request for a named bot routes to run

#### Description
Route a by-name run request to run.

#### Scenario Contract
Prompt summary: `run the bot nightly-digest now`

Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-execution` under `skillId: "system-skilled-bots"`

#### Test Execution
> **Feature File:** [BOT-002](hub-routing/run-named-bot.md)

### BOT-003 | Weekday schedule request routes to schedule

#### Description
Route a recurring-timing request to schedule.

#### Scenario Contract
Prompt summary: `schedule a bot to run on weekdays at nine`

Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-scheduling` under `skillId: "system-skilled-bots"`

#### Test Execution
> **Feature File:** [BOT-003](hub-routing/schedule-weekday-bot.md)

### BOT-004 | Status and last run request routes to status

#### Description
Route a read-only status request to status.

#### Scenario Contract
Prompt summary: `show bot status and the last bot run`

Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-status` under `skillId: "system-skilled-bots"`

#### Test Execution
> **Feature File:** [BOT-004](hub-routing/status-last-run.md)

### BOT-005 | Bot inbox request routes to status

#### Description
Route an inbox read to status.

#### Scenario Contract
Prompt summary: `what do the bots need from me in the bot inbox`

Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-status` under `skillId: "system-skilled-bots"`

#### Test Execution
> **Feature File:** [BOT-005](hub-routing/status-bot-inbox.md)

### BOT-006 | Answer to an open bot question routes to run

#### Description
Route an answer to a bot question to run.

#### Scenario Contract
Prompt summary: `answer the bot's open question with yes`

Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-execution` under `skillId: "system-skilled-bots"`

#### Test Execution
> **Feature File:** [BOT-006](hub-routing/run-answer-question.md)

### BOT-007 | Bot request with no mode defers

#### Description
Defer a bot request that names no mode.

#### Scenario Contract
Prompt summary: `help with my headless bots`

Expected signals: the router prints `action: "defer"` with an empty `targets` list

#### Test Execution
> **Feature File:** [BOT-007](hub-routing/hub-only-defer.md)

### BOT-008 | Out-of-domain inbox request defers

#### Description
Defer a request outside the bot domain that shares the word "inbox".

#### Scenario Contract
Prompt summary: `check my email inbox`

Expected signals: the router prints `action: "defer"` with an empty `targets` list

#### Test Execution
> **Feature File:** [BOT-008](hub-routing/out-of-domain-defer.md)

| Scenario | Prompt | Gold |
|----------|--------|------|
| BOT-001 | `author a bot that summarizes open pull requests every morning` | create |
| BOT-002 | `run the bot nightly-digest now` | run |
| BOT-003 | `schedule a bot to run on weekdays at nine` | schedule |
| BOT-004 | `show bot status and the last bot run` | status |
| BOT-005 | `what do the bots need from me in the bot inbox` | status |
| BOT-006 | `answer the bot's open question with yes` | run |
| BOT-007 | `help with my headless bots` | hub selected, mode deferred |
| BOT-008 | `check my email inbox` | neither stage selects the hub |
| BOT-209 | `run this task on my server` | cloud |

### BOT-209 | Server task request routes to cloud

#### Description
Route a normal task for the operator's server to the cloud mode.

#### Scenario Contract
Prompt summary: `run this task on my server`

Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-cloud` under `skillId: "system-skilled-bots"`

#### Test Execution
> **Feature File:** [BOT-209](hub-routing/cloud-request-routes-to-cloud.md)

### BOT-198 | The bots command assets match the CLI

#### Description
Verify every command named by a `/bots` workflow parses and that deliberate asset drift fails.

#### Scenario Contract
Prompt: `Check that the bots command assets still match what the shipped CLI accepts.`

Expected signals: eleven command-asset tests pass, including the deliberate option and CLI verb drift mutations, with `exit=0`. Both run modes pass `--skilled-tree` only to `run` and `drain`; both schedule modes pass it only to `schedule install`.

#### Test Execution
> **Feature File:** [BOT-198](hub-routing/command-assets-match-cli.md)

---

## 8. FOUNDATIONS (`BOT-183`, `BOT-201..BOT-203`)

These check the interactive first-run setup contract when the operator declines a step, the CLI's short help, the old verb names that keep working and the capability report that joins the feature catalogs to a test run.

### BOT-183 | The capability report reads pass only when every listed test passed, fail on a failure and not run otherwise

#### Description
Verify `scripts/capability-report.cjs` joins the shipped catalog to a real vitest report and a cargo log, reads pass, fail and not run as named, exits 1 on a failure and reads every feature as not run with no results.

#### Scenario Contract
Prompt: `Which of my bot features actually have passing tests right now?`

Expected signals: `foundations/capability-report ... pass`, `requests/request-queue ... pass automated 6/6`, `terminal-screen/terminal-screen ... fail`, `features 55: pass 2, fail 1, not run 52` with `report: exit=1`, and `no results: 55 not run of 55`.

#### Test Execution
> **Feature File:** [BOT-183](foundations/capability-report-rows.md)

### BOT-201 | A declined first-run setup step returns one waiting result

#### Description
Verify declining the config write reports the waiting step once, exits 5 and does not print the no-tty `nothing changed` message.

#### Scenario Contract
Prompt: `Start setting up this checkout, but leave the config unwritten when it asks.`

Expected signals: `bots: setup-waiting: config: setup-waiting` with `exit=5`, no `bots: nothing changed` line and `config absent exit=0`.

#### Test Execution
> **Feature File:** [BOT-201](foundations/first-run-setup-declined-step-waits.md)

### BOT-202 | The short help names the daily verbs and help all names every verb

#### Description
Verify `bots --help` fits in 40 lines with the daily verbs, `bots help all` names every verb and an unknown verb exits 2 with the short help.

#### Scenario Contract
Prompt: `Which bots commands do I need day to day, and where is the full list?`

Expected signals: a short help of 40 lines or fewer naming `list`, `show`, `run`, `stop`, `chat`, `answer`, `schedule` and `setup`; the full help naming `secret`, `intake`, `workflow` and `grants`; `bots: unknown verb: teleport` with `exit=2`.

#### Test Execution
> **Feature File:** [BOT-202](foundations/short-help-and-help-all.md)

### BOT-203 | An old read name prints one notice and the same rows

#### Description
Verify `bots status` and `bots activity` print one stderr line naming `bots list`, `--json` prints none and piped bare `bots` prints what `bots list` prints.

#### Scenario Contract
Prompt: `I still type bots status out of habit. Does that keep working?`

Expected signals: `bots: 'status' is now 'bots list'; the old name keeps working` on stderr with `exit=0`, a notice count of `0` under `--json`, and `same=0` for bare `bots` against `bots list`.

#### Test Execution
> **Feature File:** [BOT-203](foundations/old-verb-names-notice.md)

---

## 9. CONVERSATIONS (`BOT-077..BOT-089`, `BOT-105`)

These are conversations an operator holds in the terminal screen: the first send, the working state, a long markdown reply, a reply holding a link, a refused and a failed send, several turns, switching bots, copying a reply, scrolling a long thread, the seeded fixture transcripts and two live bot conversations on a real model. The `bots chat` scenarios of the CLI stand in the execution mode.

### BOT-077 | The first chat send draws the human turn, the working line and the reply

#### Description
Verify the first chat send draws the human turn, the working line and the reply.

#### Scenario Contract
Prompt: `Send my bot a first message from the screen and show me it answered, then show me the conversation that was saved.`

Expected signals: the composer row standing bare on its prompt `❯` before the send. The working line ` ✻ Working… (0s)` while the send is out, with no clock in front. The operator's turn as the row ` ❯ hello there` opening on the prompt mark. One quiet line ` ✻ Turn took <n>s (HH:MM)` closes the turn under the reply. The reply as the row ` ● stub done` opening on the round reply mark. No message count on any row. `exit=0` and one transcript object carrying `"version": 1`, `"conversationId": "pb-chat"` and two messages whose `"role"` values are `human` then `bot`.

#### Test Execution
> **Feature File:** [BOT-077](conversations/chat-first-send-and-reply.md)

### BOT-078 | A send out draws the working line and the waiting draft sends once the reply lands

#### Description
Verify a send out draws the working line and the waiting draft sends once the reply lands.

#### Scenario Contract
Prompt: `Send my bot a check and show me it is working while it waits, keep my next line typed meanwhile, and send it once the reply lands.`

Expected signals: the working line draws a star frame and `Working… (0s)` with the star stepping every 250 ms through `✻ ✽ ✶ ✢` and the time in brackets climbing, above the input with one blank row above it and one blank row below it from 24 rows on, the sent line carrying the quiet mark `sending…` at its right end while the send is out, the composer's row standing bare on its prompt `❯` in every send state, a second `Enter` sends nothing and holds the line on the row above the working line as `  queued · and the release notes · Alt+Up Take back`, the reply `Checked the three merges. All green.` lands whole after about six seconds on the row that opens on the round reply mark `●`, under the operator's turn `check main` that opens on the prompt mark `❯`, one quiet line ` ✻ Turn took <n>s (HH:MM)` closing the turn under that reply, the queued row goes and its line goes out as the second turn the moment that reply lands, and no row draws the open bots or a message count. The transcript read holds four messages in order.

#### Test Execution
> **Feature File:** [BOT-078](conversations/chat-working-then-reply.md)

### BOT-079 | A long markdown reply draws its blocks, scrolls and rewraps

#### Description
Verify a long markdown reply draws its blocks, scrolls under its markers, searches the line its window hides and rewraps with the hangs kept.

#### Scenario Contract
Prompt: `Ask my bot how the rollout is tracked, then let me read its long answer scrolled and rewrapped.`

Expected signals: the transcript opens on the first row of the terminal, the same while the send is out and after the reply lands, with the working line ` ✻ Working… (0s)` drawn above the composer's rule, one blank row above it and one blank row below it at this height of 44 rows, while the send is out. The sent row carries the quiet mark `sending…` at its right end. The operator's turn drawn with no day line over it, because the page holds only today, as the row ` ❯ how is the rollout tracked?` that opens on the prompt mark. The reply's heading `Worker Queue Rollout` on the row that opens on the round reply mark `●`, with no hash, its bullets on `◉` with the nested one two cells further in, its ordered rows `   1.`, `   2.` and `   3.`, its task rows `   ✓ Shadow mode enabled in staging` and `   ○ Production canary tenants selected`, the code row `   node scripts/queue/drain.js --tenant canary --dry-run`, and the reply's last code row as the newest row at 120 columns by 44 rows, with nine spare blank rows under it inside the window and one blank row between the window and the composer's top rule. No notice row above the composer's rule, with `✓ pb-chat done` at the left end of the first footer line. The 80-column window at rest has ` ↑ 12 lines above · PgUp` on its first row, and the reply's own last row `   node scripts/queue/drain.js --tenant canary --dry-run` as its last, with no jump marker. After one `Up` the marker reads ` ↑ 11 lines above · PgUp`, one lower than the 12 at rest, the reply's last row has left the window, and the window's last row is ` ↓ 1 line below · PgDn`, standing on the composer's top rule. After a second `Up` the count above is one lower again. One `PgUp` moves the text to the transcript's top, where two blank rows open the window, the operator's turn draws on the third row and the reply's heading on the fifth, and the last row is ` ↓ 12 lines below · PgDn`. Two more `PgUp` presses draw the same frame. The rest frame is back after `End`, ending on `   node scripts/queue/drain.js --tenant canary --dry-run`, the search line `  search: runbook · 1 match · Enter jump · Esc close` while the word is typed and `  search: runbook · 1 of 1 · n N match · Esc end search` after `Enter`, the row `   The drain command the runbook ships is the one to use:` drawn in the window after the jump with ` ↓ 3 lines below · PgDn` on the window's last row, counting the lines below it, and the Turn 4 frame back at rest after `Esc`, ending on `   node scripts/queue/drain.js --tenant canary --dry-run`. No key legend row draws on the page. Its two footer lines name the place and the shown bot's last run. The wrapped rows `   The rollout runs in three passes, and each pass owns its`, `   own gate:`, `     ◉ Compare queue depth against the legacy worker every`, `       hour`, `   ◉ Full cutover flips the default once canaries hold for` and `     48h` at 60 columns. `exit=0` and a transcript of two messages whose roles are `human` then `bot`.

#### Test Execution
> **Feature File:** [BOT-079](conversations/chat-long-markdown-reply.md)

### BOT-080 | A send to a disabled bot draws the refused run's row and the send's exit line, and the next send after enable works

#### Description
Verify a send to a disabled bot draws the refused run's row and the send's exit line, and the next send after enable works.

#### Scenario Contract
Prompt: `Send my bot a message while it is disabled, show me the refusal on the screen, then enable it and show me the next message gets through.`

Expected signals: the transcript opens on the first row of the terminal. The working line ` ✻ Working… (0s)` as a fixed row above the input, with one blank row above it and one blank row below it at 80 columns by 24 rows, while the send is out, and the sent line carrying the quiet mark `sending…` at its right end. The refused run's row `<hh:mm>  ⊘ stopped after <time> · disabled`, standing in place of the refused message. The notice row `× bots: chat --message exited 1: <request id> quarantined: disabled · Enter sends it again`, whose id the row clips with a `…` before the key at 80 columns. The sent line back in the draft as `❯ are you there`, then the composer's row standing bare on its prompt `❯` once `Ctrl+U` clears it, with that line kept as the newest history line. `bots: pb-chat no longer disabled` with `exit=0` from the second shell and the same turn and run row redrawn after the menu's `refresh` entry. The reply `stub done` as the row ` ● stub done` opening on the round reply mark, with the refused send's notice row gone and only the blank air row over the composer's top rule left. `exit=0` and one transcript object carrying `"version": 1`, `"conversationId": "pb-chat"` and four messages whose texts are `are you there`, `failed: disabled`, `still there?` and `stub done`.

#### Test Execution
> **Feature File:** [BOT-080](conversations/chat-refused-send.md)

### BOT-081 | A failed chat send draws the failed run's row and the notice row, and the resend lands the reply

#### Description
Verify a failed chat send draws the failed run's row and the notice row, and the resend lands the reply.

#### Scenario Contract
Prompt: `Send my bot a line, show me the failure on the screen when the run fails, then send the same line again once the executor works and show me both replies were kept.`

Expected signals: the working line ` ✻ Working… (0s)` while the send is out. The failed run as the row `<hh:mm>  × failed after <time> · Executor crashed`, standing in place of the failed message. The notice row `× bots: chat --message exited 1: rq-<request id> quarantined: crash · Enter sends it again`, the whole exit line drawing at this width with no cut. The kept draft `❯ run the report`, the composer's empty input row standing bare on its prompt `❯` inside its frame once `Ctrl+U` clears that draft, then the draft `❯ run the report` back after `Up`. The reply as the row ` ● The report is ready.` opening on the round reply mark, with no notice row and `✓ pb-chat done` on the first footer line. `exit=0` and one transcript object carrying `"version": 1`, `"conversationId": "pb-chat"` and four messages whose texts are `run the report`, `failed: crash`, `run the report` and `The report is ready.`.

#### Test Execution
> **Feature File:** [BOT-081](conversations/chat-failed-send.md)

### BOT-082 | Several chat turns, the history walk and the clear that keeps its line

#### Description
Verify several chat turns, the history walk and the clear that keeps its line.

#### Scenario Contract
Prompt: `Send my bot a few messages one after another, then use the arrow keys to pull an older one back, correct it, clear a draft without losing it, send a two-line message, and show me the conversation that was saved.`

Expected signals: six messages stack on the page over the three sends and fill the 18-row window exactly, so no earlier marker draws yet. The edited send lands `three again` on the mark row ` ❯ three again` under an empty head row, and its reply brings the earlier marker ` ↑ 7 lines above · PgUp` to the window's first row, with ` ❯ one` under it. No row of the page holds a message count or a conversation title at any point, and both stand in the detail block that the menu's `fields` entry opens. The composer recalls `❯ three`, then `❯ two`, then `❯ three` again across `Up`, `Up`, `Down` with nothing sent. No sender row draws under a turn. Each reply closes with its own `✻ Turn took <n>s (HH:MM)` line under it. `Ctrl+U` falls back to the empty typing row standing bare on its prompt `❯` and `Up` brings `❯ spare line` back. The two-line draft draws `❯ first line` over `  second line` and lands as one turn with the marker ` ↑ 14 lines above · PgUp` on the window's first row. The first `PgUp` after it reaches the top of the conversation, where two blank rows open the window, no day line stands, the mark rows ` ❯ one`, ` ● stub done`, ` ❯ two`, ` ● stub done`, ` ❯ three` and ` ● stub done` follow under their empty head rows, and the last row reads ` ↓ 14 lines below · PgDn`. The next two `PgUp` presses draw the same frame. `Second Ctrl+D quits`, then `exit=0` and `messages=10` with five `human` and five `bot` entries, the ninth carrying `"first line\nsecond line"`.

#### Test Execution
> **Feature File:** [BOT-082](conversations/chat-multi-turn-and-history.md)

### BOT-083 | Switching bots in the chat gives each bot its own conversation

#### Description
Verify switching bots in the chat gives each bot its own conversation.

#### Scenario Contract
Prompt: `Show me each bot's own conversation when I switch between them, and tell me where a line that names another bot goes.`

Expected signals: at the open the screen shows `pb-chat`'s page with the composer row standing bare on its prompt `❯` already holding the keys. After the walk to `pb-two` the composer row stands bare on its prompt `❯` once it takes the keys back. On each single-bot page no head row names a speaker — every message is addressed to the shown bot, so each head row draws empty and the turns open on their marks, ` ❯ hi two` and ` ● stub done` on `pb-two`'s page and ` ❯ hi one` and ` ● stub done` back on `pb-chat`'s — and after the addressed send the page still shows `pb-chat` reading its own conversation, neither the line nor the reply drawing on it, the read taking every turn that names another bot off the page, so no head row on any page names a speaker or carries a clock time. The draft row `❯ draft kept` stays on `pb-chat`'s page, `pb-two` draws its own empty draft, and the addressed turns draw on `pb-two`'s page under the conversation named `pb-chat`, every head row drawing empty there too. Both transcript objects name `"botId"` `pb-chat` for the first two messages and `pb-two` for the addressed pair.

#### Test Execution
> **Feature File:** [BOT-083](conversations/chat-switch-bot.md)

### BOT-084 | A copied reply returns through the composer as text or as one chip

#### Description
Verify a copied reply returns through the composer as text or as one chip.

#### Scenario Contract
Prompt: `Copy a line out of my bot's reply, paste it back into the message box, and send it.`

Expected signals: the reply's line `Run cargo test --locked in the crate folder, then open target/release/bots-ui.` whole on one row that opens on the round reply mark `●`. `Copied 78 characters with pbcopy` after the triple click and `pbpaste` printing the reply's own text, the inset left out. `Copied 22 characters with pbcopy` after the double click and `pbpaste` printing the path without the full stop. The composer row `❯ target/release/bots-ui` after the short paste. The chip row `❯ target/release/bots-ui[pasted 12 lines]` and the row `❯ target/release/bots-ui` after one `Backspace`. The working line ` ✻ Working… (0s)` while the send is out, with no clock in front. The human turn `target/release/bots-ui` as the row ` ❯ target/release/bots-ui` and the reply again in the transcript. `exit=0` and four messages, human, bot, human, bot, from the read.

#### Test Execution
> **Feature File:** [BOT-084](conversations/chat-select-and-copy-reply.md)

### BOT-085 | A scrolled conversation keeps its place and Jump to bottom returns

#### Description
Verify a scrolled conversation keeps its place and Jump to bottom returns.

#### Scenario Contract
Prompt: `Scroll back through this long conversation, show me a reply landing without my window jumping, and get me back to the newest line in one key.`

Expected signals: ` ↑ 219 lines above · PgUp` on the window's first row, then the end of the handoff reply, the `Three open questions` exchange and the two newest turns under that, cut by line. Two `PgUp` presses each lowering that count by a page, with ` ↓ 22 lines below · PgDn` on the window's last row, 44 after the second. `Ctrl+C` bound to ask whether the run at work must stop while the send is out, with no footer row naming it. The sent line stands at the foot of the transcript below the window and carries the mark `sending…` at its right end while the send is out. The window still on the older turns it was reading across the landing, with the count above unchanged since the second `PgUp` and the jump marker's count of lines below higher once the reply lands. After `End`, the newest rows, the day line `Today`, the mark row ` ❯ ping`, the mark row ` ● new reply while you read` and its closing line `✻ Turn took <n>s (HH:MM)`, ending the window, with ` ↑ 227 lines above · PgUp` on the window's first row, and no notice row above the composer. ` ↓ 1 line below · PgDn` after one wheel notch and ` ↑ 226 lines above · PgUp` on the first row, one lower than at rest. `exit=0` and a transcript of 42 messages whose last two are a `human` `ping` and a `bot` `new reply while you read`.
Focused test signal: `composer_page_keys_scroll_and_keep_the_draft` passes with `exit=0` and confirms `PgUp` and `PgDn` preserve the typed draft and caret.

#### Test Execution
> **Feature File:** [BOT-085](conversations/chat-scroll-and-jump-to-bottom.md)

### BOT-086 | The conversation fixtures render their transcript rows as built

#### Description
Verify the conversation fixtures render their transcript rows as built.

#### Scenario Contract
Prompt: `Seed each conversation fixture the crate ships into my bot's chat, one at a time, and show me the transcript rows each one draws.`

Expected signals: the transcript opens on the first row of the terminal, and no row draws the open bots, a conversation title or a message count, the same for every fixture. Headings drawn without their hashes, bullets on the sheet's `◉`, task rows on the sheet's `✓` and `○`, the blockquote behind its `▎` bar, the table as aligned columns over a rule and the `---` as a rule. The seven code tags each coloured by its kind with no fence row and no language tag on screen, and `Alt+H` taking the colour off and back on with every character unchanged. The long paragraphs breaking only between words. CJK, the flag, the family emoji, the keycaps and the skin tone each two cells wide with the rows below undrifted and the no-space line broken at forty-eight characters a row. `× failed: executor exited 1`, `? needs you: Deploy to staging now? (item 20261130T101500Z-1a2b3c4d)` and the fields panel rows `title         did the nightly build for the payments service finish?`, `messages      12` and `redacted      deploy-token`. `(empty reply)` for both replies with nothing to say and the blank rows kept under the whitespace reply. `exit=0` and a transcript of six messages from the last read.

#### Test Execution
> **Feature File:** [BOT-086](conversations/chat-fixture-transcripts-render.md)

### BOT-087 | The first live conversation through the screen

#### Description
Verify the first live conversation through the screen.

#### Scenario Contract
Prompt: `Talk to my bot for real from the screen, show me its answer, and show me the evidence that says which model it called.`

Expected signals: the composer row standing bare on its prompt `❯` between its two rules. The working line ` ✻ Working… (<elapsed>)` while the call is out, with an elapsed count that grows. The operator's turn as the row ` ❯ Reply with one short sentence: what is a terminal UI?` that opens on the prompt mark, then one bot turn whose row opens on the round reply mark `●` above a non-empty reply. `Second Ctrl+D quits` on the first exit key. `exit=0` on the transcript read with two messages whose `"role"` values are `human` then `bot`. `exit=0` on both state listings, with the identity folder inside each, and one `opencode-go/deepseek-v4.1-flash` line from the route search.

#### Test Execution
> **Feature File:** [BOT-087](conversations/live-bot-first-conversation.md)

### BOT-088 | A live bot draws a markdown reply, the follow-up carries the turn before and the drag copies the code block

#### Description
Verify a live bot draws a markdown reply, the follow-up carries the turn before and the drag copies the code block.

#### Scenario Contract
Prompt: `Chat with my bot for real: ask it for three uses of a terminal UI as a markdown list with a bash example, ask which of those three is the most common, then drag over the code block to copy it.`

Expected signals: the smoke send prints `· pb-live · working…`, the audit line and `pb-live › ` with one sentence, then `exit=0`. The screen opens on the bot page with the transcript on the first row and the composer in typing mode. The markdown reply draws the three items on the sheet's list glyph and its bash block's `export` and each double-quoted string in their code colours, the one plain block look across one `Alt+H` press and the colours back on the next. The follow-up reply names one of the three uses. The drag leaves `Copied N characters with pbcopy` on the first footer line. `Second Ctrl+D quits`, then `exit=0` with `messages=6`, the grep printing `opencode-go/deepseek-v4.1-flash` and the `ls` showing the runs stayed in the world.

#### Test Execution
> **Feature File:** [BOT-088](conversations/live-bot-multi-turn-markdown.md)

### BOT-089 | A failed send's line returns only to the conversation it was sent from

#### Description
Verify a failed send's line goes into no draft of another conversation of the same bot, while the failure is named and the line stays recallable.

#### Scenario Contract
Prompt: `Send my bot a line, switch to another of its conversations while it runs, and show me the failed line does not end up in that other conversation's draft.`

Expected signals: after the switch the transcript shows the seeded line `hello side` and its bot reply in place of the bot's own turns. After the failure the composer row on `side` stands bare on its prompt `❯`, at rest and once `Enter` focuses it, never `❯ run the report`. The notice row above the composer names `bots: chat --message exited 1`. `Up` draws `❯ run the report`. `exit=0` for both reads, `pb-chat`'s own conversation holding `run the report` and a bot message whose text starts `failed: `, and `side` holding only its seeded messages.
Focused test signal: `tx_06_a_failed_send_draws_no_resend_key_on_another_conversation` passes, with no resend key on `side` and the key on the originating conversation with its draft.

#### Test Execution
> **Feature File:** [BOT-089](conversations/chat-failed-line-stays-with-its-conversation.md)

### BOT-105 | A markdown link in a reply draws its text and then its target, and the target opens

#### Description
Verify, over a two-turn test conversation, that a markdown link in a reply draws as its text then its target in brackets.

#### Scenario Contract
Prompt: `Show links in a bot reply as readable text with the address beside it.`

Expected signals: both replies draw a row holding `the handbook (https://example.com/docs)`; no row holds `[the handbook]` or `](https://`; the raw transcript keeps the markdown link in both bot turns.

#### Test Execution
> **Feature File:** [BOT-105](conversations/chat-markdown-links.md)

---

## 10. TERMINAL SCREEN (`BOT-043..BOT-045`, `BOT-059..BOT-066`, `BOT-068..BOT-076`, `BOT-090`, `BOT-094..BOT-095`, `BOT-100..BOT-104`, `BOT-120..BOT-121`, `BOT-123..BOT-126`, `BOT-128..BOT-130`, `BOT-152`, `BOT-182`, `BOT-185..BOT-194`, `BOT-199`)

49 scenarios. BOT-043 to BOT-045 cover the `ui` refusal, the inbox pane keys and the drawn key set and run without a tty. BOT-059 to BOT-076 have an operator open `bots-ui` and press the keys: start-up, the welcome forms, the composer, the notice row, the open bots order, help and the command menu, the detail view, mono and ASCII, markdown, status signals, the mouse, selection and copy, links, small terminals and the phone sizes. BOT-090 checks that a long link costs one OSC 8 pair per row. BOT-094 and BOT-095 are the two real-window checks the operator runs, each with a headless part an agent runner can run, so a run with no display records the window turns `SKIP` and reports the frames it read. BOT-100 to BOT-104 cover the keys that take the operator to what needs them: the next-waiting key and the answer that leaves its receipt, the bots list in attention order with its click and keys, the unseen-run mark, the notice that names the item and the foot of the conversation page with the list's own key row. BOT-120 checks the frame itself: the transcript opening on a blank row with the day line under it, the input between two rules at the foot when no question holds the keys and the two footer lines under it, with no header line, no bots column, no tab row and no status bar, at two sizes and under mono and ASCII. BOT-121 keeps the picked row in view when the list outgrows the window and counts the rows it hides and BOT-123 lists every defined bot with a never-run bot last. BOT-124 checks the reason a failed row names and the age a new run gives the done row, BOT-125 the no-motion switch and BOT-126 the quotes, task items, tables and rules a chat reply draws. BOT-128 checks the marker under a reply taller than the transcript, BOT-129 that a colour-scheme report the screen never asked for costs no key, BOT-130 the stop verb, the working row's progress and the count of what waits elsewhere, BOT-182 the verified release download of `bots ui --download` and BOT-185 the open-transcript chat look read headless from tmux in Claude Code's dark style: the ruled input, the two footer lines, the band behind your own line, no tab row at all, the icons and the ASCII stand-ins. BOT-186 checks that Esc stops the chat's own send, draws it as stopped by you and leaves another bot's run alone and BOT-187 that the working line names the step the send's run reached beside the seconds. BOT-188 checks that plain `bots ui` draws in the current terminal, that a window opens only for a named terminal at a desktop and that a named terminal runs in place inside tmux, without a TTY, over SSH and inside a window it opened and BOT-189 the setup check's font row and its install after a yes. BOT-190 checks the health page `Alt+E` opens, with its calm line and the block a held bot gets and BOT-191 the focus reports that keep a run new and the bell quiet while the operator looks at the screen. BOT-192 checks the span a working run has worked and the `needs a look` of a dead run's leftover child, BOT-193 the command menu's `answer` entries for waiting questions and its first-letters match, BOT-194 the menu's `ask why` entry that opens Chat on a failed run with an unsent question and sets a typed draft aside and BOT-199 that the quarantine cause line takes priority over an earlier generic chat warning.

### BOT-043 | The ui verb refuses a missing crate and a missing binary, and the crate is MIT and Apache-2.0

#### Description
Verify the ui verb refuses a missing crate and a missing binary, and the crate is MIT and Apache-2.0.

#### Scenario Contract
Prompt: `Show me what happens when the screen is not built, and prove the crate carries the right licence.`

Expected signals: the first run exits 4 with `ui-unavailable`, the second exits 4 with `ui-not-built` and the build command, the stub run exits with the stub's own code, the licence line reads `license = "MIT AND Apache-2.0"` and the source search finds no copied header.

#### Test Execution
> **Feature File:** [BOT-043](terminal-screen/screen-refuses-without-binary.md)

### BOT-044 | The inbox pane answers by number and Enter and a closed input writes nothing

#### Description
Verify the inbox pane answers by number and Enter and a closed input writes nothing.

#### Scenario Contract
Prompt: `Show me that 1 and Enter approve, that 3 and Enter refuse, that a number alone sends nothing, and that closing the screen answers nothing.`

Expected signals: the test passes, the argv it compares reads `--scope once` for the yes and `--scope deny` for the no, a number alone produces no answer line, and the closed-input case leaves the item open.

#### Test Execution
> **Feature File:** [BOT-044](terminal-screen/inbox-pane-answers.md)

### BOT-045 | Every bound key is drawn in the frame that binds it

#### Description
Verify every bound key is drawn in the frame that binds it.

#### Scenario Contract
Prompt: `Show me every key the screen binds is on the screen, and that no row draws the open bots.`

Expected signals: both tests pass, the source search finds the four status bar labels and the seven labels of the panel, the menu and the question card, and no `n deny` or `y approve once`.

#### Test Execution
> **Feature File:** [BOT-045](terminal-screen/banner-and-overlay.md)

### BOT-059 | Start-up opens on the bot page with the composer focused

#### Description
Verify start-up opens on the bot page with the composer focused.

#### Scenario Contract
Prompt: `Open the bots screen and show me it starts on the bot page with the composer taking what I type, that a message can start with a digit, and that two Ctrl+D presses leave.`

Expected signals: the transcript opening on the first row with no header line, no bots column and no tab row above it, the loading block naming the bot and its count with `Loading the conversation.` under it, and the input row standing bare on its prompt `❯` between two rules on the launch frame. The draft `1 2 3 ?` in the composer with the bot page still active and no help panel. The `Ctrl+U Clear` row in the key list after Ctrl+U and `?`. No status bar draws on the conversation after the second Esc, only the two footer lines under the input. `❯ 1` in the composer after `1`, with the shown bot unchanged. The screen closing after the second Ctrl+D. An empty transcript.

#### Test Execution
> **Feature File:** [BOT-059](terminal-screen/startup-chat-first.md)

### BOT-060 | The welcome block, the first run page and the bot last chatted with

#### Description
Verify the welcome block, the first run page and the bot last chatted with.

#### Scenario Contract
Prompt: `Show me what the screen says before any bot exists, and that it remembers the bot I talked to last.`

Expected signals: the first visit draws the first-run check page on the bot page: the title `Your AI teammate`, the sentence `No bot in this repository yet.`, the check lines `bots CLI answered the status read`, `status index built` and `bot none installed`, and the setup line `bots setup sets up this repository and its first bot.` No tab row draws, because no row draws the open bots. The second visit opens on the conversation, and `Tab` opens the bots list over the page with `pb-chat` shown as a preview. `Down` shows `pb-two` and opens no tab until its page takes the keys. The reply `stub done` lands and the third visit opens on `pb-two` with the conversation drawn.

#### Test Execution
> **Feature File:** [BOT-060](terminal-screen/startup-welcome-and-last-bot.md)

### BOT-061 | The composer edits, stashes and holds a draft without sending it

#### Description
Verify the composer edits, stashes and holds a draft without sending it.

#### Scenario Contract
Prompt: `Show me that the chat composer can write and edit a multi line message, set it aside and get it back, and never send it.`

Expected signals: the composer draws one, two, three and six rows and grows to at most 30 percent of the terminal rows, at least five. The composer's rule is plain, and ends on `stash` only while the draft is set aside and on `↑ 1 more line` for the seventh row. Every edit and put back lands the named word. No title row and no tab row draw on the page. The transcript read prints `"messages": []` with `exit=0`.

#### Test Execution
> **Feature File:** [BOT-061](terminal-screen/composer-editing-and-stash.md)

### BOT-062 | A send out draws the working line and a refusal holds the composer

#### Description
Verify a send out draws the working line and a refusal holds the composer.

#### Scenario Contract
Prompt: `Send my bot a slow question and show me it is working while it waits, then show me what the composer does once the bot is gone.`

Expected signals: the working line draws a star frame and `Working…` with the elapsed seconds in brackets, with one blank row above it and one blank row below it at 100 columns by 30 rows, while the sent line carries `sending…` at its right end and the composer's row stands bare on its prompt `❯` and a second Enter sends nothing, the reply `done after a pause` lands after about eight seconds, the stored conversation holds both turns, and after the drop the refused send keeps the draft while the next poll's read is refused with the notice row reading `× pb-chat is not a bot in this repository. · Ctrl+P refresh` over `Pick another bot in the bots list, or run /bots:create.`, and the send's own line stands in the transcript as `× bots: bot-unknown: pb-chat` with `back in the input · Enter sends it again` at its right edge before that poll, and at rest the notice row reads `× pb-chat is not a bot in this repository. · r retry` while the composer reads `❯ bot-unknown: pb-chat` and no status bar draws on the conversation.

#### Test Execution
> **Feature File:** [BOT-062](terminal-screen/composer-held-and-sending.md)

### BOT-063 | The notice row above the composer names a failed send and a failed read

#### Description
Verify the notice row above the composer names a failed send and a failed read.

#### Scenario Contract
Prompt: `Show me why my chat message and my conversation read both failed, on the row above the composer, and which key fixes each one.`

Expected signals: the failed bot turn drawn under the mark `×` with a text beginning `failed: `, the notice row reading `× bots: chat --message exited 1 · Enter sends it again`, the kept line drawn in the draft as `❯ will fail` after each failed send, a second failed turn after that line is sent again, no notice row after the stub's successful send while the footer's first line reads `✓ pb-chat done`, the failed read's row ending `· Ctrl+P refresh` at rest and while typing, and no notice row once the file is readable again.

#### Test Execution
> **Feature File:** [BOT-063](terminal-screen/notice-row.md)

### BOT-064 | Every switch key reaches its bot and a question opens on the bot's page

#### Description
Verify every switch key reaches its bot, that a waiting question opens on its bot's page and that `Esc` closes it without answering.

#### Scenario Contract
Prompt: `Show me that every switch key reaches its bot, that the waiting question opens on the bot's page, and that the screen returns to the bot I was on.`

Expected signals: the park prints `pb-ask › needs you: Ship the release notes now or wait for review? (item <item id>)` with `exit=5`. The screen opens with the question standing as a screen in the place of the input, under one plain rule with no title word on it. No tab row draws: no row names the open bots above the transcript. `Tab` opens the bots list in the place of the input, whose title row reads `Bots (2)` with `? 1 needs you` at the right edge, whose flat rows hold the waiting bot with no group headings, and whose keys line stands under the title row. `Alt+J` walks the list to `pb-chat` and `Tab` closes the list and opens `pb-chat`'s page. `Ctrl+Right` from `pb-chat` wraps to `pb-ask` and `Ctrl+Left` wraps back. `Ctrl+N` shows the question with `Ship the release notes now or wait for review?`, `1. ship now`, `2. wait for review` and `3. Something else`. After `Esc` the question rests on the page as its head and its words with no reply line, the quiet row above the composer says `Ctrl+] brings it back` and that typing does not answer the question, and the composer stands bare on its prompt `❯`. The composer draft `Answer after the review` returns with `pb-ask` after switching away and back. The menu's `refresh` reads everything again, and the footer's first line names no age while the reading is under a minute old. `Ctrl+L` redraws the same frame. `Ctrl+W` closes the shown bot's open tab, and closing the last one leaves a page reading `No bot chosen.` with `Press Tab and pick one in the bots list.` under it. The inbox read holds one open item with a null answer.

#### Test Execution
> **Feature File:** [BOT-064](terminal-screen/tabs-and-navigation.md)

### BOT-065 | The help panel lists the focused zone's keys and the command menu runs nothing until a confirm line is confirmed

#### Description
Verify the help panel lists the focused zone's keys and the command menu runs nothing until a confirm line is confirmed.

#### Scenario Contract
Prompt: `Show me the bots screen's help panel and command menu: the key list ? opens on the bot page and on the bots list, the menu / and Ctrl+P open with its filter and arrows, Esc cancelling a verb's confirm line before it runs, and Ctrl+C asking once before it quits.`

Expected signals: the key list opening on the heading `Help` with the nine keys a person needs first and `All keys here` under them, its page rows `Enter Type`, `Ctrl+F Search`, `Home End Jump` and `/ Commands`, the `Typing a message` and `Command menu` headings reached by paging, the list's own keys holding `Tab Page`, `↑↓ Move` and `Enter Open` under `All keys here` and the bot page keys under ` The page`, the menu's entry rows under the input with the filter ` /` shown in the input row, the same menu on Ctrl+P, the input row ` ❯ /pau` with the one row `pause`, the confirm question `Pause pb-chat?  Its schedule stops until you resume it` drawing whole in the list's rows with `bots pause -- pb-chat` standing only in it, its removal on Esc with the menu still open, `Second Ctrl+C quits` on the footer's first line once, and `screen exit=0` with no pause switch file and an empty `"messages"` array.

#### Test Execution
> **Feature File:** [BOT-065](terminal-screen/help-and-command-menu.md)

### BOT-066 | The menu's fields entry docks the conversation's fields and d or Esc closes them

#### Description
Verify the menu's `fields` entry docks the conversation's fields and that `d` or `Esc` closes them.

#### Scenario Contract
Prompt: `Show me the menu opens the conversation's fields over the input, that d and Esc close them, and that d stays a letter everywhere else.`

Expected signals: the park printed `exit=5`, and the screen opens on `pb-ask`'s page with no tab row drawing. The bots list, opened with `Tab`, shows the `? pb-ask` row with its age and no group headings. The question opens by itself as a screen in the place of the input, its head reading `pb-ask asks` and the question. `Ctrl+P`, `fields` and `Enter` draw the `Detail` panel over the input at the foot of the page, with `conversation  pb-ask`, `default bot   pb-ask`, a `messages` field with the message count, a `last reply` field naming `pb-ask` and `needs you`, and an `answer in` field reading `the card, Ctrl+N`, with no status bar drawing on the conversation. `d` and `Esc` each close the panel and restore the frame before it. On the page `d` starts a message and opens no panel. At 92x12 the panel docks above the chat input and the input row stays visible. With no bot chosen, `d` leaves the context on the page. `screen exit=0`; and the inbox read holds one item whose `state` reads `open`.

#### Test Execution
> **Feature File:** [BOT-066](terminal-screen/detail-view.md)

### BOT-068 | Mono and ASCII sources

#### Description
Verify mono and ASCII sources.

#### Scenario Contract
Prompt: `Show me every way the screen gives up colour and still reads the same, and the mode that swaps its symbols for ASCII.`

Expected signals: the four mono launches each draw the frame with no colour; the piped bytes hold no sequence that sets a colour and no `^[[?1000h`; the empty `NO_COLOR` launch draws colour; the forced mono launch draws no colour although `--theme dark` named a theme; the `--ascii` frame draws `-` rules around the input, `^v` for the arrows on the bots list's keys line, and `>` marks.

#### Test Execution
> **Feature File:** [BOT-068](terminal-screen/mono-and-ascii-sources.md)

### BOT-069 | A reply's markdown and fenced code draw as structure, and Alt+H drops the code colour

#### Description
Verify a reply's markdown and fenced code draw as structure, and Alt+H drops the code colour.

#### Scenario Contract
Prompt: `Show me how a reply's markdown and code draw on the screen, and prove Alt+H turns the code colour off and back on without changing a character.`

Expected signals: the reply's first row reads `Everything` with no hash, its bullets open on `◉` and never on `-` or `*`, the paragraph draws its words with no star and no backtick, the rust, python and diff blocks draw their runs without a fence character, the untagged block and the table row draw as plain text with their own characters kept, the quoted line opens on the sheet's bar `▎` with no `>` in the row, the link draws its text then its target with no bracket, and the first `Alt+H` leaves every drawn character in its column while the block runs lose their inks, with the second `Alt+H` putting them back.

#### Test Execution
> **Feature File:** [BOT-069](terminal-screen/markdown-and-code-rendering.md)

### BOT-070 | The footer's first line, the bell and the terminal title

#### Description
Verify the footer's first line, the bell and the terminal title.

#### Scenario Contract
Prompt: `Show me a run finishing, a copy landing and an item waiting for me, ring when something needs me, and leave my terminal title alone on the way out.`

Expected signals: the title reads `bots` on the launch frame; the footer's first line reads `✓ pb-chat done` for about five seconds after the reply lands, then goes back to the folder and the bot's name; the toast reads `Copied <n> characters with <tool>`, `Copied 4 characters with pbcopy` for the stub's `done`, for about three seconds; the ask prints `bots: answer it with: bots answer <item id> <text>` and exits 5; within one poll the footer's first line carries the cue `? pb-release needs you · /bots or Option+N` at its right edge, and no header line, no status bar and no tab row draw on the conversation, the title reads `! 1 waiting - bots` and one notification named `bots: pb-release asks: Ship the release notes now or wait for review?` posts on iTerm2, WezTerm, Ghostty or Kitty, or the plain bell rings elsewhere, and inside tmux the OSC 9 form is wrapped for tmux and followed by the plain bell; `Esc` then `Ctrl+C` once reads `Second Ctrl+C quits` for one to two seconds; the second `Ctrl+D`, pressed while the hint stands, closes the screen and the old title comes back; the transcript holds the two turns and the inbox holds one open item.

#### Test Execution
> **Feature File:** [BOT-070](terminal-screen/status-signals-and-bell.md)

### BOT-071 | The wheel moves one step at a time and the terminal keeps its own selection

#### Description
Verify the wheel moves one step at a time and the terminal keeps its own selection.

#### Scenario Contract
Prompt: `Let me scroll my chat and my lists with the wheel, one line at a time, and tell me how I still select and copy text with my terminal.`

Expected signals: the transcript's bottom row naming `lines below` and `PgDn` once it is scrolled, its top row counting the lines above the cut with `lines above` and `PgUp`, and every row between the two markers holding a line of the conversation. The draft still in the composer after the wheel. The pick mark `›` on the one `pb-chat` row in the bots list, with no group headings. The help panel's `Mouse` section with `wheel scroll` and the one native-select row this terminal uses. The picked row's `→` moving one entry per notch in the list under the input. The terminal's own selection painted over the dragged cells with no `Copied` line on the footer's first line, and no `Mouse` section under `--no-mouse` or `TERM=dumb`.

#### Test Execution
> **Feature File:** [BOT-071](terminal-screen/mouse-capture-and-wheel.md)

### BOT-072 | Every mouse click target answers where the pointer names it

#### Description
Verify every mouse click target answers where the pointer names it.

#### Scenario Contract
Prompt: `Show me every thing a mouse click does on the bot screen, and the clicks that do nothing.`

Expected signals: a click on `pb-chat`'s line in the bots list closes the list and shows it, and `b` opens no list and starts a message. With no bot chosen the page reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it, and the `?`, `/ Ctrl+P` and `Tab` clicks open help, open the menu and open the bots list. A click on the ready welcome block's heading names nothing. The composer cell focuses at rest and places the caret while typing, so `hi` with a click and an `X` reads `hXi`. A bot's line closes the list and shows that bot, a quiet heading folds and opens its group while the list stays up, a blank row of the list names nothing, and a click outside the open menu closes the menu and nothing else. A click on `wait for review` chooses it, as `2` would, and sends nothing: the replies fold into one short send line with `Enter to send` and `Esc to change`. A click on the `Esc to change` words lets go and sends nothing, a press on the send line let go elsewhere sends nothing, and a click on the `Enter to send` words sends it, so the page draws `✓ Sent "wait for review"` and the block's `--all` read names the item answered. The menu entry click opens `Pause pb-ask?  Its schedule stops until you resume it` over `bots pause -- pb-ask`. `Esc` closes the menu. The marker clicks jump to the top of the transcript and back to the newest entry. The waiting notice draws with no failed mark and no key, so a click on its row sends nothing. The refused send stands as a failed turn reading `× bots: bot-unknown: pb-gone` with `back in the input · Enter sends it again` at its right, no notice row says it a second time and `Enter` sends the kept line into the same refusal.

#### Test Execution
> **Feature File:** [BOT-072](terminal-screen/mouse-click-targets.md)

### BOT-073 | Every selection the body marks is copied, and the footer's first line names the path it took

#### Description
Verify every selection the body marks is copied, and the footer's first line names the path it took.

#### Scenario Contract
Prompt: `Show me selecting and copying text on the bot screen, every path a copy can take, and what the screen says when a copy fails.`

Expected signals: the reversed cells, `Copied 9 characters with pbcopy`, `pbpaste` printing `stub done`, `Copied 4 characters with pbcopy` for the word, the same 9 for the line because the copy starts three cells in and leaves the reply mark's cells out, `Copied 9 characters, sent with OSC 52`, `Copied 9 characters with pbcopy and tmux` with `tmux show-buffer` printing the text, `× Copy failed: pbcopy not found`, and no toast at all with nothing selected.

#### Test Execution
> **Feature File:** [BOT-073](terminal-screen/selection-and-copy-paths.md)

### BOT-074 | A modified click opens a reply's link and a missing opener says why

#### Description
Verify a modified click opens a reply's link and a missing opener says why.

#### Scenario Contract
Prompt: `Open the links in my bot's replies with a click, and tell me on the footer's first line why when nothing opens.`

Expected signals: the reply row ` ● Docs at https://example.com/docs and the file src/app.rs` opening on the round reply mark, under a head row that stands empty. The browser opening `https://example.com/docs` with no line on the footer after the modified click. No selection ink and no copy line after the plain click. The link drawn reversed as one word and a `Copied 24 characters with` line after the double-click. No toast after the file path click, and `Open failed: open not found` on macOS or `Open failed: xdg-open not found` elsewhere after the second launch.

#### Test Execution
> **Feature File:** [BOT-074](terminal-screen/link-cmd-click.md)

### BOT-075 | Every size from the floor to a wide desktop draws its own frame

#### Description
Verify every size from the floor to a wide desktop draws its own frame.

#### Scenario Contract
Prompt: `Show me what my screen does when I shrink and grow the terminal, and that what I typed is still there afterwards.`

Expected signals: `Too small · Ctrl+D Exit` alone at 23x8 and at 24x7. The conversation filling the whole terminal at 24x8, with no header line, no bots column and no status bar. The bots list opening over the page at 60x24 with `Tab`. No tab row drawing at 140, 55, 40 and 24 columns, the transcript opening on the first row at each. No header line on row 0: the transcript opens on the first row. The bots list over the page at 132x30, listing `pb-chat` under its heading, with no `▌` mark and no `┬` tee anywhere. The turns `resize check` and `stub done`, each under its own head row that draws empty, near the top of the page with the empty rows under them at 140x40 and at 60x24. `❯ draft survives` in the composer after the resize round trip. `Second Ctrl+D quits and drops the unsent draft to pb-chat` on the footer's first line after the first `Ctrl+D`. The transcript read printing the sent line and `stub done` with `exit=0`.

#### Test Execution
> **Feature File:** [BOT-075](terminal-screen/short-and-narrow-terminals.md)

### BOT-076 | At phone sizes one view shows at a time and a waiting question takes a number or a click

#### Description
Verify that the bots list opens over the page at phone sizes and that a waiting question takes a number or a click with nothing sent before a second step.

#### Scenario Contract
Prompt: `Show me my screen the way a phone sees it, and let me answer the waiting question there with a number or a tap.`

Expected signals: at 46x36 the launch frame is the conversation filling the whole terminal, and `Tab` opens the bots list in the place of the input. After `Enter` on `pb-ask` its question opens by itself as a screen in the place of the input, under one plain rule with no title word on it, with `1. ship now`, `2. wait for review` and `3. Something else`. A number or a click chooses a reply and the replies fold into one short send line that reads `Enter to send` with `Esc to change`, without sending. At 92x12 the question takes the whole window. At 40x24 and 24x24 the question opens by itself again each time the page comes back. `Enter` at 24x24 sends and leaves a receipt. At 92x12 a chat read failure reads `× pb-chat is not a bot in this repository.` on the notice row. The JSON inbox reads the item `answered` with `wait for review`.

#### Test Execution
> **Feature File:** [BOT-076](terminal-screen/phone-grid.md)

### BOT-090 | A long link costs one OSC 8 pair per row, not one per cell

#### Description
Verify a reply of long links reaches the terminal with one OSC 8 pair per run of link cells, every open closed.

#### Scenario Contract
Prompt: `Show me that a chat reply full of long links does not flood my terminal with link escape bytes.`

Expected signals: the six link rows draw whole in the transcript; the count prints `opens=<n> closes=<n>` with both numbers equal and at least `6`, and `single=0`; `bytes=<b>` stays under `200000`.

#### Test Execution
> **Feature File:** [BOT-090](terminal-screen/link-bytes-per-row.md)

### BOT-094 | The desktop-grade look reads in a real terminal window at the desktop size and both phone grids

#### Description
Verify the desktop-grade look reads in a real terminal window at the desktop size and both phone grids.

#### Scenario Contract
Prompt: `Show me the look in my own terminal window, so I can see the bands and the colours for myself, and prove the phone sizes still draw right without opening a window at all.`

Expected signals: `140` and `40` from `tput`. The composer standing on the page between two rules, with its row standing bare on its prompt `❯`. The grey band behind your own line, with no bots panel beside the page and no open-bot tab row. A grey block from the 24-bit probe with `TERM_PROGRAM` and `COLORTERM` printed beside it. Ten fast key presses and a chat scroll with no torn frame and no `?2026`. At 46x36 the page fills the whole terminal with its transcript and composer, and `Tab` opens the bots list in the place of the input. At 92x12 the composer keeps its frame, the input standing between two rules whatever the height. The operator's one line naming the display, the terminal and its version, `TERM_PROGRAM`, true colour, mode 2026 and the date.

#### Test Execution
> **Feature File:** [BOT-094](terminal-screen/real-window-look.md)

### BOT-095 | The seven main screens captured by hand from a real terminal window

#### Description
Verify the seven main screens captured by hand from a real terminal window.

#### Scenario Contract
Prompt: `Take the seven window shots the build skipped, by hand, and show me the seven screens they are pictures of.`

Expected signals: `exit=0` from the build with the world path printed. `run exit=5` with the line that says the run waits on a decision, and `chat exit=0`. A count of 1 or more and `exit=0` from each of the seven greps. `140` and `40` from the two `tput` lines. Seven files named `window-<nn>-<name>.png` under `$SHOTS`, and `7` from the count line. Each picture's rows equal to its text file's rows, and the same seven files in `$KEEP` after the copy.

#### Test Execution
> **Feature File:** [BOT-095](terminal-screen/real-window-captures.md)

### BOT-100 | One key opens the next question that waits, and an answer moves on to the one after

#### Description
Verify `Ctrl+N` opens the oldest waiting question from the bot page and wraps, and an answer closes its prompt and leaves a receipt.

#### Scenario Contract
Prompt: `Take me to the next thing that needs me, and after I answer it take me to the one after.`

Expected signals: both parks print `exit=5`. The first `Ctrl+N` shows the question of `pb-ask-a` as a screen in the place of the input on its page. The second names `pb-ask-b` and the third names `pb-ask-a` again. The `half` words follow `pb-ask-a` when the question moves or closes. Once the first `Enter` sends, the count of what waits on the footer's first line changes from two to one before the answer returns. After the first answer lands the question is closed and the talk shows the answered row, then the next `Ctrl+N` opens the `pb-ask-b` question. After the second `Enter` sends the second answer, the count on the footer's first line goes and the next `Ctrl+N` reads `nothing waits on you` there. The closing inbox read lists no open item.

#### Test Execution
> **Feature File:** [BOT-100](terminal-screen/next-waiting-and-advance.md)

### BOT-101 | The bots list puts the bot that needs you first, and a click or Alt+J and Alt+K switch bots

#### Description
Verify the bots list sorts by attention and that a click on a bot line and `Alt+J` and `Alt+K` switch the shown bot.

#### Scenario Contract
Prompt: `Show the bot that needs me at the top of the bots list, and let me switch bots from that list.`

Expected signals: the `pb-alpha` run prints `exit=0` and the park prints `exit=5`. The list's title row reads `Bots (2)` with the `pb-zed` line above the `pb-alpha` line. Each `Alt+J` or `Alt+K` changes the shown bot between `pb-zed` and `pb-alpha`, named on the footer's first line. The first click on the `pb-alpha` line picks it and the second click shows `pb-alpha`.

#### Test Execution
> **Feature File:** [BOT-101](terminal-screen/bots-column-attention-order.md)

### BOT-102 | A run that ends while you look elsewhere is marked new until you look at its bot

#### Description
Verify a run that ends while another bot is shown marks its bot `new` in the bots list until that bot is shown.

#### Scenario Contract
Prompt: `Tell me which bots finished something since I last looked at them.`

Expected signals: the second shell prints `exit=0`; within one poll the `pb-note` line in the bots list ends with `new` while no tab row draws. Once the page shows `pb-note` the line has no `new`, and no tab row draws at all.

#### Test Execution
> **Feature File:** [BOT-102](terminal-screen/unseen-run-mark.md)

### BOT-103 | A notice names the bot and the question that waits, and a failed run posts its own under --bell-failed

#### Description
Verify each new waiting item posts one notice naming its bot and question, and a failed run posts one under `--bell-failed`.

#### Scenario Contract
Prompt: `Tell me which bot needs me and what it asks when a notification comes in, and tell me when a run fails.`

Expected signals: the park prints `exit=5` and the failing run a non-zero exit; the byte count prints `asks=1 failed=1 count=0`.

#### Test Execution
> **Feature File:** [BOT-103](terminal-screen/notices-by-item.md)

### BOT-104 | The conversation foot draws two quiet lines, and the bots list names its own keys

#### Description
Verify the conversation page draws no key legend bar, that its foot is the input between two rules with two quiet footer lines under them, and that the bots list names its keys on the row under its title row.

#### Scenario Contract
Prompt: `Show me what the foot of the conversation says, and what keys the bots list names.`

Expected signals: the park prints `exit=5`. At both sizes the input stands between two full-width rules with two quiet footer lines under them, and no header line, tab row or key legend bar draws. The list's keys line stands under its title row. With the question parked the list's title row reads `Bots (1)` with `? 1 needs you` at its right edge, and `Esc` closes the list and gives the draft back. No `Ctrl+C Exit` is drawn on the page.

#### Test Execution
> **Feature File:** [BOT-104](terminal-screen/footer-row-action.md)

### BOT-120 | The conversation draws over the whole terminal and the bots list opens over it

#### Description
Verify the conversation draws the whole terminal: the transcript opening on a blank row 0 with the day line under it, the input between two rules at the foot and two footer lines under it, with no header line, no bots column, no tab row and no status bar.

#### Scenario Contract
Prompt: `Show me the screen's frame: where the transcript, the input and the footer stand, and that no tabs, panel or key bar draw.`

Expected signals: the park prints `exit=5`. Row 0 is blank and the day line follows it, with no header line above it and no ` BOTS` word. When no question holds the keys, the input stands between two full-width rules at the foot, and the two quiet footer lines stand under it. No bots column, no title row, no schedule line and no tab row draw on the page. The open question stands as a screen in the place of the input, under one plain rule with no title word on it, with `pb-ask asks`, `Ship the pane notes?` and its numbered replies. The footer's first line names the repository folder, the branch and the shown bot, and its second line the last run's tokens and the model. At 80x24 the conversation still fills the whole terminal, with no panel beside it and no tab row. The replies are `1. Yes`, `2. No` and `3. Something else`, and no status bar names them. The first `Ctrl+D` draws `Second Ctrl+D quits` on the footer's first line. Under `--ascii` the rules draw `-`, with no byte at or above 0x80.

#### Test Execution
> **Feature File:** [BOT-120](terminal-screen/crisp-panes.md)

### BOT-121 | The bots list keeps the picked row in view and counts the rows a short terminal hides

#### Description
Verify the bots list draws flat rows with no group headings, searches them as the operator types, and scrolls a window that keeps the picked row in view.

#### Scenario Contract
Prompt: `Keep what needs me on one screen when the activity list gets long.`

Expected signals: the park prints `exit=5` and each finishing run `exit=0`. At 80x12, after `Tab` and `Down`, the list shows its flat rows with no group headings. A taller list scrolls with a `  ↓ <n> more` row counting what the window hides below. At 120x40 every row draws and no click folds anything, because the list holds no groups. Under `--ascii` the count rows read `  ^ <n> more` and `  v <n> more`.

#### Test Execution
> **Feature File:** [BOT-121](terminal-screen/activity-fold.md)

### BOT-123 | The bots list lists every defined bot and a bot that never ran stands last

#### Description
Verify the bots list lists every defined bot and a bot that never ran stands last.

#### Scenario Contract
Prompt: `Show me every bot in this repository, even the ones that have not run yet.`

Expected signals: the park prints `exit=5` and the run `exit=0`. The list's title row reads `Bots (3)`. The list shows `pb-ask` first, `pb-note` second and `○ pb-zeta` last with a blank line under it. `Alt+J` walks the three without opening a tab. Under `--ascii` the last bot reads `. pb-zeta`.

#### Test Execution
> **Feature File:** [BOT-123](terminal-screen/every-defined-bot.md)

### BOT-124 | A failed row names its reason, and a new run renews the done row

#### Description
Verify a failed row names its reason, and a new run of a finished bot renews the age on its row.

#### Scenario Contract
Prompt: `Show me which finished runs are new, and why a run failed.`

Expected signals: the first runs print a non-zero exit for pb-fail and `exit=0` for pb-note. After the failure notice is dismissed the Failed group holds `× pb-fail` with one line under it that reads the age and `Executor crashed`, the words for the `crash` that run's own `failed:` line printed, and no third line. After the second pb-note run the `✓ pb-note` row's second line opens on `now`. After `Alt+J` shows pb-note its row carries the focus mark and the selection band.

#### Test Execution
> **Feature File:** [BOT-124](terminal-screen/failed-reason-and-fresh-done.md)

### BOT-125 | The no-motion switch holds the working mark still

#### Description
Verify the no-motion switch holds the working mark still.

#### Scenario Contract
Prompt: `Stop the working spinner from animating.`

Expected signals: under `--no-motion` both reads of the working line start ` ✻ Working…`. Under `BOTS_NO_MOTION=1` the same. With neither the two reads show different star frames before `Working… (<n>s)`, from `✻ ✽ ✶ ✢`.

#### Test Execution
> **Feature File:** [BOT-125](terminal-screen/no-motion.md)

### BOT-126 | A chat reply draws quotes, task items, tables and rules as structure

#### Description
Verify a chat reply draws quotes, task items, tables and rules as structure.

#### Scenario Contract
Prompt: `Send my bot a question and show me its table and checklist laid out properly.`

Expected signals: the reply draws `Percentile  Legacy worker  Queue v2`, a line of `─` under it, `p50         120 ms         96 ms` and `p99         980 ms         890 ms`, with no `|` on those rows; `▎ Fewer handoffs, smaller diffs.`; `✓ Shadow mode enabled` and `○ Canary tenants selected`; a `---` line draws as a rule across the reply; under `--ascii` the quote reads `| Fewer handoffs, smaller diffs.` and the task marks are `+` and `.`.

#### Test Execution
> **Feature File:** [BOT-126](terminal-screen/markdown-structure.md)

### BOT-128 | A reply taller than the transcript shows its end and counts the lines above

#### Description
Verify a reply taller than the transcript shows its end and counts the lines above.

#### Scenario Contract
Prompt: `Show me when a long reply does not fit on screen.`

Expected signals: After the reply lands the transcript shows `tall line 40` and not `tall line 01`. Its first row reads `↑ <n> lines above · PgUp`. After `/transcript` and `Home` the viewer shows `tall line 01`, and after `End` it shows `tall line 40`. A short reply sent next shows whole and no row reads `more lines`.

#### Test Execution
> **Feature File:** [BOT-128](terminal-screen/more-below-marker.md)

### BOT-129 | A colour-scheme report the screen never asked for costs no key

#### Description
Verify a colour-scheme report the screen never asked for costs no key.

#### Scenario Contract
Prompt: `Make sure the bots screen keeps every key when my terminal switches its colour scheme.`

Expected signals: turn 1: `stdin.txt` names a terminal other than `ctty.txt`, `after.txt` holds the colour sequences of `before.txt`, the composer reads `abcdefghi` after the first report and `abcdefghijkl` after the split one, no row holds `997` or `[?`, the widest row of `wide.txt` is 120 cells after the resize, held by the full-width rule above the input, and the log holds no `ESC[?2031h` and no `ESC]11;?`. Turn 2 with no report sent: two reads taken five seconds apart are identical apart from a run's age in the bots list.

#### Test Execution
> **Feature File:** [BOT-129](terminal-screen/theme-follow.md)

### BOT-130 | The command menu stops a run, a working row says what it is doing, and waits elsewhere are counted

#### Description
Verify the command menu stops a run, a working row says what it is doing, and waits elsewhere are counted.

#### Scenario Contract
Prompt: `Stop my slow bot from the screen and show me what it is doing and what waits in my other repositories.`

Expected signals: `pb-slow` stands in the list with the reply dot `●`, the status word `Working` and its age at the right edge, with no group headings. The page's working line reads ` ✻ Working… (<n>s)` with `Ctrl+T steps` at its right edge once the page read names the run. The bots list holds the other repository as its own row, and no header line draws on the conversation. The command menu lists `stop` right after `run`, and with `stop` armed its last line reads `bots stop -- pb-slow`. `Enter` asks `Stop pb-slow?  Its run at work ends` over that command. After the second `Enter` the run stops and the row reads `⊘ pb-slow` with `stopped after <n>s`, where the runtime records the reason `stopped-by-operator` (BOT-145).

#### Test Execution
> **Feature File:** [BOT-130](terminal-screen/run-progress-elsewhere-and-stop.md)

### BOT-152 | bots ui --bell-failed and --no-motion pass their switches to the screen binary

#### Description
Verify `--bell-failed` and `--no-motion` reach the binary when typed and not otherwise.

#### Scenario Contract
Prompt: `Ring the bell when one of my bots fails.`

Expected signals: `argv:` with `--bell-failed` for the first open, without it for the second, and with `--no-motion` for the third.

#### Test Execution
> **Feature File:** [BOT-152](terminal-screen/ui-bell-failed-passthrough.md)

### BOT-182 | bots ui --download installs a verified release binary after a typed yes, and refuses a tampered one with nothing installed

#### Description
Verify `bots ui --download` reads a typed yes at a pseudo-terminal, installs the binary only when its SHA-256 matches the release manifest, the contract matches and `gh attestation verify` passes, refuses a failed attestation and a missing gh, refuses a tampered binary with nothing written and refuses without a terminal.

#### Scenario Contract
Prompt: `Get me the terminal screen without installing Rust.`

Expected signals: `bots: bots-ui 0.1.0 (contract 2, <target>) verified sha256 <hex>, installed at <path>`, `gh called with: attestation verify <private copy>/... --repo ... --signer-workflow .../bots-ui-release.yml --source-ref refs/heads/main`, `installed: bots-ui 0.1.0 contract 2`, `bots: ui-checksum-mismatch` with `skilled2 target: absent`, `bots: ui-attestation-failed` and `bots: ui-attestation-unavailable` each with an absent target, and `bots: ui-download-needs-terminal` with exit 4.

#### Test Execution
> **Feature File:** [BOT-182](terminal-screen/ui-download-verified-release.md)

### BOT-185 | The chat draws as an open transcript with a ruled input and two quiet footer lines

#### Description
Verify the bot page draws in Claude Code's dark look with no box, your line on a grey band, the composer between two plain rules, no open-bot tab row and no key row at all, a ten-line draft held to 30 percent of the terminal rows, the same frame under `--nerd-font` and plain ASCII under `--ascii`.

#### Scenario Contract
Prompt: `Show me the chat screen and prove it looks like Claude Code: no boxes, a ruled input and two quiet footer lines.`

Expected signals: at 132x30 the row holding `hello look` opens on the prompt mark ` ❯ ` and carries the band's background escape, the row holding the reply opens on the round reply mark ` ● `, the input stands between two plain rules that name no bot, no header line opens on `BOTS` and no key row draws, no row holds a message count, and no row holds `┌`, `└`, `╭` or `╰`. No row carries a mode chip, and one row carries the band of your turn. At 80x24 no header line reads ` BOTS` and no key row holds hints. A ten-line draft leaves the input's top edge reading `↑ 1 more line`. Under `--nerd-font` the frame holds no private-use code point. Under `--ascii` the input's row reads `> Message pb-look` under a rule of `-` and the row holding `hello look` opening on the prompt stand-in ` > ` and the row holding the reply on the reply stand-in ` = `.

#### Test Execution
> **Feature File:** [BOT-185](terminal-screen/claude-code-look.md)

### BOT-186 | Ctrl+C and Enter stop the chat's own send, draw it as stopped by you and leave another bot's run alone

#### Description
Verify `Ctrl+C` on a chat send that is out asks first and `Enter` stops that send's run, the working line reads `Stopping…`, the turn reads `stopped by you` behind the stopped mark, the line does not come back into the input, the run record says `stopped-by-operator` and another bot's run goes on.

#### Scenario Contract
Prompt: `Stop the bot's answer while it is still working and show me it stopped only that run.`

Expected signals: before the stop the working line reads `Working…` with its seconds in brackets, and the conversation draws no status bar. After `Ctrl+C` the line asks `Stop pb-stop? This ends its run.` and the confirm line offers `Enter` for yes and `Esc` for no. After `Enter` the line reads `Stopping…`. A row then reads `⊘ stopped by you`, and no row holds `failed: stopped-by-operator`. Once the send returns, the input row stands bare on its prompt `❯`, no status bar draws, and the stopped turn is still drawn. `bots status` prints `stopped-by-operator` on the `pb-stop` row. In the stub variant `other run alive: yes`.

#### Test Execution
> **Feature File:** [BOT-186](terminal-screen/chat-stop-send.md)

### BOT-187 | The chat's working line counts its run and leaves nothing of the progress behind

#### Description
Verify the working line reads a moving star and `Working…` with the seconds in brackets while a send is out, that it leads to the steps with `Ctrl+T` once the page knows the run, and that no progress line reaches a notice or the transcript.

#### Scenario Contract
Prompt: `Show me what the bot is doing while it works on my message.`

Expected signals: every working row read starts on one blank, a star frame and `Working… (<n>s)`, with no clock in front and no step count, `Ctrl+T steps` at its right edge once the page knows the run, and the seconds never go down. In the final frame a row holds the reply, and `progress rows: 0`.

#### Test Execution
> **Feature File:** [BOT-187](terminal-screen/chat-send-progress.md)

### BOT-188 | bots ui draws in the current terminal and opens a window only for a named terminal

#### Description
Verify plain `bots ui` runs the screen in the current terminal at a desktop TTY, a named terminal runs in place without a TTY, over SSH and inside a window it opened, `--terminal here` runs in place, `--nerd-font` reaches the screen, an unknown `--terminal` is refused, and a named terminal that is not installed exits 2 naming the terminals found.

#### Scenario Contract
Prompt: `Open the bots screen in the terminal I am in, and in a new window only when I name a terminal, never in tmux or over SSH.`

Expected signals: `default: exit=7` with `--nerd-font` passed, `no tty: exit=7`, `here+nerd: exit=7` with `--nerd-font` passed, `unknown: exit=2` with `--terminal takes ghostty, wezterm, kitty, terminal, here`, `ssh: exit=7`, `marker: exit=7`, and `missing: exit=2` with `ui-terminal-missing: kitty is not installed; found`.

#### Test Execution
> **Feature File:** [BOT-188](terminal-screen/ui-own-window.md)

### BOT-189 | The setup check names JetBrainsMono Nerd Font and offers its install only after a yes

#### Description
Verify `bots setup --check --json` carries a `font` row that passes with a JetBrainsMono Nerd Font file in the home font folder and reads missing with the brew cask command without one, and that setup with no TTY shows the command and installs nothing.

#### Scenario Contract
Prompt: `Tell me if the font the bots screen needs is missing, and how to get it.`

Expected signals: `without: missing brew install --cask font-jetbrains-mono-nerd-font`, `with: done`, `setup: exit=4` with the brew command and `setup-needs-tty: nothing changed`, and `fonts after setup: 0`.

#### Test Execution
> **Feature File:** [BOT-189](terminal-screen/setup-font-row.md)

### BOT-190 | Alt+E opens a health page that names what each bot needs and reads calm when nothing does

#### Description
Verify `Alt+E` and the command menu's `health` entry open a health page that reads `Every bot is fine.` while no bot needs a look, a bot that has never run included, gives a waiting bot a block that says it waits for your answer and names its holder only after you press `i`, and closes on Esc and `Alt+E`.

#### Scenario Contract
Prompt: `Show me what my bots need from me, and tell me when nothing does.`

Expected signals: the first page draws the title `Health` and the one line `Every bot is fine.`, and the park's last line of output names the item id, with `exit=5` on the line after it. The second page draws `? pb-ask` and under it `Waits for your answer` with the age and no line for `pb-chat`. After you press `i` it draws `held by <item id>` with the id the park printed. Each close leaves the page gone and the screen open.

#### Test Execution
> **Feature File:** [BOT-190](terminal-screen/health-page.md)

### BOT-191 | The screen keeps a run new while you look away, and rings only when you are not looking

#### Description
Verify the screen asks its terminal for focus reports, keeps the shown bot's run `new` while its tmux pane has lost the focus, posts no notice while the pane is focused and one while it is not, and turns the reports off when it exits.

#### Scenario Contract
Prompt: `Only ping me about my bots when I'm not already looking at the screen, and don't mark things seen while I'm away.`

Expected signals: the `pb-note` run prints `exit=0`, and with the second pane focused the `pb-note` line in the bots list ends with `new` while no tab row draws. Once the screen's pane is focused the mark clears. Both parks print `exit=5`. The count prints `focus-on=1 focus-off=1 asks-a=0 asks-b=1`.

#### Test Execution
> **Feature File:** [BOT-191](terminal-screen/focus-aware-bell-and-seen.md)

### BOT-192 | A working run's age stands on its panel line and a held bot says it needs a look

#### Description
Verify the bots list states how long a working bot's run has worked and says `needs a look` for a bot whose dead run still holds it.

#### Scenario Contract
Prompt: `Tell me how long each run has worked and which one still holds its bot after it died.`

Expected signals: the bots list opens in the place of the input under its `Bots (2)` title row with no group headings, `pb-work`'s row carrying the reply dot `●`, the status word `Working` and `for 43m` at the right edge, and `pb-held`'s row adding `needs a look` beside the status word in the quiet ink with `for 43m` at the right edge. `Alt+J` moves the shown bot. After `Enter` on its row the list closes and `pb-held`'s page shows, and the page draws no working line above the input while its talk draws the run's detail line and then ` ✻ Working 43m (HH:MM) · leftover-child`. No line carries a `quiet` word. Two `Ctrl+D` presses leave the screen.

#### Test Execution
> **Feature File:** [BOT-192](terminal-screen/working-run-age-and-quiet-reason.md)

### BOT-193 | The command menu offers each waiting question as an answer entry and finds a key by its first letters

#### Description
Verify a waiting item draws in the command menu as `answer` beside `<bot>: <question>`, after the commands and before the keys, that choosing the entry lands on the question `Ctrl+N` opens with nothing sent, and that typing `nw` lists the answer above `Ctrl+N Next question`, whose matched letters draw bold, with `Enter` armed only once an arrow picks the row.

#### Scenario Contract
Prompt: `Show me which question my bot is waiting on, and let me pick it from the command menu instead of pressing Ctrl+N until I reach it.`

Expected signals: the `answer` row reads `pb-digest: Can you unquote it?`, standing among the command rows ahead of the key rows, with the `help` entry carrying `every key of where you are` and a `?` suffix. `/answer` leaves `answer` as the picked first row with `→`. `Enter` opens the question on `pb-digest`'s page as a screen in the place of the input, under one plain rule with no title word on it, with `pb-digest asks`, the question `Can you unquote it?`, the rows `1. Yes`, `2. No` and `3. Something else`, and a quiet keys row under the lower rule reading `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`, with the page's two footer lines under the screen and no `Enter` sending while nothing is chosen, and the bots list's title row counts the item with `? 1 needs you` at its right edge. `Ctrl+N` opens the same prompt and the inbox line still starts `open`. `/nq` lists `answer` above `Ctrl+N Next question` under the input row ` ❯ /nq`, the `N` of `Next` and the `q` of `question` opening `\x1b[1m`, and `Enter` changes nothing. Two `Down` presses move the picked `→` and weight to `Ctrl+N Next question` on the second row, and `Enter` opens the same prompt.

#### Test Execution
> **Feature File:** [BOT-193](terminal-screen/menu-answer-entries-and-initials.md)

### BOT-194 | A failed run offers `a Ask why` and opens Chat with an unsent question, setting a typed draft aside

#### Description
Verify that on a failed run of a chat bot the key `a Ask why` is bound while the bots list holds the keys, that `a` opens Chat on that bot with `Run <run id> failed: crash (environment). What went wrong?` in typing mode, and that a typed draft is set aside by the rule `Ctrl+S` uses rather than overwritten, with a second press leaving the composer as it stands.

#### Scenario Contract
Prompt: `A bot run failed. Let me ask it what went wrong without losing the line I was typing.`

Expected signals: the run prints `bots: pb-fail run <run id> failed: crash (class environment)` and `exit=1`. The key `a Ask why` is bound in the bots list while `pb-fail`'s last run is failed. `a` opens the page of `pb-fail` with `Run <run id> failed: crash (environment). What went wrong?` in the composer, `stash` on its top edge and `Your draft is set aside; Ctrl+S brings it back` on the footer's first line. `Ctrl+S` puts `half a line` back. A second `a` leaves it there and says `The composer holds a draft and a set-aside one, so the question was not written`.

#### Test Execution
> **Feature File:** [BOT-194](terminal-screen/failed-run-ask-draft.md)

### BOT-199 | The chat notice prefers the quarantine cause

#### Description
Verify the quarantine cause line wins over an earlier generic warning in the chat notice.

#### Scenario Contract
Prompt: `Show the reason my chat request was quarantined.`

Expected signals: the selected line reads `bots: abc123 quarantined: target-mismatch` and the focused test exits 0.

#### Test Execution
> **Feature File:** [BOT-199](terminal-screen/quarantine-cause-line.md)

---

## 11. BOT IDENTITY (`BOT-170..BOT-179`)

These carry a bot's alias and a conversation's title onto the terminal screen: the bots list and its rows, the detail heads, the first footer line, the command menu's conversation entries, a hostile title, the rename from the menu and its refusals, the at-sign bot names and two scripted conversations. Each runs once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash.

### BOT-170 | The bots list names a bot by its alias

#### Description
Verify the bots list names each bot by its alias, with a bot that has none keeping its id.

#### Scenario Contract
Prompt: `Show my bots by the nicknames I gave them in the bots list.`

Expected signals: bots list rows `helper`, `hal` and `pb-plain` when the list opens over the terminal.

#### Test Execution
> **Feature File:** [BOT-170](bot-identity/screen-alias-bots-column.md)

### BOT-171 | The bots list, the open question and the footer lines name a bot by its alias and the Detail panel keeps the id

#### Description
Verify the bots list row, the waiting question, the first footer line's finished-run note and the Chat ask row draw the alias, and the `Detail` panel's `default bot` field reads the alias with the id.

#### Scenario Contract
Prompt: `Use the nicknames on the bots list and the open question too.`

Expected signals: a first footer line ` helper done`, a bots list row `helper`, a `Detail` panel `default bot` field reading `helper (pb-chat)`, a confirm line `Pause helper (pb-chat)?  Its schedule stops until you resume it`, and in the stub variant an `asker` row with its needs-you mark and an open question whose head row reads `asker asks`.

#### Test Execution
> **Feature File:** [BOT-171](bot-identity/screen-alias-rows-and-notices.md)

### BOT-172 | The Chat page names its bot by alias and its conversation by title

#### Description
Verify the first footer line names the bot's alias, the detail fields name the conversation's title and keep the id beside it, and the composer names the alias while no turn row carries a clock time or a speaker name.

#### Scenario Contract
Prompt: `Show which bot and which session I am in on the chat page.`

Expected signals: the first footer line naming `helper`, no turn row carrying a clock time or a speaker name (every message on the page is addressed to the shown bot, so each head row draws empty and the turns open on their marks, ` ❯ ` for the operator and ` ● ` for the reply), the composer row standing bare on its prompt `❯`, and fields `title` and `default bot  helper (pb-chat)`.

#### Test Execution
> **Feature File:** [BOT-172](bot-identity/screen-chat-alias-and-title.md)

### BOT-173 | The command menu lists a conversation by its name and its title

#### Description
Verify the command menu lists a named conversation as `<name>: <title>`, and running that entry reads it on the page.

#### Scenario Contract
Prompt: `Let me pick a session by its name.`

Expected signals: the menu entry `conversation  standup: Standup notes`, and the page reading `standup`'s two turns after `Enter`.

#### Test Execution
> **Feature File:** [BOT-173](bot-identity/screen-picker-conversation-titles.md)

### BOT-174 | A hostile, long or wide conversation title draws safely inside the pane

#### Description
Verify a title holding an escape and a direction override draws as plain text with no effect, and a wide title is cut inside the pane's text columns at three widths.

#### Scenario Contract
Prompt: `Make sure a strange session title cannot break my screen.`

Expected signals: `Ship evil plan` with the screen not cleared, and a wide caption ending `…` on one row, its last cell at or left of the composer's top rule's last column, at 80, 120 and 140 columns.

#### Test Execution
> **Feature File:** [BOT-174](bot-identity/screen-untrusted-title.md)

### BOT-175 | The menu's rename entry renames the conversation on screen and Esc cancels

#### Description
Verify the command menu's `rename` entry opens a title prompt, `Enter` renames through the CLI and the conversation's fields follow, and `Esc` runs nothing.

#### Scenario Contract
Prompt: `Let me rename this chat from the screen.`

Expected signals: the menu row `rename  rename the conversation on screen`, a `title:` prompt row, `Renamed to Release notes`, the fields panel's `title` row reading `Release notes`, `title: Paste notes_` after a paste, the page still on `helper` after `Tab` and a click while the prompt holds the keys, and a list line ending `  Release notes`.

#### Test Execution
> **Feature File:** [BOT-175](bot-identity/screen-rename-key.md)

### BOT-176 | A refused rename shows the CLI's reason on the notice row and keeps the title

#### Description
Verify an empty, a too-long, a secret-holding and a missing-conversation rename each show the CLI's line on the notice row and change no title.

#### Scenario Contract
Prompt: `Tell me when a rename is refused and why.`

Expected signals: `bots: chat --rename needs a title`, `bots: title-too-long: 81 of 80 characters`, `bots: title-secret` and `bots: conversation-missing: pb-plain`.

#### Test Execution
> **Feature File:** [BOT-176](bot-identity/screen-rename-refusals.md)

### BOT-177 | The at-sign list offers bot aliases and ids before the files

#### Description
Verify `@` and a letter list matching aliases then ids as `@<name>` rows ahead of the files, `Enter` inserts one, and a bare `@` lists files only.

#### Scenario Contract
Prompt: `Help me address another bot by its nickname while I type.`

Expected signals: `@helper` and `@hal` ahead of `hello.txt`, `@helper` in the draft, three `@pb-` rows, and no `@` row for a bare `@`.

#### Test Execution
> **Feature File:** [BOT-177](bot-identity/screen-at-alias-completion.md)

### BOT-178 | A scripted conversation addresses bots by alias and id from the screen

#### Description
Verify through a scripted three-line conversation that `@<alias>` and `@<id>` reach the addressed bot and draw on its page, and that an unknown address is refused.

#### Scenario Contract
Prompt: `Let me talk to another bot by its nickname from the chat screen.`

Expected signals: after each addressed send the page still shows `pb-chat` reading its own conversation and neither the line nor the reply draws on it, the read taking every turn that names another bot off the page; the addressed turns draw on `pb-hal`'s page under the conversation named `pb-chat`, every head row drawing empty there as on `pb-chat`'s page, so no row reads `You` or `hal` and no head row carries a clock time; the unknown address stands as a failed turn reading `× bots: bot-unknown: nobody` with `back in the input · Enter sends it again`, no notice row saying it a second time, and the line back in the draft; and the transcript read names `pb-hal` on both addressed lines and both replies.

#### Test Execution
> **Feature File:** [BOT-178](bot-identity/screen-alias-test-conversation.md)

### BOT-179 | A scripted conversation names itself, is renamed from the screen and keeps the name

#### Description
Verify through a scripted conversation that the first message titles the conversation, the menu's `rename` entry renames it, and a later message keeps the rename.

#### Scenario Contract
Prompt: `Name my new chat for me, and let me rename it from the screen.`

Expected signals: the `title` and `messages` rows at each of the three turns and `"titleSource": "operator"` in the list JSON.

#### Test Execution
> **Feature File:** [BOT-179](bot-identity/screen-title-test-conversation.md)

---

## 12. SOFTWARE FACTORY (`BOT-204..BOT-207`)

Four scenarios on setting the software factory up and on its recipes. None starts a bot. No scenario runs a design check or a check of the coding rules, because those need a Figma account, a ClickUp list or a model run. The approval of a rule issue by label is therefore not covered here either.

### BOT-204 | A declined factory proposal in a Python checkout writes nothing

#### Description
Verify `bots setup factory` shows the settings proposed for a Python checkout and writes nothing after a no.

#### Scenario Contract
Prompt: `Set the software factory up for this Python project, but do not write anything yet.`

Expected signals: `bots: setup-waiting: profile: setup-waiting` with `exit=5` and `settings absent exit=0`.

#### Test Execution
> **Feature File:** [BOT-204](factory/declined-proposal-python.md)

### BOT-205 | A wrong field in the factory settings is named and left alone

#### Description
Verify the check form names a field that has no place in the factory settings and changes nothing.

#### Scenario Contract
Prompt: `Why does the factory setup not accept my settings file?`

Expected signals: `profile failed: unknown-key: clone`, `exit=1` and `unchanged exit=0`.

#### Test Execution
> **Feature File:** [BOT-205](factory/wrong-settings-field.md)

### BOT-206 | A bot is made from a recipe in a private folder

#### Description
Verify `--recipes-dir` fills a recipe of your own and the new bot passes the checker.

#### Scenario Contract
Prompt: `Make the upkeep bot from my own copy of the recipe.`

Expected signals: a `WROTE:` line, `exit=0` and the added line at the end of the new `BOT.md`.

#### Test Execution
> **Feature File:** [BOT-206](factory/private-recipe-folder.md)

### BOT-207 | Every factory recipe passes the recipe gate

#### Description
Verify the gate passes `factory-fix`, `factory-parity`, `factory-review`, `factory-standards`, `factory-ticket` and `factory-upkeep`.

#### Scenario Contract
Prompt: `Are the factory recipes still valid?`

Expected signals: one `PASS:` line for each of the six and `exit=0`.

#### Test Execution
> **Feature File:** [BOT-207](factory/factory-recipes-pass-the-gate.md)

---

## 13. AUTOMATED TEST CROSS-REFERENCE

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

---

## 14. MODE PLAYBOOKS

Each mode holds the scenarios of its own work. A scenario id is unique across this playbook and the five below.

| Mode | Scenarios | What It Tests | Playbook |
|---|---|---|---|
| `skilled-bot-cloud` | 16 | Setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits and switching the Claude app | [skilled-bot-cloud/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-cloud/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-creation` | 7 | Writing a `BOT.md` and proving it with the definition checker before anything runs it | [skilled-bot-creation/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-creation/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-execution` | 86 | Running, queueing and draining a bot, answering its questions, chatting with it, linking a channel, and what a run can reach | [skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-scheduling` | 17 | Previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot | [skilled-bot-scheduling/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-scheduling/manual-testing-playbook/manual-testing-playbook.md) |
| `skilled-bot-status` | 16 | Reading the list, a timeline, status, the inbox and activity, in text and in JSON | [skilled-bot-status/manual-testing-playbook/manual-testing-playbook.md](../skilled-bot-status/manual-testing-playbook/manual-testing-playbook.md) |

---

## 15. FEATURE CATALOG CROSS-REFERENCE INDEX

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
