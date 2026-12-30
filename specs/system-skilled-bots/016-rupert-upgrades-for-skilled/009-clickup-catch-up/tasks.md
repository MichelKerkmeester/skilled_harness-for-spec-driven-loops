---
title: "Tasks: Phase 9: clickup-catch-up"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "clickup catch up tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "009-clickup-catch-up-spec"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: clickup-catch-up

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

**Variables**: `S` is `.skilled/skills/system-skilled-bots`. `B` is `$S/backend`. Run all commands from the repository root.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the current backlog refusal test (`$S/backend/tests/event-poll-clickup.vitest.ts`). Verify: `rg -n "refuses a backlog past the page limit" $S/backend/tests/event-poll-clickup.vitest.ts` prints one line.
- [ ] T002 Confirm the page cap and reconcile entry points (`$S/backend/lib/event-poll-clickup.ts` and `$S/backend/lib/event-intake.ts`). Verify: `rg -n "POLL_PAGE_LIMIT = 50|export async function reconcileStatusEntries" $S/backend/lib/event-poll-clickup.ts $S/backend/lib/event-intake.ts` prints two lines.
- [ ] T003 Confirm the intake parser and help lines (`.skilled/bin/bots.cjs`). Verify: `rg -n "intake listen <provider>|if \(ids\[0\] !== 'listen'\)" .skilled/bin/bots.cjs` prints lines.
- [ ] T004 Confirm the guide and catalog anchors (`$S/USER-GUIDE.md` and `$S/feature-catalog/feature-catalog.md`). Verify: `rg -n "intake-poll-backlog" $S/USER-GUIDE.md` prints a line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Add the optional `poll_catch_up` key type, parser, bounds of 1 to 365 days and 1 to 5000 tasks and refusal reasons to the closed `BOT.md` key list (`$S/backend/lib/definition.ts`). Verify: `rg -n "poll_catch_up|pollCatchUp" $S/backend/lib/definition.ts` prints lines.
- [ ] T006 Keep the 50 page cap and return entries plus a `truncated` flag from `fetchStatusEntries` at the cap instead of throwing `page-limit` (`$S/backend/lib/event-poll-clickup.ts`). Verify: `rg -n "POLL_PAGE_LIMIT = 50|truncated" $S/backend/lib/event-poll-clickup.ts` prints lines.
- [ ] T007 On a capped read move the cursor to just before the newest change read (that change minus 1 ms) when the change times differ. Keep the cursor from before the first capped pass as the entry floor until a pass ends below the cap. If all tasks of a capped read carry the same change time, refuse `intake-poll-backlog` and move no cursor (`$S/backend/lib/event-poll-clickup.ts`). Verify: `rg -n "intake-poll-backlog|same-time|newest" $S/backend/lib/event-poll-clickup.ts` prints lines.
- [ ] T008 Add a check that the change times of a capped read do not fall from page to page. A list in another order refuses `intake-poll-backlog` and moves no cursor (`$S/backend/lib/event-poll-clickup.ts`). Verify: `rg -n "wrong-order|page-order|intake-poll-backlog" $S/backend/lib/event-poll-clickup.ts` prints lines.
- [ ] T009 Add the catch-up report path, atomic writer and reader under `intake-poll/clickup-<team>-catch-up.json` with one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there (`$S/backend/lib/event-poll-clickup.ts`). Verify: `rg -n "pollCatchUpReportFile|readPollCatchUpReport|catch-up.json|truncated" $S/backend/lib/event-poll-clickup.ts` prints lines.
- [ ] T010 Keep the `intake-poll-backlog` refusal only when no poll bot opts in and otherwise write the cursor after a catch-up pass (`$S/backend/lib/event-poll-clickup.ts`). Verify: `rg -n "intake-poll-backlog|pollCatchUp" $S/backend/lib/event-poll-clickup.ts` prints lines.
- [ ] T011 Add the read-only preview function that reuses `fetchStatusEntries` and the decision code (`$S/backend/lib/event-poll-clickup.ts`). Verify: `rg -n "previewClickUp" $S/backend/lib/event-poll-clickup.ts` prints lines.
- [ ] T012 Apply per-bot age and count limits to the entries of that pass newest first and return one fixed skip reason per decision. Both limits count for each pass (`$S/backend/lib/event-intake.ts`). Verify: `rg -n "older-than-max-age|over-max-tasks|catch-up-not-enabled|already-queued" $S/backend/lib/event-intake.ts` prints lines.
- [ ] T013 Parse and run `bots intake preview clickup --team <id>` with help text and no writes (`.skilled/bin/bots.cjs`). Verify: `rg -n "intake preview" .skilled/bin/bots.cjs` prints lines.
- [ ] T014 Read the last catch-up report for an installed ClickUp intake and add one status note. When the report is truncated the note says the read stopped at the page cap, up to which date it read and that the next pass goes on from there (`$S/backend/lib/status.ts`). Verify: `rg -n "readPollCatchUpReport|last catch-up" $S/backend/lib/status.ts` prints lines.
- [ ] T015 Add definition tests for the key and refusals (`$S/backend/tests/definition.vitest.ts`). Verify: `cd $B && npx vitest run tests/definition.vitest.ts` exits 0.
- [ ] T016 Add reconcile tests for limits per pass, reasons and repeat pass dedupe (`$S/backend/tests/event-intake.vitest.ts`). Verify: `cd $B && npx vitest run tests/event-intake.vitest.ts` exits 0.
- [ ] T017 Add poll tests for capped recovery with cursor advance, two passes over more than 5,000 tasks that read every task once, the same-time case, the wrong-order case, the truncated summary row, opt-in off refusal, report file and preview (`$S/backend/tests/event-poll-clickup.vitest.ts`). Verify: `cd $B && npx vitest run tests/event-poll-clickup.vitest.ts` exits 0.
- [ ] T018 Add CLI intake tests for preview parsing, output and no writes (`$S/backend/tests/cli-intake.vitest.ts`). Verify: `cd $B && npx vitest run tests/cli-intake.vitest.ts` exits 0.
- [ ] T019 Add status tests for the catch-up note (`$S/backend/tests/status.vitest.ts`). Verify: `cd $B && npx vitest run tests/status.vitest.ts` exits 0.
- [ ] T020 Update the user guide key list, poll leg, preview command, summary row, page cap, several-pass catch-up, same-time case, order risk and backlog row (`$S/USER-GUIDE.md`). Verify: `rg -n "poll_catch_up|bots intake preview clickup|catch-up.json" $S/USER-GUIDE.md` prints lines.
- [ ] T021 Update the feature catalog records for the key, poll and status note (`$S/feature-catalog/feature-catalog.md`, `$S/feature-catalog/definition/bot-definition-contract.md` and `$S/feature-catalog/status/status-and-inbox-report.md`). Verify: `rg -n "poll_catch_up|catch-up" $S/feature-catalog` prints at least one line and exits 0.
- [ ] T022 Add the manual scenario with the next free BOT number and its index row (`$S/manual-testing-playbook/request-queue/clickup-catch-up.md` and `$S/manual-testing-playbook/manual-testing-playbook.md`). Verify: `test -f $S/manual-testing-playbook/request-queue/clickup-catch-up.md && rg -n "catch-up" $S/manual-testing-playbook` prints at least one line and exits 0.
- [ ] T023 Write the changelog file of the next version in `$S/changelog/` and bump the hub version (`$S/SKILL.md`, `$S/description.json`, `$S/mode-registry.json` and `$S/hub-router.json`). Verify: `rg -n "catch-up" $S/changelog` prints at least one line and exits 0.
- [ ] T024 Update the backend library README and architecture CLI table (`$S/backend/lib/README.md` and `$S/ARCHITECTURE.md`). Verify: `rg -n "catch-up|intake preview" $S/backend/lib/README.md $S/ARCHITECTURE.md` prints lines.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T025 Run the focused Vitest files on macOS (`$S/backend/tests/`). Verify: `cd $B && npx vitest run tests/definition.vitest.ts tests/event-intake.vitest.ts tests/event-poll-clickup.vitest.ts tests/cli-intake.vitest.ts tests/status.vitest.ts` exits 0.
- [ ] T026 Run the same focused Vitest files on Linux (`$S/backend/tests/`). Verify: the T025 command in a Linux checkout or the `bots-runtime` workflow exits 0.
- [ ] T027 Run the backend typecheck on macOS and Linux (`$B/package.json`). Verify: `cd $B && npm run typecheck` exits 0.
- [ ] T028 Confirm every requirement has an acceptance row (`specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/acceptance-criteria.md`). Verify: `rg -n "REQ-0" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/acceptance-criteria.md` prints one row per requirement.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] Focused Vitest files pass on macOS and Linux and the strict spec check prints `RESULT: PASSED`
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

