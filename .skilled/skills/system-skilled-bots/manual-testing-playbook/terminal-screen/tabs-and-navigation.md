---
title: "BOT-064 -- Every open-bot tab key reaches its tab and a question opens on the bot's page"
description: "This scenario proves that `Tab` gives the keys to the bots panel and back, that `Alt+J` previews the next bot and `Tab` opens its tab, that `Ctrl+Left` and `Ctrl+Right` switch the open-bot tabs and wrap at both ends, that `Alt+N` opens the waiting question on its bot's page and card, that `Esc` closes the question, that `r` refreshes and `Ctrl+L` repaints, that a composer draft survives a tab switch, and that `Ctrl+W` closes the active open-bot tab."
version: 1.0.12.2
---

# BOT-064 -- Every open-bot tab key reaches its tab and a question opens on the bot's page

This document is the execution contract for `BOT-064`. It names the keys, the drawn rows and the navigation state it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world with a chat bot and a second bot whose run parks one open item, then opens the screen at 60 columns by 30 rows. The screen opens on the bot page of `pb-ask` with its waiting question open over the page. `Esc` closes the question and a second `Esc` leaves typing. `Tab` gives the keys to the bots panel. `Alt+J` shows the next bot, `pb-chat`, as a preview, and `Tab` gives its page the keys and opens its tab beside `pb-ask`'s. `Ctrl+Right` and `Ctrl+Left` switch the two open-bot tabs and wrap at both ends. `Alt+N` opens the waiting question again, which at 60 columns fills the screen. `Esc` closes it and leaves the card pinned at the bottom of the page. A draft typed in the composer survives a tab switch and comes back with its tab. `r` reads the bots and page again, `Ctrl+L` repaints the same frame, and `Ctrl+W` closes the active tab until no tab is left and the page, read at 80 columns, asks for a bot. The inbox read at the end proves the walk answered nothing.

### Why This Matters

The open-bot tab row is the screen's map, so a tab key that lands on another bot's page, or a close key that leaves the frame on the wrong bot, strands the operator away from the conversation they meant to see. The tab row names one tab per open bot in opening order and carries no counts, so a waiting question is read on the header line, the bots panel's heading and the question itself, never as a missing count on a tab. `Ctrl+Left` and `Ctrl+Right` reach every open tab and wrap at both ends, and `Alt+N` brings the waiting question's bot and card into view from wherever the keys stand.

---

## 2. SCENARIO CONTRACT

