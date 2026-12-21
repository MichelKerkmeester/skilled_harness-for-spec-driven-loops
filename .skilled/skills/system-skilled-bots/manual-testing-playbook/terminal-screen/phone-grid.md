---
title: "BOT-076 -- The phone sizes stack the panel, pin the card and bare the composer"
description: "This scenario proves that 46x36 stacks the bots panel above the bot page and leaves the page 16 text rows under its open-bot tab row, that the shown bot's open question is pinned as an inline card whose numbered replies arm on the first Enter, that 92x12 draws the panel beside an eight-row page with the composer as one bare row, and that on a short body a chat read failure is said at the status bar's right end."
version: 1.0.13.0
---

# BOT-076 -- The phone sizes stack the panel, pin the card and bare the composer

This document is the execution contract for `BOT-076`. It names the two phone sizes, the stacked panel, the pinned question card, the bare composer and the rows that carry a failed read, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world with two bots: a chat bot and an asking bot whose prompt carries the decision marker and two options. The block parks one needs-you item with the asking bot, sends `hello` to the chat bot so the shipped stub executor answers `stub done`, and opens the screen, which chooses the bot the last send went to and finds its transcript already holding both turns.

The operator resizes the window to 46 columns by 36 rows, the portrait shape a phone over SSH gives. At that width the bots panel stacks above the bot page under one rule across the body, and it lists both bots: `NEEDS YOU  1` open over the asking bot, `DONE  1` open over the chat bot, and each row on two lines, the bot's name and age and then its news under it. The page under it keeps 16 text rows, opens on the open-bot tab row, and keeps the newest turn above a framed composer. `Alt+N` then shows the asking bot's page with the cursor on its pinned question card, headed `? pb-ask asks · Choice`, whose replies are numbered `1. ship now`, `2. wait for review`, `3. Deny` and `4. Type an answer…`; the first `Enter` arms the reply and sends nothing. The operator then resizes to 92 columns by 12 rows, the landscape shape: the panel stands beside the page, the page holds eight text rows, and the composer is one bare row with no frame, with the newest turn still in view.

On the short body the operator drops the chat bot from a second shell and, with the composer at rest, presses `r`: the transcript read fails, and because the composer draws no frame the page has no notice row of its own, so the status bar says the failure at its right end. The operator leaves with `Ctrl+D` twice, reads the constants the turns measured and the JSON inbox the session left.

### Why This Matters

A phone over SSH shows about 46 columns by 36 rows in portrait and 92 by 12 in landscape, and a screen that laid the desktop out at those sizes would put the one row the operator needs behind the keyboard or off the pane. The stacked panel is the bargain portrait makes: below 60 columns the column cannot stand beside a page that still has to hold a conversation, so the panel takes 14 of the 32 body rows above it and the page keeps 16, enough for the tab row, the schedule line, both turns and a framed composer. The landscape body is the opposite bargain: eight text rows cannot spare the three a framed composer takes, so the composer drops its frame to one bare row, because a reply the reader can see is worth more than the count of the replies it cannot.

