---
title: "BOT-066 -- The d key docks the conversation's fields and d or Esc closes them"
description: "This scenario proves that on the bot page with no draft `d` docks the conversation's fields at the bottom of the page under the composer, that `d` or Esc closes them and restores the frame, that while a message is typed `d` is a letter in the draft, that on a short body the fields dock above the chat input, and that with no bot chosen `d` opens nothing."
version: 1.0.7.0
---

# BOT-066 -- The d key docks the conversation's fields and d or Esc closes them

This document is the execution contract for `BOT-066`. It names the frames, the keys and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary once, builds a throwaway world holding two bots, and parks one item with the asking bot, so the bots panel holds a needs-you row and the bot's page holds the pinned question card. The operator opens the screen at 90 columns by 30 rows on the asking bot's page, leaves typing and presses `d`: the conversation's fields panel docks under the composer at the bottom of the page, naming the conversation, its default bot, its message count and its newest reply. `d` and Esc each close the panel and leave the frame as it was. Pressing `Enter` to type and then `d` types the letter into the draft and opens no panel. On a short body at 92 columns by 12 rows, `d` docks the fields above the chat input and the input keeps its row. Closing the bot's tab and pressing `d` with no bot chosen opens nothing. The Evidence section records what each turn showed.

### Why This Matters

The fields panel is the one place the current conversation's file, default bot, message count and newest reply are read whole. On a tall body it takes the bottom rows under the composer, while on a short body it takes the rows above the composer so the input keeps its row; a `d` while typing must stay a letter of the message, and a `d` with no bot chosen must open no empty panel.

---

## 2. SCENARIO CONTRACT

