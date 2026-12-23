---
title: "BOT-066 -- The menu's fields entry docks the conversation's fields and d or Esc closes them"
description: "This scenario proves that the command menu's `fields` entry docks the conversation's fields at the bottom of the page under the composer, that `d` or Esc closes them and restores the frame, that `d` on the page and in the box is a letter of the message, that on a short body the fields dock above the chat input, and that with no bot chosen `d` opens nothing."
version: 1.0.8.0
---

# BOT-066 -- The menu's fields entry docks the conversation's fields and d or Esc closes them

This document is the execution contract for `BOT-066`. It names the frames, the keys and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary once, builds a throwaway world holding two bots, and parks one item with the asking bot, so the bots panel holds a needs-you row and the bot's page holds its question. The operator opens the screen at 90 columns by 30 rows on the asking bot's page, puts the question off with `Esc`, opens the command menu with `Ctrl+P` and runs `fields`: the conversation's fields panel docks under the composer at the bottom of the page, naming the conversation, its default bot, its message count and its newest reply. `d` and Esc each close the panel and leave the frame as it was. Pressing `d` on the page starts a message with that letter and opens no panel. On a short body at 92 columns by 12 rows, `fields` docks the fields above the chat input and the input keeps its row. Closing the bot's tab and pressing `d` with no bot chosen opens nothing. The Evidence section records what each turn showed.

### Why This Matters

The fields panel is the one place the current conversation's file, default bot, message count and newest reply are read whole. On a tall body it takes the bottom rows under the composer, while on a short body it takes the rows above the composer so the input keeps its row; a `d` on the page or in the box must stay a letter of the message, and a `d` with no bot chosen must open no empty panel.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the menu's `fields` opens the fields panel on the bot page, `d` and `Esc` close it, a `d` on the page is a letter of the draft, a short body docks the panel above the input, and no bot chosen opens nothing.
- Real user request: `Show me the menu opens the conversation's fields under the page, that d and Esc close them, and that d stays a letter everywhere else.`
- Prompt: `Show me the menu opens the conversation's fields under the page, that d and Esc close them, and that d stays a letter everywhere else.`
- Expected execution process: build the release binary, build the throwaway world with two bots, park one item with the asking bot, open the screen at 90x30, do the turns in it, leave with Ctrl+D twice, then read the inbox and the transcript the park wrote.
- Expected signals: the park printed `exit=5`, and the screen opens on `pb-ask`'s page with the open-bot tab row drawing `? pb-ask ×` in reverse video. The bots panel shows the `NEEDS YOU  1` heading with the `? pb-ask` row and its age and question under it. The question opens by itself as a card titled `QUESTION` and rests under `? pb-ask asks` after `Esc`. `Ctrl+P`, `fields` and `Enter` draw the `Detail` panel at the bottom of the page under the composer, with `conversation  pb-ask`, `default bot   pb-ask`, a `messages` field with the message count, a `last reply` field naming `pb-ask` and `needs you`, and an `answer in` field reading `the card, Ctrl+N`; the status bar reads `READ    Esc Back`. `d` and `Esc` each close the panel and restore the frame before it. On the page `d` starts a message and opens no panel. At 92x12 the panel docks above the chat input and the input row stays visible. With no bot chosen, `d` leaves the context on the page. `screen exit=0`; and the inbox read holds one item whose `state` reads `open`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the menu opens the conversation's fields under the page, that d and Esc close them, and that d stays a letter everywhere else.`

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
- Expected: the bots panel down the left reads `NEEDS YOU  1`, and the shown bot's row draws `? pb-ask` on its first line and the age and the question the item asks on its second, clipped to the panel's width.
- Expected: the page draws the turn `Ask a question.` and the run row `? asked you a question`, and once the inbox is read the question opens by itself as a card titled `QUESTION` with `1  ship now`, `2  wait for review` and `3  Something else`. The status bar starts `ANSWER    1-3 Choose    Esc Later`.

### Turn 2 -- the menu's fields entry docks the conversation's fields

- Action: press `Esc` to put the question off, press `Ctrl+P`, type `fields` and press `Enter`.
- Expected: after `Esc` the question rests under `? pb-ask asks`, the composer's row reads `❯ Answer pb-ask` and the status bar reads `READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands`.
- Expected: `fields` docks the conversation's fields at the bottom of the page under the composer, opening on its own rule: the panel's first line reads `Detail`, then a blank row, then `conversation  pb-ask`, `title         Ask a question.`, `default bot   pb-ask`, `messages      2`, a `last reply` field naming `pb-ask` with `needs you`, the ids of the `run` and the `item`, and an `answer in` field reading `the card, Ctrl+N`.
- Expected: the transcript and the composer keep the rows above the open panel, and the open-bot tab row and the status bar around it stay, with the status bar reading `READ    Esc Back`.

### Turn 3 -- `d` and Esc each close the panel

- Action: press `d`, read the frame, then run `fields` from the menu again, press `Esc`, and read the frame.
- Expected: `d` closes the panel and the page takes its rows back, with the composer row reading `❯ Answer pb-ask`. The menu opens the panel again, and `Esc` closes it the same way, so both closers restore the frame before the panel opened.

### Turn 4 -- on the page `d` is a letter of the draft

- Action: press `d` on the page at rest, and read the composer and the page.
- Expected: the composer row reads `❯ d`, the status bar leads with `Enter Answer` and no `Detail` panel draws, because a letter on the page starts a message. Press `Ctrl+U` to clear the draft, then `Esc` to leave typing. The composer row reads `❯ Answer pb-ask` again.

### Turn 5 -- a second open tab keeps its own fields closed

- Action: press `Tab` to give the keys to the bots panel, press `Down` to show `pb-chat`, then press `Tab` to give its page the keys and open its tab and run `fields` from the menu.
- Expected: while the list holds the keys the page is a preview and `pb-chat` has no tab. After `Tab` the open-bot tab row draws both tabs, with `pb-chat`'s tab in reverse video at the right of `pb-ask`'s. The fields panel on `pb-chat`'s page names `conversation  pb-chat`, `default bot   pb-chat`, `messages      0` and `file          conversations/pb-chat.jsonl`, with no `pb-ask` anywhere in the fields. Press `d` to close it.

### Turn 6 -- on a short body the fields dock above the chat input

- Action: resize the terminal window to 92 columns by 12 rows; under tmux, run `tmux resize-window -x 92 -y 12`. Run `fields` from the menu and read the frame.
- Expected: the fields panel docks above the chat input on the short body, with the `Detail` line, the `conversation`, `default bot` and `messages` fields visible, and the composer input row still visible under the panel so the input is never covered. The status bar still reads `READ    Esc Back`. Press `d` to close the panel and resize back to 90 columns by 30 rows.

### Turn 7 -- with no bot chosen `d` opens nothing

- Action: press `Ctrl+W` to close the active tab, press `Ctrl+W` again to close the last tab, then press `d`.
- Expected: after the second `Ctrl+W` the tab row is empty and the page reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it and four rows of keys below that. Pressing `d` leaves that page unchanged and draws no `Detail` panel, because with no bot chosen the fields have no conversation to describe.

### Turn 8 -- the screen exits and the parked item is still open

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` at the status bar's right end and the screen stays; the second leaves with `screen exit=0`.
- Expected: the closing reads print a JSON inbox whose `items` array holds one row with `state` reading `open`, and a transcript whose newest message starts `needs you: `.

