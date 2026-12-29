---
title: "BOT-193 -- The command menu offers each waiting question as an answer entry and finds a key by its first letters"
description: "This scenario proves that a waiting item draws in the command menu as `answer` beside `<bot>: <question>`, after the commands and before the keys, that choosing the entry lands on the same question prompt `Ctrl+N` opens with nothing sent, and that typing `nq` lists an answer whose question holds the letters in a run above `Ctrl+N Next question`, whose matched letters draw bold, with `Enter` armed only once an arrow picks the row."
version: 1.0.11.0
---

# BOT-193 -- The command menu offers each waiting question as an answer entry and finds a key by its first letters

This document is the execution contract for `BOT-193`. It names the world, the keys and what the screen must show, and it gives one bash block that drives the screen and reads every frame from a private tmux server.

---

## 1. OVERVIEW

The operator builds a throwaway world with one bot, `pb-digest`, and its shipped stand-in executor, which parks the decision `Can you unquote it?`. They open the screen at 140 columns by 40 rows in a private tmux server, where the waiting question opens by itself. They press `Esc` to close it and then `/`, and the command menu lists the waiting item as the `answer` entry `pb-digest: Can you unquote it?`, standing among the commands and before the keys. Typing `answer` puts that entry first, above the two filters whose words also open with it, and `Enter` lands where `Ctrl+N` lands: the open question on its card, with nothing sent. Typing `nq` lists the same answer because its question holds the letters inside `unquote`, above `Ctrl+N Next question`, whose `N` and `q` draw bold. `Enter` alone runs nothing until an arrow picks a row.

The scenario runs once, with the shipped stand-in executor: the bot parks its question, so no model is called.

### Why This Matters

`Ctrl+N` walks the waiting questions in age order, so reaching a named one takes as many presses as it stands deep, and typing a bot's name can put a verb first. The menu's `answer` entries put each question one word away and land on the prompt the walking key opens. The three ranking tiers then keep a loose first-letters guess from running a command the operator did not mean, which is why it waits for an arrow.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the menu lists each waiting question as an `answer <bot>: <question>` entry between the commands and the keys, that choosing it lands where `Ctrl+N` would and sends nothing, and that first letters list an entry after every run of letters, bold its matched letters and arm no row.
- Real user request: `Show me which question my bot is waiting on, and let me pick it from the command menu instead of pressing Ctrl+N until I reach it.`
- Prompt: `Show me which question my bot is waiting on, and let me pick it from the command menu instead of pressing Ctrl+N until I reach it.`
- Expected execution process: build the world with one bot whose stand-in parks `Can you unquote it?`, park it, open the screen at 140x40 in a private tmux server, press `Esc` and `/`, read the menu, type `answer` and press `Enter`, read the prompt, press `Esc` and `Ctrl+N` and compare the two, read the inbox, press `Esc`, `/` and `nq`, read the list plain and with escapes, press `Enter`, press `Down` twice and `Enter`, then `Esc` and `Ctrl+D` twice.
- Expected signals: the `answer` row reads `pb-digest: Can you unquote it?`, standing among the command rows ahead of the key rows, with `? Help` carrying `Open this list of keys for what you are on`. `/answer` leaves `answer` armed on the first row. `Enter` opens the question on `pb-digest`'s page as a screen in the place of the input, under one plain rule with no title word on it, with `pb-digest asks`, the question `Can you unquote it?`, the rows `1. Yes`, `2. No` and `3. Something else`, and a quiet keys row under the lower rule reading `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`, with the page's two footer lines under the screen and no `Enter` sending while nothing is chosen. `Ctrl+N` opens the same prompt and the inbox line still starts `open`. `/nq` lists `answer` above `Ctrl+N Next question`, the `N` of `Next` and the `q` of `question` opening `\x1b[1m`, and `Enter` changes nothing. Two `Down` presses mark `Ctrl+N Next question` on the second row, and `Enter` opens the same prompt.
- Desired user-visible outcome: the operator picks a waiting question by name from the menu, sees the same prompt the walking key opens, and sees why a first-letters guess is listed without being run by `Enter`.
- Pass/fail: PASS if every expected line holds in both the plain and the styled capture. FAIL if the `answer` entry is missing or draws among the keys, choosing it answers or lands anywhere `Ctrl+N` would not, `/nq` misses the answer row or ranks it below the key, a matched letter draws plain, `Enter` runs a row, or an arrow cannot arm the entry.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me which question my bot is waiting on, and let me pick it from the command menu instead of pressing Ctrl+N until I reach it.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bot under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **The stub parks, it never calls a model.** `STUB:decide=Can you unquote it?` makes the shipped stand-in print the decision marker, so the park ends with `exit=5` and an open item. A park that prints `exit=0` answered instead.

