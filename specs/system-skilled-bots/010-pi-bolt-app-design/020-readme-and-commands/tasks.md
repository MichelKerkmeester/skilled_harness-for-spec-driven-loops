---
title: "Tasks: Phase 20: readme-and-commands"
description: "The ordered tasks of phase 20 with a check for each."
trigger_phrases:
  - "readme and commands tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 20: readme-and-commands

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 List each fact and warning of the README (`scratch/readme-facts.md`). Verify: every section of the present README has rows.
- [x] T002 List the rules for commands beside the four commands (`scratch/command-rules.md`). Verify: each rule has a yes or a no for each command.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Rewrite the README (`.skilled/skills/system-skilled-bots/README.md`). Verify: `validate_document.py` exits 0 and no paragraph has more than three sentences. Evidence: exit 0, and a count script finds three sentences as the most.
- [x] T004 Repair the commands and their assets (`.skilled/commands/bots/create.md`). Verify: `validate_document.py` and the command tree check exit 0. Evidence: exit 0 on the four commands, the catalogue mirror check prints `STATUS=OK` and `route-validate.sh` prints `OK`.
- [x] T005 Write the changelog entry (`.skilled/skills/system-skilled-bots/changelog/`). Verify: `validate_document.py` exits 0. Evidence: `changelog/v1.7.1.0.md` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Let a second reader compare README and commands with the code (`scratch/review.md`). Verify: no open wrong claim. Evidence: 37 findings, each with a decision in `scratch/review.md`, and no wrong claim is open.
- [x] T007 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: no row is `Unmet`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The document checks pass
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
|---|---|---|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The command tree check exits 0 Evidence: `command-catalog-mirror-check.cjs` prints `STATUS=OK`.
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding Evidence: the change holds documents and command texts only, and none names one.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence Evidence: five rows are `Met`.
- [x] CHK-021 [P0] A second reader compared both with the code Evidence: `scratch/review.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No warning about safety was lost Evidence: `scratch/readme-facts.md` has a row for each warning.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, skill and commands say the same Evidence: `scratch/review.md` compared them with the code.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only Evidence: `git status` is clean.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 7 | 7/7 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