The pinned card is the third bargain. A question that waits is drawn once, on the page of the bot that asks it, between the conversation and the composer where the operator's cursor already stands, so reaching it costs one `Alt+N` and not a walk through rows. The status bar is the fourth: on a pane that short there is no notice row above the composer to carry a failure, so the failure moves to the status bar's right end.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the two phone sizes draw the frames the constants promise: the stacked panel over a 16-row page at 46x36, the pinned question card with its numbered replies, the panel beside an eight-row page with the composer as one bare row at 92x12, and a chat read failure said on the status bar on a short body.
- Real user request: `Show me my screen the way a phone sees it: the stacked panel and the pinned question card in portrait, the bare composer in landscape, and where a failed read is said.`
- Prompt: `Show me my screen the way a phone sees it: the stacked panel and the pinned question card in portrait, the bare composer in landscape, and where a failed read is said.`
- Expected execution process: build the release binary, park one needs-you item and send `hello` in the throwaway world, open the screen, resize to 46x36 and read the stacked panel and the page, press `Alt+N` and read the pinned card and its arming, resize to 92x12 and read the eight-row page and the bare composer, drop the chat bot and press `r` to fail the read, then leave with `Ctrl+D` twice and read the constants and the JSON inbox.
- Expected signals: at 46x36 the panel's title `Bots 2`, its `NEEDS YOU  1` heading over the asking bot's two lines and its `DONE  1` heading over the shown bot's two lines, above a rule across the body, with the page keeping 16 text rows under the open-bot tab row; the schedule line `Schedule   On demand` with no keys at its right, then `❯ hello` and `● stub done` above the top edge of the composer's frame; the card head `? pb-ask asks · Choice`, the question wrapped, the numbered replies `1. ship now`, `2. wait for review`, `3. Deny`, `4. Type an answer…` and the card's own status line, with `Esc` taking the arming back; at 92x12 a page of eight text rows with the composer as one bare row and `● stub done` in view; `✗ pb-chat is not a bot in this repository.` at the status bar's right end after the failed read; the constants printed with their lines; the item still open in the JSON.
- Desired user-visible outcome: the operator sees a phone-sized frame keep the panel, the question that waits on them and the newest reply exactly where a phone can reach, and sees a failed read say itself where the short body still has room.
- Pass/fail: PASS if the stacked panel, the pinned card, the eight-row landscape page and the status-row line draw as named, the newest turn stays above the composer at both sizes, and the constants match the frames. FAIL if a size draws another size's frame, a reply or a question is cut where the turn says it is whole, the card draws without its numbered replies or sends on the first `Enter`, the failed read leaves no line, or the constants disagree with the turns.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me my screen the way a phone sees it: the stacked panel and the pinned question card in portrait, the bare composer in landscape, and where a failed read is said.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor. The two sends of step 1 are CLI sends, so the guard covers them both.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model: the asking bot's prompt carries the `STUB:decide=` marker and two `STUB:option=` lines, and the chat bot answers `stub done`.

> **Two shells.** Turns 1 to 5 run in one `pui` session and turns 6 and 7 read from the shell. Turn 5 drops the chat bot from a second shell while the screen stays open: step 1 echoes the world path, and the second shell sets `W` to it before running the drop line printed in turn 5.

> **The sizes are exact.** Turn 1 resizes the window to 46 columns by 36 rows and turn 4 to 92 columns by 12 rows. A window one column or one row away draws the neighbouring frame, because each breakpoint sits on a constant: `RULED_SIDEBAR_FROM` decides the stack and `COMPOSER_FRAMED_ROWS` the composer's frame. Over SSH a phone's portrait window gives the first size directly.

### Commands

Run from the repository root in a POSIX shell. One block, seven turns: the block builds the binary once, parks the item and sends the line, opens the screen, and reads the constants and the JSON inbox once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot and one asking bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/checkout/bots/pb-ask" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
pbots enable pb-ask >/dev/null 2>&1; echo "exit=$?"
# Park one item with the asking bot, then send hello to the chat bot, so the screen opens on the
# chat bot with the item waiting and the transcript already holding both turns.
pbots chat pb-ask --message "Ask a question."; echo "exit=$?"
pbots chat pb-chat --message "hello"; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 3. Turn 6: read the constants the turns measured.
rg -n 'RULED_SIDEBAR_FROM|RULED_SIDEBAR_MIN|RULED_SIDEBAR_MAX|STACKED_PANEL_MIN|STACKED_PAGE_MIN|STACKED_PANEL_FLOOR|COMPOSER_FRAMED_ROWS' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs"; echo "exit=$?"
rg -n 'fn transcript_lines' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs"; echo "exit=$?"
# 4. Turn 7: read what the session left in the throwaway state root.
pbots inbox --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- 46 columns by 36 rows stack the panel above the page

