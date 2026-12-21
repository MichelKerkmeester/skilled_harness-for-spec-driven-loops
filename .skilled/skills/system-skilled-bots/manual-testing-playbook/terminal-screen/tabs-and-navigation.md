---
title: "BOT-064 -- Every open-bot tab key reaches its tab and a question opens on the bot's page"
description: "This scenario proves that `Tab` gives the keys to the bots panel and back, that `Alt+J` opens the next bot's tab, that `Ctrl+Left` and `Ctrl+Right` switch the open-bot tabs and wrap at both ends, that `Alt+N` opens the waiting question on its bot's page and card, that `Esc` closes the prompt, that `r` refreshes and `Ctrl+L` repaints, that a composer draft survives a tab switch, and that `Ctrl+W` closes the active open-bot tab."
version: 1.0.12.0
---

# BOT-064 -- Every open-bot tab key reaches its tab and a question opens on the bot's page

This document is the execution contract for `BOT-064`. It names the keys, the drawn rows and the navigation state it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world with a chat bot and a second bot whose run parks one open item, then opens the screen at 60 columns by 30 rows. The screen opens on the bot page of `pb-ask` with the composer typing and the open-bot tab row holding one `pb-ask` tab. `Esc` leaves typing. `Tab` gives the keys to the bots panel. `Alt+J` shows the next bot, `pb-chat`, and opens its tab beside `pb-ask`'s. `Ctrl+Right` and `Ctrl+Left` switch the two open-bot tabs and wrap at both ends. `Alt+N` opens the waiting item on `pb-ask`'s page as the question card's prompt. `Esc` closes the prompt and leaves the card pinned at the bottom of the page. A draft typed in the composer survives a tab switch and comes back with its tab. `r` reads the bots and page again, `Ctrl+L` repaints the same frame, and `Ctrl+W` closes the active tab until no tab is left and the page asks for a bot. The inbox read at the end proves the walk answered nothing.

### Why This Matters

The open-bot tab row is the screen's map, so a tab key that lands on another bot's page, or a close key that leaves the frame on the wrong bot, strands the operator away from the conversation they meant to see. The tab row names one tab per open bot in opening order and carries no counts, so a waiting question is read on the bots panel's heading and on the question card, never as a missing count on a tab. `Ctrl+Left` and `Ctrl+Right` reach every open tab and wrap at both ends, and `Alt+N` brings the waiting question's bot and card into view from wherever the keys stand.

---

## 2. SCENARIO CONTRACT

