---
title: "BOT-120 -- The screen draws three bands, the bots panel, the open-bot tabs and a status bar of keys"
description: "This scenario proves that the screen draws the header line with the brand, the waiting count and the key to the next question, a full-width rule under it, the bots panel beside the open bot's page with its open-bot tab row and open question card, and a status bar that names only keys, with the counts on the bots panel headings, at 132x30 and 80x24 and under mono and ASCII."
version: 1.0.10.0
---

# BOT-120 -- The screen draws three bands, the bots panel, the open-bot tabs and a status bar of keys

This document is the execution contract for `BOT-120`. It names the world, the sizes and what each band must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one asking bot, parks its question and opens the screen at 132 columns by 30 rows. Row 0 is the header line: ` BOTS` at the left and the `1 needs you` count after it. `Ctrl+N Next question` stands at the right edge only while a question waits that is not open. An `Updated` age stands there only from one minute. Row 1 is one full-width grey rule. On row 2 the bots panel opens with its title `BOTS  1` at the left while the page's title row carries the open-bot tab row: one tab per open bot with its state glyph, shown name and `×` close mark, the shown tab in reverse video. The bot's waiting question is already open on its card. The last row is the status bar, which names the keys that act now and nothing else: the waiting bot is marked on the bots panel's `NEEDS YOU  1` heading, never on the status bar or the tab row. The operator resizes to 80 by 24, closes the question and opens it again with `Ctrl+N`, and opens the screen again under `NO_COLOR=1` and under `--ascii`.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The screen draws three bands: the header line, the body and the status bar. The body holds the grouped bots panel and the shown bot's page, with the open-bot tab row on the page's title row. Group counts stand on the bots panel's headings, the waiting count stands on the header line, and the last row keeps the keys, so the counts stay off the status bar and the frame keeps clean edges between its parts.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the three bands, the bots panel, the open-bot tab row and the status bar of keys, at a wide and a common size and under mono and ASCII.
- Real user request: `Show me the screen's frame: where the tabs, the panel and the keys stand, and where the counts went.`
- Prompt: `Show me the screen's frame: where the tabs, the panel and the keys stand, and where the counts went.`
- Expected execution process: build the binary, make the world, park one question, open the screen at 132x30, read the three bands and the open-bot tab row, resize to 80x24, read them again, close the question with `Esc`, press `Ctrl+N` and read the card, close it with `Esc`, leave with `Ctrl+D` twice, then open the screen under `NO_COLOR=1` and under `--ascii` and read the first rows and the tab row.
- Expected signals: the park prints `exit=5`. Row 0 reads ` BOTS` at the left with the `1 needs you` count after it and no `Updated` age. Row 1 is one unbroken full-width grey rule. On row 2 the bots panel opens with `BOTS  1` at the left and the page's title row carries the single open-bot tab `? pb-ask ×` with the shown tab in reverse video. The page shows the day, the run row `? asked you a question` with `Ctrl+T Steps` at its right end and the open question card titled `QUESTION` with `pb-ask asks`, `Ship the pane notes?`, the block `Change` and its numbered replies. The last row holds keys only and no `needs you` or waiting count. At 80x24 the panel still stands beside the page and the open-bot tab row still draws `? pb-ask ×`. The card's replies are `1  Yes`, `2  No` and `3  Something else`, and the status bar names `1-3 Choose`, `Esc Later`, `Ctrl+T Steps` and `Tab Bots` after its `ANSWER` chip, with no `Enter` while nothing is chosen. The first `Ctrl+D` draws `Second Ctrl+D quits` at the bar's right end. Under `--ascii` the rules draw `-`, the divider draws `|` and the tab close mark draws `x`, with no byte at or above 0x80.
- Desired user-visible outcome: the operator finds the open-bot tab row on the page's title row, the bots panel by its title and headings, the waiting count on the header line and the keys on the last row.
- Pass/fail: PASS if every expected signal holds. FAIL if a count or needs-you notice draws on the status bar or the open-bot tab row, or a band draws in another band's row.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the screen's frame: where the tabs, the panel and the keys stand, and where the counts went.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question differently still passes when the frame holds, because the turns check where the screen draws things, not the words.

> **The sizes matter.** Open the terminal at 132 columns by 30 rows: a terminal window resize, or under tmux `tmux resize-window -x 132 -y 30`. The bots panel stands beside the page from 60 columns, and below 60 columns the list or the page has the whole body.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world. VARIANT=stub uses the shipped stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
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
# 3. Turn 5: open the screen in mono, read rows 0 and 1 and the tab row, press Ctrl+D twice; then the same under --ascii.
NO_COLOR=1 "$W/pui"
"$W/pui" --ascii
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the header line, the rule and the open-bot tab row at 132x30

- Action: read rows 0, 1 and 2 of the launch frame.
- Expected: row 0 reads ` BOTS` at the left and the `1 needs you` count after it, with no state word. Its right end is empty while the one waiting question is open.
- Expected: row 1 is one unbroken full-width grey rule.
- Expected: row 2 carries the bots panel's title `BOTS  1` at the left and the page's open-bot tab `? pb-ask ×` at the right, with the shown tab in reverse video. No `Activity`, `Inbox`, `Routines` or `Chat` label draws, and the tab carries no count.

### Turn 2 -- the bots panel, the open card and the status bar

