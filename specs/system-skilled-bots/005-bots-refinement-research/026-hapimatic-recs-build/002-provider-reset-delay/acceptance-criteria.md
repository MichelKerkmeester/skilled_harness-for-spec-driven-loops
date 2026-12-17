---
title: "Acceptance Criteria: Phase 2: provider-reset-delay"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "provider reset delay acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/002-provider-reset-delay"
    last_updated_at: "2026-12-17T09:30:00Z"
    last_updated_by: "planning-agent"
    recent_action: "Authored the planning criteria for this packet"
    next_safe_action: "Build the phase and record observed evidence for each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-002"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: provider-reset-delay

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-provider-reset-delay
**Level:** 2
**Status:** Draft
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

Every Verification cell names a planned case in `.skilled/skills/system-skilled-bots/runtime/tests/provider-reset-delay.vitest.ts` or `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit-provider-reset.vitest.ts` that must fail on the code before the change and pass after it. `R` is `.skilled/skills/system-skilled-bots/runtime` and `D` is `.skilled/skills/system-deep-loop/runtime`. Every executor case uses a stub node child process and every queue case uses a temp world, so no real provider, model, credential or network is reached.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a failing child whose stderr or JSON result event states a future reset time, When the audited runner and `emitDispatchFailure` run, Then the `dispatch_failure` row carries `executorUnavailable: true`, `matchedMarker` and a numeric `resetAt` epoch ms, while missing, past or unparseable output omits `resetAt` | Planned deep-loop cases `extractProviderResetAt prefers structured fields and parses strict prose anchored to the parse day` and `writeDispatchFailure records resetAt only with a matched outage marker` in `D/tests/unit/executor-audit-provider-reset.vitest.ts`, plus the bots case `extracts resetAt from a structured result event and a prose usage-limit line` in `R/tests/provider-reset-delay.vitest.ts`. Before the change the helper and row field are absent, so the cases fail. `(cd D && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts)` and `(cd R && npx vitest run tests/provider-reset-delay.vitest.ts)` must print 0 failed after the change. | Met | - |
| AC-002 | REQ-002 | Given a `dispatch_failure` row carrying `resetAt`, When dispatch classifies a provider-unavailable failure and the runner records its outcome, Then `DispatchOutcome.resetAt` and the failed `RunOutcome.resetAt` equal the row value, while a clean run and every other failure reason omit `resetAt` | Planned bots cases `dispatch carries resetAt from the row to the provider-unavailable outcome` and `runBot carries resetAt only on provider-unavailable failed outcomes` in `R/tests/provider-reset-delay.vitest.ts`. Before the change `DispatchOutcome` and `RunOutcome` have no `resetAt`, so the cases fail. `(cd R && npx vitest run tests/provider-reset-delay.vitest.ts)` must print 0 failed after the change. | Met | - |
| AC-003 | REQ-003 | Given a provider-unavailable failed outcome with `resetAt` thirty minutes after the pinned drain clock, When a drain runs at that clock, Then the line reads deferred, the inbox record keeps its id and `attempts: 0`, has `deferrals` raised by one and `waitCause: provider-unavailable`, and has `notBefore` equal to `now + 30 minutes`. A second drain before `notBefore` prints no line and leaves the file, and a later drain at or after `notBefore` claims the same id | Planned bots case `honors a stated reset time up to seven days and persists the wait across a restart` in `R/tests/provider-reset-delay.vitest.ts`, which writes the inbox file, calls a fresh drain against the same temp world before and after `notBefore`, and reads the file back from disk. Before the change the outcome and route ignore the reset and wait ten minutes, so the case fails. `(cd R && npx vitest run tests/provider-reset-delay.vitest.ts)` must print 0 failed after the change. | Met | - |
| AC-004 | REQ-004 | Given a provider-unavailable outcome whose reset is missing, past, unparseable, non-integer, NaN, Infinity, eight days ahead or two minutes ahead, When `routeOutcome` runs with a pinned now, Then it returns `{ kind: 'defer', cause: 'provider-unavailable', minDelayMs: 600000 }` and the drain persists `notBefore = now + 10 minutes` with no attempt counted | Planned bots cases `omits resetAt for a past, unparseable, non-integer or too-far reset` and `uses the ten-minute floor when the stated reset is sooner or absent` in `R/tests/provider-reset-delay.vitest.ts`. Before the change the constant and route logic do not exist and the cases fail. `(cd R && npx vitest run tests/provider-reset-delay.vitest.ts)` must print 0 failed after the change. | Met | - |
| AC-005 | REQ-005 | Given the request queue module, When a test imports `PROVIDER_RESET_MAX_MS`, Then it equals 604800000 and an `rg` search finds its definition in `request-queue.ts` and one use in `request-drain.ts` | Planned bots case `pins PROVIDER_RESET_MAX_MS at seven days` in `R/tests/provider-reset-delay.vitest.ts`, which imports the constant that does not exist before the change. Also `rg -n 'PROVIDER_RESET_MAX_MS' R/lib` must print the definition in `request-queue.ts` and the one use in `request-drain.ts`. `(cd R && npx vitest run tests/provider-reset-delay.vitest.ts)` must print 0 failed after the change. | Met | - |
| AC-006 | REQ-006 | Given tool-result output mentioning `resets at 5pm`, an ordinary stdout report mentioning it, a past prose time on the parse day, a structured reset at exactly `now + 7 days` and one at one millisecond beyond, When the extractor and `routeOutcome` run with a pinned now, Then the tool and report mentions are ignored, the past time is ignored without rolling to the next day, the exact cap is honored and the beyond-cap value falls back to the floor | Planned deep-loop case `ignores reset text in a tool result and ordinary report prose` in `D/tests/unit/executor-audit-provider-reset.vitest.ts` and planned bots cases `ignores a reset time in a tool result and ordinary report prose` and `honors the seven-day cap exactly and ignores one millisecond more` in `R/tests/provider-reset-delay.vitest.ts`. Before the change the helper and cap are absent, so the cases fail. Both commands must print 0 failed after the change. | Met | - |
| AC-007 | REQ-007 | Given legacy `dispatch_failure` rows with and without numeric `resetAt`, When legacy upcast, schema validation and projection refresh run, Then the row with `resetAt` validates and projects it unchanged, the old row without it still validates, and the sync and async audited runners write the same row shape | Planned deep-loop cases `writeDispatchFailure records resetAt only with a matched outage marker and both runners agree` and `upcasts and projects a dispatch_failure row with resetAt while old rows stay valid` in `D/tests/unit/executor-audit-provider-reset.vitest.ts`. Before the change the schema rejects the field, so the cases fail. `(cd D && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts tests/unit/executor-audit-ledger-projection.vitest.ts tests/unit/deep-research-ledger-schema.vitest.ts tests/unit/check-projection-coverage.vitest.ts)` must print 0 failed after the change. | Met | - |
| AC-008 | REQ-008 | Given the docs after the change, When they are searched, Then `USER-GUIDE.md`, `ARCHITECTURE.md`, `feature-catalog/runs/run-control-and-recovery.md` and the deep-loop `executor-audit.md` state the reset-time wait and its seven-day cap, and both tests READMEs list the new test files | Planned doc check: `rg -n -i 'reset time|resetAt|seven days' S/USER-GUIDE.md S/ARCHITECTURE.md S/feature-catalog/runs/run-control-and-recovery.md .skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-audit.md` prints a line in each file, and `rg -n 'provider-reset-delay.vitest.ts|executor-audit-provider-reset.vitest.ts' R/tests/README.md D/tests/unit/README.md S/feature-catalog/runs/run-control-and-recovery.md` prints a line in each file. Both checks print nothing before the change. | Met | - |
| AC-009 | REQ-009 | Given a `cost-capped` failed outcome with a future `resetAt`, the existing provider-wait and channel Retry-After ceiling tests, When `routeOutcome` and the suites run, Then `cost-capped` still quarantines, `provider-wait.vitest.ts` and `channel-queue-retry-ceiling.vitest.ts` pass, and `channel-queue.ts` is unchanged | Planned bots case `cost-capped still quarantines with resetAt present` in `R/tests/provider-reset-delay.vitest.ts`, run with `(cd R && npx vitest run tests/provider-reset-delay.vitest.ts tests/provider-wait.vitest.ts tests/channel-queue-retry-ceiling.vitest.ts)`, which must print 0 failed after the change. Before the change the new case fails because the field does not exist, while the two existing files pass and must keep passing. | Met | - |

