---
title: "DLM-024 -- A protected file edit requires rebind"
description: "This scenario validates protected file digests for DLM-024. It focuses on the refusal after an approved protected file changes."
version: 1.0.1.0
---

# DLM-024 -- A protected file edit requires rebind

This document captures the operator request, runner output, execution flow and source anchors for DLM-024.

---

## 1. OVERVIEW

This scenario validates the protected file digest in `loop.cjs`. It checks that a protected file is included in the contract approval and that changing it makes `next` refuse to continue.

### Why This Matters

A verify may depend on an input file that is not `goal.md` or `loop.md`. The approval must cover that input so a changed file needs a fresh `rebind`.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-024 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a changed protected file is refused after approval.
- Real user request: Change a protected file after approving the loop and show the runner's refusal.
- Prompt: `Change a protected file after approving the loop and show the runner's refusal.`
- Expected execution process: Create a valid list packet with `protected: protected.txt`, run `check`, approve it with `rebind`, change the protected file from the project root and run `next`.
- Expected signals: `check` returns `"ok":true` with `"protectedFiles":["protected.txt"]` and exits 0. `rebind` appends a row with `"kind":"rebind"` and a `contract.protected_sha256` entry for `protected.txt`. After the file changes, `next` returns `"ok":false` with `protected file "protected.txt" changed since the loop was approved; run rebind to re-approve` and exits 1.
- Desired user-visible outcome: The operator can see which protected file changed and that `rebind` is required before continuing.
- Pass/fail: PASS if the protected file is included in the approved digest and the changed file is refused with the exact message. FAIL if it is omitted from the digest, the command continues or the refusal text differs.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Change a protected file after approving the loop and show the runner's refusal.`

### Commands

~~~bash
DLM=/tmp/dlm-w13d/protected
REPO=$(pwd)
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/project" "$DLM/packet"
printf 'approved bytes\n' > "$DLM/project/protected.txt"

cat > "$DLM/packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/packet/loop.md" <<'EOF'
---
title: "Loop: inspect protected input"
description: "One read-only item."
trigger_phrases:
  - "inspect protected input"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the protected input is present | test -e protected.txt |

protected: protected.txt
EOF

cd "$DLM/project"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" check --packet "$DLM/packet"
echo "check exit=$?"
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" rebind --packet "$DLM/packet"
echo "rebind exit=$?"
printf 'changed bytes\n' > protected.txt
node "$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs" next --packet "$DLM/packet"
echo "next exit=$?"
~~~

Run the block from the repository root. `protected.txt` resolves from `$DLM/project`, which is the project root for these commands.

### Expected

- `check` prints `"ok":true`, `"shape":"list"`, `"cap":3` and `"protectedFiles":["protected.txt"]`, then `check exit=0`.
- `rebind` prints a row with `"kind":"rebind"` and `contract.protected_sha256.protected.txt`, then `rebind exit=0`.
- `next` prints `"ok":false` with `protected file "protected.txt" changed since the loop was approved; run rebind to re-approve`, then `next exit=1`.

### Evidence

Capture the full command transcript, both versions of `protected.txt`, the packet files, the rebind row and every exit line. The fixture lives under `/tmp/dlm-w13d/protected`.

### Pass / Fail

- **Pass**: `check` includes the protected path, `rebind` records its digest and `next` refuses the changed file with the exact message.
- **Fail**: `check` omits the protected path, `next` continues, a command exits unexpectedly or the refusal message differs.

### Failure Triage

1. If `check` refuses the packet, compare the six table columns and the `protected:` path with the fixture.
2. If `check` passes but `next` does not refuse, read the `rebind` row and confirm that the protected file changed after it was written.
3. If the file is reported missing, confirm the runner was started from `$DLM/project`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Loop Mode (/deep:loop)](../../../references/feature-catalog-deep-loop-mode-classification.md#loop-mode-deeploop) | Feature-catalog entry for the loop runner |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Parses the protected path, hashes its contents and checks the approved digest |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers protected file validation, hashing and changed-file refusal |

---

## 5. SOURCE METADATA

- Group: Contract Validation
- Playbook ID: DLM-024
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `contract-validation/protected-file-change-refused.md`
