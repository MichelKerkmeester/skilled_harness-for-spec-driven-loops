---
title: "Tasks: Phase 1: checks-and-contract"
description: "The ordered actions of this phase, each with the command that proves it."
trigger_phrases:
  - "checks and contract tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: checks-and-contract

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`D` is `.skilled/commands/doctor/scripts`. `M` is `.skilled/commands/doctor/assets/agents-md-manifest.json`. `C` is `.skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Reproduce the baseline of the three suites (`$D/tests/`). Verify: the counts equal the Measured Behavior block.
- [x] T002 Fetch the release tags (`git tag`). Verify: `git tag --list "v*" --sort=-v:refname` prints `v4.2.2.1` first.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Correct `source_repository` (`$M`). Verify: the value equals `git remote get-url origin` without `.git`, and `node $D/agents-md-manifest.cjs --write` no longer refuses. `--check` does not look at the name.
- [x] T004 Refresh the recorded history (`$M`). Verify: `node $D/agents-md-manifest.cjs --write` then `--check` exits 0, and the manifest suite prints 0 skipped and 0 failed.
- [x] T005 Turn the 20 prefix anchors into required clauses and keep the 32,768-byte ceiling (`$C`). Verify: `node $C` exits 0 and its first line names 20 required clauses.
- [x] T006 Turn the prefix cases into presence cases (`check-rule-copies.test.sh`). Verify: the suite exits 0, and a copy without `#### GATE 3:` makes the canary exit 1.
- [x] T007 Remove the prefix fields, their comparison and the 20 delivery-anchor pins (`$M`, `$D/agents-md-manifest.cjs`). Verify: `node $D/agents-md-manifest.cjs --check` exits 0 and `rg -c prefix_bytes $M` prints nothing.
- [x] T008 Report A6 as the size ceiling and remove the anchor arithmetic from A5, A7 and A8 (`$D/agents-md-check.cjs`). Verify: `node $D/agents-md-check.cjs --source` prints an A6 row without a prefix figure and exits 0.
- [x] T009 Remove the prefix lines from the embed plan (`$D/agents-md-embed.cjs`). Verify: the embed suite passes.
- [x] T010 Add the retired state to the check (`$D/agents-md-check.cjs`). Verify: a new test with one retired body reports `retired` and A1 `stale`.
- [x] T011 Leave retired sections out of the block and count them in the ledger (`$D/agents-md-embed.cjs`). Verify: a new test shows the body absent from the written file and named in the ledger.
- [x] T012 Test that an edited retired section is carried (`$D/tests/agents-md-embed.test.cjs`). Verify: the new test finds the edited text inside the block.
- [x] T013 Add `markers.adapted` and the adapted state (`$M`, `$D/agents-md-check.cjs`). Verify: new tests cover adapted PASS with and without a blank line above the marker, a failed pin and a file over the ceiling.
- [x] T014 Refuse an adapted file in embed (`$D/agents-md-embed.cjs`). Verify: a new test sees a non-zero exit, an unchanged file and `git merge-file` in the message.
- [x] T015 Describe the rows and the states (`.skilled/commands/doctor/agents-md.md`, `assets/doctor-agents-md-check.yaml`, `assets/doctor-agents-md-embed.yaml`, `assets/doctor-agents-md-presentation.txt`). Verify: the contract suite `doctor-agents-md-contract.test.cjs` passes.
- [x] T016 Describe the canary (`sk-code-review/scripts/README.md`). Verify: its expected line equals the first line the canary prints.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T017 Run the four doctor suites (`$D/tests/`). Verify: 0 failed and 0 skipped in each.
- [x] T018 Run the canary and its suite (`$C`). Verify: both exit 0.
- [x] T019 Run the source check (`$D/agents-md-check.cjs`). Verify: `STATUS=OK`, exit 0.
- [x] T020 Confirm the guarded file did not move (`AGENTS.md`). Verify: `git diff --stat b3690e5e316 -- AGENTS.md` prints nothing.
- [x] T021 Search for what is left of the prefix rule (`.skilled/commands/doctor`, `sk-code-review/scripts`). Verify: `rg -n "16384|prefix_bytes|prefix_end_bytes|delivery-anchor"` over both exits 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The three doctor suites print 0 skipped and 0 failed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The baseline counts are reproduced before the first edit
- [x] CHK-002 [P1] The release tags are present in the clone
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` passes on each changed script
- [x] CHK-011 [P0] Comments explain why and name no packet, phase or requirement
- [x] CHK-012 [P1] No exported function changes its signature without its callers
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every acceptance row has observed evidence
- [x] CHK-021 [P0] The edited-retired case keeps the local text
- [x] CHK-022 [P1] The adapted case still fails on a missing pin
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The diff adds no secret, token or private repository name
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The command document, workflow files and presentation text agree with the printed rows
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Test copies and run output live under `scratch/` or a temporary folder, never in the tracked tree
- [x] CHK-051 [P1] `git status --short` lists only the files in the `spec.md` table when the phase closes
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 6 | 6/6 |
| P1 Items | 6 | 6/6 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->

---
