---
title: "Tasks: Phase 19: app-folder"
description: "The ordered tasks of phase 19 with a check for each."
trigger_phrases:
  - "app folder tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 19: app-folder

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

- [x] T001 [P] Write down the test numbers of both suites and the callers of the old paths (`scratch/baseline.md`). Verify: the file names both numbers and the commands.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Move the app and the engine with `git mv` (`.skilled/skills/system-skilled-bots/app/`). Verify: `git ls-files .skilled/skills/system-skilled-bots/runtime | wc -l` prints 0.
- [ ] T003 Sort the scripts by the table (`.skilled/skills/system-skilled-bots/scripts/`). Verify: `ls` shows the four programs, `fixtures` and `README.md`.
- [ ] T004 Repair the callers in code and tests (`.skilled/skills/system-skilled-bots/backend/lib/`). Verify: the typecheck of `backend` and `cargo check --tests` in `app` exit 0.
- [ ] T005 [P] Repair CI, the setup action and the ignore file (`.github/workflows/bots-runtime.yml`). Verify: `git grep -n "system-skilled-bots/runtime" .github .gitignore` finds nothing.
- [x] T006 Give the upgrade drill a path list for each layout (`.skilled/skills/system-skilled-bots/backend/scripts/upgrade-drill.cjs`). Verify: `--from v4.2.2.2` prints `RESULT: PASS`.
- [x] T007 Build the image from the new places (`.skilled/skills/system-skilled-bots/docker/Dockerfile`). Verify: `docker/check-image.sh` exits 0.
- [ ] T008 Allow `app` and `backend` at a hub root (`.skilled/commands/doctor/scripts/parent-skill-check.cjs`). Verify: the check of this hub exits 0.
- [ ] T009 [P] Repair guides, READMEs, catalogue and playbook (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `git grep` finds no old place outside `specs/`, old changelogs and the redirect list.
- [ ] T010 Add the one step for an existing host to the update part (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: the step names `bots setup` and the two old folders.
- [ ] T011 Write the changelog entry and refresh the recorded lists and redirects (`.skilled/skills/system-skilled-bots/changelog/`). Verify: the document checks exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Let a second run review the whole change (`scratch/review.md`). Verify: no open P0 or P1.
- [x] T013 Run both whole suites once from the final state on macOS and Linux (`implementation-summary.md`). Verify: no failed test, no fewer tests than the baseline.
- [x] T014 Prove the update on a stub host with packages and a screen at the old place (`scratch/host-update.md`). Verify: the message names `bots setup`, and after it a bot runs.
- [ ] T015 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Both suites, the drill and the image check pass from the final state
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

- [ ] CHK-010 [P0] The typecheck, `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0
- [ ] CHK-011 [P0] No comment names a packet, a phase, a task or a finding
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence
- [ ] CHK-021 [P0] Both whole suites ran from the final state and their numbers are written down
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No permission, hidden path or sandbox rule lost its match because its path moved
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] READMEs, guides, catalogue, playbook, design folder and skill name the new places
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temporary files stand in the session scratch folder only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 7 | 2/7 |
| P1 Items | 3 | 1/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not verified yet
<!-- /ANCHOR:summary -->
