---
title: "BOT-205 -- A wrong field in the factory settings is named and left alone"
description: "This scenario proves that `bots setup factory --check` names a field that has no place in the factory settings and changes nothing."
version: 1.0.4.0
---

# BOT-205 -- A wrong field in the factory settings is named and left alone

This document is the execution contract for `BOT-205`. It gives one bash block an operator runs.

---

## 1. OVERVIEW

This scenario proves that `bots setup factory --check` names a field that has no place in the factory settings and changes nothing.

### Why This Matters

The file is read on every host, so a path of one host must not be in it. A check that does not name the field leaves the operator guessing.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that the check names the wrong field and leaves the file as it was.
- Real user request: `Why does the factory setup not accept my settings file?`
- Prompt: `Why does the factory setup not accept my settings file?`
- Expected execution process: build a checkout whose settings file holds the key `clone`, run the check form and compare the file.
- Expected signals: the first row is `profile failed: unknown-key: clone`, the command prints `exit=1` and `unchanged exit=0`.
- Desired user-visible outcome: the operator sees which field to remove.
- Pass/fail: PASS if all expected signals hold. FAIL if no row names `clone` or the file changes.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Why does the factory setup not accept my settings file?`

> **No terminal needed.** `--check` reads only.

### Commands

Run from the repository root in bash.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)"
mkdir -p "$W/checkout/bots" "$W/acct"
git -C "$W/checkout" init -q
git -C "$W/checkout" remote add origin https://github.com/local/bots-playbook.git
printf '{"version":1,"clone":"/srv/clone","repository":{"host":"github.com","owner":"local","name":"bots-playbook"}}\n' > "$W/checkout/bots/factory.json"
cp "$W/checkout/bots/factory.json" "$W/before.json"
env -u XDG_STATE_HOME HOME="$W/acct" "$NODE" "$REPO_ROOT/.skilled/bin/bots.cjs" setup factory --check --repo "$W/checkout"
echo "exit=$?"
cmp "$W/before.json" "$W/checkout/bots/factory.json"; echo "unchanged exit=$?"
rm -rf "$W"
```

### Expected

- The first row is `profile failed: unknown-key: clone`.
- The command prints `exit=1`.
- The comparison prints `unchanged exit=0`.

### Evidence

Record every row, the exit and the comparison.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the check passes, names another cause or changes the file.
- **Skip**: only when Node or the installed runtime dependencies are missing.

### Failure Triage

1. A request to run `npm ci` comes from the first stage of setup, which checks the runtime dependencies.
2. Another cause than `unknown-key: clone`: read `parseSettings` in `backend/factory/setup.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Software factory](../../references/feature-catalog/features--software-factory.md#software-factory) | Catalog behavior for the software factory |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/factory/setup.ts` | Reads the settings and refuses `clone` |
| `.skilled/skills/system-skilled-bots/backend/factory/profile.ts` | The closed-key parser |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-profile.vitest.ts` | Automated cases of the parser |

---

## 5. SOURCE METADATA

- Group: Software Factory
- Playbook ID: BOT-205
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `factory/wrong-settings-field.md`
