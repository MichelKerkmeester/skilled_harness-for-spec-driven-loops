---
title: "BOT-066 -- The menu's fields entry docks the conversation's fields and d or Esc closes them"
description: "This scenario proves that the command menu's `fields` entry docks the conversation's fields over the input at the foot of the page, that `d` or Esc closes them and restores the frame, that `d` on the page and in the box is a letter of the message, that the panel stands above the chat input at every height, and that with no bot chosen `d` opens nothing."
version: 1.0.16.0
---

# BOT-066 -- The menu's fields entry docks the conversation's fields and d or Esc closes them

This document is the execution contract for `BOT-066`. It names the frames, the keys and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary once, builds a throwaway world holding two bots, and parks one item with the asking bot, so the bots list holds a needs-you row and the bot's page holds its question. The operator opens the screen at 90 columns by 30 rows on the asking bot's page, puts the question off with `Esc`, opens the command menu with `Ctrl+P` and runs `fields`: the conversation's fields panel docks over the input at the foot of the page, above the composer, naming the conversation, its default bot, its message count and its newest reply. `d` and Esc each close the panel and leave the frame as it was. Pressing `d` on the page starts a message with that letter and opens no panel. At 92 columns by 12 rows the panel still docks above the chat input and the input keeps its row. Closing the bot's tab with `Ctrl+W` and pressing `d` with no bot chosen opens nothing. The Evidence section records what each turn showed.

### Why This Matters

The fields panel is the one place the current conversation's file, default bot, message count and newest reply are read whole. It takes the rows above the composer at every height, so the input keeps its row. A `d` on the page or in the box must stay a letter of the message, and a `d` with no bot chosen must open no empty panel.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the menu's `fields` opens the fields panel on the bot page above the input, `d` and `Esc` close it, a `d` on the page is a letter of the draft, the panel stands above the input at every height, and no bot chosen opens nothing.
- Real user request: `Show me the menu opens the conversation's fields over the input, that d and Esc close them, and that d stays a letter everywhere else.`
- Prompt: `Show me the menu opens the conversation's fields over the input, that d and Esc close them, and that d stays a letter everywhere else.`
- Expected execution process: build the release binary, build the throwaway world with two bots, park one item with the asking bot, open the screen at 90x30, do the turns in it, leave with Ctrl+D twice, then read the inbox and the transcript the park wrote.
- Desired user-visible outcome: the operator sees the fields panel dock over the input and close with `d` or Esc and sees no panel when no bot is chosen.
- Pass/fail: PASS if every turn draws what its Expected lines name. FAIL if the panel covers the input or names the wrong bot or the item reads answered. SKIP only when no interactive terminal is available or cargo is missing or the release binary fails to build.
- Expected signals: the park printed `exit=5`, and the screen opens on `pb-ask`'s page, with no tab row and no bots panel beside it. The bots list, opened with `Tab`, shows the title row `Bots (2)` with `? 1 needs you` at its right edge and the `? pb-ask` row with the words `Needs you · Ship the release notes now or wait for review?` and its age at the right end. The question opens by itself as a screen in the place of the input and rests under `? pb-ask asks` after `Esc`. `Ctrl+P`, `fields` and `Enter` draw the `Detail` panel over the input at the foot of the page, its title line reading `Detail · Esc Back`, with `conversation  pb-ask`, `default bot   pb-ask`, a `messages` field with the message count, a `last reply` field naming `pb-ask` and `needs you`, and an `answer in` field reading `the card, Ctrl+N`. No status bar draws on the page. `d` and `Esc` each close the panel and restore the frame before it. On the page `d` starts a message and opens no panel. At 92x12 the panel still docks above the chat input and the input row stays visible. With no bot chosen, `d` leaves the context on the page. `screen exit=0`, and the inbox read holds one item whose `state` reads `open`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the menu opens the conversation's fields over the input, that d and Esc close them, and that d stays a letter everywhere else.`

Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **The sizes matter.** Open the terminal at 90 columns by 30 rows before the first turn: a terminal window resize, or under tmux `tmux resize-window -x 90 -y 30`. Turn 6 resizes to 92 columns by 12 rows, where the short body must still leave the input visible under the panel.

> **No live state.** The world holds two bots, `pb-chat` and `pb-ask`, in a throwaway checkout, and the stub executor parks the ask, so no read here touches a real bot.

### Commands

Run from the repository root in a POSIX shell. One block: the block builds the binary once, builds the world, parks one item, opens the screen, and reads the world once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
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
# Park one item, so the bots list holds a needs-you row and the item's question stands on its page.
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

### Turn 1 -- the screen opens on `pb-ask`'s page with its question

- Action: with the terminal at 90 columns by 30 rows, run the block and read the frame once the first reads have landed.
- Expected: the park printed `exit=5`, and the screen opens on `pb-ask`'s page, because the park was the last chat this checkout recorded. No tab row draws the open bots, and no bots panel stands beside the page.
- Expected: the transcript stands open from the first row with no header line above it, and the input stands between two rules at the foot with two quiet footer lines under it.
- Expected: the page draws the turn `Ask a question.` with the ask rows `● Ask 1 question` and `✻ Waiting for your answer (asked HH:MM)` under it, and once the inbox is read the question opens by itself as a screen in the place of the input, between two rules with its head row reading `pb-ask asks` and the deadline at the right end, with `1. ship now`, `2. wait for review` and `3. Something else`.

### Turn 2 -- the menu's fields entry docks the conversation's fields

- Action: press `Esc` to put the question off, press `Tab` to open the bots list, read it, press `Esc` to close it, then press `Ctrl+P`, type `fields` and press `Enter`.
- Expected: after `Esc` the question rests under `? pb-ask asks`, the quiet row above the composer reads `Ctrl+] brings it back · typing does not answer the question`, and the composer's row reads a bare `❯`. `Tab` opens the bots list in the place of the input, with the conversation's rows above it: its title row reads `Bots (2)` with `? 1 needs you` at the right edge, and the `? pb-ask` row carries the words `Needs you · Ship the release notes now or wait for review?` with its age at the right end. The keys line under the title reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question` at 90 columns. No header line and no status bar draw while the list is open. `Esc` closes the list and gives the page back.
- Expected: `fields` docks the conversation's fields over the input at the foot of the page, above the composer, opening on its own rule: the panel's title line reads `Detail · Esc Back`, then a blank row, then `conversation  pb-ask`, `title         Ask a question.`, `default bot   pb-ask`, `messages      2`, a `last reply` field naming `pb-ask` with `needs you`, the ids of the `run` and the `item`, and an `answer in` field reading `the card, Ctrl+N`.
- Expected: the panel stands over the transcript's last rows, and the composer keeps its rows under the panel between its two rules, with the two quiet footer lines under them. No tab row and no status bar draw around it.

