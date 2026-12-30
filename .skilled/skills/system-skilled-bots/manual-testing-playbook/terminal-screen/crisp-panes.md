---
title: "BOT-120 -- The conversation draws over the whole terminal and the bots list opens in the place of the input"
description: "This scenario proves that the conversation draws over the whole terminal with no header line, no bots panel, no open-bot tab row and no status bar, that the open question stands as a screen in the place of the input at 132x30 and 80x24, that the bots list opens in the place of the input with its own title row and key line, and that the frame keeps its edges under mono and ASCII."
version: 1.0.18.0
---

# BOT-120 -- The conversation draws over the whole terminal and the bots list opens in the place of the input

This document is the execution contract for `BOT-120`. It names the world, the sizes and what each part of the page must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one asking bot, parks its question and opens the screen at 132 columns by 30 rows. The conversation draws over the whole terminal: no header line, no bots panel beside the page, no open-bot tab row and no status bar draw at any width. No day line stands above the turns, because every item is today's, and the bot's waiting question is already open as a screen in the place of the input. Once the question is closed, the input stands between two full-width rules at the foot with the two quiet footer lines under them. The waiting bot is marked in the bots list, which opens in the place of the input with `Tab` or `Alt+S`: the `? 1 needs you` count at the title row's right edge, never on a bar. The operator resizes to 80 by 24, closes the question and opens it again with `Ctrl+N`, opens the bots list with `Tab`, and opens the screen again under `NO_COLOR=1` and under `--ascii`.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The conversation draws over the whole terminal, first row to last, with no header line, no bots column, no tab row and no key legend row. The transcript opens on its first line with no header above it and no day line, because every item is today's, the input stands between two rules at the foot and two quiet footer lines stand under it. The bots list opens in the place of the input and carries its waiting count on its title row, so the page above keeps clean edges and keeps the draft it held.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the conversation over the whole terminal and the bots list in the place of the input, at a wide and a common size and under mono and ASCII.
- Real user request: `Show me the screen's frame: where the page, the list and the keys stand, and where the counts went.`
- Prompt: `Show me the screen's frame: where the page, the list and the keys stand, and where the counts went.`
- Expected execution process: build the binary, make the world, park one question, open the screen at 132x30, read the page and the open question, resize to 80x24, read them again, close the question with `Esc`, press `Ctrl+N` and read the question, close it with `Esc`, open the bots list with `Tab` and read it, close it with `Esc`, leave with `Ctrl+D` twice, then open the screen under `NO_COLOR=1` and under `--ascii` and read the first rows and the last row.
- Expected signals: the park prints `exit=5`. No header line draws on the conversation, so no ` BOTS` brand and no `1 needs you` count stand on the page, no full-width rule draws under a header line, and no day line stands above the turns because every item is today's. No bots panel and no open-bot tab row draw beside or above the page at 132x30, at 80x24 or at any width. The page shows the waiting row ` ✻ Waiting for your answer (asked HH:MM)` in the talk and the open question as a screen in the place of the input, between two plain rules with no title word on them, with `pb-ask asks` and its deadline at the right edge, `Ship the pane notes?` and its numbered replies. No status bar draws on the last row: a conversation draws no key legend row, and while the question holds the keys the page draws no input, with its two quiet footer lines under the screen. The replies are `1. Yes`, `2. No` and `3. Something else`. A quiet keys row under the lower rule reads `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`. No status bar names them. At 80x24 the page still draws over the whole terminal with no panel, tab row, header line or status bar. With the card closed, `Tab` opens the bots list in the place of the input: its title row reads `Bots (1)` with `? 1 needs you` at the right edge, one row stands for `pb-ask` with its mark, its status in whole words, the question `Ship the pane notes?` after them on the same row and its age at the right edge, and the keys line reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question` at 132 columns, dropping the `↑↓ move` hint first at 80. The first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line under the input. Under `--ascii` the rules draw `-` and no byte at or above 0x80 draws; the question screen draws no box, so no corners stand.
- Desired user-visible outcome: the operator finds the transcript opening on its first line with no header above it and no day line, the open question as a screen in the place of the input, the input between two rules at the foot once the question is closed, and the bots list in the place of the input by its title row, with the waiting count on the list rather than on any bar.
- Pass/fail: PASS if every expected signal holds. FAIL if a header line, bots panel, open-bot tab row or status bar draws on the conversation page, or a waiting count draws on the page's own rows.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the screen's frame: where the page, the list and the keys stand, and where the counts went.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question differently still passes when the frame holds, because the turns check where the screen draws things, not the words.

