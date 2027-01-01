---
title: "Tasks: Phase 26: code-scan-alerts"
description: "Read the alerts, fix 25, close 5, publish and read the list again."
trigger_phrases:
  - "code scan alerts tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 26: code-scan-alerts

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the 29 open alerts and the code each one names (`spec.md`). Verify: the command of Measured Behavior prints 29. [VERIFIED_AT:eeb0c9541b2]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Cap the heartbeat wait (`lib/channel-discord.ts`). Verify: `npx vitest run tests/channel-discord.vitest.ts` passes. [VERIFIED_AT:eeb0c9541b2]
- [x] T003 Harden the bearer pattern (`state-service/server.ts`). Verify: the state service suites pass. [VERIFIED_AT:eeb0c9541b2]
- [x] T004 Use the secure random source for the run id (`fanout-run.cjs`). Verify: `npx vitest run tests/unit/fanout-run.vitest.ts` passes. [VERIFIED_AT:eeb0c9541b2]
- [x] T005 Remove and neutralize every comment form (`goal-slice.cjs`, `goal-core.cjs`). Verify: `node --test .skilled/hooks/goal/lib/*.test.cjs` passes. [VERIFIED_AT:eeb0c9541b2]
- [x] T006 Repair the flagged test lines (`channel-setup`, `dispatch`, `cli-watch`). Verify: the three suites pass. [VERIFIED_AT:eeb0c9541b2]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the suites of all changed files on Linux. Verify: no failed test. [VERIFIED_AT:eeb0c9541b2]
- [x] T008 Push Skilled main and wait for its jobs. Verify: every run is green. [VERIFIED_AT:eeb0c9541b2]
- [x] T009 Publish the export and wait for its jobs. Verify: Tests, Bots Image and CodeQL are green. [VERIFIED_AT:eeb0c9541b2]
- [x] T010 Close the false alarms with a reason. Verify: the command of Measured Behavior prints 0. [VERIFIED_AT:eeb0c9541b2]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The public repository lists 0 open alerts
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