### Turn 3 -- `d` and Esc each close the panel

- Action: press `d`, read the frame, then run `fields` from the menu again, press `Esc`, and read the frame.
- Expected: `d` closes the panel and the page takes its rows back, with the composer row reading a bare `❯`. The menu opens the panel again, and `Esc` closes it the same way, so both closers restore the frame before the panel opened.

### Turn 4 -- on the page `d` is a letter of the draft

- Action: press `d` on the page at rest, and read the composer and the page.
- Expected: the composer row reads `❯ d` and no `Detail` panel draws, because a letter on the page starts a message. Press `Ctrl+U` to clear the draft, then `Esc` to leave typing. The composer row reads a bare `❯` again.

### Turn 5 -- a second bot shows its own fields

- Action: press `Tab` to open the bots list, press `Down` to walk to `pb-chat`, then press `Enter` to open its page and run `fields` from the menu.
- Expected: `Down` moves the `›` mark to `pb-chat`, and `Enter` opens its page: the list closes and `pb-chat`'s page takes the whole terminal. The fields panel on `pb-chat`'s page names `conversation  pb-chat`, `default bot   pb-chat`, `messages      0` and `file          conversations/pb-chat.jsonl`, with no `pb-ask` anywhere in the fields. Press `d` to close it.

### Turn 6 -- on a short body the fields dock above the chat input

- Action: resize the terminal window to 92 columns by 12 rows; under tmux, run `tmux resize-window -x 92 -y 12`. Run `fields` from the menu and read the frame.
- Expected: the fields panel docks above the chat input on the short body, with the `Detail · Esc Back` title line, the `conversation`, `default bot` and `messages` fields visible, and the composer input row still visible under the panel between its two rules so the input is never covered. Press `d` to close the panel and resize back to 90 columns by 30 rows.

### Turn 7 -- with no bot chosen `d` opens nothing