- Action: resize the terminal window to 46 columns by 36 rows, press `Tab`, and wait for the status read to land.
- Expected: the bots panel takes the top of the body under one rule across its whole width, and the page stands under that rule with 16 text rows of its own. The body holds 32 rows at this size, the panel takes 14 of them plus its own title row, and the page's two rules take the last two.
- Expected: the panel's title reads `Bots 2` on the panel's own first row, and its groups follow in capitals with two spaces before the count: `NEEDS YOU  1` open over the asking bot, a blank row, then `DONE  1` open over the chat bot, because a quiet group that holds the shown bot always draws open. Each bot takes two lines, its name and age, then its news under it, so the shown bot keeps its second line like every other row.
- Expected: no bots column stands beside the page, because 46 columns are under the 60 `RULED_SIDEBAR_FROM` names, and the status bar holds the page's keys alone at its left.

### Turn 2 -- the bot page keeps the newest turn above the framed composer

- Action: press `Tab` and wait for the page to count two messages on the open-bot tab row.
- Expected: the page's first row is the open-bot tab row and not a caption: ` ✓ pb-chat × ` for the shown bot, drawn in reverse video, and ` ? pb-ask × ` beside it, each tab carrying only its state glyph, its shown name and a `×` close mark.
- Expected: the schedule line reads `Schedule   On demand` with no keys at its right, because a bot that runs only when asked has no next fire to edit or pause. The conversation's own turns `❯ hello` and `● stub done` follow, each with one muted facts line under it, standing at the bottom of the transcript directly above the top edge of the composer's frame, because the screen seats a short transcript's newest turn on the composer at every size.
- Expected: the composer draws its two grey rules, and its row reads `❯ Enter to type` at rest. The top rule closes on the shown bot's name in capitals, `PB-CHAT`, at its far end, after the hidden-row counts a long draft adds, and no folded ask row stands above it because this bot asks nothing.

### Turn 3 -- Alt+N pins the asking bot's card and the first Enter only arms

- Action: press `Alt+N`, then read the card at the foot of the conversation.
- Expected: the page switches to `pb-ask`, whose tab now draws in reverse video, its panel row stands on one line and its bot page holds the pinned card above the composer with the question filtered out of the timeline above it.
- Expected: the card's head reads `? pb-ask asks · Choice` with the item's expiry at the right of the row, the question `Ship the release notes now or wait for review?` wraps under it at this width, and the replies follow numbered: `1. ship now`, `2. wait for review`, `3. Deny` and `4. Type an answer…`, the reply under the cursor drawn bold.
- Expected: the card's own status line reads `1-4 picks a reply` and nothing is armed yet, because the card lists four rows.
- Action: press `Enter`.
- Expected: the card's status line reads `armed: ship now · Enter sends it · Esc takes it back` and no answer is sent, so the item is still open.
- Action: press `Esc`.
- Expected: the arming is taken back, the status line reads `1-4 picks a reply` again and the item is still open.

### Turn 4 -- 92 columns by 12 rows draw eight text rows and the bare composer

- Action: press `Tab`, then resize the terminal window to 92 columns by 12 rows.
- Expected: the bots panel stands beside the page rather than over it, because 92 columns are over the 60 `RULED_SIDEBAR_FROM` names, and it takes 27 columns: three tenths of the terminal's width clamped to the 25-to-40 range.
- Expected: 12 rows are under the 24 `TITLE_ROW_FROM_ROWS` names, so no pane takes a title row of its own and the page holds eight text rows under the rule beneath the header line: the tab row, the turns, and the composer as its last row.
- Expected: the composer is one bare row with no frame around it, because eight text rows are under the nine `COMPOSER_FRAMED_ROWS` names, and the newest turn stays in view above it, because `transcript_lines` seats a transcript's newest turn on the composer at every size.

### Turn 5 -- a chat read failure on the short body is said on the status bar

- Action: in a second shell, set `W` to the world path step 1 printed and run `git -C "$W/checkout" rm -rq bots/pb-chat && git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -qm drop; echo "exit=$?"`. Back in the screen, press `Esc` if the composer is typing, because a typed `r` is text, then press `r`.
- Expected: the drop prints `exit=0`, and the transcript read fails, because the runtime refuses the conversation of a bot the checkout no longer defines.
- Expected: the status bar's right end reads `✗ pb-chat is not a bot in this repository.`, because on a short body the composer draws no frame, the page has no notice row of its own, and the status bar carries the failure instead.
- Expected: the transcript keeps the turns of the last successful read and draws `  Messages from the last successful read stay on screen.` under them, so `● stub done` stays in view above the bare composer row.
- Action: press `Esc`.
- Expected: at rest the bare composer row reads `❯ bot-unknown: pb-chat`, and the status bar names `↑↓ scroll` with no `Enter type`, because the read's refusal holds the composer and the main `Enter` row binds only while the composer is not held.