> **The sizes matter.** Open the terminal at 132 columns by 30 rows: a terminal window resize, or under tmux `tmux resize-window -x 132 -y 30`. The conversation draws over the whole terminal at every width, and the bots list opens in the place of the input at every width.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world. VARIANT=stub uses the shipped stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
# bot <id> <stub body> <external body> [timeout seconds]
bot() {
  mkdir -p "$W/checkout/bots/$1"
  if [ "$VARIANT" = external ]; then
    printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: %s}\n---\n%b\n' "$1" "${4:-180}" "$3" > "$W/checkout/bots/$1/BOT.md"
  else
    printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\n%b\n' "$1" "$2" > "$W/checkout/bots/$1/BOT.md"
  fi
}
bot pb-ask "Prepare the notes.\nSTUB:decide=Ship the pane notes?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the pane notes?"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-ask >/dev/null 2>&1
"$W/pbots" run pb-ask; echo "exit=$?"
# 2. Open the screen at 132 columns by 30 rows. Do turns 1 to 4, then press Ctrl+D twice.
"$W/pui"
# 3. Turn 5: open the screen in mono, read row 0 and the last row, press Ctrl+D twice, then the same under --ascii.
NO_COLOR=1 "$W/pui"
"$W/pui" --ascii
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the page and the open question at 132x30

- Action: read the first rows and the last row of the launch frame.
- Expected: no header line draws on a conversation, so no ` BOTS` brand and no `1 needs you` count stand on the page, and no day line stands above the turns because every item is today's (a day line draws only over a page that holds another day).
- Expected: no full-width rule draws under a header line, because no header line draws on a conversation.
- Expected: no bots panel and no open-bot tab row draw beside or above the page. The conversation is the whole terminal at every width, and the open question stands as a screen in the place of the input at the foot.

### Turn 2 -- the open question and the foot of the page

- Action: read the body and the last row, pressing nothing.
- Expected: no bots panel lists the shown bot beside the page at 132 columns or at any width. The waiting bot is marked in the bots list that `Tab` opens in the place of the input, by the `? 1 needs you` count on its title row, not on the page.
- Expected: the talk above the screen shows the waiting row ` ✻ Waiting for your answer (asked HH:MM)`, and no `Ctrl+T` key stands on any row of the page. The question opened by itself, so it holds the keys as a screen in the place of the input, with the conversation's rows above it: one plain rule on top across the full width with no title word on it and no box around the rows, `pb-ask asks` with its deadline at the right edge, `Ship the pane notes?`, the words `pb-ask works in your checkout. Its changes are not measured.`, and the replies `1. Yes`, `2. No`, `3. Something else`. A quiet keys row under the lower rule reads `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`. It asks an answer and no permission, because the run showed no command and the sentence names no action that needs a yes.
- Expected: no status bar draws on the last row. A conversation draws no key legend row, so no `ANSWER` chip and no `1-3 Choose`, `Esc Later` or `Tab Bots` labels stand there, and while the question holds the keys the page draws no input; its two quiet footer lines stand under the screen.
- Expected: the last row is the page's own last row and holds no waiting count. The count stands in the bots list, on its title row.

### Turn 3 -- 80x24 keeps the page whole and draws no chrome

- Action: resize to 80 columns by 24 rows and read the first rows and the last row.
- Expected: no day line stands above the turns, no full-width rule draws under a header line, and no panel title or tab draws at any row. The conversation is the whole terminal at 80 columns too.
- Expected: the last row still holds no status bar, and no panel stands beside the page from 60 columns or from any other width.

### Turn 4 -- Ctrl+N opens the closed question again and the exit hint stands on one row

