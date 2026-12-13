---
title: "Protected files guard"
description: "Hashes declared project files into the approved contract and refuses stateful runner commands after changes."
trigger_phrases:
  - "Protected files guard"
  - "protected file contract digest"
  - "protected_sha256"
  - "protected loop files"
version: 1.0.0.0
---

# Protected files guard

## 1. OVERVIEW

Hashes declared project files into the approved contract and refuses stateful runner commands after changes.

The guard pins inputs such as a verifier or scorer to the same approval as `goal.md` and `loop.md`. A changed protected file needs an explicit `rebind` before the loop can continue.

---

## 2. HOW IT WORKS

An optional `protected: <path>, <path>` line in `loop.md` lists files resolved from the project root. The parser accepts one line, rejects absolute or duplicate paths, empty path entries and pipes, and `check` requires each path to exist, resolve to a file and be readable. A missing file produces `protected file "<path>" is missing or unreadable`. A file that cannot be read produces `protected file "<path>" is unreadable`. A directory produces `protected path "<path>" is not a file`.

When present, `check` returns the listed paths in `protectedFiles`. A baseline, `rebind` or work row stores a SHA-256 digest for every listed file in `contract.protected_sha256`, keyed by path, alongside `goal_sha256` and `loop_sha256`. `next`, `status` and `record` compare those digests with the approved contract. A changed file produces `protected file "<path>" changed since the loop was approved; run rebind to re-approve` and leaves the state file unchanged.

`rebind` appends a row with the current digests after the operator approves the file change. The new row authorizes later stateful commands against those file contents. `check` still validates file presence and readability without reading the state log.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses `protected`, checks the listed files, adds `protected_sha256` and refuses changed digests. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents protected paths and the approval and rebind behavior. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers digest creation, matching records, missing files, invalid entries and changed-file refusals until rebind. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/protected-files.md`

Related references:
- [check-command.md](../runner-commands/check-command.md) - Validates the protected file declarations.
- [verified-record-guard.md](verified-record-guard.md) - Applies the verify, baseline and failure-cap guards.