- Action: press `Ctrl+W` to close the active tab, press `Ctrl+W` again to close the last tab, then press `d`.
- Expected: after the second `Ctrl+W` no bot is shown and the page reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it and four rows of keys below that. No tab row draws at any point. Pressing `d` leaves that page unchanged and draws no `Detail` panel, because with no bot chosen the fields have no conversation to describe.

### Turn 8 -- the screen exits and the parked item is still open

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line under the input and the screen stays. The second leaves with `screen exit=0`.
- Expected: the closing reads print a JSON inbox whose `items` array holds one row with `state` reading `open`, and a transcript whose newest message starts `needs you: `.

### Expected

- The park printed `exit=5`, and the screen opens on `pb-ask`'s page with no tab row and no bots panel beside it. The bots list, opened with `Tab`, shows the title row `Bots (2)` with `? 1 needs you` at its right edge and the `? pb-ask` row with the words `Needs you ·` and the question beside it and its age at the right end.
- `fields` at 90x30 docks the fields over the input with the title line `Detail · Esc Back`, `conversation  pb-ask`, `default bot   pb-ask`, the `messages` count, `last reply` naming `pb-ask` and `needs you`, and `answer in` reading `the card, Ctrl+N`. `d` and `Esc` each close it and restore the frame.
- On the page `d` starts a message and opens no panel.
- On `pb-chat`'s page the fields name `pb-chat` alone. On a short body at 92x12 they still dock above the chat input and leave the input row visible. With no bot chosen `d` opens nothing.
- The screen leaves on the second Ctrl+D with `screen exit=0`, and the inbox read holds one item whose `state` reads `open`.

### Evidence

Each turn's screen text as it appeared: the page with the open question in turn 1, the bots list and the docked fields panel with its fields in turn 2, the frame after each close in turn 3, the typed draft in turn 4, `pb-chat`'s page and fields in turn 5, the short body with the panel above the input in turn 6, the unchanged `No bot chosen.` page in turn 7, and the first footer line after the first Ctrl+D in turn 8. The whole terminal transcript of the command block, with the park's `exit=5`, the screen's `screen exit=0` and every other `exit=` line, is the record of the run.

### Pass / Fail

- **Pass**: every turn draws what its Expected lines name: the menu's `fields` opens the fields over the input and `d` or `Esc` closes them, a `d` on the page is a letter of the draft, the fields name the shown bot, the short body keeps the input visible under the panel, and the inbox read holds the parked item open.
- **Fail**: the panel opens with a draft typed, a closer leaves the panel open, the fields name the wrong bot, the panel covers the input on a short body, `d` opens a panel with no bot chosen, or the item reads answered.
- **Skip**: only when no interactive terminal is available, when `cargo` is missing, or when the release binary fails to build, naming which of the three is the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is absent. Confirm it sits at `.skilled/skills/system-skilled-bots/app` before running any turn.
2. The park prints an exit other than 5: the stub did not park the ask. Read the `STUB:decide` and `STUB:option` lines in the bot's body and the decision marker the drain reads.
3. `fields` is no entry of the menu: no bot is shown. Choose one and read `menu_actions` in `src/state/palette.rs`.
4. The panel covers the composer on a tall body or is missing on a short one: read `fields_over_input` and `draw_chat_fields` in `src/screens/mod.rs`.
5. The fields show another bot: another bot is shown. Open the bots list with `Tab` and pick the right bot, or step with `Ctrl+Left` or `Ctrl+Right`.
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
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs` | The rows that act on the whole screen, `Ctrl+P Commands` among them |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | The rows that make a letter on the page and in the box text, the page's `d Detail` where no message can be typed and the Detail context's `d` and `Esc Back` rows |
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | The open and close of `chat_detail` |
| `.skilled/skills/system-skilled-bots/app/src/state/context.rs` | `chat_fields_open` and the Detail context the fields panel holds |
| `.skilled/skills/system-skilled-bots/app/src/components/detail_block.rs` | `chat_detail`: the fields the panel names |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | `fields_over_input`, which docks the panel above the input on a conversation, and `draw_chat_fields` |
| `.skilled/skills/system-skilled-bots/app/src/layout/overlay.rs` | `dock`, which sets the panel at the foot of the rows above the input |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | `tx_03_d_on_the_chat_tab_docks_the_chat_fields_and_d_or_esc_closes_them` and `tx_03_on_a_short_body_a_panel_docks_above_the_chat_input` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-066
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/detail-view.md`
