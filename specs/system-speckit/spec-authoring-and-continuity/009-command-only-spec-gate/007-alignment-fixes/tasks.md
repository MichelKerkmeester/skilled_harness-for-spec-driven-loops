---
title: "Tasks: Phase 7: alignment-fixes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "alignment fixes tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: alignment-fixes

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the run folder (`~/.local/state/local-skilled-alignment/Skilled/20261216T115743Z/`). Verify: `findings.json` holds the fix texts.
- [x] T002 Fix the dispatch helper's BSD `sed` and empty-array bugs (scratch `dispatch.sh`). Verify: a test run printed `exit_code 0 outcome finished` and a real diff.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 [P] Reword the core doc comment, hooks README, ENV-REFERENCE row and flag-file example (four files). Verify: `node --check spec-gate-core.mjs` exits 0.
- [x] T004 [P] Add the switch to `.env.example`, `environment-variables.md` (2.7.8.0), the spec-gate README and the root README. Verify: `rg -c SYSTEM_SPEC_GATE_COMMAND_ONLY` finds each.
- [x] T005 [P] Update the enforce playbook (1.0.4.0) and the dispatch playbook (1.4.5.0). Verify: diff shows counts 17, 187, 132 and 296.
- [x] T006 Pin the switch off in `spec-gate-core.test.mjs`. Verify: 187 pass, fail 0, unset and exported.
- [x] T007 [P] Drop unused `rmSync` and `ALLOW`, the deleted CI inputs and three surface-map rows. Verify: `check-gate-inputs.sh` prints `RESULT: PASSED`.
- [x] T008 [P] Fix catalog drift and add `ux-hooks/spec-mutation-gate.md`. Verify: the validator prints no `[fail]`.
- [x] T009 Reword the AGENTS.md memory-save line and regenerate the manifest. Verify: `--check` prints PASS.
- [x] T010 Add two H4 entries to the v4.2.2.0 release note. Verify: both anchors resolve from the table.
- [x] T011 Reword NFR-S01 and the enforcement lines in packet 009 docs. Verify: `rg` for the old wording prints only historical checklist rows.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Run the enforce playbook step 14 live. Verify: both hooks exit 0, empty stdout, state count `0`.
- [x] T013 Run the hooks directory, OpenCode, Vibe guard and dispatch suites. Verify: 239, 17, 9, 132 and 296, all fail 0.
- [x] T014 Record D1 as accepted and C-4, C-5, P04 and P08 as handed off (`implementation-summary.md`). Verify: `rg -n 'D1\|P04' implementation-summary.md` prints lines.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: REQ-001 to REQ-009.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: one brief per file.
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: `vibe 3.2.4`, operator approved.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes lint/format checks. Evidence: runtime `npm run check` exit 0.
- [x] CHK-011 [P0] No console errors or warnings. Evidence: suites print fail 0.
- [x] CHK-012 [P1] Error handling implemented. Evidence: N/A, no runtime path changed.
- [x] CHK-013 [P1] Code follows project patterns. Evidence: the pin follows the suite's own `HOOK_FLAGS_CONFIG` child pattern.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: `acceptance-criteria.md` all Met.
- [x] CHK-021 [P0] Manual testing complete. Evidence: playbook step 14 live.
- [x] CHK-022 [P1] Edge cases tested. Evidence: suites run with the switch exported.
- [x] CHK-023 [P1] Error scenarios validated. Evidence: a Vibe run that edited nothing was caught by diff review.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class. Evidence: wording findings are `class-of-bug`, the suite leak is `test-isolation`, the rest are `instance-only`.
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed. Evidence: `rg` for "never turns enforcement off", "asking side only" and "never decide denial" across the repo and packet 009.
- [x] CHK-FIX-003 [P0] Consumer inventory completed. Evidence: the alignment run's surface map listed every consumer.
- [x] CHK-FIX-004 [P0] Security/path/parser fixes include adversarial tests. Evidence: N/A, no parser or path code changed.
- [x] CHK-FIX-005 [P1] Matrix axes listed. Evidence: switch unset and exported, for the core and hooks suites.
- [x] CHK-FIX-006 [P1] Hostile env variant executed. Evidence: `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported, 239 of 239.
- [x] CHK-FIX-007 [P1] Evidence pinned to a diff range. Evidence: working tree over `fe30018d0d8`, uncommitted.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: the key is read from the keychain at run time.
- [x] CHK-031 [P0] Input validation implemented. Evidence: N/A, no input path changed.
- [x] CHK-032 [P1] Auth/authz working correctly. Evidence: N/A.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized.
- [x] CHK-041 [P1] Code comments adequate. Evidence: the core comment states the agreed meaning.
- [x] CHK-042 [P2] README updated. Evidence: root, hooks and spec-gate READMEs.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: each worker ran from `scratch/vibe-<id>`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: the helper removes each run folder.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
