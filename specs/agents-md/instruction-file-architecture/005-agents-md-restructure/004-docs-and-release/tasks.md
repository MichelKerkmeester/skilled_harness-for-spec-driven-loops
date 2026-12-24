---
title: "Tasks: Phase 4: docs-and-release"
description: "The ordered actions of this phase, each with the command that proves it."
trigger_phrases:
  - "docs and release tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: docs-and-release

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

- [x] T001 Read the newest tag and note (`.skilled/changelog/skilled/`). Verify: the log in `goal.md` names the note to write.
- [x] T002 List every false statement (`.skilled`, root documents). Verify: `rg -n "44 sections|21 delivery-prefix|delivery prefix|16,384" .skilled *.md -g "!**/changelog/**" -g "!**/node_modules/**" -g "!trigger-index.json" -g "!agents-md-manifest.json"` is saved in `scratch/`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Correct the feature catalog (`category-overview.md`). Verify: it says 38 sections and names both states.
- [x] T004 Correct the canary documents (`sk-code-review/README.md`, `rule-invariant-canary.md`). Verify: each expected line equals the first line the canary prints.
- [x] T005 Add a retired and an adapted case to the doctor playbooks (`doctor-agents-md-check.md`, `doctor-agents-md-embed-restore.md`). Verify: each command in them runs and prints what the file says.
- [x] T006 Read the integration guide against the new text (`agents-md-integration.md`). Verify: every statement about Gate 6 is true.
- [x] T007 Write the patch note (`.skilled/changelog/skilled/`). Verify: it names the four things an updating project sees.
- [x] T008 Write the skill changelogs (the changed skills). Verify: one entry per changed skill, and each version matches its `SKILL.md`.
- [x] T009 Add the refresh after the tag to the release steps (the document `sk-create-changelog` or `sk-git` uses for a release). Verify: `rg -n "agents-md-manifest.cjs --write"` finds it there.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Repeat the search of T002 (`.skilled`, root documents). Verify: each line left is about something else than this file and is named in `goal.md`.
- [x] T011 Run every suite of phases 001 and 002 on the final commit (`$D/tests/`, `$C`). Verify: 0 failed and 0 skipped.
- [x] T012 Read the three workflows after the push (GitHub). Verify: `rule-canary-sync`, `sk-code-script-tests` and `advisory-checks` passed, and the advisory log shows no drift.
- [ ] T013 Refresh the manifest after the tag (`$M`). Verify: `node $D/agents-md-manifest.cjs --write`, then `--check` exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The search for old counts finds no line about this file, and the manifest check exits 0 after the tag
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

- [x] CHK-001 [P0] Phase 003 recorded a pass
- [x] CHK-002 [P1] The note to write is not tagged yet
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] No script changes in this phase
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every acceptance row has observed evidence
- [x] CHK-021 [P1] The playbook commands were run, not only read
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The diff adds no secret, token or private repository name
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P0] The note names every behavior change of the ledger
- [x] CHK-041 [P1] Each count was copied from printed output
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
| P0 Items | 5 | 4/5 |
| P1 Items | 5 | 5/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-24. CHK-020 waits for the release tag
<!-- /ANCHOR:summary -->

---