### Observed evidence (2026-12-18)

- Failing first against unchanged code: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/provider-reset-delay.vitest.ts)` printed `Test Files  1 failed (1)` and `Tests  11 failed (11)`; `(cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts)` printed `Test Files  1 failed (1)` and `Tests  6 failed (6)`.
- After the change, the bots new file printed `Test Files  1 passed (1)` and `Tests  11 passed (11)`; the deep-loop new file printed `Test Files  1 passed (1)` and `Tests  6 passed (6)`.
- Deep-loop single-file neighbors passed: `tests/unit/executor-audit.vitest.ts` 96/96, `tests/unit/executor-audit-async-parity.vitest.ts` 5/5, `tests/unit/executor-audit-ledger-projection.vitest.ts` 18/18, `tests/unit/deep-research-ledger-schema.vitest.ts` 64/64, `tests/unit/dispatch-failure.vitest.ts` 2/2, `tests/unit/check-projection-coverage.vitest.ts` 8/8.
- Bots single-file neighbors passed: `tests/provider-wait.vitest.ts` 7/7, `tests/request-queue.vitest.ts` 70/70, `tests/run-logic-review.vitest.ts` 10/10, `tests/runner.vitest.ts` 109/109, `tests/dispatch.vitest.ts` 55/55, `tests/runner-hardening.vitest.ts` 17/17, `tests/channel-queue-retry-ceiling.vitest.ts` 8/8.
- Doc checks printed matching lines in `USER-GUIDE.md`, `ARCHITECTURE.md`, `run-control-and-recovery.md` and `executor-audit.md`, and in `runtime/tests/README.md`, `runtime/tests/unit/README.md` and `run-control-and-recovery.md`.
- Typechecks: `npm run -s typecheck` in the bots runtime exited 0; `npm run -s typecheck` in the deep-loop runtime exited 0; `npm run -s typecheck:tests` in the deep-loop runtime exited 2 on the pre-existing, untouched `tests/unit/fanout-pool.vitest.ts` `pool` errors (lines 1691, 1702, 1703, 1706).
- The whole bots suite and the bots-tui cargo test and clippy rows were not run because the operator instruction forbids whole-suite and cargo runs for this build; those rows remain unticked in `tasks.md`.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every acceptance row is `Met` with observed evidence recorded above. The unticked whole-suite, cargo and `typecheck:tests` task rows in `tasks.md` are recorded separately in `tasks.md` and `implementation-summary.md`.
<!-- /ANCHOR:closure -->
