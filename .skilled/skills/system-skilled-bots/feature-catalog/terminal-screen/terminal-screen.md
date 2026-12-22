---
title: "Terminal screen"
description: "Draws the bots runtime as one terminal screen with a grouped bots panel and an open-bot tab row, reads the CLI's JSON verbs and answers a needs-you item without leaving the screen."
trigger_phrases:
  - "terminal screen"
  - "bots ui"
  - "bots ui open-bot tabs"
  - "answer a bot from the terminal screen"
version: 1.1.5.0
---

# Terminal screen

## 1. OVERVIEW

Draws the bots runtime as one terminal screen with a grouped bots panel and an open-bot tab row, reads the CLI's JSON verbs and answers a needs-you item without leaving the screen.

`bots ui` opens the screen in the checkout it runs from. The screen reads the board with `bots list --json`, the shown bot's timeline with `bots show --json`, the chat with `bots chat --transcript --json`, and the status, activity, inbox and routines surfaces through `--json`, and opens no state file of its own, so what it draws is what the CLI reports. A refresh that finds the inbox and another surface due answers them from one `inbox --json --with` call, and the bot page keeps its own reads beside it. An operator who wants to see what every bot is doing, or answer a question a bot parked, stays in one window instead of running several verbs and reading several documents.

---

## 2. HOW IT WORKS

### The verb and the binary

`bots ui` resolves the screen binary at `.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui` inside the skilled tree and refuses before it touches the terminal when the crate folder or the binary is missing. The two refusals are `ui-unavailable` and `ui-not-built`, each exit 4 and each naming the `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` command that fixes it and the two reads that show the same data meanwhile: `bots list` and `bots show <bot>`. At a terminal and outside a bot run, `ui-not-built` is first an offer: the verb prints `cargo build --release --locked --manifest-path <crate>/Cargo.toml` and runs it only after a typed `yes`, and a declined or failed build ends with the refusal as before. A third refusal, `ui-contract-mismatch`, fires when `bots-ui --version` reports a payload contract other than `PAYLOAD_CONTRACT`, the number the CLI reads, so a screen built against another contract never starts.

On macOS, `bots ui --download` installs the prebuilt binary instead of building it. It names the manifest and the binary it will download, the check and the place, asks one typed `yes` and installs the binary from the release tagged `bots-ui-contract-<n>` only when the release speaks the CLI's contract, the binary's SHA-256 matches the release manifest and `gh attestation verify` ties it to the repository's release workflow run from `main`. The checksum catches corruption or one swapped file; the manifest shares the release's trust, so only the attestation catches a replaced release. A refusal prints `ui-checksum-mismatch`, `ui-release-target-missing`, `ui-contract-mismatch`, `ui-attestation-unavailable`, `ui-attestation-timeout`, `ui-attestation-failed`, `ui-download-insecure`, `ui-install-failed`, `ui-download-failed`, `ui-download-declined` or `ui-download-needs-terminal`, installs nothing and exits 4. `BOTS_UI_RELEASE_URL` names a mirror or a folder holding the same files. The `Bots UI Release` workflow's read-only build job builds both macOS targets, writes the manifest and verifies each asset with the same call; its publish job, the only one that can write, attests each binary and uploads, and runs only when a maintainer starts it with `publish` set. The typed yes waits out a terminal whose input is non-blocking, so a yes typed at a real terminal is read rather than failing with `EAGAIN`.

The chat transcript, the conversation list and the inbox with grants are held to a frozen shape per payload contract by `payload-contract.vitest.ts`, which prints them from a real CLI: a shape change fails until the shape file is updated, and a crate sample that holds a key the runtime no longer prints fails at once.

