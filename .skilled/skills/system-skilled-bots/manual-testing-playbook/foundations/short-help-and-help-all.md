---
title: "BOT-202 -- The short help names the daily verbs and help all names every verb"
description: "This scenario validates the CLI help for `BOT-202`. It focuses on `bots --help` fitting in 40 lines with the daily verbs, `bots help all` naming every verb, and an unknown verb answered with the short help."
version: 1.0.2.0
---

# BOT-202 -- The short help names the daily verbs and help all names every verb

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-202`.

---

## 1. OVERVIEW

An operator types `bots --help` to find the verb for the job at hand. The short help lists the daily verbs in under 40 lines, `bots help all` lists every verb with its options, and a typo is answered with the short list.

### Why This Matters

A help that prints every verb at once hides the ten an operator uses each day. A help that hides the rest with no way back would strand the operator who needs a rarer verb.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-202` and confirm the expected signals without contradictory evidence.

- Objective: Prove the short help fits in 40 lines and names the daily verbs, `bots help all` names every verb, and an unknown verb exits 2 with the short help.
- Real user request: `Which bots commands do I need day to day, and where is the full list?`
- Prompt: `Which bots commands do I need day to day, and where is the full list?`
- Expected execution process: print the short help and count its lines, print the full help and look for the rarer verbs, then type an unknown verb.
- Expected signals: the short help counts 40 lines or fewer and names `list`, `show`, `run`, `stop`, `chat`, `answer`, `schedule` and `setup`. The full help names `secret`, `intake`, `workflow` and `grants`. The unknown verb prints `bots: unknown verb: teleport` and the short help, and exits 2.
- Desired user-visible outcome: the operator finds a daily verb at a glance and knows how to reach the rest.
- Pass/fail: PASS if every signal holds. FAIL if the short help is longer than 40 lines, misses a daily verb, or the full help misses a verb.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Which bots commands do I need day to day, and where is the full list?`

### Commands

Run from the repository root in a POSIX shell. Nothing is written.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
node "$BOTS_CLI" --help; echo "exit=$?"
node "$BOTS_CLI" --help | wc -l
node "$BOTS_CLI" help all | grep -E '^  (secret|intake|workflow|grants) '; echo "exit=$?"
node "$BOTS_CLI" teleport; echo "exit=$?"
```

### Expected

- The short help, then `exit=0`, then a line count of 40 or fewer.
- The full help's lines for `secret`, `intake`, `workflow` and `grants`, at least one for each, then `exit=0`.
- `bots: unknown verb: teleport`, the short help on stderr, then `exit=2`.

### Evidence

The short help, its line count, the full-help lines for the four verbs and the refusal with its exit code.

### Pass / Fail

- **Pass**: every expected line appears with the exit codes shown.
- **Fail**: the short help runs past 40 lines or misses a daily verb, the full help misses a verb, or the typo exits anything but 2.
- **Skip**: only when node is unavailable, naming that blocker.

### Failure Triage

1. A long short help: read `SHORT_USAGE` in `.skilled/bin/bots.cjs`.
2. A verb missing from the full help: compare `USAGE` with `VERB_SPECS` in the same file; `backend/tests/cli-verb-aliases.vitest.ts` checks every verb.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `foundations/short-help-and-help-all.md` | Canonical per-feature execution contract |
| [../../feature-catalog/foundations/cli-short-help-and-aliases.md](../../feature-catalog/foundations/cli-short-help-and-aliases.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `SHORT_USAGE`, `USAGE` and the help word |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-verb-aliases.vitest.ts` | Automated help coverage |

---

## 5. SOURCE METADATA

- Group: Foundations
- Playbook ID: BOT-202
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `foundations/short-help-and-help-all.md`
