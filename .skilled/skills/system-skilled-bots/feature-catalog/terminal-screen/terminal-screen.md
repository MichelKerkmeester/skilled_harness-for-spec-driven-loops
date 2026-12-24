---
title: "Terminal screen"
description: "Draws the bots runtime as one terminal screen with a full-page conversation and a bots list that opens over it, reads the CLI's JSON verbs and answers a needs-you item without leaving the screen."
trigger_phrases:
  - "terminal screen"
  - "bots ui"
  - "bots ui open-bot tabs"
  - "answer a bot from the terminal screen"
version: 1.1.10.0
---

# Terminal screen

## 1. OVERVIEW

Draws the bots runtime as one terminal screen with a full-page conversation and a bots list that opens over it, reads the CLI's JSON verbs and answers a needs-you item without leaving the screen.

`bots ui` opens the screen in the checkout it runs from. The screen reads the board with `bots list --json`, the shown bot's timeline with `bots show --json`, the chat with `bots chat --transcript --json`, and the status, activity, inbox and routines surfaces through `--json`, and opens no state file of its own, so what it draws is what the CLI reports. A refresh that finds the inbox and another surface due answers them from one `inbox --json --with` call, and the bot page keeps its own reads beside it. An operator who wants to see what every bot is doing, or answer a question a bot parked, stays in one window instead of running several verbs and reading several documents.

---

## 2. HOW IT WORKS

### The verb and the binary

`bots ui` resolves the screen binary at `.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui` inside the skilled tree and refuses before it touches the terminal when the crate folder or the binary is missing. The two refusals are `ui-unavailable` and `ui-not-built`, each exit 4 and each naming the `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` command that fixes it and the two reads that show the same data meanwhile: `bots list` and `bots show <bot>`. At a terminal and outside a bot run, `ui-not-built` is first an offer: the verb prints `cargo build --release --locked --manifest-path <crate>/Cargo.toml` and runs it only after a typed `yes`, and a declined or failed build ends with the refusal as before. A third refusal, `ui-contract-mismatch`, fires when `bots-ui --version` reports a payload contract other than `PAYLOAD_CONTRACT`, the number the CLI reads, so a screen built against another contract never starts.

On macOS, `bots ui --download` installs the prebuilt binary instead of building it. It names the manifest and the binary it will download, the check and the place, asks one typed `yes` and installs the binary from the release tagged `bots-ui-contract-<n>` only when the release speaks the CLI's contract, the binary's SHA-256 matches the release manifest and `gh attestation verify` ties it to the repository's release workflow run from `main`. The checksum catches corruption or one swapped file; the manifest shares the release's trust, so only the attestation catches a replaced release. A refusal prints `ui-checksum-mismatch`, `ui-release-target-missing`, `ui-contract-mismatch`, `ui-attestation-unavailable`, `ui-attestation-timeout`, `ui-attestation-failed`, `ui-download-insecure`, `ui-install-failed`, `ui-download-failed`, `ui-download-declined` or `ui-download-needs-terminal`, installs nothing and exits 4. `BOTS_UI_RELEASE_URL` names a mirror or a folder holding the same files. The `Bots UI Release` workflow's read-only build job builds both macOS targets, writes the manifest and verifies each asset with the same call; its publish job, the only one that can write, attests each binary and uploads, and runs only when a maintainer starts it with `publish` set. The typed yes waits out a terminal whose input is non-blocking, so a yes typed at a real terminal is read rather than failing with `EAGAIN`.

The chat transcript, the conversation list and the inbox with grants are held to a frozen shape per payload contract by `payload-contract.vitest.ts`, which prints them from a real CLI: a shape change fails until the shape file is updated, and a crate sample that holds a key the runtime no longer prints fails at once.