- Objective: Prove `d` opens the fields panel on the bot page, `d` and `Esc` close it, a typed `d` stays in the draft, a short body docks the panel above the input, and no bot chosen opens nothing.
- Real user request: `Show me d opens the conversation's fields under the page, that it closes the same way, and that it stays a letter while I type.`
- Prompt: `Show me d opens the conversation's fields under the page, that it closes the same way, and that it stays a letter while I type.`
- Expected execution process: build the release binary, build the throwaway world with two bots, park one item with the asking bot, open the screen at 90x30, do the turns in it, leave with Ctrl+D twice, then read the inbox and the transcript the park wrote.
- Expected signals: the park printed `exit=5`, and the screen opens on `pb-ask`'s page with the open-bot tab row drawing `? pb-ask ×` in reverse video; the bots panel shows the `Needs you 1` heading with the compact `? pb-ask` row and its age; the pinned question card shows `? pb-ask asks · Choice`, the question and its numbered options. After `Esc` leaves typing, `d` draws the `Detail` panel at the bottom of the page under the composer, with `conversation  pb-ask`, `default bot   pb-ask`, a `messages` field with the message count, a `last reply` field naming `pb-ask` and `needs you`, and an `answer in` field reading `the card, Alt+N`; the status bar reads `d/Esc close` and `Ctrl+D exit`. `d` and `Esc` each close the panel and restore the frame before it. With a draft typed, `d` appends the letter to the draft and opens no panel. At 92x12 the panel docks above the chat input and the input row stays visible. With no bot chosen, `d` leaves the context on the page. `screen exit=0`; and the inbox read holds one item whose `state` reads `open`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me d opens the conversation's fields under the page, that it closes the same way, and that it stays a letter while I type.`

Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **The sizes matter.** Open the terminal at 90 columns by 30 rows before the first turn: a terminal window resize, or under tmux `tmux resize-window -x 90 -y 30`. Turn 6 resizes to 92 columns by 12 rows, where the body is short enough that the fields panel docks above the input.

> **No live state.** The world holds two bots, `pb-chat` and `pb-ask`, in a throwaway checkout, and the stub executor parks the ask, so no read here touches a real bot.

### Commands

Run from the repository root in a POSIX shell. One block: the block builds the binary once, builds the world, parks one item, opens the screen, and reads the world once the screen has exited. The second block removes the world.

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
mkdir -p "$W/checkout/bots/pb-ask"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
pbots enable pb-ask >/dev/null 2>&1; echo "exit=$?"
# Park one item, so the bots panel holds a needs-you row and the item's card stands on its page.
pbots chat pb-ask --message "Ask a question."; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
echo "screen exit=$?"
# 3. Read what the park changed: one open item, and the exchange its reply parked on.
pbots inbox --json; echo "exit=$?"
pbots chat pb-ask --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens on `pb-ask`'s page with its card and tab

- Action: with the terminal at 90 columns by 30 rows, run the block and read the frame once the first reads have landed.
- Expected: the park printed `exit=5`, and the screen opens on `pb-ask`'s page, because the park was the last chat this checkout recorded: the open-bot tab row draws the single `? pb-ask ×` tab with the shown tab in reverse video.
- Expected: the bots panel down the left reads `Needs you 1`, and the shown bot's row draws its first line as `? pb-ask` with its age at the right edge and names the question the item asks on its second line, clipped to the panel's width.
- Expected: the page draws its schedule line, then the pinned question card `? pb-ask asks · Choice` with `Ship the release notes now or wait for review?` and its numbered options above the composer, and the composer's row reads `❯   Message pb-ask` while the composer holds the keys.

### Turn 2 -- Esc leaves typing and `d` docks the conversation's fields

- Action: press `Esc` to leave typing, then press `d`.
- Expected: after `Esc` the composer row reads `❯ Enter to type`.
- Expected: `d` docks the conversation's fields at the bottom of the page under the composer, opening on its own rule: the panel's first line reads `Detail`, then a blank row, then `conversation  pb-ask`, `default bot   pb-ask`, a `messages` field with the message count, a `last reply` field naming `pb-ask` with `needs you`, and an `answer in` field reading `the card, Alt+N`.
- Expected: the transcript and the composer keep the rows above the open panel, and the open-bot tab row and the status bar around it stay, with the status bar reading `d/Esc close` and then `Ctrl+D exit`.

### Turn 3 -- `d` and Esc each close the panel

- Action: press `d`, read the frame, then press `d` again, press `Esc`, and read the frame.
- Expected: the first `d` closes the panel and the page takes its rows back, with the composer row reading `❯ Enter to type`. The second `d` opens the panel again, and `Esc` closes it the same way, so both closers restore the frame before the panel opened.

### Turn 4 -- while typing, `d` is a letter of the draft

- Action: press `Enter`, type `d`, and read the composer and the page.
- Expected: the composer row reads `❯ d` and no `Detail` panel draws, because while a message is typed `d` is a letter of the draft and opens nothing. Press `Ctrl+U` to clear the draft, then `Esc` to leave typing; the composer row reads `❯ Enter to type` again.

### Turn 5 -- a second open tab keeps its own fields closed

- Action: press `Tab` to give the keys to the bots panel, press `Down` to show `pb-chat` and open its tab, then press `Tab` to give the page the keys and press `d`.
- Expected: the open-bot tab row draws both tabs, with `pb-chat`'s tab in reverse video at the right of `pb-ask`'s. The fields panel on `pb-chat`'s page names `conversation  pb-chat`, `default bot   pb-chat`, `messages      0` and `file          conversations/pb-chat.jsonl`, with no `pb-ask` anywhere in the fields. Press `d` to close it.

### Turn 6 -- on a short body the fields dock above the chat input

- Action: resize the terminal window to 92 columns by 12 rows; under tmux, run `tmux resize-window -x 92 -y 12`. Press `d` and read the frame.
- Expected: the fields panel docks above the chat input on the short body, with the `Detail` line, the `conversation`, `default bot` and `messages` fields visible, and the composer input row still visible under the panel so the input is never covered. The status bar still reads `d/Esc close` and `Ctrl+D exit`. Press `d` to close the panel and resize back to 90 columns by 30 rows.

### Turn 7 -- with no bot chosen `d` opens nothing

- Action: press `Ctrl+W` to close the active tab, press `Ctrl+W` again to close the last tab, then press `d`.
- Expected: after the second `Ctrl+W` the tab row is empty and the page reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it. Pressing `d` leaves that page unchanged and draws no `Detail` panel, because with no bot chosen the fields have no conversation to describe.

### Turn 8 -- the screen exits and the parked item is still open

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` at the status bar's right end and the screen stays; the second leaves with `screen exit=0`.
- Expected: the closing reads print a JSON inbox whose `items` array holds one row with `state` reading `open`, and a transcript whose newest message starts `needs you: `.