- Objective: Prove `Tab` focus, `Alt+J` previewing the next bot and `Tab` opening its tab, the wrapping `Ctrl+Left` and `Ctrl+Right` pair, `Alt+N` opening the waiting question on its bot's page, the question's `Esc` close, `r` refresh, `Ctrl+L` repaint, the draft that survives a tab switch, and `Ctrl+W` closing the active tab.
- Real user request: `Show me that every tab key reaches its bot's tab, that the waiting question opens on the bot's page, and that the row returns to the bot I was on.`
- Prompt: `Show me that every tab key reaches its bot's tab, that the waiting question opens on the bot's page, and that the row returns to the bot I was on.`
- Expected execution process: build the binary, park one item with the stub executor, open the screen at 60x30, do the turns in it, widen it to 80 columns for the last tab, leave with `Ctrl+D` twice, run the focused header test with the throwaway state root, and read the inbox as JSON.
- Expected signals: the park prints `pb-ask › needs you: Ship the release notes now or wait for review? (item <item id>)` with `exit=5`. The screen opens with the question `QUESTION  1 of 1` over the page. The open-bot tab row draws the shown tab as `? pb-ask ×` in reverse video, and a tab that is not shown as its name and close mark alone. `Tab` gives the keys to the bots panel whose heading reads `NEEDS YOU  1` and whose shown row reads `? pb-ask`. `Alt+J` shows `pb-chat`'s page as a preview and `Tab` opens its tab. `Ctrl+Right` from `pb-chat` wraps to `pb-ask`'s tab and `Ctrl+Left` wraps back. `Alt+N` shows the question with `Ship the release notes now or wait for review?`, `1  ship now`, `2  wait for review`, `3  Deny` and `4  Type an answer`, and the status bar leads with `Esc Close` and names no `Enter arm` while nothing is chosen. After `Esc` the card stays pinned at rest on the page with its two options and no `Deny` line. The composer draft `Answer after the review` returns with the `pb-ask` tab after switching away and back. `r` resets the header line's right end to `Updated 0s ago`. `Ctrl+L` redraws the same frame. `Ctrl+W` closes the active tab, and closing the last tab leaves an empty tab row and, once the terminal is 80 columns wide, a page reading `No bot chosen.`. `the_label_reads_the_pages_own_read` passes with exit 0. The inbox read holds one open item with a null answer.
- Desired user-visible outcome: the operator walks the open-bot tabs with the focus, switch and close keys, opens the waiting question on its bot's page, answers nothing by accident on the way, and comes back to the draft they left.
- Pass/fail: PASS if every turn draws what it names below and the final inbox read holds the item open with no answer. FAIL if a tab key lands on the wrong bot, the switch refuses to wrap, `Alt+N` opens the wrong page or card, `Esc` answers an item, the draft is lost across a tab switch, `Ctrl+W` leaves a closed tab, or the item reads answered.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me that every tab key reaches its bot's tab, that the waiting question opens on the bot's page, and that the row returns to the bot I was on.`

> **A real terminal.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **One stub executor.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. `STUB:decide=` makes it print the decision marker, and each `STUB:option=` adds one choice, so the parked item is the same every run.

> **The size matters.** Resize the terminal to 60 columns by 30 rows before the first turn, so the bots panel stands beside the page and the composer keeps its framed row. Below 80 columns an open question fills the screen. The page beside the panel is 32 columns wide at this size, too narrow for the words of an empty page, so Turn 9 widens the terminal to 80 columns.

> **Keys from tmux.** A runner driving the screen through tmux sends `Alt+N` as `send-keys M-n`, `Alt+J` as `M-j`, and `Ctrl+Left` and `Ctrl+Right` as the terminal's own control-arrow bytes.

### Commands

Run from the repository root in a POSIX shell. One block: the block builds the binary once, parks the item, opens the screen, and reads the inbox once the screen has exited. The park line prints `pb-ask › needs you: Ship the release notes now or wait for review? (item <item id>)` with `exit=5`. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
# 2. Add the bot that asks, then park one open item.
mkdir -p "$W/checkout/bots/pb-ask"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "asking bot"
pbots enable pb-ask >/dev/null 2>&1; echo "exit=$?"
pbots chat pb-ask --message "Ask a question."; echo "exit=$?"
# 3. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui; echo "screen exit=$?"
# 4. Read the inbox to confirm the walk answered nothing.
pbots inbox --json | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o=JSON.parse(s);for(const i of o.items)console.log([i.id,i.state,JSON.stringify(i.answer)].join(" | "))})'; echo "exit=$?"
SKILLED_BOTS_STATE_ROOT="$W/state" cargo test --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml" the_label_reads_the_pages_own_read
echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the question opens by itself and Esc closes it

- Action: wait for the first reads, read the screen, press `Esc`, read the page, then press `Esc` again.
- Expected: once the questions are read, the waiting question fills the screen under the header line: the rule `QUESTION  1 of 1`, `pb-ask asks` with the deadline, `Ship the release notes now or wait for review?` and the answers `1  ship now`, `2  wait for review`, `3  Deny` and `4  Type an answer`. The status bar leads with `Esc Close` and names no `Enter arm`, because nothing is chosen.
- Expected: the first `Esc` closes the question. The open-bot tab row draws the single `? pb-ask ×` tab with the shown tab in reverse video, the card stays pinned on the page, the composer's one row reads `❯   Message pb-ask` and the status bar names `Esc Leave`. The closed question does not open again by itself.
- Expected: after the second `Esc` the composer row reads `❯ Enter to type`, because a composer at rest names what `Enter` does.

### Turn 2 -- Tab gives the keys to the bots panel

- Action: press `Tab` and read the bots panel and the status bar.
- Expected: the bots panel holds the keys: its heading reads `NEEDS YOU  1`, its shown bot takes two rows, the name row reading `? pb-ask` and the row under it the age of the question with the sentence it asks, and the shown bot's two rows stand on the selection band. The status bar reads `BOTS`, `Enter Open`, `Up/Down Move`, `Alt+N Next` and `? Help`. The panel is 25 columns wide, so the sentence is cut with `…`. The open-bot tab row still draws the single `? pb-ask ×` tab with no count.

### Turn 3 -- Alt+J previews the next bot and Tab opens its tab

- Action: press `Alt+J`, read the page and the open-bot tab row, then press `Tab` and read them again.
- Expected: after `Alt+J` the page shows `pb-chat`, the next bot in the panel's order, as a preview while the panel keeps the keys, and the tab row holds one tab, now `pb-ask ×` with no mark and no reverse video, because its bot is not the shown one.
- Expected: `Tab` gives the page the keys, and the tab row draws two tabs in opening order: `pb-ask ×`, then `pb-chat ×` in reverse video. Neither carries a mark, because only the shown bot's tab may and `pb-chat` has never run. Once the chat read lands, the page's welcome reads `pb-chat · 2 bots ready` with `No run yet` under it.

### Turn 4 -- Ctrl+Right and Ctrl+Left switch tabs and wrap

- Action: press `Ctrl+Right`, read the tab row and page, then press `Ctrl+Left`.
- Expected: `Ctrl+Right` from the last tab wraps to the first: the `pb-ask` tab draws as `? pb-ask ×` in reverse video and its page shows `pb-ask` with the card pinned and no question opened over it. `Ctrl+Left` wraps back to the `pb-chat` tab, whose tab draws in reverse video and whose page shows `pb-chat` again. The open-bot tab row keeps both tabs whole and carries no counts.

### Turn 5 -- Alt+N opens the waiting question again

- Action: press `Alt+N` and read the screen.
- Expected: `Alt+N` shows the question of `pb-ask` over the whole screen: `QUESTION  1 of 1`, `pb-ask asks`, the question, then `1  ship now`, `2  wait for review`, `3  Deny` and `4  Type an answer`. The status bar reads `REVIEW` with `Esc Close` first. No `y approve once` draws, because the item offers options, and nothing is sent.

### Turn 6 -- Esc closes the question and leaves the card pinned

- Action: press `Esc` and read the card and the status bar.
- Expected: the question closes and its card stays pinned at the bottom of `pb-ask`'s conversation above the composer in its read-only form: `? pb-ask asks…` with the deadline at the right end, because `· Choice` does not fit a page 32 columns wide, the question on one line cut with `…` and one line per option, `1  ship now` and `2  wait for review`. The card at rest draws no `Deny` and no `Type an answer` line. The open-bot tab row draws both tabs with the `pb-ask` tab in reverse video, and the status bar no longer names the answer keys.

### Turn 7 -- a composer draft survives a tab switch

- Action: press `Enter` to start typing, type `Answer after the review`, press `Ctrl+Right`, read the composer, then press `Ctrl+Left` and read the composer again.
- Expected: on `pb-ask`, typing draws the draft on the composer row as `❯ Answer after the review`. `Ctrl+Right` switches to `pb-chat`'s tab and page, whose composer is empty and at rest. `Ctrl+Left` returns to `pb-ask`'s tab, where the composer still holds `❯ Answer after the review` and the screen is still typing with `Esc Leave` on the status bar.

### Turn 8 -- r refreshes and Ctrl+L repaints

- Action: press `Esc` to leave typing, press `r`, read the header line, then press `Ctrl+L` and read the frame.
- Expected: `r` asks for the reads again, and once they land the header line's right end reads `Updated 0s ago`. `Ctrl+L` clears and redraws the same frame: the same two open-bot tabs, the same `pb-ask` page with its pinned card, and the same status bar, with nothing lost and no key needed twice.

### Turn 9 -- Ctrl+W closes the active tab

- Action: press `Ctrl+W`, read the tab row and page, press `Ctrl+W` again, widen the terminal to 80 columns by 30 rows and read them again.
- Expected: the first `Ctrl+W` closes the active `pb-ask` tab and hands the page to its neighbour `pb-chat`, so the tab row draws only the `pb-chat` tab in reverse video and the page shows `pb-chat`. The second `Ctrl+W` closes the last tab and the tab row holds no tabs. At 60 columns the page holds the one line `? help`. At 80 columns it reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it. Nothing reopens by itself.

### Turn 10 -- Ctrl+D twice leaves the screen

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window.
- Expected: the first press draws `Second Ctrl+D quits` at the right end of the status bar and does not leave. The second closes the screen with `screen exit=0`.

### Expected

- The park line names the item with `exit=5` before the screen opens.
- The screen opens with the waiting question over the page, and `Esc` closes it.
- `Tab` gives the keys to the bots panel, whose heading reads `NEEDS YOU  1` and whose shown bot's name row reads `? pb-ask`.
- `Alt+J` previews `pb-chat` and `Tab` opens its tab beside `pb-ask`'s.
- `Ctrl+Left` and `Ctrl+Right` switch the open-bot tabs and wrap at both ends.
- `Alt+N` shows the question with the two options numbered first, then `Deny`, then `Type an answer`, with no `Enter arm` while nothing is chosen.
- `Esc` closes the question and leaves the card pinned, the tab row still drawing both tabs with `pb-ask` in reverse video.
- The composer draft `Answer after the review` returns with the `pb-ask` tab after switching away and back.
- `r` resets the header line's right end to `Updated 0s ago`. `Ctrl+L` repaints the same frame.
- `Ctrl+W` closes the active tab and hands the page to its neighbour. Closing the last tab leaves an empty tab row and, at 80 columns, `No bot chosen.`.
- The focused header test prints `test components::header::tests::the_label_reads_the_pages_own_read ... ok`, one passed test and `exit=0`.
- The final inbox read prints one row with `state` reading `open` and `answer` reading `null`, with `exit=0`.

### Evidence

Copy the frame at each decisive moment: the question and the page after each `Esc` in Turn 1, the bots panel with its heading and shown row after Turn 2, the two-tab row after Turn 3, the switched tab row after each press in Turn 4, the question after Turn 5, the pinned card after Turn 6, the composer with its returned draft after Turn 7 and the empty tab row and `No bot chosen.` page after Turn 9. Keep the park line with its `exit=5`, both enable lines with their exits, the header test's exit, and the whole inbox read with its `open` and `null` row and its `exit=0`. Every quoted line is checked in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` and the other files the anchors table names.

