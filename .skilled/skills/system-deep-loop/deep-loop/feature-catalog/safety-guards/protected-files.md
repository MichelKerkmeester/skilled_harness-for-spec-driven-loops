---
title: "Protected files guard"
description: "Hashes declared project files into the approved contract and refuses stateful runner commands after changes."
trigger_phrases:
  - "Protected files guard"
  - "protected file contract digest"
  - "protected_sha256"
  - "protected loop files"
version: 1.1.0.0
---

# Protected files guard

## 1. OVERVIEW

Hashes declared project files into the approved contract and refuses stateful runner commands after changes.

The guard pins inputs such as a verifier or scorer to the same approval as `goal.md` and `loop.md`. A changed protected file needs an explicit `rebind` before the loop can continue. In pinned mode the same digests also prove that the bytes a verify loads are the approved ones.

---

## 2. HOW IT WORKS

An optional `protected: <path>, <path>` line in `loop.md` lists files resolved from the project root. The parser accepts one line, rejects absolute or duplicate paths, empty path entries and pipes, and `check` requires each path to exist, resolve to a file and be readable. A missing file produces `protected file "<path>" is missing or unreadable`. A file that cannot be read produces `protected file "<path>" is unreadable`. A directory produces `protected path "<path>" is not a file`.

When present, `check` returns the listed paths in `protectedFiles`. A baseline, `rebind` or work row stores a SHA-256 digest for every listed file in `contract.protected_sha256`, keyed by path, alongside `goal_sha256` and `loop_sha256`. `next`, `status` and `record` compare those digests with the approved contract. A changed file produces `protected file "<path>" changed since the loop was approved; run rebind to re-approve` and leaves the state file unchanged.

`rebind` appends a row with the current digests after the operator approves the file change. The new row authorizes later stateful commands against those file contents. `check` still validates file presence and readability without reading the state log.

### Pinned Mode

An optional `verify from: pinned` line runs every verify from a copy of the protected files instead of the live tree. It needs a `protected:` line and a `$LOOP_PINNED_DIR` or `${LOOP_PINNED_DIR}` reference in every mutating verify, else `check` refuses with `loop.md verify from: pinned requires a protected line` or `loop.md item "<id>" verify must reference $LOOP_PINNED_DIR in pinned mode`.

Once the approved-contract check passes, `next`, `record` and `start` copy each protected file to the same relative path under `<packet>/.loop-pinned/`, and `rebind` refills the store after its row is appended. `check`, `status`, `rollback`, `review` and `review-prompt` never write it. Before every pinned verify run the runner rehashes each stored copy against `contract.protected_sha256`. A stored copy that differs refuses the run with `pinned copy "<path>" differs from the approved digest; run rebind to re-approve`, writes no row and keeps the copy for inspection.

The verify runs with `LOOP_PINNED_DIR` set to the store, and the row carries `verify.scorer` set to `pinned`. Live mode removes the variable and creates no store, so `verify.scorer` is absent and stays distinct from `verify.source.from`. The store sits inside the packet and shows in `git status`; the repository ignore file is the operator's to edit. The `protected:` line has to name the scorer's import closure file by file: a helper outside that list is not in the store, so a verify that loads it fails closed instead of grading live bytes.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses `protected`, checks the listed files, adds `protected_sha256`, refuses changed digests and fills and rehashes the pinned store. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents protected paths, the approval and rebind behavior and pinned mode. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers digest creation, matching records, missing files, invalid entries, changed-file refusals until rebind, and the pinned store's copy, tamper refusal and absence in live mode. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/protected-files.md`

Related references:
- [check-command.md](../runner-commands/check-command.md) - Validates the protected file declarations.
- [verified-record-guard.md](verified-record-guard.md) - Applies the verify, baseline and failure-cap guards.