### Turn 6 -- the constants the turns measured

- Action: press `Ctrl+D`, read the status bar, then press `Ctrl+D` again inside its two second window, and run the block's step 3.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` at the status bar's right end and does not quit, because the draft is empty.
- Expected: the first `rg` prints the size claims: `RULED_SIDEBAR_FROM` 60 at line 34, `RULED_SIDEBAR_MIN` 25 at 37, `RULED_SIDEBAR_MAX` 40 at 41, `STACKED_PANEL_MIN` 8 at 45, `STACKED_PAGE_MIN` 9 at 49, `STACKED_PANEL_FLOOR` 3 at 53 and `COMPOSER_FRAMED_ROWS` 9 at 103, all in `src/style/metrics.rs`.
- Expected: the second `rg` prints `fn transcript_lines` in `src/screens/bot_page.rs` at line 524, the one rule that seats the newest turn on the composer.

### Turn 7 -- the item the session parked is still open

- Action: run the block's step 4.
- Expected: the JSON holds one item whose `state` reads `open`, with the question and both options, because the session armed a reply and took the arming back without answering.

### Expected

- At 46x36 the bots panel stacks above the page under one rule across the body, and the page keeps 16 text rows under it; the panel's title reads `Bots 2` and its heading `NEEDS YOU  1` stands open over the asking bot's two lines.
- The shown bot stands on its two lines in both panel layouts, its name and age and then its news under it, and a page expanded over the stacked panel keeps those same two lines in the strip.
- At 46x36 the page's first row is the open-bot tab row ` ✓ pb-chat × ` with ` ? pb-ask × ` beside it, and the page keeps `❯ hello` and `● stub done` above the top edge of the composer's frame.
- `Alt+N` shows the asking bot's page with the pinned card headed `? pb-ask asks · Choice`, the question wrapped and the replies `1. ship now`, `2. wait for review`, `3. Deny` and `4. Type an answer…`; the first `Enter` arms `ship now` and sends nothing, and `Esc` takes the arming back.
- At 92x12 the panel stands beside the page in 27 columns and the page holds eight text rows with the composer as one bare row and no frame, and `● stub done` stays in view.
- The failed read draws `✗ pb-chat is not a bot in this repository.` at the status bar's right end, the stale note `  Messages from the last successful read stay on screen.` under the turns, and at rest `❯ bot-unknown: pb-chat` in the bare composer with no `Enter type` on the status bar.
- The constants print: `RULED_SIDEBAR_FROM` 60, `RULED_SIDEBAR_MIN` 25, `RULED_SIDEBAR_MAX` 40, `STACKED_PANEL_MIN` 8, `STACKED_PAGE_MIN` 9, `STACKED_PANEL_FLOOR` 3 and `COMPOSER_FRAMED_ROWS` 9, then `fn transcript_lines` in `src/screens/bot_page.rs`.
- The JSON inbox holds the one item open with its question and both options.

### Evidence

Copy the frame at six decisive moments: the stacked panel and the page at 46x36 with the panel's title and its two groups; the bot page at 46x36 with its open-bot tab row and the two turns above the composer's frame; the pinned card at 46x36 with its head and its four numbered replies; the same card armed after the first `Enter`, with its `armed: ship now · Enter sends it · Esc takes it back` status line; the eight-row page at 92x12 with the bare composer and the panel beside it; and the frame after the failed read with the status bar's failure and the stale note. Keep the build's `exit=0`, the park's `exit=5`, the send's `exit=0`, both `rg` exits and the JSON inbox read.

### Pass / Fail

