---
title: "BOT-207 -- Every factory recipe passes the recipe gate"
description: "This scenario proves that the gate fills each factory recipe with its samples and that the definition checker accepts every copy."
version: 1.0.6.0
---

# BOT-207 -- Every factory recipe passes the recipe gate

This document is the execution contract for `BOT-207`. It gives one bash block an operator runs.

---

## 1. OVERVIEW

This scenario proves that the gate fills each factory recipe with its samples and that the definition checker accepts every copy.

### Why This Matters

Setup copies these recipes into a repository. One that does not pass would stop setup at its first bot.

---

## 2. SCENARIO CONTRACT

- Objective: Prove one `PASS:` line for each factory recipe.
- Real user request: `Are the factory recipes still valid?`
- Prompt: `Are the factory recipes still valid?`
- Expected execution process: run the gate and keep the factory lines and any failure.
- Expected signals: `PASS:` lines for `factory-fix`, `factory-parity`, `factory-review`, `factory-standards`, `factory-ticket` and `factory-upkeep`, no `FAIL:` line and `exit=0`.
- Desired user-visible outcome: the operator knows each factory bot can be made.
- Pass/fail: PASS if all expected signals hold. FAIL if a recipe fails or one is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Are the factory recipes still valid?`

> **No terminal needed.** The gate works in its own temporary checkout.

### Commands

Run from the repository root in bash.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
node "$REPO_ROOT/.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs" --check | grep -E 'factory-|FAIL'
echo "exit=${PIPESTATUS[0]}"
```

### Expected

- `PASS: factory-fix`, `PASS: factory-parity`, `PASS: factory-review`, `PASS: factory-standards`, `PASS: factory-ticket` and `PASS: factory-upkeep`.
- No `FAIL:` line.
- The command prints `exit=0`.

### Evidence

Record the lines and the exit.

### Pass / Fail

- **Pass**: six `PASS:` lines and exit 0.
- **Fail**: a `FAIL:` line, a missing recipe or another exit.
- **Skip**: only when Node or the installed runtime dependencies are missing.

### Failure Triage

A `FAIL:` line names the recipe and the reason. Read that recipe's `bot.txt` and `recipe.json`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Software factory](../../references/feature-catalog/features--software-factory.md#software-factory) | Catalog behavior for the software factory |
| [Recipe gallery](../../skilled-bot-creation/references/feature-catalog/features.md#recipe-gallery) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` | The gate |
| `.skilled/skills/system-skilled-bots/assets/recipes/README.md` | The gallery and the recipe format |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-recipes.vitest.ts` | Runs the gate over these recipes in the suite |

---

## 5. SOURCE METADATA

- Group: Software Factory
- Playbook ID: BOT-207
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `factory/factory-recipes-pass-the-gate.md`