The verb passes `--repo` and `--skilled-tree` to the binary, adds `--mono` when `NO_COLOR` is set, adds `--ascii` when the operator runs `bots ui --ascii`, adds `--bell`, `--bell-failed`, `--no-mouse` or `--no-motion` when the operator runs `bots ui` with that flag, and passes `--theme <name>` when the operator runs `bots ui --theme <name>`, refusing a name other than `system`, `dark` or `mono`, except that the removed theme name draws dark and prints `the light theme was removed; drawing dark` once on stderr. The binary also reads `NO_COLOR` and `TERM` itself, so it draws mono when `NO_COLOR` is set to a value that is not empty or when `TERM` is `dumb`, and it takes `--bell` to post one notification, or ring the bell, for each waiting item no earlier notice named, naming its bot and question, and `--bell-failed` to post one for each failed run as well. The verb returns the binary's own exit code, 128 plus the signal number when a signal ended it and 1 when the binary did not start. It runs before the runtime loads, so a screen that cannot start never depends on the modules a run needs.

### The one screen

The frame has three bands: the header line on the first row, the body, and the status bar on the last row. The header line opens with ` BOTS` at its left, then `<n> need you`, preceded from 60 columns by `Alt+N Next question` where there is room, and `<n> failed`. While the first read of the questions has failed it reads `Questions not read` in place of the count, at every width. Its right end carries the branch, then one flag when there is one: `status failed`, the stale label `stale <age>` or `listener down: <channels>` in the error colour. With no flag it carries `<n> waiting elsewhere` for open items in other identities, and with neither it carries the read age `Updated <age>`, which is not drawn below 60 columns. Below 60 columns the right end reads `Tab List` on a page and `Tab Page` on the list, unless a flag or `Questions not read` needs that room. The status bar carries `read <age> ago` at its right end while the header line holds a flag or that count.

From 60 columns the bots panel stands at the left of the body, three tenths of the terminal's width between 25 and 40 columns including its right rule, and a grey `│` parts it from the page. Below 60 columns the list and the page each take the whole body, one at a time: the screen opens on the list unless the draft already holds words, `Tab` switches, `Enter` on a bot shows its page and `Esc` on the page goes back. The panel lists every bot once under the heading of its most urgent group: Needs you, Failed and Working stand open and Scheduled, Done and Idle fold to a `▸` heading with a count until opened. A quiet group stands open while the whole list fits, while it holds the shown bot or under a filter. A bot takes two lines, the shown bot included. The first holds its group glyph and its name or alias, and a name too long for it is cut in the middle so that its ending stays. The second starts with the age, or `BYPASS` under a live bypass, then what it asks or did. A waiting bot shows the sentence it asks with. A working bot never shows its output. While the first read of the questions has failed, a bot the status read names as asking stands under `MAY NEED YOU` with `Open question, text not read`. A click on a bot's line shows it, as `Alt+J` and `Alt+K` do, and a click on a quiet heading folds or opens its group.

The page carries a row of open-bot tabs above the conversation: one tab per open bot in the order the bots were opened, each showing its state glyph, the bot's shown name and a `×` close mark. The shown tab draws in reverse video in every tier, inactive tabs draw muted with their glyph in the group's ink, and the row carries no counts. A narrow page draws whole tabs in a window around the shown one and counts hidden tabs at the ends with `‹N` and `N›`; only a lone tab too wide for the page cuts its name with an ellipsis. Opening a bot that already has a tab focuses its tab, `Ctrl+Left` and `Ctrl+Right` switch tabs and wrap, `Ctrl+W` closes the active tab outside text entry, a click on a tab shows that bot and a click on its close mark closes it, and tabs last only for the session. A successful board read that omits a bot closes its tab, focusing the right neighbour or else the left.

The bot page is one timeline newest at the bottom under the tabs. Its schedule line sits on top with `e edit · p pause` at the right, then the operator's messages, the bot's replies, run events with day lines and open questions in time order. Text starts two columns in below 60 columns. The operator's line opens on a grey `❯` with its words on the `#373737` band across the pane's text width, and a plain reply opens on no mark at all, while one that begins `needs you: ` or `failed: ` opens on its state mark. The shown bot's current open question is pinned once as a question card at the bottom of the conversation above the composer, filtered out of the timeline above. A card at rest draws its head, the question and one line per answer. A reply taller than the transcript shows from its start with `↓ <n> more lines · Ctrl+O read all` on its last row, and the transcript viewer opens with `Ctrl+O`.