- Action: read the body and the last row, pressing nothing.
- Expected: the bots panel lists the shown bot under its `NEEDS YOU  1` heading on two lines: the mark and `pb-ask`, then the age and the open question `Ship the pane notes?`.
- Expected: the page shows `Today` and the run row `? asked you a question` with `Ctrl+T Steps` at its right end. The question opened by itself, so its card titled `QUESTION` holds the keys, with `pb-ask asks`, its deadline, `Ship the pane notes?`, the block `Change` with `pb-ask works in your checkout. Its changes are not measured.`, `1  Yes`, `2  No`, `3  Something else` and `pb-ask starts nothing until you answer.` It is a `QUESTION` and no `PERMISSION`, because the run showed no command and the sentence names no action that needs a yes.
- Expected: the status bar reads `ANSWER    1-3 Choose    Esc Later    Ctrl+T Steps    Tab Bots`. In the first second it may read `Enter Read on` until the whole card was drawn.
- Expected: the last row holds keys only and no `needs you` and no waiting count.

### Turn 3 -- 80x24 keeps the panel beside the page and the tab row

- Action: resize to 80 columns by 24 rows and read rows 0, 1 and 2 and the last row.
- Expected: row 0 still carries ` BOTS` at the left with the `1 needs you` count after it, row 1 is the full-width rule, and row 2 still carries `BOTS  1` at the left with `? pb-ask ×` in the page's title row.
- Expected: the bots panel still stands beside the page from 60 columns and the last row still holds keys only.

### Turn 4 -- Ctrl+N opens the closed card again and the exit hint stands on one row

- Action: press `Esc`, read the card, press `Ctrl+N`, read the card and the last row, press `Esc`, then press `Ctrl+D`.
- Expected: the first `Esc` closes the question: the question rests under its head `? pb-ask asks` with `Ship the pane notes?` and no reply line, the schedule line `Schedule   On demand` stands under the tab row again with no edit or pause key after it, the header's right end reads `Ctrl+N Answer`, the composer reads `❯ Answer pb-ask` and the status bar opens on `READ    Enter Type`.
- Expected: after `Ctrl+N` the card is open again with the same three replies, and the status bar names `↑↓ Choose`, `Esc Later`, `Ctrl+T Steps` and `Tab Bots` after its `ANSWER` chip, with no `Enter`.
- Expected: after `Esc` and the first `Ctrl+D`, `Second Ctrl+D quits` stands at the right end of the last row. The second `Ctrl+D` leaves.

### Turn 5 -- mono and ASCII keep the edges

- Action: from step 3, open the screen under `NO_COLOR=1`, read row 0 and the open-bot tab row, leave with `Ctrl+D` twice. Open it under `--ascii`, read row 0, row 1 and the tab row, leave the same way.
- Expected: under `NO_COLOR=1` no cell carries a colour, the ` BOTS` brand stays bold, the shown open-bot tab still draws in reverse video with its state glyph, name and `×`, and the rules and the panel's heading counts stay.
- Expected: under `--ascii` the rules draw `-`, the divider draws `|`, the tab's close mark draws `x`, the question card draws its corners as `+` and the rule under the title row crosses the divider in a `+`, the waiting mark draws `!`, and no byte at or above 0x80 draws.

### Expected

- `exit=5` for the park.
- Row 0 holds ` BOTS` at the left with the `1 needs you` count after it. `Ctrl+N Answer` stands at its right end once `Esc` put the question off.
- Row 1 is the full-width grey rule. Row 2 holds the panel title `BOTS  1` and the open-bot tab row `? pb-ask ×` in reverse video.
- The bots panel carries the waiting count on its heading, the shown bot draws its name line and its second line with the age and the question, and the last row holds only keys, a toast or the exit hint.
- At 80x24 the panel still stands beside the page with its tab row.
- The open card draws its numbered replies and the bar names `Esc Later`, with no `Enter` or `Ctrl+D Exit` among its keys.
- Mono keeps the rules, the weights and the reverse-video shown tab. ASCII draws `-`, `|`, `x`, `!` and `+`.

### Evidence

Copy rows 0, 1, 2 and the last row at 132x30 and at 80x24, the card and the last row at launch, after `Esc` and after `Ctrl+N`, the last row with `Second Ctrl+D quits`, and row 0 with the tab row of each of the two step 3 launches. Copy the park line with its exit. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a count or notice draws on the last row or on the open-bot tab row, the panel drops its title or the shown bot's second line, or the ASCII frame draws a box glyph.

### Failure Triage

1. Row 0 carries counts beside the brand: the binary is older than this change. Rebuild with step 1.
2. The waiting bot counts zero on the panel: the inbox read has not landed or the question was answered. Wait one poll.
3. No panel at 132 columns: the window is narrower than it looks. Read `tput cols`.
4. No `? pb-ask ×` tab draws: the status read named no bot, so no tab opened. Wait one poll.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/crisp-panes.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs` | The three bands: header line, body and status bar |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs` | The header line's brand, its counts and flags at the left and the next question or the updated age at the right edge |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | The open-bot tab row: one tab per open bot with its state glyph, shown name and close mark, the shown tab in reverse video |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs` | The bots panel's headings, counts and two lines per bot |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs` | The question card, resting and open |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The composer's prompt and hint |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/rule.rs` | The plain pane rule with no box and no corner |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/status_line.rs` | The status bar's keys at the left, and a toast, failure or exit hint at the right |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs` | The panel, tab row, overflow and chrome tests |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-120
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/crisp-panes.md`
