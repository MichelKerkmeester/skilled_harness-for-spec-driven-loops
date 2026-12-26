---
title: "Tasks: Jobs without systemd"
description: "The ordered tasks of the phase jobs without systemd, each with the check that proves it."
trigger_phrases:
  - "jobs without systemd tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Jobs without systemd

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Save one job document per kind and its systemd units (`.skilled/skills/system-skilled-bots/runtime/tests/fixtures/serve/`). Verify: `ls` lists ten documents.
- [ ] T002 Get the next ten times of each calendar from `systemd-analyze calendar`, over both clock changes (`.skilled/skills/system-skilled-bots/runtime/tests/fixtures/serve/`). Verify: each calendar document has ten times beside it.
- [ ] T003 Reproduce the stuck lock: kill a container with a listener and give the old number to another process (`scratch/stuck-lock.md`). Verify: the file shows the refusal of the new listener, or shows that it does not happen.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Write the time table and restart cases first (`.skilled/skills/system-skilled-bots/runtime/tests/serve.vitest.ts`). Verify: they fail because the module is missing.
- [ ] T005 Build the installer calls over files (`.skilled/skills/system-skilled-bots/runtime/lib/serve-seams.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts`). Verify: the install, hold and remove cases pass.
- [ ] T006 Build the process (`.skilled/skills/system-skilled-bots/runtime/lib/serve.ts`). Verify: the time, restart and stop cases pass.
- [ ] T007 Write the case of a reused process number, then compare start times in both locks (`.skilled/skills/system-skilled-bots/runtime/lib/channel.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/chain.ts`). Verify: the case fails before the change and passes after it.
- [ ] T008 Read the host settings file and the time zone (`.skilled/skills/system-skilled-bots/runtime/lib/serve.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/serve-seams.ts`). Verify: a job sees both and no other variable, and a metered key in the file refuses the install without `--metered`.
- [ ] T009 Add `bots host serve` and `--check` (`.skilled/bin/bots.cjs`). Verify: `--check` exits 1 with no process and 0 with one.
- [ ] T010 Give the host check its rows for this form (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: in a container no row names `loginctl`.
- [ ] T011 Describe the third form (`.skilled/skills/system-skilled-bots/ARCHITECTURE.md`). Verify: `rg -n 'host serve' .skilled/skills/system-skilled-bots/ARCHITECTURE.md` prints the part.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Run a five minute bot for one hour with the stub executor (`scratch/`). Verify: twelve runs, each within its minute.
- [ ] T013 Kill a listener, then stop the container (`scratch/`). Verify: the listener comes back once and no job is left after the stop.
- [ ] T014 Kill the container hard and start it again, ten times (`scratch/`). Verify: every listener is back each time without a hand.
- [ ] T015 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T016 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] All job kinds run under `bots host serve` in a plain container, and the systemd and launchd suites are unchanged and green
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

- [x] CHK-001 [P0] The operator approved the build of this phase. Evidence: the answer of 2026-12-26 in `../decision-record.md`
- [ ] CHK-002 [P0] The setup trial or list is written before the first code
- [ ] CHK-003 [P1] The phases this one needs are done
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime
- [ ] CHK-011 [P1] Comments say why and carry no packet, phase or task number
- [ ] CHK-012 [P1] Every refusal has a named reason and says what to do
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The whole suite passes on macOS and on Linux
- [ ] CHK-022 [P1] The three edge cases of `spec.md` have a test
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The process hands no variable of its own to a job
- [ ] CHK-031 [P0] A bot run cannot start, stop or signal the process through a verb
- [ ] CHK-032 [P1] The state and job files are owner only
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The guide text matches what the commands print
- [ ] CHK-041 [P1] The next changelog note of the skill names the change
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Trials and notes lie in `scratch/` only
- [ ] CHK-051 [P1] No container, volume or temp folder of the trials is left
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 1/7 |
| P1 Items | 9 | 0/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
