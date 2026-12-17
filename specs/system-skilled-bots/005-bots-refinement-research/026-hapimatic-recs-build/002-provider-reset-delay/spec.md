---
title: "Feature Specification: Phase 2: provider-reset-delay"
description: "A queued request whose executor reported a provider outage retries on a fixed ten-minute floor because dispatch keeps only the matched marker and drops any reset time the provider stated. This phase carries an optional epoch-ms reset time from the audited failure row through dispatch and the runner to the drain, which defers the request until that checked time up to seven days away."
trigger_phrases:
  - "provider reset delay"
  - "phase 2 provider reset delay"
  - "honor provider reset time"
  - "provider-unavailable reset wait"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: provider-reset-delay

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 4 |
| **Predecessor** | 001-chain-step-loss-notice |
| **Successor** | 003-chat-search-wrapped-rows |
| **Handoff Criteria** | A provider-unavailable defer waits until a checked reset time the provider stated, up to seven days away and never less than the ten-minute floor, a missing, past, unparseable or far reset falls back to the floor, the persisted notBefore, request identity and attempt count survive a drain restart, the whole bots vitest suite and typecheck pass, and the bots-tui cargo test and clippy pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Build the four verified hapimatic-core recommendations for Skilled bots specification. It builds recommendation R2 from the hapimatic-core research (`../025-hapimatic-core-research/research/research.md` section 2): honor a verified provider reset time when deferring a queued request. Effort S to M, risk low.

**Scope Boundary**: One optional `resetAt` epoch-ms value carried from the deep-loop failure row through bots dispatch and the runner to the queued request deferral. The drain keeps its existing persisted `deferRequest` path and the ten-minute `PROVIDER_WAIT_MIN_MS` floor. The channel delivery queue's Retry-After ceiling from 024/002 is separate and untouched.

**Dependencies**:
- Parent phase handoff: `001-chain-step-loss-notice` is merged and the whole bots vitest suite passes on the integration branch before this phase starts (parent spec Phase Handoff Criteria).
- The phase builds the idea independently because hapimatic-core is AGPL-3.0 and Skilled is MIT. No hapimatic code or text is copied.

**Deliverables**:
- An exported `extractProviderResetAt` helper and optional `resetAt` on `dispatch_failure` rows in the deep-loop `executor-audit.ts`, emitted only when the executor states a reset time on a provider-outage failure.
- Optional `resetAt` carried through `dispatch.ts` `DispatchOutcome` and `runner.ts` failed `RunOutcome` only for `provider-unavailable`.
- `PROVIDER_RESET_MAX_MS` (7 days) in `request-queue.ts` and the validated wait in `request-drain.ts` `routeOutcome` that feeds the existing `deferRequest`.
- Optional `resetAt` accepted and projected by the deep-loop ledger schema files, two new test files, and the doc lines listed in section 3.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When a provider refuses a run with a usage limit or rate limit and states when it will reset, the bots queue ignores that time. `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:267` defers every `provider-unavailable` outcome with the fixed ten-minute `PROVIDER_WAIT_MIN_MS` from `.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:77`, and `deferRequest` at `.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:857-859` computes `Math.max(retryDelayMs(request.deferrals ?? 0), wait.minDelayMs ?? 0)`. `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1074-1101` reads only `reason` and `matchedMarker` from each `dispatch_failure` row, and `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1409-1410` returns `provider-unavailable` with the marker as detail, so no reset time crosses from executor output to the failed `RunOutcome`. The deep-loop producer at `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1473-1506` writes only `reason`, `detail` and the `executorUnavailable` plus `matchedMarker` pair, while `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:381-384` and `:3122-3127` define and build the failed outcome with no reset field. The research saw this live on a codex usage limit that printed `try again at 11:26 AM` while the recorded `dispatch_failure` row held only `matchedMarker: "rate limit"` (`../025-hapimatic-core-research/research/research.md:31`).