> **tmux, no window.** Every key is sent and every frame read on a private tmux server whose socket and session are named `bot-193`, so the run needs no display and never touches another session. A key that follows typed text at once reads as part of a paste, so each `Enter` waits a moment after its text.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and drives every turn, the second removes the world and removes the two helpers.

```bash
# 1. A throwaway world with one bot whose stand-in parks a decision.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-digest" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-digest\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nPrepare the notes.\nSTUB:decide=Can you unquote it?\n' > "$W/checkout/bots/pb-digest/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bot"
# Two launchers: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-digest >/dev/null 2>&1; echo "exit=$?"
# The park names its item and exits 5, the code for a run waiting on a decision.
"$W/pbots" run pb-digest; echo "exit=$?"

# 2. Every tmux call names this run's own server and session, which start on no user config.
T="tmux -L bot-193 -f /dev/null"
# wait_for <text> <seconds>: polls the pane until the text shows, and prints found or missing.
wait_for() { i=0; while [ $i -lt $(( $2 * 5 )) ]; do $T capture-pane -p -t bot-193 | grep -qF -- "$1" && { echo "found: $1"; return 0; }; sleep 0.2; i=$((i+1)); done; echo "missing: $1"; return 1; }
# shot <name>: saves the pane as text and with its escapes.
shot() { $T capture-pane -p -t bot-193 > "$W/$1.txt"; $T capture-pane -p -e -t bot-193 > "$W/$1.ans"; echo "saved: $W/$1.txt"; }

# Turn 1: 140x40, the menu read with an empty filter.
$T new-session -d -s bot-193 -x 140 -y 40 "$W/pui"
# The transcript shows the question's text before it opens, so the wait names its first reply.
wait_for "1. Yes" 30
# The question opens by itself: one Escape closes it and leaves the page at rest.
$T send-keys -t bot-193 Escape; sleep 0.5
$T send-keys -t bot-193 -l '/'; sleep 1; shot turn1

# Turn 2: the filter names the entry, Enter lands on its prompt.
$T send-keys -t bot-193 -l 'answer'; sleep 0.6; shot turn2typed
$T send-keys -t bot-193 Enter; sleep 1; shot turn2

# Turn 3: Esc leaves the prompt, Ctrl+N opens the same one, and the inbox still reads open.
$T send-keys -t bot-193 Escape; sleep 0.5
$T send-keys -t bot-193 C-n; sleep 1; shot turn3
"$W/pbots" inbox; echo "exit=$?"

# Turn 4: Esc, /, nq lists the answer above the key and Enter runs nothing.
$T send-keys -t bot-193 Escape; sleep 0.5
$T send-keys -t bot-193 -l '/'; sleep 0.5
$T send-keys -t bot-193 -l 'nq'; sleep 1; shot turn4
$T send-keys -t bot-193 Enter; sleep 0.6; shot turn4enter

# Turn 5: the first Down arms the first row, the second marks the key, Enter opens the prompt.
$T send-keys -t bot-193 Down; sleep 0.4; shot turn5first
$T send-keys -t bot-193 Down; sleep 0.5; shot turn5
$T send-keys -t bot-193 Enter; sleep 1; shot turn5landed
$T send-keys -t bot-193 Escape; sleep 0.5
$T send-keys -t bot-193 C-d; sleep 0.5; shot turn5exit
$T send-keys -t bot-193 C-d; sleep 1
# The screen leaves on the second press, so its server is already gone; this ends a leftover alone.
$T kill-session -t bot-193 2>/dev/null || true
```