The verb passes `--repo` and `--skilled-tree` to the binary, adds `--mono` when `NO_COLOR` is set, adds `--ascii` when the operator runs `bots ui --ascii`, adds `--bell`, `--bell-failed`, `--no-mouse` or `--no-motion` when the operator runs `bots ui` with that flag, and passes `--theme <name>` when the operator runs `bots ui --theme <name>`, refusing a name other than `system`, `dark` or `mono`, except that the removed theme name draws dark and prints `the light theme was removed; drawing dark` once on stderr. The binary also reads `NO_COLOR` and `TERM` itself, so it draws mono when `NO_COLOR` is set to a value that is not empty or when `TERM` is `dumb`, and it takes `--bell` to post one notification, or ring the bell, for each waiting item no earlier notice named, naming its bot and question, and `--bell-failed` to post one for each failed run as well. The verb returns the binary's own exit code, 128 plus the signal number when a signal ended it and 1 when the binary did not start. It runs before the runtime loads, so a screen that cannot start never depends on the modules a run needs.

### The one screen

A conversation is the whole terminal at every size: no header line, no bots column, no title row, no outer rules, no key legend and no side margin. Its transcript opens on a blank row and the day line. The input stands between two rules at the foot and grows to 30 percent of the terminal rows, at least five, and two quiet footer lines stand under it. The first footer line names where the operator is, the repository folder, the branch and the shown bot, and while another bot waits it carries `? <bot> needs you · /bots or Option+N` at its right edge, which never moves the focus or the draft. The second holds what the app knows of the shown bot's last run on the left and the model the run asked for at the right. The screens that are not a conversation keep three bands: the header line on the first row, the body, and the status bar on the last row. The header line opens with ` BOTS` at its left, then `<n> need you` and `<n> failed`, with a failed read's flag beside them. While the first read of the questions has failed it reads `Questions not read` in place of the count, at every width. The warnings are `status failed`, `stale <age>`, `listener down: <channels>` and from 60 columns `<n> waiting elsewhere`. Its right end carries `Ctrl+X Take back <bot>` with a count of seconds for ten seconds after an answer, or `Not sent: <bot>` when an answer failed after its card was left. Else it carries `Ctrl+N Next question` while a question waits that is not open, else `Updated <age>` from 60 seconds and 60 columns. The live view draws the header line only from 100 columns, and the run detail sheet draws none.

The bots list opens as a layer over the whole terminal with `Option+S` or `/bots`, and `Esc` closes it and gives the draft, the caret, the scroll and the mode back. `Tab` opens it too and closes it again. It lists every bot once under the heading of its most urgent group, with the group's count beside the heading. A group that asks for a look always stands open. A quiet group stands open under a filter, while it holds the shown bot, and in the layer unless the operator folds it. `ELSEWHERE` names each other repository where a question waits, and a click or `Enter` on such a row opens a page with the commands that lead there. A bot takes one main row with its mark, its name or alias, its status in whole words and its age, and a name too long for the row is cut in the middle so that its ending stays. A bot that may act without asking carries `NO QUESTIONS` before anything else about it. A waiting bot's question stands whole on the rows under its main row, and any other news that does not fit the main row wraps whole on the rows under it too, so no row cuts it with an ellipsis. While the first read of the questions has failed, a bot the status read names as asking stands under `MAY NEED YOU` with `Open question, text not read`. A click on a bot's row shows it, as `Alt+J` and `Alt+K` do, and a click on a quiet heading folds or opens its group. The last row names the keys: `↑↓ move · Enter open · Esc close`, and `Esc` takes a filter off before it closes the list.

No row draws the open bots. Bots stay open in the order they were opened, and `Ctrl+Left` and `Ctrl+Right` step through that order and wrap, while `Ctrl+W` closes the shown bot outside text entry. They last only for the session, and a successful board read that omits a bot closes it, focusing the right neighbour or else the left. Nothing on the page closes them by mouse. The bots list and the slash commands reach them.