### Purpose
A queued request whose provider stated a reset time waits until that time instead of spending dispatches on a ten-minute timer, and any reset the queue cannot trust falls back to the existing ten-minute floor with the same persisted not-before time and attempt count.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'matchedMarker' .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
1077:  matchedMarker: string | null;
1091:      const row = JSON.parse(line) as { event?: unknown; reason?: unknown; executorUnavailable?: unknown; matchedMarker?: unknown };
1093:        const marked = row.executorUnavailable === true && typeof row.matchedMarker === 'string' && row.matchedMarker !== '';
1094:        rows.push({ reason: row.reason, matchedMarker: marked ? row.matchedMarker as string : null });
1409:  if (last.reason !== 'timeout' && last.matchedMarker !== null) {
1410:    return { clean: false, reason: PROVIDER_UNAVAILABLE, detail: last.matchedMarker, class: 'environment', runnerExit, stdout, stderr, elapsedMs, model, dispatched: spawned };
$ rg -n -i 'resetAt|reset_at|resetsAt|reset time' .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts .skilled/skills/system-skilled-bots/runtime/lib/runner.ts .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
(no output, exit 1)
$ rg -n 'PROVIDER_WAIT_MIN_MS = 10|outcome.reason === PROVIDER_UNAVAILABLE|const delay = Math.max\(retryDelayMs' .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:267:      if (outcome.reason === PROVIDER_UNAVAILABLE) return { kind: 'defer', cause: PROVIDER_UNAVAILABLE, minDelayMs: PROVIDER_WAIT_MIN_MS };
.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:77:export const PROVIDER_WAIT_MIN_MS = 10 * 60_000;
.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:859:  const delay = Math.max(retryDelayMs(request.deferrals ?? 0), wait.minDelayMs ?? 0);
```
Read on the integration checkout at HEAD `e783375b738` on 2026-12-17. No test was run for this plan. The research cited `dispatch.ts:995-998` and `:1183-1184` on `main`. At this integration HEAD the same matched-marker-only read sits at `dispatch.ts:1074-1101` and `:1409-1410`, which is the evidence cited here.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an exported `extractProviderResetAt(stdout, stderr, nowMs)` in `executor-audit.ts` that reads the same filtered outage lines as `classifyExecutorUnavailable`, prefers a structured `resetsAt` or `resets_at` field on a JSON error or result event, falls back to strict prose `try again at <h>:<mm> AM/PM` or `resets at <h>[:<mm>] AM/PM` anchored to the parse day's local clock, and returns epoch ms or null for missing, past or unparseable times.
- Extend `emitDispatchFailure` with an optional trailing `resetAt` and include `resetAt` on the row only when a matched outage marker is present and the value is a safe positive integer, with the existing dedup check comparing it too.
- Carry `resetAt` on `FailureRow`, `readFailureRows`, `DispatchOutcome` and the failed `RunOutcome` only for `provider-unavailable`.
- Add `PROVIDER_RESET_MAX_MS = 7 * 24 * 60 * 60_000` beside `PROVIDER_WAIT_MIN_MS` and update `routeOutcome` to accept `now` and compute `minDelayMs = Math.max(PROVIDER_WAIT_MIN_MS, resetAt - now)` only when `resetAt` is a safe integer, after `now`, and no more than seven days ahead. Pass `now: now()` from the drain's `routeOutcome` call.
- Add optional `resetAt` to the deep-loop `dispatch_failure` ledger schema, legacy upcaster, types and projection contract so a ledger-backed row validates and projects unchanged while old rows stay valid.
- Add `provider-reset-delay.vitest.ts` and `executor-audit-provider-reset.vitest.ts`, update the provider-wait guide lines and the test README rows.

### Out of Scope
- The channel delivery queue Retry-After ceiling from 024/002 (`RETRY_AFTER_CEILING_MS` in `.skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts`) - that ceiling governs outgoing channel sends and shares no code path with the request queue.
- Spend caps and the `cost-capped` quarantine (`NO_RETRY_FAILURES` in `request-drain.ts:211`) - the research says spend caps stay out of this route.
- A new field on `QueuedRequest`, a new queue file, or an in-memory reset timer - the existing `notBefore` in `deferRequest` survives a drain restart.
- Changing what executors print or adding a new executor - the parser accepts what codex, Claude Code and OpenCode already state and falls back to the floor for anything else.
- Changing the run record shape, status display, or adding a config key or dependency.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts | Modify | Add `extractProviderResetAt` and optional `resetAt` on dispatch_failure rows for both sync and async runners |
| .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts | Modify | Allow optional numeric `resetAt` on `deep_research.dispatch_failure` rows |
| .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-types.ts | Modify | Add optional `resetAt` to `DispatchFailureData` |
| .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/legacy-compatibility.ts | Modify | Add `resetAt` to the optional legacy `dispatch_failure` row fields |
| .skilled/skills/system-deep-loop/runtime/lib/legacy-projections/deep-research-contract.ts | Modify | Add `resetAt` to the `dispatch_failure` projection row field list |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | Read `resetAt` from the failure row and return it on the provider-unavailable `DispatchOutcome` |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | Carry optional `resetAt` from `DispatchOutcome` onto the failed `RunOutcome` for provider-unavailable only |
| .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts | Modify | Export `PROVIDER_RESET_MAX_MS = 7 * 24 * 60 * 60_000` beside `PROVIDER_WAIT_MIN_MS` |
| .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts | Modify | Add `now` to `RouteOptions`, validate `resetAt` in the provider-unavailable branch and pass `minDelayMs` to existing `deferRequest` |
| .skilled/skills/system-skilled-bots/runtime/tests/provider-reset-delay.vitest.ts | Create | Bots parser, dispatch, runner, route and restart persistence cases |
| .skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit-provider-reset.vitest.ts | Create | Parser, sync and async row emission, and schema upcast and projection cases for `resetAt` |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | Update the provider-unavailable wait paragraph for a stated reset time |
| .skilled/skills/system-skilled-bots/ARCHITECTURE.md | Modify | Update the Provider waits bullet for a stated reset time and the seven-day cap |
| .skilled/skills/system-skilled-bots/feature-catalog/runs/run-control-and-recovery.md | Modify | Update the Provider Outage Waits paragraph and add the new bots test row |
| .skilled/skills/system-skilled-bots/runtime/tests/README.md | Modify | Add one row for `provider-reset-delay.vitest.ts` |
| .skilled/skills/system-deep-loop/runtime/tests/unit/README.md | Modify | Add one row for `executor-audit-provider-reset.vitest.ts` |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-audit.md | Modify | State that a provider outage row carries optional `resetAt` when the executor states a reset time and list the new test |

The complete list of existing test files that import a changed module is in `plan.md` under `Test files that import a changed module`.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | On a failed provider-outage dispatch whose error output states a parseable future reset time, the deep-loop audited runner writes `resetAt` as a safe integer epoch-ms value on the `dispatch_failure` row beside `executorUnavailable: true` and `matchedMarker`. It prefers a structured `resetsAt` or `resets_at` field on a JSON error or result event, falls back to the prose forms `try again at <h>:<mm> AM/PM` or `resets at <h>[:<mm>] AM/PM` on the parse day's local clock, and omits the field when the time is missing, past or unparseable. |
| REQ-002 | The bots dispatch reads `resetAt` from the last `dispatch_failure` row and returns it on the failed `DispatchOutcome` beside `reason: provider-unavailable`, and the runner carries the same optional `resetAt` onto the failed `RunOutcome` only when its reason is `provider-unavailable`. A clean dispatch and every other failure reason omit `resetAt`. |
| REQ-003 | `routeOutcome` routes a `provider-unavailable` failed outcome whose `resetAt` is a safe integer after `now` and no more than `PROVIDER_RESET_MAX_MS` ahead to `{ kind: 'defer', cause: 'provider-unavailable', minDelayMs: Math.max(PROVIDER_WAIT_MIN_MS, resetAt - now) }`, and the drain passes that `minDelayMs` to the existing `deferRequest`. The persisted inbox record keeps its id and attempts, raises `deferrals` by one, keeps `waitCause: provider-unavailable` and sets `notBefore` to `now + minDelayMs`, so a restart reads the same wait from disk. |
| REQ-004 | A missing, past, unparseable, non-integer, NaN or infinite reset time, a reset more than seven days ahead, and a reset sooner than `PROVIDER_WAIT_MIN_MS` all defer with the existing ten-minute floor and count no attempt exactly as today. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `PROVIDER_RESET_MAX_MS` is exported from `request-queue.ts` beside `PROVIDER_WAIT_MIN_MS`, equals `7 * 24 * 60 * 60_000` (604800000 ms), and is the only reset-age ceiling `request-drain.ts` reads. A test pins the value so a change is deliberate. |
| REQ-006 | A reset time that appears only in a stream-json tool result, an ordinary stdout report, or a prose time already past on the parse day is never extracted or persisted. A reset time at exactly `now + PROVIDER_RESET_MAX_MS` is honored and one millisecond beyond it is ignored. |
| REQ-007 | The deep-loop ledger schema accepts optional numeric `resetAt` on a legacy `dispatch_failure` row, keeps rows without it valid, projects it back unchanged through the legacy projection contract, and both the synchronous and asynchronous audited runners write the field identically. |
| REQ-008 | The provider-wait lines in `USER-GUIDE.md`, `ARCHITECTURE.md` and `feature-catalog/runs/run-control-and-recovery.md` state that a reset time the provider states later than the floor is honored up to seven days and otherwise the ten-minute floor stands. The bots runtime `tests/README.md`, the deep-loop `tests/unit/README.md` and the deep-loop `executor-audit.md` feature catalog name the new test files and the optional row field. |
| REQ-009 | Existing behavior outside this route stays unchanged: a `cost-capped` failed outcome still quarantines even when it carries a `resetAt`, `provider-wait.vitest.ts` still passes, and the channel queue's `RETRY_AFTER_CEILING_MS` from 024/002 keeps its own constant and tests. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/provider-reset-delay.vitest.ts)` reports 0 failed after the change, and the same file run against the code before the change reports every case failed because `PROVIDER_RESET_MAX_MS` and the carried `resetAt` do not exist and a provider defer always waits the ten-minute floor.
- **SC-002**: `(cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts tests/unit/executor-audit.vitest.ts tests/unit/executor-audit-async-parity.vitest.ts tests/unit/executor-audit-ledger-projection.vitest.ts tests/unit/deep-research-ledger-schema.vitest.ts tests/unit/check-projection-coverage.vitest.ts)` reports 0 failed, and `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` reports 0 failed.
- **SC-003**: `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck`, `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` and `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck:tests` exit 0, and the bots-tui `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings` checks exit 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `001-chain-step-loss-notice` merges first and both children touch `request-drain.ts` and `request-queue.ts` | A textual merge conflict in the shared request pipeline files | Touch only the provider-unavailable branch in `request-drain.ts` and the provider-wait constant block in `request-queue.ts`, and rebase onto 001 before verification |
| Dependency | The deep-loop `dispatch_failure` row is validated by the ledger schema and projected back by the legacy contract | A ledger-backed run that writes `resetAt` would fail upcast or drop the field | Add the field as optional in the four schema and projection files, keep old rows valid, and run the ledger schema and projection tests |
| Risk | Prose wall-clock times have no timezone and are anchored to the local parse day | A provider printing another timezone could produce a wait longer or shorter than intended | Accept only a time after `now` on the same local day, cap the wait at seven days, keep the ten-minute floor, and leave any unsupported form to the floor |
| Risk | A reset up to seven days away outlives the existing six-hour `WAIT_AGE_BOUND_MS` | The request waits for the stated time, then a second provider deferral after the age bound quarantines `wait-bound` | Document the interaction in edge cases, keep the existing age bound unchanged, and test that the first deferral honors the stated time |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: The reset extraction runs once per failed dispatch over the same error-tail lines already read for marker classification. It adds no file read, no write, no timer and under 1 ms per failed dispatch.
- **NFR-S01**: No secret, token, header value or URL enters `resetAt` or any new output. `resetAt` is one integer epoch-ms number and the existing `detail` marker text is unchanged.
- **NFR-S02**: The change adds no log line, no environment variable, no config key and no new dependency. Every test uses a stub child process and a temp state root, so no real provider, model, credential or network is reached.
- **NFR-R01**: The wait uses the existing `deferRequest` path, so a drain restart preserves the request id, `attempts`, `deferrals`, `waitCause` and `notBefore` on disk. A row without `resetAt` reads as the ten-minute floor on old and new code.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no reset field and no matching prose in the failure output means the row omits `resetAt`, the dispatch and run outcomes omit it, and `routeOutcome` returns the ten-minute floor as today.
- Maximum input: a structured reset at exactly `now + PROVIDER_RESET_MAX_MS` is honored and one millisecond beyond it is ignored. A reset sooner than `PROVIDER_WAIT_MIN_MS` or equal to it still waits the ten-minute floor. A structured value below `1e12` reads as epoch seconds and one at or above `1e12` reads as epoch milliseconds.
- Failure path: a past prose time on the parse day is ignored rather than rolled to the next day. Non-integer, NaN, infinite, negative or string reset values on a failure row are ignored. A reset time mentioned in a stream-json tool result or ordinary report prose is never extracted. A `cost-capped` outcome with a reset time still quarantines, a `timeout` failure never takes the provider branch, and the existing `WAIT_AGE_BOUND_MS` check at `request-drain.ts:810-812` still applies on a later attempt.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Files: 9 code, 2 new tests, 6 docs, LOC about 110 in runtime code and 300 in tests, Systems: bots request queue, bot runner and deep-loop executor audit with ledger schema compatibility |
| Risk | 6/25 | Auth: N, API: N, Breaking: N. Optional fields only, and the floor remains the fallback |
| Research | 3/20 | Done in the hapimatic-core research, rank R2 |
| **Total** | **17/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which structured reset field each live executor build emits is UNKNOWN. The repository already holds Claude Code's stream-json fixture `Claude AI usage limit reached, resets at 5pm` at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-claude-stream-json.vitest.ts:158` and OpenCode's monthly-limit line with no reset time at `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts:7568`, and the research saw codex print `try again at 11:26 AM` at `../025-hapimatic-core-research/research/research.md:31`. The parser accepts structured `resetsAt` or `resets_at` and those prose forms, and anything else falls back to the ten-minute floor.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Research**: See `../025-hapimatic-core-research/research/research.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