```bash
# Last. Remove the throwaway world and the two helpers.
rm -rf "$W" && unset -f wait_for shot
```

### Turn 1 -- the menu offers the waiting question as an answer entry

- Action: wait for the question to open by itself, press `Esc` to close it, then press `/`.
- Expected: the menu rides in a list under the input, between the input's lower rule and the footer, drawing at most five rows around the picked one and no title line. The `answer` row reads `pb-digest: Can you unquote it?`, standing among the commands, under the `steps` row, and ahead of the key rows. The empty filter arms the menu's first row, so `run` is the only menu entry that starts with `→` and draws in the picked weight. A quiet count row `(1/<n>)` stands under the entries. The picked row draws no band and no `❯`, so read its weight with `capture-pane -e`.

### Turn 2 -- choosing the entry lands where Ctrl+N would and sends nothing

- Action: type `answer`, then press `Enter`.
- Expected: while typing, the input row reads ` ❯ /answer`, and the first row reads `answer` with `→` in front and the picked weight beside `pb-digest: Can you unquote it?`, armed because the filter starts the entry's own name. The filters `answered today` and `is:answered` follow it without the `→`.
- Expected: after `Enter` the menu is gone and the question on `pb-digest`'s page is open as a screen in the place of the input: one plain rule on top with no title word on it, `pb-digest asks` with the deadline, the question `Can you unquote it?`, then `1. Yes`, `2. No` and `3. Something else`, with the page's two quiet footer lines under the screen and no status bar drawing to name `Esc Later`. No `Enter` sends while nothing is chosen.

### Turn 3 -- Ctrl+N opens the same prompt, and the item still waits

- Action: press `Esc`, then `Ctrl+N`, then in a second shell run `"$W/pbots" inbox; echo "exit=$?"` with `W` set to the world path.
- Expected: `Esc` closes the question and its card stays on the page. `Ctrl+N` opens the same question the menu entry opened, with `pb-digest asks`, `Can you unquote it?` and the same three choices.
- Expected: the second shell prints one line that starts `open`, names the item id and `pb-digest`, and carries `Can you unquote it?` on the tab-indented line below it, then `exit=0`. A line on stderr also says `inbox` is now `bots list` and the old name keeps working. Nothing has been answered.

### Turn 4 -- first letters list the entry last, bold its letters and arm nothing

- Action: press `Esc`, `/`, then type `nq`.
- Expected: the input row reads ` ❯ /nq`. The first row reads `answer` beside `pb-digest: Can you unquote it?` and starts with no `→` and no picked weight: its question holds `nq` inside `unquote`, so it draws in the inside-a-word tier, ahead of the key. The second row reads `Ctrl+N Next question` beside `Open the next question waiting on you` and carries no `→` either, because no name holds `nq` in a run and the row is listed by its first letters alone.
- Expected: read with `capture-pane -e`, the `N` of `Next` and the `q` of `question` each open `\x1b[1m` and close it at once, while `Ctrl+N ` and the `ext ` between them and the `uestion` after them stay plain: every matched letter draws bold and no other letter of the entry does.
- Expected: `Enter` changes nothing. The menu stays open with the same ` ❯ /nq` input row, no prompt opens and no row runs, because a filter that matches inside a word or by first letters arms no row.

### Turn 5 -- the arrow arms the entry, and Enter opens the prompt it names

- Action: press `Down`, `Down`, `Enter`, then `Esc`, then `Ctrl+D` twice.
- Expected: the first `Down` arms the list at its first row, so `answer` starts with `→` and draws in the picked weight. The second `Down` moves them to the second row, `Ctrl+N Next question`.
- Expected: `Enter` closes the menu and opens the same question with `Can you unquote it?`, the landing `Ctrl+N` gives. `Esc` closes it, the first `Ctrl+D` draws `Second Ctrl+D quits` on the footer's first line, and the second leaves the screen.

