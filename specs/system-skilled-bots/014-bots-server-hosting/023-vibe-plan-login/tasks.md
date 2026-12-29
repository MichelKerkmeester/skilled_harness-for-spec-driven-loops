---
title: "Tasks: Phase 23: vibe-plan-login"
description: "The ordered tasks and the checklist for the plan login of Vibe on Linux."
trigger_phrases:
  - "vibe plan login tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 23: vibe-plan-login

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

`K` is `.skilled/skills/system-skilled-bots`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Try settings and hooks from the run folder with an empty home and an invalid key (`spec.md`). Verify: the Measured Behavior block says what loads with and without `--trust`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Choose the sign-in by platform (`vibe-account-home.cjs`). Verify: `npx vitest run tests/unit/vibe-account-home.vitest.ts` in the deep-loop runtime prints 0 failed. [VERIFIED_AT:77eb9cb0175]
- [x] T003 Place the run settings in the run folder on the new path (`fanout-run.cjs`). Verify: the Vibe cases of `fanout-run.vitest.ts` pass. [VERIFIED_AT:77eb9cb0175]
- [x] T004 Keep the new path out of a remote sandbox (`backend/lib/sandbox.ts`). Verify: a case shows the refusal without a metered key. [VERIFIED_AT:77eb9cb0175]
- [x] T005 Update the bots tests, the guides and both changelogs. Verify: `rg -n "No plan login works on Linux" .skilled/skills/system-skilled-bots` finds nothing. [VERIFIED_AT:77eb9cb0175]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Have a second model review the change (`scratch/review.md`). Verify: the last line names 0 open P0 and 0 open P1. [VERIFIED_AT:77eb9cb0175]
- [x] T007 Run the whole suites on the Mac and on Linux on the final commit. Verify: each prints 0 failed. Evidence: GitHub run 52562227889 (Bots Runtime Tests) on 3f4f7d54b6e: the three macos-latest shards 6965 passed, 40 skipped, 0 failed, the three ubuntu-latest shards 6957 passed, 48 skipped, 0 failed. The deep-loop suite is a Linux job and passed in run 52536594745 on ed589273dcb, with no change to the paths that trigger it up to 3f4f7d54b6e. No whole deep-loop run on macOS is on record. [VERIFIED_AT:3f4f7d54b6e]
- [ ] T008 Run two Vibe runs at once on the server with a renewal between them (`scratch/server.txt`). Verify: both complete and a third run after them too.
- [ ] T009 Let one schedule fire for a Vibe bot (`scratch/server.txt`). Verify: the run completed and its environment held no `MISTRAL_API_KEY`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] `scratch/server.txt` shows the server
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

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: `spec.md` section 4]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: `plan.md` section 3]
- [ ] CHK-003 [P1] The Vibe login stands in `bots` and the allowance is back
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npx tsc --noEmit` and `node --check` accept the changed files [EVIDENCE: `npx tsc --noEmit` and `node --check` exit 0 on 77eb9cb0175]
- [x] CHK-011 [P1] macOS and metered runs build the same command as before [EVIDENCE: the Vibe cases of `fanout-run.vitest.ts`, 31 passed on macOS]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Two runs at once keep the sign-in, on the server
- [x] CHK-022 [P1] A missing token file is refused before a process starts [EVIDENCE: `vibe-account-home.vitest.ts`, passed on macOS and Linux]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No code reads, copies or links the token file [EVIDENCE: `scratch/review.md`, both rounds]
- [x] CHK-031 [P0] The guards of the repository load on the new path [EVIDENCE: the Vibe cases of `fanout-run.vitest.ts` and the trial in `spec.md`, Measured Behavior]
- [ ] CHK-032 [P1] No token stands in a log, a receipt or a run folder
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files and limits [EVIDENCE: read side by side on 2026-12-29]
- [x] CHK-041 [P1] The guide says what the check on metered keys cannot see [EVIDENCE: `INSTALL-GUIDE.md` section 3.10]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] The trial folders on the server are removed
- [ ] CHK-051 [P1] scratch/ holds only the records the criteria name
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 5/7 |
| P1 Items | 8 | 4/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Open
<!-- /ANCHOR:summary -->

---