### Expected

- The park printed `exit=5`, and the screen opens on `pb-ask`'s page with the open-bot tab row drawing `? pb-ask ×` in reverse video, the bots panel heading `NEEDS YOU  1` and the `? pb-ask` row with its age and question under it.
- `fields` at 90x30 docks the fields under the composer with `Detail`, `conversation  pb-ask`, `default bot   pb-ask`, the `messages` count, `last reply` naming `pb-ask` and `needs you`, and `answer in` reading `the card, Ctrl+N`; `d` and `Esc` each close it and restore the frame.
- On the page `d` starts a message and opens no panel.
- On the `pb-chat` tab the fields name `pb-chat` alone; on a short body at 92x12 they dock above the chat input and leave the input row visible; with no bot chosen `d` opens nothing.
- The screen leaves on the second Ctrl+D with `screen exit=0`, and the inbox read holds one item whose `state` reads `open`.

### Evidence

Each turn's screen text as it appeared: the page with the open question and its tab in turn 1, the docked fields panel with its fields in turn 2, the frame after each close in turn 3, the typed draft in turn 4, the two-tab row and `pb-chat`'s fields in turn 5, the short body with the panel above the input in turn 6, the empty tab row and unchanged `No bot chosen.` page in turn 7, and the status bar after the first Ctrl+D in turn 8. The whole terminal transcript of the command block, with the park's `exit=5`, the screen's `screen exit=0` and every other `exit=` line, is the record of the run.

### Pass / Fail

- **Pass**: every turn draws what its Expected lines name: the menu's `fields` opens the fields at the bottom of the page and `d` or `Esc` closes them, a `d` on the page is a letter of the draft, the fields follow the shown tab, the short body keeps the input visible under the panel, and the inbox read holds the parked item open.
- **Fail**: the panel opens with a draft typed, a closer leaves the panel open, the fields name the wrong bot, the panel covers the input on a short body, `d` opens a panel with no bot chosen, or the item reads answered.
- **Skip**: only when no interactive terminal is available, when `cargo` is missing, or when the release binary fails to build, naming which of the three is the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is absent. Read the crate list in the phase 003 spec before running any turn.
2. The park prints an exit other than 5: the stub did not park the ask. Read the `STUB:decide` and `STUB:option` lines in the bot's body and the decision marker the drain reads.
3. `fields` is no entry of the menu: no bot is shown. Choose one and read `menu_actions` in `src/state/palette.rs`.
4. The panel covers the composer on a tall body or is missing on a short one: read `draw_chat_fields` and the `fields_main` branch in `src/screens/mod.rs`.
5. The fields show another bot: the active tab is another bot's. Read the open-bot tab row and switch tabs with `Ctrl+Left` or `Ctrl+Right`.
6. A `d` on the page opened the panel: the printable row no longer stands ahead of the page's `d`. Read `src/keys/chat.rs`.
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
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The rows that act on the whole screen, `Ctrl+P Commands` among them |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | The rows that make a letter on the page and in the box text, the page's `d Detail` where no message can be typed and the Detail context's `d` and `Esc Back` rows |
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