### Expected

- `answer` beside `pb-digest: Can you unquote it?`, standing among the command rows ahead of the key rows, with `? Help` carrying `Open this list of keys for what you are on`.
- `/answer` with `answer` on the first of its rows and `answer` armed on the first row, and `Enter` opening the question with `Can you unquote it?` on the bot page with nothing sent.
- `Ctrl+N` opening the same prompt, and the inbox line still starting `open` with `exit=0`.
- `/nq` listing `answer` above `Ctrl+N Next question`, the `N` of `Next` and the `q` of `question` inside `\x1b[1m`, and `Enter` running nothing.
- Two `Down` presses arming `Ctrl+N Next question` on the second row, and `Enter` opening the same prompt.

### Evidence

Copy the menu frame of turn 1, the `/answer` frame and the prompt after its `Enter`, the prompt after `Ctrl+N`, the plain and escaped frames of `/nq` before and after `Enter`, the frame after the second `Down`, and the second shell's inbox line with its exit. The item id in the inbox line must be the one the park named.

### Pass / Fail

- **Pass**: every expected line above holds in the plain and the escaped capture.
- **Fail**: the `answer` entry is missing or draws among the keys, choosing it answers or lands anywhere `Ctrl+N` would not, `/nq` misses the answer row or ranks it below the key, a matched letter draws plain, `Enter` runs a row, or an arrow cannot arm the entry.
- **Skip**: no interactive terminal or tmux, the release binary missing at its path, or the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, naming the blocker.

### Failure Triage

1. The menu lists no `answer` row: the inbox read has not landed. Close the menu, wait one more poll, up to ten seconds, and open it again.
2. The `answer` row is listed but `Enter` runs a verb: the filter was empty, so the first command row was armed. Type the entry's own name, `answer`, before `Enter`, or press `Down` to move the band onto it.
3. `/nq` lists `Ctrl+N Next question` but not the answer row: the item's question holds no `nq` in a run. The world's question is `Can you unquote it?`, whose `unquote` holds it, so read `"$W/pbots" inbox` and check the question it prints.
4. `Enter` after `/nq` runs a row: a word-start match armed it. The answer's question word never counts, so the bot's name must not open with `nq`. The world's bot is `pb-digest`.
5. The matched letters draw plain: the frame was read without `-e`, which drops the bold with the rest of the escapes.
6. The second `Ctrl+D` does not leave: the first press draws `Second Ctrl+D quits` for one to two seconds, so press again while it stands.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/menu-answer-entries-and-initials.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | `Command::Answer`, the `answer` entries with their `<bot>: <question>` detail in oldest-first order, `initials_at` and the third ranking tier, `palette_armed` |
| `.skilled/skills/system-skilled-bots/app/src/components/palette_panel.rs` | `matched_letters` returns every matched position and the entry line bolds each one |
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `waiting_items` orders the entries oldest first and skips answered and pending items |
| `.skilled/skills/system-skilled-bots/app/src/update/shell.rs` | Choosing an `answer` entry closes the menu and calls `open_card`. The first arrow with no row armed arms the first row |
| `.skilled/skills/system-skilled-bots/app/src/update/lists.rs` | `open_next_waiting` picks the next question and `open_card` shows its bot's page with the question open |
| `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs` | The `? Help`, `Ctrl+N Next question` and other labels and descriptions the menu lists |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | `the_menu_ranks_an_initials_hit_after_every_run_of_letters` and `an_initials_hit_waits_for_an_arrow_before_enter_runs_it` |
| `.skilled/skills/system-skilled-bots/app/src/update/attention_tests.rs` | `the_menu_lists_each_waiting_item_oldest_first` and `a_menu_answer_lands_where_alt_n_would` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-193
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/menu-answer-entries-and-initials.md`