The conversation is one timeline newest at the bottom, and its transcript opens on a blank row and the day line. No schedule line stands above it. Then come the operator's messages, the bot's replies, run events and open questions in time order, with a blank row and a line for `Today` or the date above the first row of each day. A turn's text starts three cells in, after its mark, at every width. A turn draws no head row with a time and a name while only one speaker talks. The operator's words stand on the `#221f1e` band across the whole width and open on the prompt mark. A plain reply opens on the round reply mark. One that begins `needs you: ` or `failed: ` opens on its state mark. Where a second speaker talks in the same conversation, each turn names its speaker quiet on a head row of its own. A run at work draws no row of its own. The working line above the input is the only row that says a run works. The clock stands on the row of any other run, not on the day line or a turn. The shown bot's current open question stands as a screen in the place of the input, with rows of the conversation above it, filtered out of the timeline above. A card at rest draws its head, the question and one row of what it shows, and no answers. A reply taller than the transcript shows from its start with `↓ <n> more lines · /transcript read all` on its last row. The transcript viewer opens by the menu's `transcript` entry and by `/transcript`, and `Ctrl+O` opens or folds the output of the newest group or command in view.

A letter on the page is text and starts a message, so the page has no letter commands. `a`, `e`, `p` and `r` work in the bots list, and the command menu holds the same under `ask why`, `edit`, `pause` and `refresh`, with `rename` and `fields` beside them. While a run of the shown bot works, `Ctrl+C` asks in the row of the run whether it must stop, `Enter` stops it, `Esc` keeps it and a second `Ctrl+C` leaves the screen.

The composer stands between two plain rules with `❯` in front of the draft. The rule carries the stash word and the hidden-row counts when either stands and names no bot, and the placeholder reads `Message <bot>`. A reply draws its markdown as structure: a block quote behind `▎`, task items with a done or idle mark, a table aligned under a bold header and `---` as a rule; a fenced block tagged with a language draws in colour until `Alt+H` turns that off.

The panels dock under one rule at the bottom of the page: the command menu, the help panel, the run-detail sheet and the conversation fields. The health page and the settings sheet take the place of the page. A sheet wraps every value instead of cutting it, puts the label above its value below 60 columns and ends on `↓ <n> more lines` while more is below, as the help panel does. The run-detail sheet keeps every line of the run's answer and draws the answer, the kept changes, the tree and the branch above `WHAT HAPPENED`. `Alt+E` or the menu's `health` entry opens the health page. Each bot under Needs you and Failed in the list and any other bot with a setup fault gets a block, with the marks and the order of the list. The block names the cause first, such as `Waits for your answer, 9m`, then the next run, then a missing, unreadable or moved checkout path, the reasons its schedule needs a reinstall and the repair command on a row of its own for the operator to copy. The screen never runs that command. `i` shows the item that holds a bot and each launchd job that is not loaded, and hides them again. Each listener that is down gets one line, and a read with nothing to name reads `Every bot is fine.`

The command menu opens with `Ctrl+P` anywhere or `/` from the list or the page. It lists the six verbs `run`, `stop`, `pause`, `resume`, `enable` and `disable`, each with words for what it does. `Enter` asks once, as `Pause digest?  Its schedule stops until you resume it` with the real command under it, and a second `Enter` runs the verb. It also lists the health and settings entries, the filters `is:needs`, `is:answered` and `answered today`, `ask`, `permissions`, `no questions`, `take back` and `run detail`, `expired`, the shown bot's named conversations, one `answer` entry per waiting item that lands on its question card without sending, `print` and the keys of the context it opened from. Its filter matches by word start, then inside a word, then by the first letters of a name's words, so `nq` finds `Ctrl+N Next question`.

The screen asks the terminal nothing about its page: a colour-scheme report a terminal sends unasked is taken out through a pseudo-terminal the screen puts in front of crossterm's own, unmodified reader, so no key typed around it is lost and the frame stays as it was, and the real terminal goes to the external editor. `--no-motion`, or `BOTS_NO_MOTION=1`, holds the working mark still. `--bell` posts one notification or rings the bell for each waiting item no earlier notice named, and `--bell-failed` does the same for failed runs. The screen asks the terminal to report focus and turns the reports off on every way out; while the terminal reports the screen unfocused, a run that ends stays unseen (`new`) until the focus comes back, and a `--bell` notice posts only while the screen is unfocused or its focus is unknown. A terminal that never reports focus, tmux without `focus-events on` included, keeps the screen's earlier behaviour.

