---
title: "BOT-059 -- Start-up opens on the bot page with the composer focused"
description: "This scenario proves that the screen opens on the bot page with the composer focused, that the start header names the app `bots` with its key rows and the line `pb-chat has no conversation yet. Write a message to start one.` and the input shows a bare `❯`, that typing `1 2 3 ?` keeps every character in the draft with no help panel, that Ctrl+U clears the draft and `?` then opens the key list with the `Ctrl+U Clear` row, that Esc closes help and Esc again leaves typing, that a bare `1` on the page starts a message, and that Ctrl+D twice exits."
version: 1.0.15.0
---

# BOT-059 -- Start-up opens on the bot page with the composer focused

This document is the execution contract for `BOT-059`. It names the frame, the keys and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary once, builds a throwaway world holding one chat bot, and opens the screen at 60 columns by 30 rows or larger. Inside the screen the operator reads the launch frame, types `1 2 3 ?`, presses Ctrl+U, presses `?`, presses Esc twice, presses `1`, clears it with Ctrl+U and presses Ctrl+D twice. The Evidence section records what each turn showed.

### Why This Matters

The first key an operator presses is often the first character of a message, and that character can be a digit. If a bare digit switched tabs in the main context, the first character would leave the composer and the operator would be typing into a view they did not choose. The screen keeps switching between open-bot tabs on `Ctrl+Left` and `Ctrl+Right` and closing one on `Ctrl+W`, keeps `?` as a letter while the draft holds text, and opens help only on an empty draft. Opening on the bot page with the composer already typing means the first frame is the one the operator can act in, and the two-press exit gives the operator a frame to read before the screen leaves.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the launch frame on the bot page, the typing path that keeps every character in the draft, the empty-draft help key, the two Esc steps out of help and typing, the bare digit that starts a message on the page, and the two-press exit.
- Real user request: `Open the bots screen and show me it starts on the bot page with the composer taking what I type, that a message can start with a digit, and that two Ctrl+D presses leave.`
- Prompt: `Open the bots screen and show me it starts on the bot page with the composer taking what I type, that a message can start with a digit, and that two Ctrl+D presses leave.`
- Expected execution process: build the release binary, build the throwaway world, open the screen at 60x30 or larger, then read the launch frame, type `1 2 3 ?`, press Ctrl+U, press `?`, press Esc twice, press `1`, press Ctrl+U and press Ctrl+D twice.
- Expected signals: the start header's name `bots`, its key rows `/`, `/bots`, `Ctrl+N`, `Ctrl+T` and `Ctrl+D`, and the line `pb-chat has no conversation yet. Write a message to start one.`, with a bare `❯` in the input on the launch frame, with no header line, no tab row and no key legend bar anywhere on the page. The draft `1 2 3 ?` in the composer with the bot page still active and no help panel. The `Ctrl+U Clear` row in the key list after Ctrl+U and `?`. No caret in the input after the second Esc leaves typing. `❯ 1` in the composer after `1`. The screen closing after the second Ctrl+D. An empty transcript.
- Desired user-visible outcome: the operator sees the screen open on the bot page with the composer taking the first character, every typed character kept, help only on an empty draft and the screen leaving on the second Ctrl+D.
- Pass/fail: PASS if every named string appears in the turn named for it, typing keeps `1 2 3 ?` in the draft, `?` opens help only on the empty draft, the second Esc leaves typing, a bare `1` starts a message, two Ctrl+D presses close the screen and the transcript stays empty. FAIL if the screen opens on another bot or with no composer, a typed character is swallowed, the shown bot changes or help opens while the draft holds text, `?` fails to open help on the empty draft, the composer text differs, a bare `1` changes the shown bot, one Ctrl+D leaves or the transcript holds a message.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Open the bots screen and show me it starts on the bot page with the composer taking what I type, that a message can start with a digit, and that two Ctrl+D presses leave.`

Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Screen size.** Open the terminal at 60 columns by 30 rows or larger. Under three rows the start header folds to the single line `? help`, so a smaller screen cannot show the strings this scenario reads.

### Commands

Run from the repository root in a POSIX shell. One block, five turns.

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
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
echo "screen exit=$?"
# 3. Read the conversation file the screen would have written to: it typed and cleared, and sent nothing.
pbots chat pb-chat --transcript --json; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the first frame opens on the bot page

- Expected: once the first status and chat reads have landed, no row stands above the transcript: no header line, no page name, no schedule line, no open-bot tab row and no key legend bar. The page carries the start header with the composer at its foot.
- Expected: the start header names the app `bots`, then draws its key rows: `/` for commands, `/bots` to see 1 bot, `Ctrl+N` to open the next bot that needs you, `Ctrl+T` to read each step and `Ctrl+D` twice to leave.
- Expected: the line under the key rows reads `pb-chat has no conversation yet. Write a message to start one.`
- Expected: the composer reads a bare `❯` between two accent rules, the caret after the prompt glyph and no hint words, because the draft is empty and no question waits.

### Turn 2 -- typing `1 2 3 ?` keeps every character in the draft

- Expected: the composer reads `❯ 1 2 3 ?`, so every key landed in the draft, digits included.
- Expected: no help panel is drawn and the start header stays, because the header draws while the conversation holds no message yet and a draft is not a message.

### Turn 3 -- Ctrl+U clears the draft and `?` opens help

- Expected: after Ctrl+U the draft is gone and the composer reads a bare `❯` again, with the screen still typing.
- Expected: then `?` opens the help panel. It opens on the few main keys, and its page key list under `All keys here` holds the row `Ctrl+U Clear` with its description `Clear the whole draft and keep it in the history`, so the key opened on the empty draft. At 60 columns the row is below the first view of the list: press `PgDn` until it shows.

### Turn 4 -- Esc closes help, Esc again leaves typing, and a bare `1` starts a message

- Expected: the first Esc closes the help panel and the composer still reads a bare `❯`, so the screen is still typing with an empty draft.
- Expected: the second Esc leaves typing: the composer still reads a bare `❯` and the caret leaves the input row, the draft kept.
- Expected: `1` starts a message: the composer takes the keys and reads `❯ 1`. Press Ctrl+U to clear it.
- Expected: the source agrees with the frame. The page and main contexts bind `Ctrl+Left` and `Ctrl+Right` to the previous and next open bot, `Ctrl+W` to closing the shown bot's tab and `Tab` to opening the bots list, and the only digit row is the overlay's `1-9 Choose`, so a bare `1` on the page reaches the row that types a letter.

### Turn 5 -- Ctrl+D twice leaves the screen

- Expected: the first Ctrl+D draws `Second Ctrl+D quits` on the first quiet footer line under the input and the screen stays.
- Expected: the second Ctrl+D, pressed inside the two seconds the hint stands, closes the screen and returns to the shell, with `screen exit=0`.
- Expected: the transcript read prints a JSON object whose `"messages"` array is empty, with `exit=0`, because the screen typed a draft, cleared it and sent nothing.

### Expected

- The launch frame carries the start header's name `bots`, its five key rows and the line `pb-chat has no conversation yet. Write a message to start one.`, and a bare `❯` in the input, with no header line, tab row or key legend bar on the page.
- Turn 2 keeps `1 2 3 ?` in the draft with no help panel.
- Turn 3 clears the draft and opens the key list with its `Ctrl+U Clear` row.
- Turn 4 leaves typing on the second Esc, and a bare `1` starts a message.
- Turn 5 draws `Second Ctrl+D quits`, then closes the screen with `screen exit=0` and an empty transcript.

### Evidence

Each turn's screen text as it appeared: the launch frame in full, the composer row after every key in turn 2, the composer row and the `Ctrl+U Clear` row of the key list after Ctrl+U and `?`, the composer row after each Esc and after `1`, the first footer line after the first Ctrl+D, the shell prompt with `screen exit=0` and the transcript JSON with its empty `messages` array and its `exit=0`. The whole terminal transcript of the command block, with every `exit=` line, is the record of the run.

### Pass / Fail

- **Pass**: every string named for turn 1 is on the launch frame, the draft holds `1 2 3 ?` with the bot page still active and no help panel, Ctrl+U empties the composer, `?` on the empty draft opens the key list with its `Ctrl+U Clear` row, the first Esc closes it, the second Esc leaves typing, `1` starts a message and two Ctrl+D presses close the screen with `screen exit=0` and an empty transcript.
- **Fail**: the screen opens on another bot or with no composer, a typed character is swallowed, the shown bot changes or help opens while the draft holds text, `?` does not open help on the empty draft, the composer text differs, a bare `1` changes the shown bot, one Ctrl+D leaves or the transcript holds a message.
- **Skip**: only when no interactive terminal is available, `cargo` is missing or the release binary fails to build, naming which of the three is the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is absent. Confirm it sits at `.skilled/skills/system-skilled-bots/app`.
2. A compile error: read the error and the file it names before running the screen again.
3. The start header reads `? help`: the pane is under three rows. Resize to 60x30 or larger.
4. The page reads `pb-chat · 1 bot ready` with `Loading the conversation.`: the first chat read has not landed. Wait for the next frame.
5. The screen opens on another bot or with no bot chosen: read `start_state` and its `start_on_chat` field and the `chat_first_choice` branch.
6. No caret stands in the input at launch: the start-up choice did not enter typing. Read the start-up branch that sets `ChatMode::Typing`.
7. A digit in turn 2 leaves the draft or changes the shown bot: a row matches the digit ahead of the printable row. Read the composer rows in `keys/chat.rs`.
8. `?` opens help with text in the draft: the row lost its empty-draft condition. Read the `?` row in `keys/chat.rs`.
9. One Ctrl+D leaves the screen: the hint was already armed by a press the operator did not intend, or the two presses were more than two seconds apart. Read the exit arm and the hint lifetime.
10. The transcript holds a message: a key sent the draft. Read the send row and the keys the run pressed.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/startup-chat-first.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/mod.rs` | The start-up state |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | The composer's typing mode |
| `.skilled/skills/system-skilled-bots/app/src/update/shell.rs` | The help close |
| `.skilled/skills/system-skilled-bots/app/src/state/context.rs` | The exit hint |
| `.skilled/skills/system-skilled-bots/app/src/keys/` | The typing rows, the empty-draft help row, the exit row and the overlay's digit row |
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | The start header: the name, the key rows and the line that says how to begin |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The composer rows: a bare `❯` on the conversation page, with hint words only when a question waits or a refusal is held |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | `draw_shell` draws a conversation over the whole terminal, with no header line, bots column, tab row or key legend bar |
| `.skilled/skills/system-skilled-bots/app/src/components/help_panel.rs` | Draws the key list the `?` opens |

The start-up state is `start_state` in `.skilled/skills/system-skilled-bots/app/src/state/mod.rs`, the typing choice is `chat_first_choice` in `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` and the exit hint is `exit_hint_text` in `.skilled/skills/system-skilled-bots/app/src/state/context.rs`.

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-059
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/startup-chat-first.md`
