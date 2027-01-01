---
title: "system-skilled-bots: Terminal screen"
description: "Feature catalog for the terminal screen category of the system-skilled-bots skill."
version: 1.1.24.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "terminal screen"
  - "bots ui"
  - "bots ui open-bot tabs"
  - "answer a bot from the terminal screen"
---

# system-skilled-bots: Terminal screen

[All features](feature-catalog.md) · [Terminal screen](#terminal-screen)

---

## Terminal screen

Use this to see what every bot is doing and to answer a question a bot parked, all in one window instead of running several verbs and reading several documents. `bots ui` opens the screen in the checkout it runs from.

**Example:** `bots ui`

### How it works

#### The verb and the binary

- `bots ui` resolves the screen binary at `.skilled/skills/system-skilled-bots/app/target/release/bots-ui` inside the skilled tree.
- At a terminal and outside a bot run, a missing binary is first an offer. The verb prints `cargo build --release --locked --manifest-path <crate>/Cargo.toml` and runs it only after a typed `yes`. A declined or failed build ends with the refusal.
- On macOS and Linux, `bots ui --download` installs the prebuilt binary instead of building it. It names the manifest and the binary it will download, the check and the place. It asks one typed `yes`.
- It installs the binary from the release tagged `bots-ui-contract-<n>` only when the release speaks the CLI's contract, the binary's SHA-256 matches the release manifest and `gh attestation verify` ties it to the repository's release workflow run from `main`.
- The checksum catches corruption or one swapped file. The manifest shares the release's trust, so only the attestation catches a replaced release.
- `BOTS_UI_RELEASE_URL` names a mirror or a folder holding the same files.
- The `Bots UI Release` workflow's read-only build jobs build both macOS targets and one static binary per Linux processor, write the manifest and verify each asset with the same call.
- Its publish job, the only one that can write, attests each binary and uploads. It runs only when a maintainer starts it with `publish` set.
- The typed yes waits out a terminal whose input is non-blocking, so a yes typed at a real terminal is read rather than failing with `EAGAIN`.
- The verb passes `--repo` and `--skilled-tree` to the binary. It passes `--theme <name>` when the operator runs `bots ui --theme <name>`.
- It adds `--mono` when `NO_COLOR` is set and `--ascii` when the operator runs `bots ui --ascii`.
- It adds `--bell`, `--bell-failed`, `--no-mouse` or `--no-motion` when the operator runs `bots ui` with that flag.
- The binary also reads `NO_COLOR` and `TERM` itself. It draws mono when `NO_COLOR` is set to a value that is not empty or when `TERM` is `dumb`.
- `--bell` posts one notification, or rings the bell, for each waiting item no earlier notice named, naming its bot and question. `--bell-failed` posts one for each failed run as well.
- The verb returns the binary's own exit code, 128 plus the signal number when a signal ended it and 1 when the binary did not start.
- The binary exits 0 on a normal quit, 1 on a lost thread or a terminal error, 2 on an argv it cannot parse, 128 plus the signal number on a signal and 129 when a terminal closes without a signal.
- The verb runs before the runtime loads, so a screen that cannot start never depends on the modules a run needs.
- `payload-contract.vitest.ts` holds the chat transcript, the conversation list and the inbox with grants to a frozen shape per payload contract, printed from a real CLI. A shape change fails until the shape file is updated, and a crate sample that holds a key the runtime no longer prints fails at once.

#### What the screen reads

- It reads the board with `bots list --json`, the shown bot's timeline with `bots show --json`, the chat with `bots chat --transcript --json` and the status, activity, inbox and routines surfaces through `--json`.
- What it draws of the bots is what the CLI reports.
- A refresh answers the inbox, the surfaces beside it, the board and the page of the shown bot from one `inbox --json --with` call.
- It keeps the settings the operator changes on screen in `skilled-bots/ui.json` in the user's config folder.

#### The one screen

- A conversation is the whole terminal at every size: no header line, no bots column, no title row, no outer rules, no key legend and no side margin.
- Its transcript opens on a blank row and the day line.
- The input stands between two rules at the foot and grows to 30 percent of the terminal rows, at least five. Two quiet footer lines stand under it.
- From 24 rows on, one blank row stands above the input's upper rule and one above the working line.
- The first footer line names where the operator is: the repository folder, the branch and the shown bot. While another bot waits it carries `? <bot> needs you · /bots or Option+N` at its right edge, which never moves the focus or the draft.
- The second footer line holds the tokens and their cost on the left and the model with its effort on the right.
- The help panel, the permissions page and the page of a question in another repository keep three bands: the header line on the first row, the body and the status bar on the last row.
- The header line opens with ` BOTS` at its left, then `<n> need you` and `<n> failed`, with a failed read's flag beside them.
- While the first read of the questions has failed it reads `Questions not read` in place of the count, at every width.
- The warnings are `status failed`, `stale <age>`, `listener down: <channels>` and from 60 columns `<n> waiting elsewhere`.
- A failed flag draws in the error colour.
- `<n> waiting elsewhere` counts the waits that other identities hold.
- Its right end carries `Ctrl+X Take back <bot>` with a count of seconds for ten seconds after an answer, or `Not sent: <bot>` when an answer failed after its card was left.
- Else it carries `Ctrl+N Next question` while a question waits that is not open, else `Updated <age>` from 60 seconds and 60 columns.
- The live view draws the header line only from 100 columns, and a run's page draws none.

#### The bots list

- The bots list opens with `Option+S` or `/bots` in the place of the input, between two rules, with the transcript above it and the two footer rows under them.
- It covers the whole terminal where the rows above would keep fewer than three transcript rows.
- `Esc` clears the search, else closes the list and gives the draft, the caret, the scroll and the mode back. `Tab` opens it too and closes it again.
- Its title row names how many bots there are, `Bots (3)`, with `? <n> needs you` at the right edge while bots wait.
- Under it a keys row reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question`.
- It lists every bot once, in attention order.
- Typing narrows the list to the bots whose name or id holds the text, and `Nothing matches <text>.` says when none does.
- The list is flat. A bot takes one row with its state mark, its name or alias, its status in whole words with the news behind it and its age.
- A name too long for the row is cut in the middle so that its ending stays. The picked row wears a `›` mark and the selection band.
- A bot that may act without asking carries `NO QUESTIONS` before anything else about it.
- News that does not fit the main row wraps whole on the rows under it, so no row cuts it with an ellipsis.
- While the first read of the questions has failed, a bot the status read names as asking says `May need you` with `Open question, text not read`.
- A click picks a row, and a click on the picked row does what `Enter` does. `Alt+J` and `Alt+K` step through the bots.
- What acts on a bot stands in the command menu behind `/`.

#### The open bots

- No row draws the open bots. Bots stay open in the order they were opened.
- `Ctrl+Left` and `Ctrl+Right` step through that order and wrap, while `Ctrl+W` closes the shown bot outside text entry.
- They last only for the session, and a successful board read that omits a bot closes it, focusing the right neighbour or else the left.
- The bots list and the slash commands reach them.

#### The conversation

- The conversation is one timeline, newest at the bottom, and its transcript opens on a blank row and the day line. No schedule line stands above it.
- Then come the operator's messages, the bot's replies, run events and open questions in time order, with a blank row and a line for `Today` or the date above the first row of each day.
- A turn's text starts three cells in, after its mark, at every width.
- A turn's head row draws empty while only one speaker talks, because the band and the mark name the speaker already.
- The operator's words stand on the `#221f1e` band across the whole width and open on the prompt mark `❯`.
- A plain reply opens on the round reply mark `●`. One that begins `needs you: ` opens on `?` and one that begins `failed: ` opens on `×`.
- Where a second speaker talks in the same conversation, each turn names its speaker quiet on a head row of its own.
- A run at work draws no row of its own. The working line above the input is the only row that says a run works.
- A turn ends on one quiet closing line, `✻ Turn took 21s (8 steps · 13:29)`, and a failed turn ends red with `/ask why for the reason` on the newest one.
- While a send is out, its sent line carries `sending…` at its right end, or on a row of its own where the text leaves no room.
- The shown bot's current open question stands as a screen in the place of the input, between two rules, with rows of the conversation above it. It draws its header, the question, what it shows and the numbered answers, and nothing is chosen when it opens.
- While a card holds the keys over the talk, a reply taller than the transcript shows from its start with `↓ <n> more lines · /transcript read all` on its last row.
- At rest a transcript taller than the window shows its end, with the hidden lines counted in the day divider or the earlier marker above the cut.
- The transcript viewer opens by the menu's `transcript` entry and by `/transcript`, and `Ctrl+O` opens every folded tool output on the page or folds them all again.
- The line of a command that has output names the key behind its title, folded and open, where the row has room for it. In an opened group a blank row stands above each call.

#### The composer and the panels

- A letter on the page, in the message box and in the list is text, so what acts on a bot stands in the command menu under `ask why`, `edit`, `pause` and `refresh`, with `rename` and `fields` beside them.
- While a run of the shown bot works, `Ctrl+C` asks in the row of the run whether it must stop, `Enter` stops it, `Esc` keeps it and a second `Ctrl+C` leaves the screen.
- The composer stands between two accent rules with a bare `❯` in front of the draft.
- The rules carry the stash word and the hidden-row counts when either stands, and an empty input draws no words unless a question of the bot waits, when it reads `Answer <bot>`.
- A reply draws its markdown as structure: a block quote behind `▎`, task items with a done or idle mark, a table aligned under a bold header and `---` as a rule. A fenced block tagged with a language draws in colour until `Alt+H` turns that off.
- The panels dock under one rule at the bottom of the page: the command menu, the help panel and the conversation fields.
- The health and settings lists stand in the place of the input with the transcript above them, and a run's page stands on its own with its rows, a hint line, the input between two rules and the two footer rows.
- A sheet wraps every value instead of cutting it and ends on `↓ <n> more lines` while more is below, as the help panel does.
- `Alt+E` or the menu's `health` entry opens the health list. Its title row reads `Health` with the count of problems at the right.
- Each row names a bot that needs you with its question and age, or a listener that is down, such as `× listener down: telegram`.
- A bot with a setup fault gets the cause and the repair command indented under it, `to fix it, run:` and the command in full for the operator to copy.
- `i` shows the item that holds a bot and each launchd job that is not loaded, and hides them again. A read with nothing to name reads `Every bot is fine.`
- The settings list names Theme, Mouse, Notices, Motion, Glyphs and Editor with their values, and changes the picked row with `Enter` or `Space`.
- It keeps a change in `skilled-bots/ui.json` in the user's config folder, while a start flag, `NO_COLOR` or `BOTS_NO_MOTION` wins over the file and locks its row for that start.

#### The command menu

- The command menu opens with `Ctrl+P` anywhere or `/` from the list or the page.
- It lists the six verbs `run`, `stop`, `pause`, `resume`, `enable` and `disable`, each with words for what it does.
- `Enter` asks once, as `Pause digest?  Its schedule stops until you resume it` with the real command under it, and a second `Enter` runs the verb.
- It also lists the health and settings entries, `ask`, `permissions`, `no questions`, `take back` and `run detail`, `expired` and the shown bot's named conversations.
- One `answer` entry per waiting item lands on its question without sending. `print` and the keys of the context it opened from are listed too.
- On a conversation page it rides in a list under the input, with at most five rows around the picked one. The picked row starts with `→` and draws in the picked weight.
- A quiet row beneath the entries reads `(1/<n>)` while more commands match than the list shows.
- On a screen with no composer, or while the bots list is open, the menu docks in its panel with the `Commands` title and its `1 of <n>` count.
- Its filter ranks matches by word start, then inside a word, then the first letters of a name's words, so `nq` finds `Ctrl+N Next question`.
- A filter that matches only inside a word or by first letters arms no row until an arrow picks one.

#### Focus, bells and the terminal

- The screen asks the terminal nothing about its page. A colour-scheme report a terminal sends unasked is taken out through a pseudo-terminal the screen puts in front of crossterm's own, unmodified reader, so no key typed around it is lost and the frame stays as it was.
- The real terminal goes to the external editor.
- `--no-motion`, or `BOTS_NO_MOTION=1`, holds the working mark still.
- The screen asks the terminal to report focus and turns the reports off on every way out.
- While the terminal reports the screen unfocused, a run that ends stays unseen (`new`) until the focus comes back, and a `--bell` notice posts only while the screen is unfocused or its focus is unknown.
- A terminal that never reports focus, tmux without `focus-events on` included, keeps the screen's earlier behaviour.

#### Names and titles

- A bot reads by its alias wherever the screen names it, taken from `alias` on its status row or else `checkout.aliases`.
- The alias counts only when it is one the runtime could have written: 1 to 32 lowercase letters, digits and dashes.
- An alias that is a listed bot's id, or that two listed bots carry, is never drawn and never offered, so the bot reads by its id, as the CLI resolves an id first.
- The id stays beside it, `<alias> (<id>)`, in the conversation fields, the question card's bot name and the command menu's confirm line, which names both in its question and the id in the command under it.
- A conversation's title from `chat --list --json` draws in the command menu's conversation entry and the conversation fields, cleaned again before it draws and cut by display cells.
- `rename` in the command menu opens a rename prompt above the composer. It runs `<program> chat --rename <title> [--conversation <name>] --repo <repo> -- <bot>` on the read worker with the 30-second write bound, and a refusal's first stderr line shows on the notice row.
- The at-sign list offers each bot's alias and id as `@<name>` rows ahead of the files once a letter follows the `@`. Typed text no bot name starts with lists the files alone.
- The rename prompt takes a paste as one line, keeps the end of the typed text in view on a narrow pane and closes when the conversation on screen changes, so a rename always names the conversation shown when `Enter` is pressed.

#### The answer path

- `Ctrl+N` opens the next waiting question on its bot's page, and `Alt+N` does the same without being named on screen.
- A question also opens by itself while the page holds the keys, the message box is empty and nothing else is open.
- Such a card is a guest. It takes no number in its first second without a key, its arrows choose nothing and a letter or a paste goes to the message box, so a sentence and `Enter` never send an answer.
- A card opened with `Ctrl+N`, a click or `Enter` takes keys at once.
- On a conversation page the open question stands as a screen in the place of the input, with rows of the conversation above it.
- Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the question takes the whole window.
- No yes can be chosen before every part of the question and of its evidence was drawn. Until then `Enter` reads on.
- The question screen draws one rule above and one below and no box.
- Under the upper rule stand who asks as `<bot> asks` with the deadline beside it or above it, the question, the command and evidence where present.
- The answers follow, each with its number and its description indented under it, such as `1. Yes` and `2. No`.
- Nothing is chosen when a card opens. A number or a click chooses an answer, while an arrow moves the mark and `Enter` chooses the marked row.
- A quiet keys row under the lower rule names the choices, such as `Nothing is chosen yet · 1-4 or ↑/↓ to choose · Esc for later`.
- Once an answer is chosen it stands marked `❯` with `Enter to send   Esc to change` under it, and a standing permission adds `←/→ to change the end`.
- Own words choose a row such as `Your answer` and open a words line below it.
- While those words are open the keys row reads `Type your words · Esc for later` on a question whose only answer row is your words, or `Type your words · Esc to change` when other answer rows stand.
- Once something is typed, `Enter to choose` replaces `Type your words`.
- On typed own words, the first `Enter` confirms them on the send line as `“<words>”`, or as `No, “<words>”` when they go with a No, and the second `Enter` sends them.
- A chosen No without words sends on the first `Enter`, and an empty own-words row sends nothing.
- `Enter` or a click on `Send` sends, and only what the frame before it showed. After an `Enter` that did something, a next `Enter` sends only 700 ms later.
- The answers, the send line and `Change` are buttons that light up under the pointer and act when the mouse button comes up on them, and no single click sends.
- A permission holds `Yes`, a yes that also skips the same question for a time and `No, and tell <bot> what to do instead`. A question holds its replies and `Something else`.
- Typed words are never a yes: on a `PERMISSION` card they leave as a No with a reason.
- While the shown bot waits, a line sent from the message box opens the card with those words on it and still needs `Enter`. `Esc` steps back one thing at a time.
- A question that closes to rest keeps its rows above the input: `? <bot> asks` with its deadline, the question and `Ctrl+] brings it back · typing does not answer the question`. The empty input draws a bare `❯`.
- `Ctrl+]` brings the question back, and typing never answers it.
- A sent answer closes the card and leaves an answered row in the talk with `Ctrl+X Take back`, which works while the run still waits. The answer is recorded through `bots answer`.
- `Ctrl+N` pressed before the first questions read says `Reading the questions` and opens the question when the read lands, or says `Questions not read` when it fails.
- A refused answer keeps the card open with `Not sent.` and the reason in plain words, and the typed words are kept.
- A call with no reply says `No reply yet. Checking what arrived.` and reads the question again before it offers a second send.
- The permission row names what it covers and when it ends, `←→` changes the end between 1, 4, 8 and 24 hours, and no confirm line follows. Where no permission can stand the row says why and cannot be chosen.
- The menu entry `permissions` opens the page of the permissions that stand, where `x` takes one back.
- The call is `<program> answer --scope <once|deny> --repo <repo> -- <item-id> <text>`, with `--scope always --expires <hours>` for a permission. A batch item sends the `--answers` list form instead from its review tab.

#### Polling

- A read has a 10-second deadline and is killed at it.
- The screen polls every 5 seconds while something changes and every 10 seconds once a poll found nothing new, and a key pulls the next poll to at most 5 seconds away.
- A screen that nobody touched for five minutes polls every 30 seconds while nothing changes, and the first touch reads at once.

#### Panes and narrow frames

- A narrow status bar shortens its key hints before it drops one and keeps the first.
- On the screens that keep panes, at 24 rows and above each pane draws its title row under the screen rule, and a shorter frame sets the title on the rule.
- A conversation draws no pane title row at any height.
- The overlay and the palette are capped at the body's height, so neither draws past it.
- A panel too short to hold the confirm line under its entries gives the line the whole view, the body and the two rows under it, so the command the next key sends is read whole.

### Limits

- The verb refuses before it touches the terminal when the crate folder or the binary is missing. The two refusals are `ui-unavailable` and `ui-not-built`, each exit 4.
- Each names the `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` command that fixes it and the two reads that show the same data meanwhile: `bots list` and `bots show <bot>`.
- A third refusal, `ui-contract-mismatch`, fires when `bots-ui --version` reports a payload contract other than `PAYLOAD_CONTRACT`, the number the CLI reads, so a screen built against another contract never starts.
- A download refusal prints `ui-checksum-mismatch`, `ui-release-target-missing`, `ui-contract-mismatch`, `ui-attestation-unavailable`, `ui-attestation-timeout`, `ui-attestation-failed`, `ui-download-insecure`, `ui-install-failed`, `ui-download-failed`, `ui-download-declined` or `ui-download-needs-terminal`, installs nothing and exits 4.
- `--theme <name>` refuses a name other than `system`, `dark` or `mono`, except that the removed theme name draws dark and prints `the light theme was removed; drawing dark` once on stderr.
- The screen draws in a terminal of at least 24 columns and 8 rows. Below either bound the frame draws one line and nothing else.
- That line is the longest of `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`, `Too small · Ctrl+D Exit` from 23 columns and `Ctrl+D Exit` alone under that.
- The too-small context binds `Ctrl+D` alone, and `Ctrl+C` is unbound there.
- The screen never runs the repair command a health row shows.
- Nothing on the page closes the open bots by mouse.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/app/scripts/bots-ui-release.cjs` | Code | The release manifest, its verify call and the verified download `bots ui --download` runs |
| `.github/workflows/bots-ui-release.yml` | Config | Builds the two macOS binaries and the two static Linux binaries, writes and verifies the manifest, and publishes only when started with `publish` |
| `.skilled/bin/bots.cjs` | Code | The `ui` verb: binary resolution, the three refusals and the exit code passthrough |
| `.skilled/skills/system-skilled-bots/backend/lib/contract.ts` | Code | `PAYLOAD_CONTRACT`, the number the `ui` verb compares against the binary's `--version` line |
| `.skilled/skills/system-skilled-bots/app/src/lib.rs` | Code | The argument parser, the version line and the run entry |
| `.skilled/skills/system-skilled-bots/app/src/main.rs` | Code | Passes argv in and the exit code out |
| `.skilled/skills/system-skilled-bots/app/src/app.rs` | Code | The loop that draws a frame and reads the next message |
| `.skilled/skills/system-skilled-bots/app/src/state/` | Code | The screen state, the open bots and the chat, help and palette facts the frame reads |
| `.skilled/skills/system-skilled-bots/app/src/update/` | Code | The reducer, the open-bot actions and the answer path |
| `.skilled/skills/system-skilled-bots/app/src/keys/` | Code | The key table, its fourteen contexts and the label each row draws |
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | Code | A bot's alias and shown name, a conversation's title and the rename prompt |
| `.skilled/skills/system-skilled-bots/app/src/state/health.rs` | Code | The health and settings lists' rows: a row per bot that waits or has a setup fault, a line per listener that is down, the setting rows and the calm line |
| `.skilled/skills/system-skilled-bots/app/src/components/health_page.rs` | Code | Draws the health and settings lists and a run's page |
| `.skilled/skills/system-skilled-bots/app/src/style/` | Code | The style sheet, its colour tiers and the glyph table |
| `.skilled/skills/system-skilled-bots/app/src/model.rs` | Code | The payload shapes, the chat transcript and the conversation list |
| `.skilled/skills/system-skilled-bots/app/src/cli/` | Code | Runs the bots verbs as child processes, the chat calls included |
| `.skilled/skills/system-skilled-bots/app/src/data.rs` | Code | The read worker and the chat worker with the job queues they drain |
| `.skilled/skills/system-skilled-bots/app/src/event.rs` | Code | The terminal events and the clock |
| `.skilled/skills/system-skilled-bots/app/src/terminal.rs` | Code | The terminal guard, the focus reports beside mouse capture, and the signal handling |
| `.skilled/skills/system-skilled-bots/app/src/screens/` | Code | The frame bands, the lists, the bot page and a run's page |
| `.skilled/skills/system-skilled-bots/app/src/components/` | Code | The header line, the status bar, the composer, the question screen and the panels |
| `.skilled/skills/system-skilled-bots/app/Cargo.toml` | Config | The crate manifest, the `bots-ui` binary and the MIT licence |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-ui.vitest.ts` | Test | The `ui` verb: the argv it passes, the three refusals and the exit code passthrough |
| `.skilled/skills/system-skilled-bots/backend/tests/ui-release.vitest.ts` | Test | The release manifest, each verify refusal, a verified download from a release folder and the typed yes of `bots ui --download` with its refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/payload-contract.vitest.ts` | Test | The chat transcript, conversation list and inbox with grants held to their frozen shapes and to the crate's samples |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/ui-download-verified-release.md` | Playbook | A typed yes installs a verified release binary, and a tampered binary is refused with nothing installed |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | Test | Every bound key drawn in its frame at both widths and the shell bands, with the header's listener flag |
| `.skilled/skills/system-skilled-bots/app/tests/panes.rs` | Test | The pane bodies, the bots list, the open bots and the frames they must match |
| `.skilled/skills/system-skilled-bots/app/tests/answer_flow.rs` | Test | The answer path from the fake CLI's argv log: the two scopes, the in-flight lock, the refusals and the quit |
| `.skilled/skills/system-skilled-bots/app/tests/chat.rs` | Test | The bot page's chat frames and the send's exit routing |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/quarantine-cause-line.md` | Playbook | A quarantine cause line takes priority over an earlier generic chat warning |
| `.skilled/skills/system-skilled-bots/app/tests/cli_client.rs` | Test | The reads and the answer against the fake CLI |
| `.skilled/skills/system-skilled-bots/app/tests/end_to_end.rs` | Test | The scripted loop from the fake CLI to a drawn frame, compared cell for cell with the design |
| `.skilled/skills/system-skilled-bots/app/tests/pty_smoke.rs` | Test | The built binary in a pseudo-terminal, approving one item and the keys that walk the open bots |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/health-page.md` | Playbook | `Alt+E` opens the health list, its calm line and the row a held bot gets |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/focus-aware-bell-and-seen.md` | Playbook | A run stays new while the screen's tmux pane has lost the focus, and the bell posts only while the pane is unfocused |
| `.skilled/skills/system-skilled-bots/app/tests/common/` | Fixture | The fixture folder, the call log and the frame loader the targets share |
| `.skilled/skills/system-skilled-bots/app/tests/fixtures/bots` | Fixture | The fake bots CLI every test runs instead of the real one |
| `.skilled/skills/system-skilled-bots/app/tests/fixtures/payloads/` | Fixture | The sample payloads the fake CLI prints |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/working-run-age-and-quiet-reason.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/unseen-run-mark.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/ui-own-window.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/theme-follow.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/tabs-and-navigation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/status-signals-and-bell.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/startup-welcome-and-last-bot.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/startup-chat-first.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/short-and-narrow-terminals.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/setup-font-row.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/selection-and-copy-paths.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/screen-refuses-without-binary.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/run-progress-elsewhere-and-stop.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/real-window-look.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/real-window-captures.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/phone-grid.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/notices-by-item.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/notice-row.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/no-motion.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/next-waiting-and-advance.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/mouse-click-targets.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/mouse-capture-and-wheel.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/more-below-marker.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/mono-and-ascii-sources.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/menu-answer-entries-and-initials.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/markdown-structure.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/markdown-and-code-rendering.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/link-cmd-click.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/link-bytes-per-row.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/inbox-pane-answers.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/help-and-command-menu.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/footer-row-action.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/failed-run-ask-draft.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/failed-reason-and-fresh-done.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/every-defined-bot.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/detail-view.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/crisp-panes.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/composer-held-and-sending.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/composer-editing-and-stash.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/claude-code-look.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/chat-stop-send.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/chat-send-progress.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/bots-column-attention-order.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/banner-and-overlay.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/activity-fold.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-markdown-links.md` | Playbook | Scenario that names this feature |

### Related

- [Status and inbox report](../../skilled-bot-status/references/feature-catalog/features.md#status-and-inbox-report) - the status and inbox verbs the header, the bots list and the question screen read
- [Needs-you items](../../skilled-bot-execution/references/feature-catalog/features--needs-you-and-vault.md#needs-you-items) - the items the screen shows as question cards
- [Needs-you answer](../../skilled-bot-execution/references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) - the answer the screen records
