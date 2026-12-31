---
title: "BOT-262 -- The create mode writes a bot and names /doctor:bots"
description: "This scenario validates bot authoring for `BOT-262`. It focuses on a conversation in which the create mode writes a BOT.md from the template and hands the check to /doctor:bots, because it runs no checker itself."
version: 1.0.0.0
---

# BOT-262 -- The create mode writes a bot and names /doctor:bots

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-262`.

---

## 1. OVERVIEW

A person asks for a new bot in one message. The create mode writes the `BOT.md` from the shipped template and reports the file and the fields it set. It names `/doctor:bots` as the next step, because the mode grants no Bash and runs no checker itself. The bash block proves the end state: it writes the same file in a throwaway checkout and runs the check that `/doctor:bots` runs.

### Why This Matters

The check is a separate step on purpose. An author who believes the mode checked the file would skip the doctor run, and a defect would reach the first unattended fire.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-262` and confirm the expected signals without contradictory evidence.

- Objective: Prove the create conversation ends with a written bot and the `/doctor:bots` handoff, and that the written bot passes the check.
- Real user request: `Make me a bot called note-digest that sums up the notes folder.`
- Prompt: `Make me a bot called note-digest that sums up the notes folder.`
- Expected execution process: read the conversation below, then run the bash block, which writes the file the mode writes and runs the checker over it, then remove the world.
- Expected signals: the conversation names `/doctor:bots` as the next step and runs no checker. The block prints the standing instructions as the last line of the file, then the checker passes with `exit=0` and no `FAIL:` line.
- Desired user-visible outcome: the person gets the file path, the fields set and one named next step.
- Pass/fail: PASS if the conversation hands the check to `/doctor:bots` and the block exits 0 with no `FAIL:` line. FAIL if the mode claims it checked the file, or the written bot fails the check.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make me a bot called note-digest that sums up the notes folder.`

### Conversation

The person says: `Make me a bot called note-digest that sums up the notes folder.`

The mode answers in one turn, in this order:

1. It confirms the bot id `note-digest` and the target repository.
2. It copies the shipped template `assets/bot-template.txt` into the new bot folder as BOT.md.
3. It replaces the `<your-bot-id>` placeholder with `note-digest` and sets `isolation: shared`.
4. It writes the standing instructions in the body: summarize the notes folder.
5. It reports the file path and the fields it set.
6. It names `/doctor:bots` as the next step, which runs the definition checker read-only over the repository. It runs no checker itself, because the mode grants no Bash. It runs nothing else.

### Commands

Run from the repository root in a POSIX shell. The block writes the file the way the mode leaves it, then runs the check that `/doctor:bots` runs.

```bash
# 1. Build a throwaway world: a checkout and a state root, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
CHECK="$REPO_ROOT/.skilled/skills/system-skilled-bots/scripts/bot-check.cjs"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/note-digest" "$W/state"
git -C "$W/checkout" init -q
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# 2. Write the bot the way the mode leaves it: the shipped template, the id filled in, shared isolation, the standing instructions in the body.
cp "$REPO_ROOT/.skilled/skills/system-skilled-bots/assets/bot-template.txt" "$W/checkout/bots/note-digest/BOT.md"
sed -i.bak -e 's/<your-bot-id>/note-digest/' -e 's/^isolation: worktree$/isolation: shared/' -e 's/^Write the standing instructions for every run here\..*$/Summarize the notes folder in five lines./' "$W/checkout/bots/note-digest/BOT.md" && rm "$W/checkout/bots/note-digest/BOT.md.bak"
tail -n 1 "$W/checkout/bots/note-digest/BOT.md"
# 3. Run the check that /doctor:bots runs, read-only over the bots folder.
"$NODE" "$CHECK" "$W/checkout"; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W"
```

### Expected

- The `tail` line prints `Summarize the notes folder in five lines.`, the standing instructions the mode wrote in the body.
- The checker prints `PASS: definition: bots/note-digest/BOT.md parses as note-digest`, `PASS: executor-bounds: bots/note-digest/BOT.md: runtime cli-codex within the executor's bounds` and `PASS: isolation: bots/note-digest/BOT.md: shared`, with no `FAIL:` line and `exit=0`.

### Evidence

The conversation above, the full checker output with its `exit=` line, and the last line of the written `BOT.md`.

### Pass / Fail

- **Pass**: the conversation names `/doctor:bots` as the next step and runs no checker, and the block exits 0 with no `FAIL:` line.
- **Fail**: the mode claims it ran the checker, the handoff names no command, or the written bot prints any `FAIL:` line.
- **Skip**: only when node is unavailable, naming that missing piece as the blocker.

### Failure Triage

1. A `FAIL: definition.id-invalid` line: the placeholder was not replaced. Check the `sed` step.
2. A `FAIL: isolation-undeclared` line: the isolation edit did not land. Check the `sed` step and the template line it matches.
3. Any other `FAIL:` line: read the invariant id it names and the field rule in `assets/bot-template.txt`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-authoring/create-writes-bot-and-names-doctor.md` | Canonical per-feature execution contract |
| [../../feature-catalog/definition/bot-definition-contract.md](../../feature-catalog/definition/bot-definition-contract.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md` | The create mode contract: write from the template and hand the check to `/doctor:bots` |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | The shipped template the mode copies |
| `.skilled/commands/doctor/bots.md` | The `/doctor:bots` command that runs the checker read-only |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | The definition checker |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Automated checker coverage |

---

## 5. SOURCE METADATA

- Group: Bot Authoring
- Playbook ID: BOT-262
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-authoring/create-writes-bot-and-names-doctor.md`