The composer stands between two plain rules with `❯` in front of the draft. Its top rule carries the stash word and the hidden-row counts when either stands, then the shown bot's name in capitals at its right end, and the placeholder reads `Message <bot>`. A reply draws its markdown as structure: a block quote behind `▎`, task items with a done or idle mark, a table aligned under a bold header and `---` as a rule; a fenced block tagged with a language draws in colour until `Alt+H` turns that off.

The panels dock under one rule at the bottom of the main pane: the command menu, the help panel, the health page, the settings sheet, the run-detail sheet and the conversation fields. A sheet wraps every value instead of cutting it, puts the label above its value below 60 columns and ends on `↓ <n> more lines · PgDn` while more is below, as the help panel does. The run-detail sheet keeps every line of the run's answer and draws the answer, the kept changes, the tree and the branch above `WHAT HAPPENED`. `Alt+S` or the menu's `Alt+S health` entry opens the health page. Each bot whose state word is not `ok` or that carries a detail gets a block: its name and state word, the other state words, a missing, unreadable or moved checkout path, the reasons its schedule needs a reinstall, the repair command on a row of its own for the operator to copy and never run, the item that holds it, and each launchd job that is not loaded. Each listener that is down gets one line, and a read with nothing to name reads `Nothing needs a look.`.

The command menu opens with `Ctrl+P` anywhere or `/` from the panel or the page. It lists the six verbs `run`, `stop`, `pause`, `resume`, `enable` and `disable`, each with words for what it does and a confirm line that names the command on `Enter` before the verb runs. The last row shows the real command of the chosen entry. It also lists the health and settings entries, the filters `is:needs`, `is:answered` and `answered today`, `ask`, the live `revoke` grants and `run detail` rows, `expired`, the shown bot's named conversations, one `answer` entry per waiting item that lands on its question card without sending, `print` and the keys of the context it opened from. Its filter matches by word start, then inside a word, then by the first letters of a name's words, so `nw` finds `Alt+N next waiting`.

The screen asks the terminal nothing about its page: a colour-scheme report a terminal sends unasked is taken out through a pseudo-terminal the screen puts in front of crossterm's own, unmodified reader, so no key typed around it is lost and the frame stays as it was, and the real terminal goes to the external editor. `--no-motion`, or `BOTS_NO_MOTION=1`, holds the working mark still. `--bell` posts one notification or rings the bell for each waiting item no earlier notice named, and `--bell-failed` does the same for failed runs. The screen asks the terminal to report focus and turns the reports off on every way out; while the terminal reports the screen unfocused, a run that ends stays unseen (`new`) until the focus comes back, and a `--bell` notice posts only while the screen is unfocused or its focus is unknown. A terminal that never reports focus, tmux without `focus-events on` included, keeps the screen's earlier behaviour.

### Names and titles

A bot reads by its alias wherever the screen names it, taken from `alias` on its status row or else `checkout.aliases`, and only when the alias is one the runtime could have written, 1 to 32 lowercase letters, digits and dashes. An alias that is a listed bot's id, or that two listed bots carry, is never drawn and never offered, so the bot reads by its id, as the CLI resolves an id first. The id stays beside it, `<alias> (<id>)`, in the conversation fields, the question card's bot name and the command menu's confirm line, which reads `Send bots <verb> to <alias> (<id>)?`. A conversation's title from `chat --list --json` draws in the command menu's conversation entry and the conversation fields, cleaned again before it draws and cut by display cells. `t` on the bot page opens a rename prompt above the composer that runs `<program> chat --rename <title> [--conversation <name>] --repo <repo> -- <bot>` on the read worker with the 30-second write bound, and a refusal's first stderr line shows on the notice row. The at-sign list offers each bot's alias and id as `@<name>` rows ahead of the files once a letter follows the `@`; typed text no bot name starts with lists the files alone. The rename prompt takes a paste as one line, keeps the end of the typed text in view on a narrow pane, and closes when the conversation on screen changes, so a rename always names the conversation shown when `Enter` is pressed.