- Action: press `Esc`, read the page, press `Ctrl+N`, read the card, press `Esc`, press `Tab` to open the bots list, read it, press `Esc` to close it, then press `Ctrl+D`.
- Expected: the first `Esc` closes the question: the question rests under its head `? pb-ask asks` with `Ship the pane notes?` and no reply line. A quiet row above the composer reads `Ctrl+] brings it back · typing does not answer the question`, and the composer reads a bare `❯` between its two rules with the two quiet footer lines under them. No schedule line and no tab row stand above the transcript at any width, and no header line draws, so nothing reads `Ctrl+N Answer` there. No row of the page carries a mode chip or a status-bar key label: no `READ` chip and no `Enter Type` label stand anywhere on the page.
- Expected: after `Ctrl+N` the question is open again as a screen in the place of the input with the same three replies, and the quiet keys row under the lower rule reads `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`. No status bar draws on the conversation, so no `ANSWER` chip and no `1-3 Choose`, `Esc Later`, `Ctrl+T Steps` or `Tab Bots` labels stand on any row; the page's two quiet footer lines stand under the screen.
- Expected: with the card closed, `Tab` opens the bots list in the place of the input. Its title row reads `Bots (1)` with `? 1 needs you` at the right edge, one row stands for `pb-ask` with its mark, its status in whole words, the question `Ship the pane notes?` after them on the same row and its age at the right edge, and the keys line reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question` at 132 columns, dropping the `↑↓ move` hint first at 80. `Esc` closes the list and gives the page back as it was left.
- Expected: after `Esc` and the first `Ctrl+D`, `Second Ctrl+D quits` stands on the first footer line under the input, which takes the place of the repository and the bot's name while it stands. The second `Ctrl+D` leaves.

### Turn 5 -- mono and ASCII keep the edges

- Action: from step 3, open the screen under `NO_COLOR=1`, read row 0 and the last row, leave with `Ctrl+D` twice. Open it under `--ascii`, read row 0 and the last row, leave the same way.
- Expected: under `NO_COLOR=1` no cell carries a colour, and no ` BOTS` brand, no open-bot tab and no panel heading draws on the conversation page, so none of them stays bold or in reverse video.
- Expected: under `--ascii` the rules draw `-` and no byte at or above 0x80 draws; the question screen draws no box, so no corners stand.

### Expected

- `exit=5` for the park.
- No header line draws on the conversation, so no brand, no count and no `Ctrl+N` key stand on the page, and no day line stands above the turns because every item is today's.
- No full-width rule draws under a header line, and no panel title or open-bot tab row draws at any row. The conversation is the whole terminal.
- The bots list opened in the place of the input carries the waiting count on its title row, the shown bot draws its one row with its mark, status words, the question after them on the same row and the age at the right edge, and the page's last rows hold no key legend: a toast or the exit hint takes the first footer line while one stands.
- At 80x24 the page still draws over the whole terminal, with no panel, tab row, header line or status bar.
- The open question draws its numbered replies on the screen in the place of the input, with a quiet keys row under the lower rule, and no status bar names `Esc Later` or any other key.
- Mono keeps the rules and the weights, and no reverse-video tab draws. ASCII draws `-` for the rules.

### Evidence

Copy the first rows and the last row at 132x30 and at 80x24, the question at launch, after `Esc` and after `Ctrl+N`, the bots list opened with `Tab`, the first footer line with `Second Ctrl+D quits`, and row 0 of each of the two step 3 launches. Copy the park line with its exit. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a header line, bots panel, open-bot tab row or status bar draws on the conversation page, a waiting count draws on the page's own rows, the bots list drops its title row or the shown bot's main row, or the ASCII frame draws a byte at or above 0x80.

### Failure Triage

1. Row 0 carries counts beside the brand: the binary is older than this change. Rebuild with step 1.
2. The waiting bot counts zero on the list: the inbox read has not landed or the question was answered. Wait one poll.
3. The page draws a header line or a status bar at 132 columns: the binary predates the conversation that draws over the whole terminal. Rebuild with step 1.
4. No bot row draws in the list: the status read named no bot yet. Wait one poll, then open the list again.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/crisp-panes.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/layout/frame.rs` | The three bands on the screens that keep them, and `body_rect`, which gives a conversation the whole terminal |
| `.skilled/skills/system-skilled-bots/app/src/components/header.rs` | The header line on the screens that keep one: its brand, counts and flags at the left and the next question or the updated age at the right edge. A conversation draws none of it |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `list_title_line`, `bot_line` and `list_keys_line`, the rows the bots list draws in the place of the input |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | `list_lines`, which draws the bots list: its title row, keys line, search row and one row per bot, with the question after the status words on the same row |
| `.skilled/skills/system-skilled-bots/app/src/components/question_card.rs` | The question screen in the place of the input and the card that takes the whole window |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The composer's prompt and hint, and the input between two rules on a conversation |
| `.skilled/skills/system-skilled-bots/app/src/components/rule.rs` | The plain rule with no box and no corner |
| `.skilled/skills/system-skilled-bots/app/src/components/status_line.rs` | The status line's parts: the exit hint, a toast, a failure or a finished run, which take the conversation's first footer line while one stands |
| `.skilled/skills/system-skilled-bots/app/tests/panes/tabs.rs` | The open bots order in the state: opening, switching and closing, with no view drawing the tabs above the page |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-120
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/crisp-panes.md`