- Objective: Prove `Tab` focus, `Alt+J` opening the next bot's tab, the wrapping `Ctrl+Left` and `Ctrl+Right` pair, `Alt+N` opening the waiting question on its bot's page, the prompt's `Esc` close, `r` refresh, `Ctrl+L` repaint, the draft that survives a tab switch, and `Ctrl+W` closing the active tab.
- Real user request: `Show me that every tab key reaches its bot's tab, that the waiting question opens on the bot's page, and that the row returns to the bot I was on.`
- Prompt: `Show me that every tab key reaches its bot's tab, that the waiting question opens on the bot's page, and that the row returns to the bot I was on.`
- Expected execution process: build the binary, park one item with the stub executor, open the screen at 60x30, do the turns in it, leave with `Ctrl+D` twice, run the focused header test with the throwaway state root, and read the inbox as JSON.
- Expected signals: the park prints `pb-ask › needs you: Ship the release notes now or wait for review? (item <item id>)` with `exit=5`. The open-bot tab row draws the `? pb-ask ×` tab with its state glyph, shown name and close mark, the shown tab in reverse video. `Tab` gives the keys to the bots panel whose heading reads `Needs you 1` and whose shown row reads `? pb-ask`. `Alt+J` opens a second tab for `pb-chat` and shows its page. `Ctrl+Right` from `pb-chat` wraps to `pb-ask`'s tab and `Ctrl+Left` wraps back. `Alt+N` shows `pb-ask`'s page and opens the question card `? pb-ask asks · Choice` with `Ship the release notes now or wait for review?`, `1. ship now`, `2. wait for review`, `3. Deny` and `4. Type an answer…`, and the status bar switches to the prompt's keys, `Enter arm` and `Esc close` among them. After `Esc` closes the prompt the card stays pinned at rest on the page. The composer draft `Answer after the review` returns with the `pb-ask` tab after switching away and back. `r` resets the header line's right end to `read 0s ago`. `Ctrl+L` redraws the same frame. `Ctrl+W` closes the active tab, and closing the last tab leaves the page reading `No bot chosen.` with an empty tab row. `the_label_reads_the_pages_own_read` passes with exit 0. The inbox read holds one open item with a null answer.
- Desired user-visible outcome: the operator walks the open-bot tabs with the focus, switch and close keys, opens the waiting question on its bot's page, answers nothing by accident on the way, and comes back to the draft they left.
- Pass/fail: PASS if every turn draws what it names below and the final inbox read holds the item open with no answer. FAIL if a tab key lands on the wrong bot, the switch refuses to wrap, `Alt+N` opens the wrong page or card, `Esc` answers an item, the draft is lost across a tab switch, `Ctrl+W` leaves a closed tab, or the item reads answered.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me that every tab key reaches its bot's tab, that the waiting question opens on the bot's page, and that the row returns to the bot I was on.`

> **A real terminal.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **One stub executor.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. `STUB:decide=` makes it print the decision marker, and each `STUB:option=` adds one choice, so the parked item is the same every run.

> **The size matters.** Resize the terminal to 60 columns by 30 rows before the first turn, so the bots panel stands beside the page, the open-bot tab row holds one whole tab, and the composer keeps its framed row.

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
pui
# 4. Read the inbox to confirm the walk answered nothing.
pbots inbox --json | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o=JSON.parse(s);for(const i of o.items)console.log([i.id,i.state,JSON.stringify(i.answer)].join(" | "))})'; echo "exit=$?"
SKILLED_BOTS_STATE_ROOT="$W/state" cargo test --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml" the_label_reads_the_pages_own_read
echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- Esc leaves typing and the open-bot tab row holds `pb-ask`

- Action: read the bot page the screen opens on, then press `Esc`.
- Expected: while typing, the composer's one row reads `❯   Message pb-ask`, the open-bot tab row draws the single `? pb-ask ×` tab with the shown tab in reverse video, and the status bar holds `Esc leave`; after `Esc` the composer row reads `❯ Enter to type`, because a composer at rest names what `Enter` does instead of drawing the draft.

### Turn 2 -- Tab gives the keys to the bots panel

- Action: press `Tab` and read the bots panel and the status bar.
- Expected: the bots panel holds the keys: its heading reads `Needs you 1`, its shown bot takes two rows, the name row reading `? pb-ask` with the bot's age at the right edge and the row under it drawing the waiting question, and the shown bot's two rows stand on the selection band. The status bar leads with `Enter open` and names the panel's keys, `Tab page` among them. The open-bot tab row still draws the single `? pb-ask ×` tab with no count.

### Turn 3 -- Alt+J shows the next bot and opens its tab

- Action: press `Alt+J` and read the page and the open-bot tab row.
- Expected: the page shows `pb-chat`, the next bot in the panel's order, and the open-bot tab row now draws two tabs in opening order: `? pb-ask ×` followed by `pb-chat`'s tab with its state glyph, name and `×` close mark, the `pb-chat` tab in reverse video. Once the chat read lands, the page's welcome names `pb-chat · 1 bot ready`.

### Turn 4 -- Ctrl+Right and Ctrl+Left switch tabs and wrap

- Action: press `Ctrl+Right`, read the tab row and page, then press `Ctrl+Left`.
- Expected: `Ctrl+Right` from the last tab wraps to the first: the `pb-ask` tab draws in reverse video and its page shows `pb-ask`. `Ctrl+Left` wraps back to the `pb-chat` tab, whose tab draws in reverse video and whose page shows `pb-chat` again. The open-bot tab row keeps both tabs whole and carries no counts.

### Turn 5 -- Alt+N opens the waiting question on its bot's page

- Action: press `Alt+N` and read the page, the card and the status bar.
- Expected: `Alt+N` shows `pb-ask`'s page, switching the reverse video to the `pb-ask` tab, and opens the waiting question's card as a prompt: the head reads `? pb-ask asks · Choice`, the question reads `Ship the release notes now or wait for review?`, and the numbered choices read `1. ship now`, `2. wait for review`, `3. Deny` and `4. Type an answer…`. The status bar names the prompt's keys, `Enter arm` and `Esc close` among them. No `y approve once` draws, because the item offers options, and nothing is sent.

### Turn 6 -- Esc closes the prompt and leaves the card pinned

- Action: press `Esc` and read the card and the status bar.
- Expected: the prompt closes and the question card stays pinned at the bottom of `pb-ask`'s conversation above the composer in its read-only form: `? pb-ask asks · Choice`, the question and its options. The open-bot tab row still draws both tabs with the `pb-ask` tab in reverse video, and the status bar no longer names the card's answer keys.

### Turn 7 -- a composer draft survives a tab switch

- Action: press `Enter` to start typing, type `Answer after the review`, press `Ctrl+Right`, read the composer, then press `Ctrl+Left` and read the composer again.
- Expected: on `pb-ask`, typing draws the draft on the composer row as `❯ Answer after the review`. `Ctrl+Right` switches to `pb-chat`'s tab and page, whose composer is empty and at rest. `Ctrl+Left` returns to `pb-ask`'s tab, where the composer still holds `❯ Answer after the review` and the screen is still typing with `Esc leave` on the status bar.

### Turn 8 -- r refreshes and Ctrl+L repaints

- Action: press `Esc` to leave typing, press `r`, read the header line, then press `Ctrl+L` and read the frame.
- Expected: `r` asks for the reads again, and once they land the header line's right end reads `read 0s ago`. `Ctrl+L` clears and redraws the same frame: the same two open-bot tabs, the same `pb-ask` page with its pinned card, and the same status bar, with nothing lost and no key needed twice.

### Turn 9 -- Ctrl+W closes the active tab

- Action: press `Ctrl+W`, read the tab row and page, then press `Ctrl+W` again and read them again.
- Expected: the first `Ctrl+W` closes the active `pb-ask` tab and hands the page to its neighbour `pb-chat`, so the tab row draws only the `pb-chat` tab in reverse video and the page shows `pb-chat`. The second `Ctrl+W` closes the last tab: the tab row holds no tabs and the page reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it; nothing reopens by itself.

### Turn 10 -- Ctrl+D twice leaves the screen

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window.
- Expected: the first press draws `Second Ctrl+D quits` at the right end of the status bar and does not leave; the second closes the screen with `screen exit=0`.

### Expected

- The park line names the item with `exit=5` before the screen opens.
- `Tab` gives the keys to the bots panel, whose heading reads `Needs you 1` and whose shown row is a compact `? pb-ask` line.
- `Alt+J` opens a `pb-chat` tab beside `pb-ask`'s and shows `pb-chat`'s page.
- `Ctrl+Left` and `Ctrl+Right` switch the open-bot tabs and wrap at both ends.
- `Alt+N` shows `pb-ask`'s page and opens its card prompt with the two options numbered first, then `Deny`, then `Type an answer…`, and the status bar naming the prompt's keys, `Enter arm` and `Esc close` among them.
- `Esc` closes the prompt and leaves the card pinned, the tab row still drawing both tabs with `pb-ask` in reverse video.
- The composer draft `Answer after the review` returns with the `pb-ask` tab after switching away and back.
- `r` resets the header line's right end to `read 0s ago`; `Ctrl+L` repaints the same frame.
- `Ctrl+W` closes the active tab and hands the page to its neighbour; closing the last tab leaves `No bot chosen.` and an empty tab row.
- The focused header test prints `test components::header::tests::the_label_reads_the_pages_own_read ... ok`, one passed test and `exit=0`.
- The final inbox read prints one row with `state` reading `open` and `answer` reading `null`, with `exit=0`.

### Evidence

Copy the frame at each decisive moment: the page after `Esc` in Turn 1, the bots panel with its heading and shown row after Turn 2, the two-tab row after Turn 3, the switched tab row after each press in Turn 4, the card prompt after Turn 5, the pinned card after Turn 6, the composer with its returned draft after Turn 7, and the empty tab row and `No bot chosen.` page after Turn 9. Keep the park line with its `exit=5`, both enable lines with their exits, the header test's exit, and the whole inbox read with its `open` and `null` row and its `exit=0`. Every quoted line is checked in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` and the other files the anchors table names.

