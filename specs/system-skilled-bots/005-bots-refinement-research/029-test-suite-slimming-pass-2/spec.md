---
title: "Feature Specification: Phase 29: test-suite-slimming-pass-2"
description: "Take the remaining Astra test-architecture findings and the smaller timing assertions: cut repeated Git setup and fixed sleeps from the default bots run, and make the tests that prove too little or pin too much say exactly what they protect."
trigger_phrases:
  - "test suite slimming pass 2"
  - "phase 29 test suite slimming pass 2"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 29: test-suite-slimming-pass-2

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-18 |
| **Branch** | `main` (not started) |
| **Parent Spec** | ../spec.md |
| **Phase** | 29 of 29 |
| **Predecessor** | 028-test-suite-slimming |
| **Successor** | None |
| **Handoff Criteria** | Every finding taken is measured or proven before and after, and the bots suite still passes in full |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 29** of the bots refinement research. Phase 28 took the six highest-value slimming findings of the Astra review. This phase takes the rest of its findings and the smaller timing assertions it lists.

**Scope Boundary**: test files and test-only helpers under `.skilled/skills/system-skilled-bots/runtime/tests/` and the Vitest config. No library code changes.

**Dependencies**:
- The review at `../027-safety-layer-fixes/review/astra-test-architecture.md`, which numbers the findings this packet cites.
- The stress switch in `runtime/tests/stress-support.ts` from phase 28, which gates timing budgets and high-repetition loops.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The default bots run still takes close to seven minutes, measured below. The review traces part of that to real Git setup repeated in every fixture call and to fixed sleeps that wait out a timer instead of the event a test needs. Other tests prove less than their titles claim, pin exact prose, or repeat cases a helper already generates, and nine smaller wall-clock assertions still run in the default suite.

### Purpose
Cut more default wall time and make each remaining test prove one named thing, keeping a change only when a before-and-after measurement shows a saving or a check shows the test still fails on the fault it guards.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cd .skilled/skills/system-skilled-bots/runtime && npm test   (main 4aa24a83160, 2026-12-18)
 Test Files  147 passed | 1 skipped (148)
      Tests  3525 passed | 6 skipped (3531)
   Start at  15:55:24
   Duration  413.24s (transform 9.15s, setup 0ms, import 33.16s, tests 2436.06s, environment 7ms)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Cut setup cost: reuse a Git template for repeated empty repositories and Skilled trees (finding 6) and one denial fixture for the Darwin worktree cases (finding 12).
- End heartbeat and output-control tests on the observed event instead of a fixed sleep (finding 8).
- Move the nine smaller timing assertions behind the stress switch, keeping a functional large-input check where the review asks for one (finding 3 remainder).
- Tighten what tests prove: direct sandbox provider evidence (11), generated conformance cases (13), a collection-based suite-shape check (14), settlement against the observed hold (22).
- Remove duplication: gateway retry/recovery (16), shared-spend setup (17), CLI refusal tables (18), approval assertion overlap (19), incidental prose (20), redundant timeouts (21), the bot-world marker fixture (23), and measure project classification before changing it (15).

### Out of Scope
- Findings 1 to 5, 7, 9 and 10 - phases 27 and 28 already took them.
- Library code under `runtime/lib/` - this packet changes how the suite tests, not what the runtime does.
- Worker counts and pool settings - the review calls a change without measurement speculative, so finding 15 records measurements first.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/tests/support.ts` | Modify | Template-backed empty repositories (finding 6) |
| `.skilled/skills/system-skilled-bots/runtime/tests/status-support.ts` | Modify | Template-backed Skilled trees and checkouts (finding 6) |
| `.skilled/skills/system-skilled-bots/runtime/tests/lease-heartbeat.vitest.ts` | Modify | Stop on the third observed heartbeat (finding 8) |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-control.vitest.ts` | Modify | Wait for log size and a later poll, and assert byte values not wording (findings 8 and 20) |
| `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts` | Modify | Observable provider-selection receipt (finding 11) |
| `.skilled/skills/system-skilled-bots/runtime/tests/seatbelt.vitest.ts` | Modify | One denial fixture over a target table, and its timing site (findings 12 and 3) |
| `.skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts` | Modify | `it.each` over the generated cases, without repeated timeouts (findings 13 and 21) |
| `.skilled/skills/system-skilled-bots/runtime/tests/suite-shape.vitest.ts` | Modify | Check actual collection instead of mirroring globs (finding 14) |
| `.skilled/skills/system-skilled-bots/runtime/vitest.config.ts` | Modify | Project classification only if measurement supports it (finding 15) |
| `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts` | Modify | One retry/recovery dispatch, settlement against the observed hold, fewer pinned sentences (findings 16, 22 and 20) |
| `.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts` | Modify | Reuse the local under-cap fixture, split pure checks (finding 17) |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-json-error.vitest.ts` | Modify | Table-driven refusal cases (finding 18) |
| `.skilled/skills/system-skilled-bots/runtime/tests/approval-narrowing.vitest.ts`, `approval-run-path.vitest.ts` | Modify | Give each layer its own assertions (finding 19) |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-verb-aliases.vitest.ts` | Modify | Assert codes and streams, not full help prose (finding 20) |
| `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts`, `race.vitest.ts` | Modify | Drop timeouts equal to the project default (finding 21) |
| `.skilled/skills/system-skilled-bots/runtime/tests/channel-imessage.vitest.ts` | Modify | Marker check without a bot world, and its timing site (findings 23 and 3) |
| `action-kind`, `channel-sms`, `conversation`, `cron-translator`, `fixture-candidate`, `run-cost`, `slot-lister` `.vitest.ts` under `runtime/tests/` | Modify | Timing assertions behind the stress switch (finding 3) |
| `injection-scan.vitest.ts`, `tool-result-scan.vitest.ts` under `runtime/tests/` | Modify | Keep a functional large-input check if a throughput bound moves (finding 3) |
| `installer.vitest.ts`, `first-run-setup.vitest.ts` under `runtime/tests/` | Modify | Use the template-backed fixtures where they build repositories (finding 6) |