- [ ] CHK-001 [P0] Requirements documented in `spec.md`. Verify: `rg -n "\| REQ-0" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/spec.md` prints rows.
- [ ] CHK-002 [P0] Technical approach defined in `plan.md`. Verify: `rg -n "Architecture|pollClickUp" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/plan.md` prints lines.
- [ ] CHK-003 [P1] Dependencies identified and available. Verify: `cd $B && npm ls vitest` exits 0.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Typecheck passes. Verify: `cd $B && npm run typecheck` exits 0.
- [ ] CHK-011 [P0] Focused poll and intake tests pass. Verify: `cd $B && npx vitest run tests/event-poll-clickup.vitest.ts tests/event-intake.vitest.ts` exits 0.
- [ ] CHK-012 [P1] Skip reasons are fixed words. Verify: `rg -n "older-than-max-age|over-max-tasks|catch-up-not-enabled" $S/backend/lib/event-intake.ts` prints lines.
- [ ] CHK-013 [P1] Code follows the flat library module pattern. Verify: `rg -n "event-poll-clickup|event-intake" $S/backend/lib/README.md` prints rows.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up --strict` prints `RESULT: PASSED`.
- [ ] CHK-021 [P0] Manual testing complete. Verify: `test -f $S/manual-testing-playbook/request-queue/clickup-catch-up.md` exits 0.
- [ ] CHK-022 [P1] Edge cases tested. Verify: `rg -n "5_000|older-than-max-age|over-max-tasks|same-time|wrong-order" $B/tests/event-poll-clickup.vitest.ts $B/tests/event-intake.vitest.ts` prints lines.
- [ ] CHK-023 [P1] Error scenarios validated. Verify: `rg -n "intake-poll-backlog|intake-poll-team-invalid" $B/tests/event-poll-clickup.vitest.ts $B/tests/cli-intake.vitest.ts` prints lines.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each actionable finding has a class. Verify: `rg -n "FIX ADDENDUM" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/spec.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/plan.md` prints two lines.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed or instance-only status proven by grep. Verify: `rg -n "intake-poll-backlog" $S/backend --glob '*.ts'` lists `event-poll-clickup.ts` and its tests.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for changed helpers, docs and tests. Verify: `rg -n "pollClickUp|reconcileStatusEntries|pollIntake" $S/backend --glob '*.ts'` lists `event-poll-clickup.ts`, `event-intake.ts` and their tests.
- [ ] CHK-FIX-004 [P0] Parser fixes include adversarial table tests for missing, invalid, unknown and fallback cases. Verify: `rg -n "poll_catch_up" $B/tests/definition.vitest.ts` prints lines.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed. Verify: `rg -n "Matrix axes" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/plan.md` prints one line.
- [ ] CHK-FIX-006 [P1] Hostile environment or global state variant executed when tests read process-wide state. Verify: `rg -n "env:" $B/tests/event-poll-clickup.vitest.ts` prints lines.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or explicit diff range. Verify: `git diff --stat` names only the files in `spec.md` section 3.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `rg -n "planted-clickup-token" $S/backend/lib $S/backend/tests` prints only the test fixture use.
- [ ] CHK-031 [P0] Input validation implemented. Verify: `rg -n "poll_catch_up-invalid|poll_catch_up-needs-poll" $S/backend/lib/definition.ts` prints lines.
- [ ] CHK-032 [P1] Token travels only in the Authorization header. Verify: `rg -n "Authorization" $S/backend/lib/event-poll-clickup.ts` prints one line.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks are synchronized. Verify: `rg -n "poll_catch_up" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/spec.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/plan.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/tasks.md` prints lines.
- [ ] CHK-041 [P1] Code comments explain the durable why. Verify: `rg -n "catch-up|truncated" $S/backend/lib/event-poll-clickup.ts` prints lines.
- [ ] CHK-042 [P2] README updated where applicable. Verify: `rg -n "catch-up|intake preview" $S/backend/lib/README.md $S/ARCHITECTURE.md` prints lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files live in `scratch/` only. Verify: `git status --short specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up` names only the five spec files.
- [ ] CHK-051 [P1] `scratch/` is cleaned before completion. Verify: `find specs/system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up/scratch -type f` prints nothing.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 13 | 0/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