### Pass / Fail

- **Pass**: every turn draws the tab row, panel heading, question, status bar labels and draft named above, the header test passes, and the inbox read holds the item open with a null answer.
- **Fail**: a tab key lands elsewhere, the switch does not wrap, `Alt+N` opens another bot's question, `Esc` answers an item, the draft is lost across a tab switch, `Ctrl+W` leaves a closed tab, the repaint loses the frame, the read label test fails, or the item reads answered.
- **Skip**: only when there is no interactive terminal to run the live screen, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/runtime/bots-tui/` before running any turn.
2. The park line never prints or the chat exits 0: the stub executor is not on PATH, so no decision marker reached the runner. Read the `penv` PATH line and check the stub folder holds the `codex` stand-in.
3. The question does not open: the inbox read has not landed. Wait one poll or press `r` and read again.
4. A tab key does nothing: the terminal swallowed `Alt` or did not send the control-arrow sequence. Send the key from tmux as `M-n`, `M-j`, or the terminal's own control-arrow bytes.
5. The draft is empty after a tab switch: the tab switch cleared the composer. Read `capture_page` and `restore_page` in `src/state/tabs.rs` and confirm the draft and mode move with their tab.
6. `Ctrl+W` closes nothing: the composer still holds typing, where `Ctrl+W` deletes a word. Leave typing with `Esc` and press it again.
7. The last tab leaves `? help` in place of `No bot chosen.`: the terminal is still narrower than 80 columns. If a bot stands there, the page reopened a bot by itself. Read `tabs_close_last_leaves_the_choose_a_bot_page` in `tests/panes/tabs.rs` and the `tabs.opened` guard in `chat_first_choice`.
8. `Ctrl+L` leaves the frame broken until the next key: the repaint cleared the buffer but the next draw never came. Read the redraw effect in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` and compare the drawn frame with the reducer's effect.
9. The final inbox read prints an answer: a key on the walk sent one. Read the question's answer keys in `src/keys/overlay.rs` and find the turn that answered, then rerun the block in a fresh world.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/tabs-and-navigation.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The `Tab`, `Alt+N`, `Alt+J/K`, `Ctrl+Left/Right` and `Ctrl+W` rows and their conditions |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs` | The open-tab order, the wrap at either end and the per-tab pages that keep a draft |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/tabs.rs` | Opening, focusing, stepping across and closing the open-bot tabs |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | One tab per open bot with its shown name and `×` close mark, the shown tab in reverse video with its state glyph and the overflow window |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs` | The header line and its read age at the right end |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs` | The pinned question card, the open question over the page and the card's read-only form |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | The status bar's labels, in their order, kept by priority and drawn whole |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The hints `Enter to type` and `Message <bot>` and the drawn draft rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/status_line.rs` | The status bar's right end: the exit hint, a toast, a failure line and a finished run |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs` | The card prompt's content and numbered replies |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs` | The open-bot tab tests: opening, switching, overflow, click and closing the last tab |

The wrap at either end is [SOURCE: .skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md:32]. The start-up state is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs] (`start_state`), the typing choice at start-up is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs] (`chat_first_choice`), and the exit hint is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs] (`EXIT_HINT_MS`).

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-064
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/tabs-and-navigation.md`