- **Pass**: the stacked panel, the pinned card, the eight-row landscape page and the status bar draw as named, the newest turn stays above the composer at both sizes, the first `Enter` only arms, the failed read says itself on the status bar and holds the composer at rest, and the constants match the frames the turns read.
- **Fail**: a size draws another size's frame, a question or a reply is cut where the turn says it is whole, the card draws without its numbered replies or sends on the first `Enter`, a composer's frame survives at 92x12, the failed read leaves no line or draws a notice row the short body cannot hold, or the constants disagree with the turns.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate list in the phase 003 spec before running any turn.
2. The screen opens on the no-bot welcome: the first status read failed. Run `pbots status --json` and read its exit before resizing.
3. The park exits other than 5: the decision marker was not read. Read the bot's prompt in `$W/checkout/bots/pb-ask/BOT.md` and confirm the `STUB:decide=` and both `STUB:option=` lines are there.
4. The panel never stacks after the resize: the window did not take the resize, because nothing is drawn until a resize arrives. Resize again and read the size the terminal reports; inside tmux run `tmux resize-window -t <window> -x 46 -y 36`.
5. The panel draws a column beside the page at 46 columns: the width hangs between the two layouts on a breakpoint. Confirm the resize landed on 46 and not 60, where `RULED_SIDEBAR_FROM` gives the column back.
6. The card draws no numbered replies: the item's options did not reach the card. Run `pbots inbox --json` and read the `options` the item carries.
7. The first `Enter` answers instead of arming: the card was opened with its reply already armed. `Esc` takes it back, and the next `Enter` only arms again.
8. The failed read never draws: the drop was not committed, so the checkout still defines the bot. Run `git -C "$W/checkout" log --oneline -1` and confirm the `drop` commit.
9. The composer keeps `Message pb-chat` at rest after the failed read: the read's refusal was not one the composer holds. Read `HELD_REASONS` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs` and confirm `bot-unknown` is among them.
10. The reply never landed and the transcript holds one turn: the stub executor did not run. Confirm the fixture folder is on `PATH` as the world block sets it.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/phone-grid.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs` | `RULED_SIDEBAR_FROM` 60 at 34, `RULED_SIDEBAR_MIN` 25 at 37, `RULED_SIDEBAR_MAX` 40 at 41, `STACKED_PANEL_MIN` 8 at 45, `STACKED_PAGE_MIN` 9 at 49, `STACKED_PANEL_FLOOR` 3 at 53 and `COMPOSER_FRAMED_ROWS` 9 at 103 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs` | `body_rows` at 483, the stack decision `stacked_panel_rows` at 510 and the column width at 554 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | `transcript_lines` at 524, which seats a short transcript's newest turn on the composer at every size, the tab row `strip_line` at 1019 and the page assembly `chat_pane` at 1040 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs` | `strip_lines` at 249, the shown bot's lines while the page is expanded over the panel, and the panel's `title` at 295 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs` | `draw_stacked_panel` at 423, which draws the panel and the rule under it, and `draw_sidebar` at 390 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | `panel_name_line` at 461, one bot's first panel line with its age, and `panel_news_line` at 498 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs` | `kind_word` at 31 and `card_line` at 64, the card's head, question and numbered replies |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs` | `replies` at 360, the numbered reply rows, and `card_status` at 726, the card's own status line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | `chat_composer_framed` at 123 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | `chat_hint`, the rest and typing words of the composer's row, and `frame_edge`, the rule that carries the hidden-row counts and the shown bot's name at its far end |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | `line` at 188, the open-bot tab row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/status.rs` | `read_failure_text` at 135 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs` | `open_card`, the `Alt+N` step that shows a waiting question's bot on its page and puts the cursor on its card |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs` | The card's own key rows, `Enter` arming and `Esc` taking it back |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` | The short body's bare composer and the stacked panel's page |

The phone sizes and the rows a phone's keyboard leaves are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/009-visual-redesign/design/visual-spec.md:279] and [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/009-visual-redesign/design/visual-spec.md:282]. The two sizes and the redraw across them are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/009-visual-redesign/spec.md:139]. The frames the sizes draw are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/README.md:383] and [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/README.md:384].

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-076
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/phone-grid.md`
