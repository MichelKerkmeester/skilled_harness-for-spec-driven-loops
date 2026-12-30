---
title: "BOT-174 -- A hostile, long or wide conversation title draws safely on the page"
description: "This scenario proves that a conversation title holding a terminal escape and a direction override draws as plain text with neither taking effect, and that a long title of wide characters is cut inside the page's text columns without breaking the frame."
version: 1.0.13.0
---

# BOT-174 -- A hostile, long or wide conversation title draws safely on the page

This document is the execution contract for `BOT-174`. It names the screen, the files and the behaviour it proves, and it gives the bash blocks an operator runs from a plain terminal, once with the stub executor and once with a real external executor.

---

## 1. OVERVIEW

The operator writes a title file by hand for the named conversation `standup`, holding an escape that would clear the screen and a right-to-left override, and renames `pb-chat`'s own conversation to 80 wide characters.

### Why This Matters

A title is text the screen did not write: a hand edit, a bug or a crafted file can put anything in it. If an escape in a title reached the terminal, a title could clear the screen or recolour what follows. If a wide title overran the page's text columns, the frame would tear at every width.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the hand-written title draws its words in order with no effect, and the wide title is cut with `…` inside the page's text columns at three widths.
- Real user request: `Make sure a strange session title cannot break my screen.`
- Prompt: `Make sure a strange session title cannot break my screen.`
- Expected execution process: build the world, write the two titles, open the screen at three sizes, read the fields panel's `title` field each time, exit, remove the world.
- Expected signals: a menu entry holding `Ship evil plan` with the screen not cleared and no reversed text, and the fields panel's `title` field cut with `…` on one row, its last cell at or left of the panel rule's last column, at 80, 120 and 140 columns.
- Desired user-visible outcome: any title draws as harmless text that fits.
- Pass/fail: PASS if neither escape nor override takes effect and the wide title fits at every width. FAIL if the screen clears, text reverses, the title field wraps or overruns the panel, or the screen exits.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make sure a strange session title cannot break my screen.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, which replies `stub done`, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access, and the wording of a real reply is not graded.

> **The world.** Three bots: `pb-chat` carries `alias: helper`, `pb-hal` carries `alias: hal` and `pb-plain` carries no alias.

> **The sizes matter.** Read the fields panel's `title` field at 140 by 30, 120 by 30 and 80 by 24.

> **A letter on the page is text.** The bot page opens with the message line holding the keys, and at rest a letter starts a message too. So the rename and the conversation's fields are opened from the command menu: `Ctrl+P`, the word `rename` or `fields`, then `Enter`.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
# bot <id> <alias, or - for none> <stub body> <external body>
bot() {
  mkdir -p "$W/checkout/bots/$1"
  if [ "$2" = - ]; then A=''; else A="alias: $2\n"; fi
  if [ "$VARIANT" = external ]; then
    printf -- "---\nid: %s\n${A}trigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}\n---\n%b\n" "$1" "$4" > "$W/checkout/bots/$1/BOT.md"
  else
    printf -- "---\nid: %s\n${A}trigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\n%b\n" "$1" "$3" > "$W/checkout/bots/$1/BOT.md"
  fi
}
bot pb-chat helper "Answer the newest chat message." "You are a test chat bot. Answer the newest chat message in one short sentence. Do not run tools or edit files."
bot pb-hal hal "Answer the newest chat message." "You are a test chat bot. Answer the newest chat message in one short sentence. Do not run tools or edit files."
bot pb-plain - "Answer the newest chat message." "You are a test chat bot. Answer the newest chat message in one short sentence. Do not run tools or edit files."
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in $(ls "$W/checkout/bots" | grep -v config.json); do "$W/pbots" enable "$b" >/dev/null 2>&1; echo "enable $b: exit=$?"; done
"$W/pbots" chat pb-chat --message "Draft the standup" --conversation standup </dev/null; echo "chat: exit=$?"
"$W/pbots" chat pb-chat --message "Hello" </dev/null; echo "chat: exit=$?"
WIDE="$(printf '漢%.0s' $(seq 1 80))"
"$W/pbots" chat pb-chat --rename "$WIDE" ; echo "rename wide: exit=$?"
CONV="$(ls -d "$W"/state/*/conversations)"
printf '{"version": 1, "title": "Ship \\u202eevil\\u202c plan \\u001b[2J\\u001b[Hgone", "renamedAt": "", "by": "playbook"}\n' > "$CONV/standup.title.json"; echo "title file: exit=$?"
# Open the screen at 140 columns by 30 rows, follow the turns below, then press Ctrl+D twice.
cd "$W/checkout" && "$W/pui"
```

```bash
# Last. Remove the throwaway world.
cd / && rm -rf "$W" && unset -f bot
```

### Turn 1 -- the wide title fits at every width

- Action: open the screen at 140 columns by 30 rows on the bot page with `pb-chat`'s own conversation, press `Ctrl+P`, type `fields` and press `Enter` to open the conversation's fields and copy the `title` field with the rule above it. Resize to 120 by 30 and then to 80 by 24, copying the field each time, then press `Esc` to close the fields.
- Expected: the transcript opens on the first row of the terminal and no row names the conversation's title. At each width the `title` field holds the wide characters after the key `title` and is cut with `…` on its one row. The panel stands one column in from each page edge and cuts its fields to its rule's width, so the field's last cell stands at or left of the panel rule's last column at every width. The screen does not exit.

### Turn 2 -- the hostile title draws as text

- Action: at 140 by 30 on `helper`'s page, press `Esc` and wait one second, press `Ctrl+P`, type `conv`, select the `standup` conversation entry and press `Enter`. Copy the menu before `Enter` and the whole screen after it.
- Expected: the menu entry holds `Ship evil plan` after `standup: `, perhaps with the bracket text left of the removed escape after it, the screen above and below is not cleared, no word draws reversed, and the frame's rules are whole.

### Expected

- The wide title is cut with `…` in the fields panel's `title` field and ends at or left of the panel rule's last column at three widths.
- The hostile title reads `Ship evil plan` with no effect on the screen.

### Evidence

Copy the fields panel's `title` field and the rule above it at three widths and the whole screen at turn 2. Name the variant.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: the screen clears or recolours, a word draws reversed, the title field wraps or overruns the panel, a rule breaks, or the screen exits.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. The standup row reads `standup` alone: the runtime refused the title file. Read it with `cat "$CONV/standup.title.json"` and `"$W/pbots" chat pb-chat --list --json`.
2. The wide rename refused: read `rename wide: exit=` above; 80 characters is the limit.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-identity/screen-untrusted-title.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md](../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/text/mod.rs` | `title_line` |
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | `bot_alias`, `bot_name`, `bot_name_with_id`, `conversation_title` and `shown_title` |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The crate tests for the alias, the title and the rename |

---

## 5. SOURCE METADATA

- Group: Bot Identity
- Playbook ID: BOT-174
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-identity/screen-untrusted-title.md`
