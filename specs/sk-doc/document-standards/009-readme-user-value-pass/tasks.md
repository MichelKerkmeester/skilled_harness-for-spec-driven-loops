---
title: "Tasks: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "readme user value pass tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation
<!-- FILL: Keep the prefix table and add the two shell variables this task list uses. GOOD: `R` is `scripts/rotate-logs.sh`. `A` is `logs/archive/`. WEAK: Variables are defined below. -->

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [ ] T001 Confirm the frozen target list and baseline scores are present (`specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/targets-and-approach.md`). Verify: `rg -c '^### ' specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/targets-and-approach.md` prints 5.
- [ ] T002 Record the pre-pass hook and voice-blocker rows from the score file (`specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/readme-user-value-scores.txt`). Verify: `grep -E '^[0-9.]+ \| \.skilled/hooks/' specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/readme-user-value-scores.txt | wc -l` prints 27 and every row shows 0 in the value-lines-in-opening column.
- [ ] T003 Snapshot each target README before editing (`specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/originals/`). Verify: `find specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/originals -type f -name README.md | wc -l` prints the count of modified READMEs.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [ ] T004 Add a short user-value opening to each of the 27 hook READMEs, reusing the root README wording where it fits (`.skilled/hooks/<name>/README.md`, 27 files). Verify: `find .skilled/hooks -mindepth 2 -maxdepth 2 -name README.md | wc -l` prints 27 and each opening before the first technical section states what the hook does for the reader and when to use it.
- [ ] T005 Add a short user-value opening to the hooks hub (`.skilled/hooks/README.md`). Verify: `sed -n '1,40p' .skilled/hooks/README.md` shows the user-value opening before the switch index.
- [ ] T006 Add user-value openings to the 8 parent hub READMEs (`.skilled/skills/sk-code/README.md`, `.skilled/skills/sk-doc/README.md`, `.skilled/skills/sk-design/README.md`, `.skilled/skills/system-deep-loop/README.md`, `.skilled/skills/system-cli-orchestration/README.md`, `.skilled/skills/mcp-tooling/README.md`, `.skilled/skills/mcp-browser-use/README.md`, `.skilled/skills/system-skilled-bots/README.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <each of the 8 paths>` prints `VALID`.
- [ ] T007 Add user-value openings to the other key mode and runtime READMEs (`.skilled/skills/system-spec-kit/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/README.md`, `.pi/README.md`, `.opencode/README.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <each of the 4 paths>` prints `VALID`.
- [ ] T008 Lead the deep-loop mode README with the on-demand loop builder as the root README does (`.skilled/skills/system-deep-loop/deep-loop/README.md`). Verify: `rg -n 'debug loop|clean-up rotation|self-improvement graph|child loop' .skilled/skills/system-deep-loop/deep-loop/README.md` prints the opening lines that name all four uses.
- [ ] T009 Repair every live broken reference listed under Live broken references in the scratch targets (READMEs named in `specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/targets-and-approach.md`). Verify: `test -e <each listed target>` exits 0 and `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <each owning README>` prints `VALID`.
- [ ] T010 Clear the 4 voice-rule hard blockers in the mcp-bladebro README (`.skilled/skills/mcp-browser-use/mcp-bladebro/README.md`). Verify: `python3 .skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py .skilled/skills/mcp-browser-use/mcp-bladebro/README.md` prints `hard blockers: 0`.
- [ ] T011 Clear the 2 voice-rule hard blockers in the deep-review README (`.skilled/skills/system-deep-loop/deep-review/README.md`). Verify: `python3 .skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py .skilled/skills/system-deep-loop/deep-review/README.md` prints `hard blockers: 0`.
- [ ] T012 Amend the hook README template so its overview opens with the user value before any file or switch name (`.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md`). Verify: `sed -n '/## 1\. OVERVIEW/,+12p' .skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md` shows the user-value opening before the core file line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [ ] T013 Run the structure comparison against the saved originals for every modified README (`specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/structure-check.py`). Verify: `python3 specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/structure-check.py <original> <edited>` prints `headings same: True`, `anchors same: True`, `new code tokens: []` and `dropped code tokens: 0`.
- [ ] T014 Validate every modified README with the document validator (`.skilled/skills/sk-doc/shared/scripts/validate_document.py`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <each modified README>` prints `VALID` with no broken-link error.
- [ ] T015 Scan every target README with the voice scanner (`.skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py <each target README>` prints `hard blockers: 0` and a mechanical ceiling of at least 85.
- [ ] T016 Rescore the hook READMEs on the user-value scale and confirm every hook row moves off 0 value lines in the opening (`specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/readme-user-value-scores.txt`). Verify: `grep -E '^[0-9.]+ \| \.skilled/hooks/' specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/readme-user-value-scores.txt | awk -F' \\| ' '$5 == 0' | wc -l` prints 0.
- [ ] T017 Run the strict packet validator and confirm the packet passes (`specs/sk-doc/document-standards/009-readme-user-value-pass`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/document-standards/009-readme-user-value-pass --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The packet validator prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist
<!-- FILL: Fill each checklist section below. GOOD: Each CHK line names the command that answers it. WEAK: The checklist is done. -->

<!-- ANCHOR:protocol -->
## Verification Protocol
<!-- FILL: Keep the three rows and add the rule this packet uses for a blocked task. GOOD: P0 blocks close. P1 needs a recorded reason. WEAK: Follow the priorities. -->

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation
<!-- FILL: Write one check per setup fact, each with a command. GOOD: CHK-001 [P0] The start commit is in `goal.md` section 4. WEAK: Setup is ready. -->

- [ ] CHK-001 [P0] The source list and baseline scores are readable (`rg -c '^### ' specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/targets-and-approach.md` prints 5).
- [ ] CHK-002 [P0] Technical approach is defined in `plan.md` (`rg -n '^## 4\. IMPLEMENTATION PHASES' specs/sk-doc/document-standards/009-readme-user-value-pass/plan.md` prints one line).
- [ ] CHK-003 [P1] The structure check script exists (`test -f specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/structure-check.py` exits 0).
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
<!-- FILL: Write one check per file rule. A command must answer it. GOOD: CHK-010 [P0] `bash -n scripts/rotate-logs.sh` exits 0. WEAK: Code is clean. -->

- [ ] CHK-010 [P0] Every modified README prints `headings same: True` and `anchors same: True` from `structure-check.py`.
- [ ] CHK-011 [P0] Every modified README prints `VALID` from `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py`.
- [ ] CHK-012 [P1] No opening adds or drops code tokens or numbers (`structure-check.py` prints `new code tokens: []` and `dropped code tokens: 0`).
- [ ] CHK-013 [P1] Every target README prints `hard blockers: 0` and a ceiling of at least 85 from `hvr_scan.py`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
<!-- FILL: Write one check per acceptance criterion. GOOD: CHK-020 [P0] `--keep 3` leaves 3 archives. WEAK: Tests pass. -->

- [ ] CHK-020 [P0] All acceptance criteria are met (every row in `acceptance-criteria.md` is `Met`).
- [ ] CHK-021 [P0] Manual review confirms each opening states what the feature does for the reader and when to use it.
- [ ] CHK-022 [P1] Every listed broken reference resolves from its owning README (`test -e <target>` exits 0).
- [ ] CHK-023 [P1] The deep-loop README leads with the on-demand loop builder (`rg -n 'debug loop' .skilled/skills/system-deep-loop/deep-loop/README.md` prints the opening line).
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS
<!-- FILL: Write this section when the packet fixes a reported finding. Delete it otherwise. GOOD: CHK-FIX-001 [P0] Every finding names one class. WEAK: All findings handled. -->

- [ ] CHK-FIX-001 [P0] Every listed broken reference is fixed in its owning README or recorded with a finding class.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory is complete: all 27 hook READMEs and the hooks hub are covered in `tasks.md`.
- [ ] CHK-FIX-003 [P0] Consumer inventory is complete: every README listed in `scratch/targets-and-approach.md` is checked against its links.
- [ ] CHK-FIX-004 [P0] No security, path, parser or redaction code changes are in scope, so adversarial table tests are not applicable.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are recorded: README group by change type across the 43 opening-pass READMEs, the helper READMEs and the template.
- [ ] CHK-FIX-006 [P1] Hostile environment and global-state variants are not applicable because no test or code reads process-wide state.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to a fix commit or explicit diff range, not a moving branch-relative range.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security
<!-- FILL: Write one check per security surface. Write `N/A` with a reason when none applies. GOOD: CHK-030 [P0] `scripts/rotate-logs.sh` reads no credential. WEAK: Security is fine. -->

- [ ] CHK-030 [P0] No hardcoded secret is introduced in the changed READMEs or the template.
- [ ] CHK-031 [P0] Input validation is not applicable because only Markdown prose and links change.
- [ ] CHK-032 [P1] Auth and authz are not applicable because the pass touches no runtime path.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
<!-- FILL: Write one check per document that must agree. GOOD: CHK-040 [P1] `spec.md` and `tasks.md` both name `--keep <n>`. WEAK: Docs are updated. -->

- [ ] CHK-040 [P1] `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and `goal.md` name the same targets and checks.
- [ ] CHK-041 [P1] Code comments are not applicable because no code changes.
- [ ] CHK-042 [P2] The hook template overview opens with user value (`.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md`).
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
<!-- FILL: Write one check per file location rule. GOOD: CHK-050 [P1] Test copies live under `scratch/test/`. WEAK: Files are organized. -->

- [ ] CHK-050 [P1] Temporary files live in `specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/` only.
- [ ] CHK-051 [P1] `scratch/` is cleaned of throwaway files before completion.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary
<!-- FILL: Count the boxes by priority and write the three totals. GOOD: P0 12, P1 13, P2 1. WEAK: Most items done. -->

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 13 | 0/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->

---