### Expected

- The park printed `exit=5`, and the screen opens on `pb-ask`'s page with the open-bot tab row drawing `? pb-ask ×` in reverse video, the bots panel heading `Needs you 1` and the compact `? pb-ask` row.
- `d` at 90x30 docks the fields under the composer with `Detail`, `conversation  pb-ask`, `default bot   pb-ask`, the `messages` count, `last reply` naming `pb-ask` and `needs you`, and `answer in` reading `the card, Alt+N`; `d` and `Esc` each close it and restore the frame.
- While typing, `d` appends to the draft and opens no panel.
- On the `pb-chat` tab the fields name `pb-chat` alone; on a short body at 92x12 they dock above the chat input and leave the input row visible; with no bot chosen `d` opens nothing.
- The screen leaves on the second Ctrl+D with `screen exit=0`, and the inbox read holds one item whose `state` reads `open`.

### Evidence

Each turn's screen text as it appeared: the page with the card and tab in turn 1, the docked fields panel with its fields in turn 2, the frame after each close in turn 3, the typed draft in turn 4, the two-tab row and `pb-chat`'s fields in turn 5, the short body with the panel above the input in turn 6, the empty tab row and unchanged `No bot chosen.` page in turn 7, and the status bar after the first Ctrl+D in turn 8. The whole terminal transcript of the command block, with the park's `exit=5`, the screen's `screen exit=0` and every other `exit=` line, is the record of the run.

### Pass / Fail

- **Pass**: every turn draws what its Expected lines name: `d` opens the fields at the bottom of the page and `d` or `Esc` closes them, a typed `d` stays in the draft, the fields follow the shown tab, the short body keeps the input visible under the panel, and the inbox read holds the parked item open.
- **Fail**: the panel opens with a draft typed, a closer leaves the panel open, the fields name the wrong bot, the panel covers the input on a short body, `d` opens a panel with no bot chosen, or the item reads answered.
- **Skip**: only when no interactive terminal is available, when `cargo` is missing, or when the release binary fails to build, naming which of the three is the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is absent. Read the crate list in the phase 003 spec before running any turn.
2. The park prints an exit other than 5: the stub did not park the ask. Read the `STUB:decide` and `STUB:option` lines in the bot's body and the decision marker the drain reads.
3. `d` opens nothing at 90x30: the composer is still typing or no bot is chosen. Press `Esc` first and read the `d detail` row in `src/keys/shell.rs`.
4. The panel covers the composer on a tall body or is missing on a short one: read `draw_chat_fields` and the `fields_main` branch in `src/screens/mod.rs`.
5. The fields show another bot: the active tab is another bot's. Read the open-bot tab row and switch tabs with `Ctrl+Left` or `Ctrl+Right`.
6. A typed `d` opened the panel: the typing context lost its printable row ahead of the page's `d`. Read `src/keys/chat.rs` and `src/keys/shell.rs`.
7. `d` opened a panel with no bot chosen: the fields guard lost its bot check. Read `chat_fields_open` in `src/state/context.rs` and the open arm in `src/update/mod.rs`.
8. The frame draws `>` in place of `❯` and `-` in place of `─`: the screen is in mono or ASCII form, so the glyph falls back. Run at a colour terminal without `--ascii`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/detail-view.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The page's `d detail` row and the Detail context's `d/Esc close` row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | The typing rows that keep `d` a letter in the draft, and the Detail context's `d` and Esc rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | The open and close of `chat_detail` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs` | `chat_fields_open` and the Detail context the fields panel holds |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/detail_block.rs` | `chat_detail`: the fields the panel names |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs` | `draw_chat_fields` and the short-body branch that docks the panel above the input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs` | `dock`, the panel's place under the page or above the input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs` | `tx_03_d_on_the_chat_tab_docks_the_chat_fields_and_d_or_esc_closes_them` and the short-body dock test |

The fields row and its `d` and `Esc` closers are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/001-key-map-delta/design/key-map.md:49] and [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/001-key-map-delta/design/key-map.md:50].

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-066
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/detail-view.md`