### The answer path

`Alt+N` opens the next waiting question as a card on its bot's page, oldest first, focusing that bot's tab. A question also opens by itself: the shown bot's oldest one takes the keys while the page holds them, the message box is empty and nothing else is open. One closed with `Esc` stays closed until `Alt+N`, a click on one of its answers or a line sent from the message box. Below 80 columns, or where the conversation is too short for the card, the open question takes the whole body. Only the question scrolls and the answers and the send line stand still. No answer leaves before every line of the question was drawn: until then `Enter` reads on. The card captures the item id, its options and the item as it stood, and an item whose words change is read from its first line with nothing chosen.

The first `Enter` arms the reply under the cursor and the second sends it, so a card with no cursor sends nothing. A digit picks and arms that numbered reply, `y` picks `Approve once` on a question with no listed replies and `n` picks `Deny`. Any other letter starts a typed answer with that letter, which the first `Enter` arms and the second sends. A click on a reply arms it and a click on the armed reply sends it. While the shown bot waits, a line sent from the message box opens the question with that reply picked or those words typed, and still needs `Enter`. `Esc` steps back one thing at a time. A landed answer closes the card and leaves a receipt on the page naming the next waiting question, until the next successful inbox read. `Alt+N` pressed before the first questions read says `Reading the questions` and opens the question when the read lands, or says `Questions not read` when it fails.

A refusal keeps the card open with the first stderr line and the answer keys live with the typed line kept; `item-unknown`, `item-expired`, `item-withdrawn` and `item-answered-differently` close the card, or an item no longer listed as open does. A granted decision adds one row, `Approve and stop asking for <kind> from <bot> until <time>`, whose confirm line reads `Approve this and stop asking for <kind> from <bot> until <time>?`, is sent by `Enter` alone and reads `Enter confirms · Esc back · nothing is written yet`, with `Esc` to back out and `y` unbound while the line stands. The call is `<program> answer --scope <once|deny> --repo <repo> -- <item-id> <text>`, with `--scope always --expires 1` for a standing grant. An answer has a 30-second deadline and it is not a kill: the worker stops waiting, reports that the answer may have landed and names the command to re-run it, and leaves the child running.

A read has a 10-second deadline and is killed at it. The screen polls every 5 seconds while something changes and every 10 seconds once a poll found nothing new, and a key pulls the next poll to at most 5 seconds away.

### The size floor

The screen draws in a terminal of at least 24 columns and 8 rows. Below either bound the frame draws one line and nothing else, the longest of `Too small <cols>x<rows> · needs 24x8 · Ctrl+D exit`, `Too small · Ctrl+D exit` from 23 columns and `Ctrl+D exit` alone under that, and the too-small context binds `Ctrl+D` alone. `Ctrl+C` is unbound there. A narrow status bar shortens its key hints before it drops one and keeps the first. At 24 rows and above each pane draws its title row under the screen rule; a shorter frame sets the title on the rule. The overlay and the palette are capped at the body's height, so neither draws past it. A panel too short to hold the confirm line under its entries gives the line the whole view, the body and the two rows under it, so the command the next key sends is read whole.