### Pass / Fail

- **Pass**: every turn draws the tab row, panel heading, card prompt, status bar labels and draft named above, the header test passes, and the inbox read holds the item open with a null answer.
- **Fail**: a tab key lands elsewhere, the switch does not wrap, `Alt+N` opens another page or card, `Esc` answers an item, the draft is lost across a tab switch, `Ctrl+W` leaves a closed tab, the repaint loses the frame, the read label test fails, or the item reads answered.
- **Skip**: only when there is no interactive terminal to run the live screen, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate list in the phase 003 spec before running any turn.
2. The park line never prints or the chat exits 0: the stub executor is not on PATH, so no decision marker reached the runner. Read the `penv` PATH line and check the stub folder holds the `codex` stand-in.
3. `Alt+N` opens no card: the inbox read has not landed. Wait one poll or press `r` and read again.
4. A tab key does nothing: the terminal swallowed `Alt` or did not send the control-arrow sequence. Send the key from tmux as `M-n`, `M-j`, or the terminal's own control-arrow bytes.
5. The draft is empty after a tab switch: the tab switch cleared the composer. Read `capture_page` and `restore_page` in `src/state/tabs.rs` and confirm the draft and mode move with their tab.
6. `Ctrl+W` closes nothing: the composer still holds typing, where `Ctrl+W` deletes a word. Leave typing with `Esc` and press it again.
7. The last tab does not leave `No bot chosen.`: the page reopened a bot by itself. Read `tabs_close_last_leaves_the_choose_a_bot_page` in `tests/panes/tabs.rs` and the `tabs.opened` guard in `chat_first_choice`.
8. `Ctrl+L` leaves the frame broken until the next key: the repaint cleared the buffer but the next draw never came. Read the redraw effect in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` and compare the drawn frame with the reducer's effect.
9. The final inbox read prints an answer: a key on the walk sent one. Read the card's answer keys in `src/keys/overlay.rs` and find the turn that answered, then rerun the block in a fresh world.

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
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | One tab per open bot with its state glyph, shown name and `×` close mark, the shown tab in reverse video and the overflow window |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs` | The header line and its read age at the right end |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs` | The pinned question card, its prompt rows and its read-only form |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | The status bar's labels, in their order, kept by priority and drawn whole |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The hints `Enter to type` and `Message <bot>` and the drawn draft rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/status_line.rs` | The status bar's right end: the exit hint, a toast, a failure line and a finished run |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs` | The card prompt's content and numbered replies |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs` | The open-bot tab tests: opening, switching, overflow, click and closing the last tab |

The open-bot tab row and its keys build on the tabbed screen of [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/spec.md:205]. The wrap at either end is [SOURCE: .skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md:32]. The start-up state is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:549], the typing choice at start-up is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:322], and the exit hint is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs:42].

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-064
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/tabs-and-navigation.md`
