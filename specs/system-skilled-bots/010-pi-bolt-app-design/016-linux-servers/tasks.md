---
title: "Tasks: Phase 16: linux-servers"
description: "The ordered tasks of phase 16 with a check for each."
trigger_phrases:
  - "linux servers tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 16: linux-servers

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Run both suites on Linux before the change (`scratch/linux.sh`). Verify: the numbers stand in `spec.md`. Evidence: runtime 5,682 passed and 399 failed, app 1,959 passed and 2 failed for want of `lsof`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Keep the order of messages of one millisecond (`.skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts`). Verify: `sends entries of one millisecond in the order they were queued, whatever their keys say` passes. Evidence: it passes on both systems.
- [x] T003 Let the tests follow the system they run on (`.skilled/skills/system-skilled-bots/runtime/tests/host-support.ts`). Verify: `npx vitest run` on Linux prints no failed test. Evidence: 6,088 passed, 0 failed, 44 skipped.
- [x] T004 Offer the two Linux builds (`.skilled/skills/system-skilled-bots/scripts/bots-ui-release.cjs`). Verify: `npx vitest run tests/ui-release.vitest.ts` passes. Evidence: 17 passed.
- [x] T005 Build the static app in the release workflow (`.github/workflows/bots-ui-release.yml`). Verify: `actionlint` reports nothing for it. Evidence: nothing reported.
- [x] T006 Run the runtime suite on Linux in CI (`.github/workflows/bots-runtime.yml`). Verify: the matrix names `ubuntu-latest`. Evidence: it does.
- [x] T007 Bring the documents in line (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: a search finds no line that calls the download macOS only. Evidence: none found.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run both suites from the final state on both systems (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test. Evidence: Linux: runtime 6,088 passed, 0 failed, 44 skipped, app 1,961 passed, 0 failed, 2 ignored. macOS: runtime 6,121 passed, 0 failed, 11 skipped, app 1,961 passed, 0 failed, 2 ignored.
- [x] T009 Start the static app where nothing is installed (`scratch/linux.sh`). Verify: it prints its version. Evidence: The ARM file prints `bots-ui 0.1.0 contract 2` in Alpine, and the Intel file does so in Debian.
- [x] T010 Run scenario BOT-182 on Linux (`.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/ui-download-verified-release.md`). Verify: its pass rule. Evidence: The build installs after a typed yes. A changed file, a failed attestation and a missing `gh` are each refused with exit 4.
- [x] T011 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: 6 of 6 `Met`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Both suites pass on Linux. Evidence: the numbers at T008.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../006-research-pi-chat-ux-parity/research/research.md`
- **Operator answers**: See `../decision-record.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on commit `b0664f423dd`.
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none.
- [x] CHK-012 [P0] `npm run -s typecheck` in the runtime exits 0. Evidence: exits 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 6 of 6 `Met`.
- [x] CHK-021 [P0] Both suites ran again from the final state and the difference to the start is written down. Evidence: the numbers stand at T008.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a document. Evidence: the values and bots are invented, and this phase has no pictures.
- [x] CHK-031 [P0] The hold-back test and the card tests that refuse a yes still pass. Evidence: both suites pass, those tests among them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, design document and terminal reference match what this phase changed. Evidence: README, guides, architecture, catalog, playbook and changelog name Linux.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: logs stood in the scratch and state folders. `Dockerfile` and `linux.sh` stay in `scratch`, since the next check on Linux needs them.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-25
<!-- /ANCHOR:summary -->