The restraint pass adds no file, module, option or dependency. Finding 6 extends the template technique `botWorld()` already uses, and the timing sites reuse the phase 28 stress switch.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The full bots suite passes on the final tree: `npm test` in `runtime/` reports 0 failed |
| REQ-002 | The ten KEEP areas of the review still run in the default `npm test`: real process-group cleanup, real Git worktrees and sandbox return safety, the drain race and both lease contention states, shared-service restart and fencing, real SQLite fixtures, gateway authentication and accounting, approval nonces at the execution boundary, the independent channel capability matrix, property-based queue invariants and the Messages-access protection |
| REQ-003 | No test loses a distinct input class: finding 13 still runs one case per channel and operation pair, finding 12 still exercises every protected target, and finding 18 still covers every CLI verb |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | Each speed finding (6, 8, 12, 18 and the timing sites) is measured before and after from a Vitest run of its files, and kept only when it shows a saving |
| REQ-005 | Each proof finding (8, 11, 14, 22) is shown to fail on the fault it guards, by a mutation or a broken fixture run once and reverted |
| REQ-006 | The moved timing assertions run and pass under `npm run test:stress`, and the scan tests keep a large-input check in the default run |
| REQ-007 | Finding 15 records each Vitest project's duration before any classification change, and the change lands only when the measurement shows a saving |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npm test` in `runtime/` reports a lower Duration than the 413.24 s baseline, from the same machine.
- **SC-002**: `npm test` reports 0 failed and `npm run test:stress` passes on the files this packet changes.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The review's line numbers predate phase 28 | A cited line can point at moved code | Each task re-locates its site by test title or symbol before editing |
| Risk | A template-backed repository shares Git metadata between tests | High | Copy the template into a fresh directory per call, as `botWorld()` does, and keep real Git for tests of Git behavior |
| Risk | An event-driven wait hangs when the event never comes | Med | Keep an operational deadline on every new wait, as the review asks |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The default `npm test` Duration falls below 413.24 s on the baseline machine.
- **NFR-P02**: No changed test file runs slower than its before measurement.

### Reliability
- **NFR-R01**: Every new event wait carries a deadline that fails the test instead of hanging the run.
- **NFR-R02**: The default run holds no wall-clock budget tighter than an operational hang deadline.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a template-backed empty repository has no commits, exactly like one from a fresh `git init`.
- Maximum input: the scan tests still feed the adversarial input size the review names, with only the throughput bound moved.
- Failure path: a heartbeat or log-size wait whose event never arrives fails at its deadline with the observed count in the message.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 15/25 | About 25 test files, an estimated 450 changed lines |
| Risk | 6/25 | Test-only, but a weakened test hides a runtime fault |
| Research | 6/20 | Finding 15 needs project timings, the rest are located by the review |
| **Total** | **27/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Finding 15: split the mixed files or rename the projects? Decided by the per-project measurement this packet records first.
- Finding 19: which assertions does each approval layer own? Decided per test from the review's split, where canonicalization and nonce state belong to the narrower suite and child start and authorization outcome to the runner suite.
<!-- /ANCHOR:questions -->

---