A normal quit exits 0, a lost thread or a terminal error exits 1, an argv the binary cannot parse exits 2 and a signal exits 128 plus its number. A terminal that closes without a signal exits 129.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/scripts/bots-ui-release.cjs` | Script | The release manifest, its verify call and the verified download `bots ui --download` runs |
| `.github/workflows/bots-ui-release.yml` | CI | Builds the two macOS binaries, writes and verifies the manifest, and publishes only when started with `publish` |
| `.skilled/bin/bots.cjs` | Script | The `ui` verb: binary resolution, the three refusals and the exit code passthrough |
| `.skilled/skills/system-skilled-bots/runtime/lib/contract.ts` | Shared | `PAYLOAD_CONTRACT`, the number the `ui` verb compares against the binary's `--version` line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs` | Shared | The argument parser, the version line and the run entry |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/main.rs` | Shared | Passes argv in and the exit code out |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` | Shared | The loop that draws a frame and reads the next message |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/` | Shared | The screen state, the open-bot tabs and the chat, help and palette facts the frame reads |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/` | Shared | The reducer, the open-bot tab actions and the answer path |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/` | Shared | The key table, its eleven contexts and the label each row draws |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/identity.rs` | Shared | A bot's alias and shown name, a conversation's title and the rename prompt |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs` | Shared | The health page's rows: a block per bot that needs a look, a line per listener that is down and the calm line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/health_page.rs` | Shared | Draws the health page under its rule and pages it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/` | Shared | The style sheet, its colour tiers and the glyph table |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Shared | The payload shapes, the chat transcript and the conversation list |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/` | Shared | Runs the bots verbs as child processes, the chat calls included |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/data.rs` | Shared | The read worker and the chat worker with the job queues they drain |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs` | Shared | The terminal events and the clock |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs` | Shared | The terminal guard, the focus reports beside mouse capture, and the signal handling |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/` | Shared | The frame bands, the bots panel and the bot page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/` | Shared | The header line, the open-bot tab strip, the status bar, the composer, the question card and the panels |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` | Shared | The crate manifest, the `bots-ui` binary and the MIT licence |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-ui.vitest.ts` | Vitest | The `ui` verb: the argv it passes, the three refusals and the exit code passthrough |
| `.skilled/skills/system-skilled-bots/runtime/tests/ui-release.vitest.ts` | Vitest | The release manifest, each verify refusal, a verified download from a release folder and the typed yes of `bots ui --download` with its refusals |
| `.skilled/skills/system-skilled-bots/runtime/tests/payload-contract.vitest.ts` | Vitest | The chat transcript, conversation list and inbox with grants held to their frozen shapes and to the crate's samples |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/ui-download-verified-release.md` | Manual playbook | A typed yes installs a verified release binary, and a tampered binary is refused with nothing installed |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs` | Integration | Every bound key drawn in its frame at both widths and the shell bands, with the header's listener flag |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes.rs` | Integration | The pane bodies, the bots panel, the open-bot tabs and the frames they must match |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow.rs` | Integration | The answer path from the fake CLI's argv log: the two scopes, the in-flight lock, the refusals and the quit |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` | Integration | The bot page's chat frames and the send's exit routing |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/quarantine-cause-line.md` | Manual playbook | A quarantine cause line takes priority over an earlier generic chat warning |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/cli_client.rs` | Integration | The reads and the answer against the fake CLI |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/end_to_end.rs` | Integration | The scripted loop from the fake CLI to a drawn frame, compared cell for cell with the design |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/pty_smoke.rs` | Integration | The built binary in a pseudo-terminal, approving one item and switching tabs |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/health-page.md` | Manual playbook | `Alt+S` opens the health page, its calm line and the block a held bot gets |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/focus-aware-bell-and-seen.md` | Manual playbook | A run stays new while the screen's tmux pane has lost the focus, and the bell posts only while the pane is unfocused |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/common/` | Test harness | The fixture folder, the call log and the frame loader the targets share |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/bots` | Fixture | The fake bots CLI every test runs instead of the real one |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/payloads/` | Fixture | The sample payloads the fake CLI prints |

---

## 4. SOURCE METADATA

- Group: Terminal Screen
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `terminal-screen/terminal-screen.md`

Related references:
- [../status/status-and-inbox-report.md](../status/status-and-inbox-report.md) - the status and inbox verbs the header, the panel and the question card read
- [../operator-loop/needs-you-items.md](../operator-loop/needs-you-items.md) - the items the screen shows as question cards
- [../operator-loop/needs-you-answer.md](../operator-loop/needs-you-answer.md) - the answer the screen records