### Names and titles

A bot reads by its alias wherever the screen names it, taken from `alias` on its status row or else `checkout.aliases`, and only when the alias is one the runtime could have written, 1 to 32 lowercase letters, digits and dashes. An alias that is a listed bot's id, or that two listed bots carry, is never drawn and never offered, so the bot reads by its id, as the CLI resolves an id first. The id stays beside it, `<alias> (<id>)`, in the conversation fields, the question card's bot name and the command menu's confirm line, which names both in its question and the id in the command under it. A conversation's title from `chat --list --json` draws in the command menu's conversation entry and the conversation fields, cleaned again before it draws and cut by display cells. `rename` in the command menu opens a rename prompt above the composer that runs `<program> chat --rename <title> [--conversation <name>] --repo <repo> -- <bot>` on the read worker with the 30-second write bound, and a refusal's first stderr line shows on the notice row. The at-sign list offers each bot's alias and id as `@<name>` rows ahead of the files once a letter follows the `@`; typed text no bot name starts with lists the files alone. The rename prompt takes a paste as one line, keeps the end of the typed text in view on a narrow pane, and closes when the conversation on screen changes, so a rename always names the conversation shown when `Enter` is pressed.

### The answer path

`Ctrl+N` opens the next waiting question as a card on its bot's page, and `Alt+N` does the same without being named on screen. A question also opens by itself while the page holds the keys, the message box is empty and nothing else is open. Such a card is a guest: it takes no number in its first second without a key, its arrows choose nothing and a letter or a paste goes to the message box, so a sentence and `Enter` never send an answer. A card opened with `Ctrl+N`, a click or `Enter` takes keys at once. On a conversation page the open question stands as a screen in the place of the input, with rows of the conversation above it. Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the card takes the whole window with its title rule as before. No yes can be chosen before every part of the question and of its evidence was drawn: until then `Enter` reads on.

Nothing is chosen when a card opens. A number, an arrow or a click chooses, and on the screen the choice folds the answers into one short send line with `Enter to send` and `Esc to change`. `Enter` or a click on `Send` sends, and only what the frame before it showed. The answers, `Send` and `Change` are buttons that light up under the pointer and act when the mouse button comes up on them, and no single click sends. A `PERMISSION` card holds `Yes`, a permission row and `No, and tell <bot> what to do instead`. A `QUESTION` card holds its replies and `Something else`. Typed words are never a yes: on a `PERMISSION` card they leave as a No with a reason. While the shown bot waits, a line sent from the message box opens the card with those words on it and still needs `Enter`. `Esc` steps back one thing at a time. A sent answer closes the card and leaves an answered row in the talk with `Ctrl+X Take back`, which works while the run still waits. `Ctrl+N` pressed before the first questions read says `Reading the questions` and opens the question when the read lands, or says `Questions not read` when it fails.

A refused answer keeps the card open with `Not sent.` and the reason in plain words, and the typed words are kept. A call with no reply says `No reply yet. Checking what arrived.` and reads the question again before it offers a second send. The permission row names what it covers and when it ends, `←→` changes the end between 1, 4, 8 and 24 hours, and no confirm line follows. Where no permission can stand the row says why and cannot be chosen. The menu entry `permissions` opens the page of the permissions that stand, where `x` takes one back. The call is `<program> answer --scope <once|deny> --repo <repo> -- <item-id> <text>`, with `--scope always --expires <hours>` for a permission.

A read has a 10-second deadline and is killed at it. The screen polls every 5 seconds while something changes and every 10 seconds once a poll found nothing new, and a key pulls the next poll to at most 5 seconds away.

