---
title: "BOT-206 -- A bot is made from a recipe in a private folder"
description: "This scenario proves that a recipe folder of your own, outside the gallery, makes a bot that passes the definition checker and keeps your own text."
version: 1.0.5.0
---

# BOT-206 -- A bot is made from a recipe in a private folder

This document is the execution contract for `BOT-206`. It gives one bash block an operator runs.

---

## 1. OVERVIEW

This scenario proves that a recipe folder of your own, outside the gallery, makes a bot that passes the definition checker and keeps your own text.

### Why This Matters

A repository with its own chores needs its own recipe text without editing the shipped gallery.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that `--recipes-dir` reads the recipe from the given folder.
- Real user request: `Make the upkeep bot from my own copy of the recipe.`
- Prompt: `Make the upkeep bot from my own copy of the recipe.`
- Expected execution process: copy the upkeep recipe to a private folder, add one line, fill it into a throwaway checkout and read the last line of the new file.
- Expected signals: a `WROTE:` line, no `FAIL:` line, one `COMMAND:` line, `exit=0` and the added line at the end of the new `BOT.md`.
- Desired user-visible outcome: the operator gets a bot that carries the private text.
- Pass/fail: PASS if all expected signals hold. FAIL if a check fails or the added line is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make the upkeep bot from my own copy of the recipe.`

> **No terminal needed.** The script writes into the throwaway checkout only.

### Commands

Run from the repository root in bash.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)"
SKILL="$REPO_ROOT/.skilled/skills/system-skilled-bots"
mkdir -p "$W/checkout/specs/factory/001-tickets" "$W/private"
git -C "$W/checkout" init -q
git -C "$W/checkout" remote add origin https://github.com/local/bots-playbook.git
printf '# Tickets\n' > "$W/checkout/specs/factory/001-tickets/spec.md"
cp -R "$SKILL/assets/recipes/factory-upkeep" "$W/private/factory-upkeep"
printf 'Keep the change under twenty lines.\n' >> "$W/private/factory-upkeep/bot.txt"
"$NODE" "$SKILL/scripts/recipe-instantiate.cjs" factory-upkeep "$W/checkout" --samples --recipes-dir "$W/private"
echo "exit=$?"
tail -n 1 "$W/checkout/bots/factory-upkeep/BOT.md"
rm -rf "$W"
```

### Expected

- The first line starts with `WROTE:`.
- No line starts with `FAIL:`.
- A `COMMAND:` line names `factory.cjs approve factory-upkeep`.
- The command prints `exit=0`.
- The last line is `Keep the change under twenty lines.`.

### Evidence

Record the whole output and the last line of the new file.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the shipped text is used, a check fails or nothing is written.
- **Skip**: only when Node or the installed runtime dependencies are missing.

### Failure Triage

1. `recipe-files-missing`: the folder given to `--recipes-dir` must hold one folder per recipe.
2. `identity-missing`: the origin remote was not added.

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
| `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` | Fills a recipe from the given folder |
| `.skilled/skills/system-skilled-bots/assets/recipes/factory-upkeep/bot.txt` | The copied recipe |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Automated gate over the shipped recipes |

---

## 5. SOURCE METADATA

- Group: Software Factory
- Playbook ID: BOT-206
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `factory/private-recipe-folder.md`