### The size floor

The screen draws in a terminal of at least 24 columns and 8 rows. Below either bound the frame draws one line and nothing else, the longest of `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`, `Too small · Ctrl+D Exit` from 23 columns and `Ctrl+D Exit` alone under that, and the too-small context binds `Ctrl+D` alone. `Ctrl+C` is unbound there. A narrow status bar shortens its key hints before it drops one and keeps the first. On the screens that keep panes, at 24 rows and above each pane draws its title row under the screen rule, and a shorter frame sets the title on the rule. A conversation draws no pane title row at any height. The overlay and the palette are capped at the body's height, so neither draws past it. A panel too short to hold the confirm line under its entries gives the line the whole view, the body and the two rows under it, so the command the next key sends is read whole.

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
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/` | Shared | The screen state, the open bots and the chat, help and palette facts the frame reads |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/` | Shared | The reducer, the open-bot actions and the answer path |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/` | Shared | The key table, its fourteen contexts and the label each row draws |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/identity.rs` | Shared | A bot's alias and shown name, a conversation's title and the rename prompt |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs` | Shared | The health page's rows: a block per bot that waits, failed or has a setup fault, a line per listener that is down and the calm line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/health_page.rs` | Shared | Draws the health page under its rule and pages it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/` | Shared | The style sheet, its colour tiers and the glyph table |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Shared | The payload shapes, the chat transcript and the conversation list |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/` | Shared | Runs the bots verbs as child processes, the chat calls included |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/data.rs` | Shared | The read worker and the chat worker with the job queues they drain |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs` | Shared | The terminal events and the clock |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs` | Shared | The terminal guard, the focus reports beside mouse capture, and the signal handling |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/` | Shared | The frame bands, the bots list and the bot page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/` | Shared | The header line, the status bar, the composer, the question card and the panels |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` | Shared | The crate manifest, the `bots-ui` binary and the MIT licence |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-ui.vitest.ts` | Vitest | The `ui` verb: the argv it passes, the three refusals and the exit code passthrough |
| `.skilled/skills/system-skilled-bots/runtime/tests/ui-release.vitest.ts` | Vitest | The release manifest, each verify refusal, a verified download from a release folder and the typed yes of `bots ui --download` with its refusals |
| `.skilled/skills/system-skilled-bots/runtime/tests/payload-contract.vitest.ts` | Vitest | The chat transcript, conversation list and inbox with grants held to their frozen shapes and to the crate's samples |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/ui-download-verified-release.md` | Manual playbook | A typed yes installs a verified release binary, and a tampered binary is refused with nothing installed |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs` | Integration | Every bound key drawn in its frame at both widths and the shell bands, with the header's listener flag |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes.rs` | Integration | The pane bodies, the bots list, the open bots and the frames they must match |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow.rs` | Integration | The answer path from the fake CLI's argv log: the two scopes, the in-flight lock, the refusals and the quit |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` | Integration | The bot page's chat frames and the send's exit routing |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/quarantine-cause-line.md` | Manual playbook | A quarantine cause line takes priority over an earlier generic chat warning |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/cli_client.rs` | Integration | The reads and the answer against the fake CLI |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/end_to_end.rs` | Integration | The scripted loop from the fake CLI to a drawn frame, compared cell for cell with the design |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/pty_smoke.rs` | Integration | The built binary in a pseudo-terminal, approving one item and the keys that walk the open bots |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/health-page.md` | Manual playbook | `Alt+E` opens the health page, its calm line and the block a held bot gets |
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
- [../status/status-and-inbox-report.md](../status/status-and-inbox-report.md) - the status and inbox verbs the header, the bots list and the question card read
- [../operator-loop/needs-you-items.md](../operator-loop/needs-you-items.md) - the items the screen shows as question cards
- [../operator-loop/needs-you-answer.md](../operator-loop/needs-you-answer.md) - the answer the screen records
