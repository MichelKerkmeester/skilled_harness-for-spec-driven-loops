---
title: "Implementation Plan: Phase 2: provider-reset-delay"
description: "Carry an optional epoch-ms provider reset time from the deep-loop dispatch_failure row through bots dispatch and the runner to the request drain, where it extends a provider-unavailable defer up to seven days while keeping the ten-minute floor as fallback."
trigger_phrases:
  - "provider reset delay plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: provider-reset-delay

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `.skilled/skills/system-skilled-bots/runtime` and `.skilled/skills/system-deep-loop/runtime` |
| **Framework** | Bots request queue, runner and headless dispatch, with the deep-loop executor audit and ledger schema |
| **Storage** | JSONL state log `dispatch_failure` row gains optional numeric `resetAt`. The queued request JSON shape is unchanged and keeps `notBefore`, `deferrals`, `waitCause` and `attempts` |
| **Testing** | vitest with stub node child processes and temp bot worlds, plus the bots-tui cargo test and clippy regression checks |

### Overview
A failed provider dispatch gains one optional `resetAt` epoch-ms value from the executor's own output. The field rides the existing `dispatch_failure` row, the bots `DispatchOutcome` and the failed `RunOutcome`, and `routeOutcome` uses it to pass a longer `minDelayMs` into the existing `deferRequest` while keeping the ten-minute floor as the fallback. New focused test files prove the parser, the carry chain, the seven-day boundary and persisted wait, and the full bots suite, typechecks, affected deep-loop tests and bots-tui Rust checks must stay green.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The builder's worktree is off `worktrees/679-bots-claude-code-dark-match`, `001-chain-step-loss-notice` is merged per the parent handoff, and the baseline pass counts for `tests/provider-wait.vitest.ts`, `tests/request-queue.vitest.ts`, `tests/runner.vitest.ts`, the full bots suite and the affected deep-loop tests are written in `goal.md` section 4
- [ ] The two new test files fail against the unchanged code and their failing counts and reasons are written in `goal.md` section 4
- [ ] The executor usage-limit shapes are recorded in `goal.md` section 4 from the existing repository fixtures and research: codex prose `try again at 11:26 AM`, Claude Code stream-json `resets at 5pm`, and OpenCode's monthly-limit line with no reset time

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` reports 0 failed and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0
- [ ] The affected deep-loop test command from `tasks.md` T016 reports 0 failed, and `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` and `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck:tests` exit 0
- [ ] `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` and `cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --all-targets -- -D warnings` exit 0
- [ ] Spec, plan and tasks name the same files in `spec.md` section 3
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Optional field pass-through.

### Key Components
- **`extractProviderResetAt` in `executor-audit.ts`**: reads the same filtered stdout error tail and stderr lines as `classifyExecutorUnavailable`, prefers a structured `resetsAt` or `resets_at` field on a JSON error or result event, falls back to strict prose `try again at <h>:<mm> AM/PM` or `resets at <h>[:<mm>] AM/PM` anchored to the parse day's local clock, and returns epoch ms or null for missing, past or unparseable values.
- **`emitDispatchFailure` optional trailing `resetAt`**: adds `resetAt` to the `dispatch_failure` row only when a matched outage marker is present and the value is a safe positive integer, and compares it in the existing duplicate-row check.
- **`FailureRow` and `readFailureRows` in `dispatch.ts`**: read the optional `resetAt` from a row beside `reason` and `matchedMarker`, and expose it on `DispatchOutcome.resetAt` only on the `provider-unavailable` return.
- **`RunOutcome.resetAt` in `runner.ts`**: copied from `DispatchOutcome.resetAt` onto the failed outcome only when the reason is `provider-unavailable`.
- **`PROVIDER_RESET_MAX_MS` in `request-queue.ts`**: one exported seven-day ceiling beside `PROVIDER_WAIT_MIN_MS`, equal to `7 * 24 * 60 * 60_000`.
- **`routeOutcome` in `request-drain.ts`**: takes `now` in `RouteOptions`, validates `resetAt` as a safe integer after `now` and no more than `PROVIDER_RESET_MAX_MS` ahead, and returns `minDelayMs = Math.max(PROVIDER_WAIT_MIN_MS, resetAt - now)`. The existing defer branch at `request-drain.ts:849` passes it to `deferRequest`.
- **Deep-loop ledger compatibility**: optional numeric `resetAt` in the schema rules, `DispatchFailureData`, the legacy upcaster optional list and the projection contract field list.

### Data Flow
Executor output ends a provider outage. `classifyExecutorUnavailable` finds the marker and `extractProviderResetAt` reads one reset time from the same error lines. `emitDispatchFailure` writes `resetAt` on the `dispatch_failure` row. Bots `readFailureRows` reads the last row, `dispatchInLineage` returns `reason: provider-unavailable` with `resetAt`, and the runner copies it onto the failed `RunOutcome`. The drain calls `routeOutcome` with its clock and the provider branch computes `minDelayMs`. `deferRequest` persists `notBefore = now + max(retryDelayMs, minDelayMs)` with `attempts` unchanged, `deferrals` raised by one and `waitCause: provider-unavailable`. `notDueYet` leaves the request in the inbox until that time, and a later drain claims it with the same id and attempts.

### The exact seam
Line numbers are from integration checkout HEAD `e783375b738`. Anchor edits by symbol name if a rebase moves them.

1. `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`: factor the stdout error-line filter inside `classifyExecutorUnavailable` (lines 1516-1558) into one private helper shared with the new exported `extractProviderResetAt`. Compute the reset once beside `unavailableMarker` at line 1760 in the synchronous runner and line 1996 in the asynchronous runner, then pass it as the new trailing argument of each provider failure `emitDispatchFailure` call at lines 1783, 1796, 1809, 1826 and 1855, and lines 2006, 2011, 2024, 2037, 2054 and 2083. Do not pass a reset on the recursion-guard calls at lines 1694 and 1890 because their marker is null. Extend `emitDispatchFailure` at lines 1473-1506 and add the reset comparison to its duplicate check at lines 1487-1491.
2. `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts`: add `resetAt: number | null` to `FailureRow` at lines 1074-1078, read the numeric field in `readFailureRows` at lines 1080-1101, add optional `resetAt?: number` to `DispatchOutcome` at lines 172-194, and include it on the provider-unavailable return at lines 1409-1410. A row field that is not a safe positive integer reads as null.
3. `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts`: add optional `resetAt?: number` to the failed variant of `RunOutcome` at lines 381-384, and include it on the failed result built at lines 3122-3127 only when `reason === PROVIDER_UNAVAILABLE` and `outcome.resetAt` is present.
4. `.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts`: add `PROVIDER_RESET_MAX_MS = 7 * 24 * 60 * 60_000` with a doc comment after `PROVIDER_WAIT_MIN_MS` at line 77. Do not change `deferRequest` at lines 857-873 because it already takes `minDelayMs` and persists the wait.
5. `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts`: add `now?: Date` to `RouteOptions` at lines 231-234, change the provider branch at line 267 to compute the validated reset delay using `(options.now ?? new Date()).getTime()`, and pass `now: now()` in the `routeOutcome` call at lines 800-803. Leave the defer branch at line 849 and the wait-bound check at lines 810-812 unchanged.
6. `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts` line 752-758, `deep-research-ledger-types.ts` line 824-832, `legacy-compatibility.ts` line 236-241 and `legacy-projections/deep-research-contract.ts` line 172-174: add optional numeric `resetAt` to the `dispatch_failure` rules, type, optional legacy field list and projection row list.

No new module, option, queue field or timer is added.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding. The table lists every surface that reads what it changes and the inventories the change needs.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `executor-audit.ts` outage classifier and `emitDispatchFailure` (lines 1473-1558, 1760, 1996) | Owns the failure row shape and outage marker | update | New `executor-audit-provider-reset.vitest.ts` sync and async cases and existing `executor-audit*.vitest.ts` |
| `dispatch.ts` `readFailureRows` and provider return (lines 1074-1101, 1409-1410) | Reads the row and classifies `provider-unavailable` | update | New `provider-reset-delay.vitest.ts` dispatch cases and existing `runner.vitest.ts` |
| `runner.ts` failed `RunOutcome` (lines 381-384, 3122-3127) | Hands the outcome to the drain | update | New `provider-reset-delay.vitest.ts` `runBot` case and `run-logic-review.vitest.ts` |
| `request-drain.ts` `routeOutcome` and drain call (lines 231-234, 260-267, 800, 849) | Chooses the defer wait | update | New route cases and existing `request-queue.vitest.ts`, `runner-hardening.vitest.ts`, `gateway.vitest.ts` |
| `request-queue.ts` `deferRequest` and constants (lines 72-77, 857-873) | Persists `notBefore`, `deferrals`, `waitCause` | constant addition only, logic unchanged | New restart persistence case reads the inbox file back |
| `channel-queue.ts` `RETRY_AFTER_CEILING_MS` from 024/002 | Outgoing channel send wait ceiling | unchanged, not a consumer | Existing `channel-queue-retry-ceiling.vitest.ts` and `channel-queue.vitest.ts` |
| Deep-loop ledger schema, types, legacy upcaster and projection contract | Validate and project state rows | update optional field | New deep-loop schema case plus `executor-audit-ledger-projection.vitest.ts`, `deep-research-ledger-schema.vitest.ts`, `check-projection-coverage.vitest.ts` |
| `USER-GUIDE.md`, `ARCHITECTURE.md`, `run-control-and-recovery.md`, both tests READMEs and `executor-audit.md` | Describe the provider wait and list tests | update | `rg -n 'reset time|resetAt|seven days|provider-reset-delay|executor-audit-provider-reset'` finds the new lines |

Required inventories:
- Same-class producers: `rg -n 'matchedMarker' .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` finds the producer in `executor-audit.ts:1473-1506`, the reader in `dispatch.ts:1074-1101`, the provider return in `dispatch.ts:1409-1410`, and the run-record reason comment. No other module writes or reads `dispatch_failure` fields in bots runtime.
- Consumers of changed symbols: `rg -n 'routeOutcome\(' .skilled/skills/system-skilled-bots/runtime` finds the call in `request-drain.ts:800` and tests in `request-queue.vitest.ts`, `runner-hardening.vitest.ts` and `gateway.vitest.ts`. `rg -n 'PROVIDER_WAIT_MIN_MS' .skilled/skills/system-skilled-bots/runtime` finds `request-queue.ts:77`, `request-drain.ts:62` and `:267`, and `provider-wait.vitest.ts`. `rg -n 'PROVIDER_RESET_MAX_MS|resetAt'` returns nothing in runtime code before the change.
- Matrix axes: reset source (`resetsAt` or `resets_at` structured field, `try again at` prose, `resets at` prose, none), reset timing (later than the floor and within seven days, sooner than or equal to the floor, past, at the seven-day cap, beyond the cap), failure reason (`provider-unavailable` versus `cost-capped`, `timeout` and other failures), runner path (synchronous `runAuditedExecutorCommand` and asynchronous `runAuditedExecutorCommandAsync`), drain clock (before `notBefore`, at `notBefore`, after `notBefore`) and storage mode (plain state log and ledger-backed state log). Each axis has required rows in the two new test files.
- Algorithm invariant: `resetAt` only ever extends a `provider-unavailable` defer to a wait within `[PROVIDER_WAIT_MIN_MS, PROVIDER_RESET_MAX_MS]` from `now`, and any rejected, absent or untrusted value yields exactly the ten-minute floor. No non-provider route reads it. Adversarial cases are a tool-result prose mention, an ordinary stdout report mention, a past prose time, a far structured value, a non-safe integer, NaN, Infinity, a string or negative row value, epoch seconds below `1e12`, epoch milliseconds at or above `1e12`, and clock boundaries at the floor and seven-day cap.

### Test files that import a changed module
`BT` is `.skilled/skills/system-skilled-bots/runtime/tests` and `DT` is `.skilled/skills/system-deep-loop/runtime/tests`.

Every file below under `BT` imports at least one changed bots module (`dispatch.ts`, `runner.ts`, `request-drain.ts` or `request-queue.ts`). Four are test support modules and the rest are vitest suites:
`acceptance.vitest.ts`, `activity.vitest.ts`, `actor.vitest.ts`, `answer.vitest.ts`, `approval-ladder.vitest.ts`, `approval-narrowing.vitest.ts`, `approval-run-path.vitest.ts`, `approval.vitest.ts`, `apps.vitest.ts`, `board.vitest.ts`, `bot-identity.vitest.ts`, `busy-wait.vitest.ts`, `chain.vitest.ts`, `channel-approval.vitest.ts`, `channel-conformance.vitest.ts`, `channel-discord.vitest.ts`, `channel-email.vitest.ts`, `channel-imessage.vitest.ts`, `channel-link.vitest.ts`, `channel-matrix.vitest.ts`, `channel-ntfy.vitest.ts`, `channel-queue.vitest.ts`, `channel-sms.vitest.ts`, `channel-teams.vitest.ts`, `channel-transports.vitest.ts`, `channel-webpush.vitest.ts`, `cli-channel.vitest.ts`, `cli-chat.vitest.ts`, `cli-json-error.vitest.ts`, `cli-logic.vitest.ts`, `cli-run.vitest.ts`, `conversation.vitest.ts`, `delegate.vitest.ts`, `delivery.vitest.ts`, `dispatch-group.vitest.ts`, `dispatch.vitest.ts`, `drain-lanes.vitest.ts`, `egress.vitest.ts`, `event-intake.vitest.ts`, `event-poll-clickup.vitest.ts`, `executor-login.vitest.ts`, `fixtures/chat-standin.ts`, `fixtures/run-bot-child.ts`, `gateway.vitest.ts`, `github-app.vitest.ts`, `host-deploy.vitest.ts`, `hub-routing.vitest.ts`, `injection-scan.vitest.ts`, `installer.vitest.ts`, `isolation.vitest.ts`, `lease-heartbeat.vitest.ts`, `leftover-child.vitest.ts`, `live-run-token.vitest.ts`, `memory.vitest.ts`, `needs-you.vitest.ts`, `no-update.vitest.ts`, `orphan-live-child.vitest.ts`, `orphan-race.vitest.ts`, `orphan-recovery.vitest.ts`, `orphan-triage.vitest.ts`, `pid-reuse.vitest.ts`, `postcheck.vitest.ts`, `provider-wait.vitest.ts`, `pull-request.vitest.ts`, `quarantine.vitest.ts`, `queue-property.vitest.ts`, `queue-support.ts`, `queued-run.vitest.ts`, `race.vitest.ts`, `request-queue.vitest.ts`, `resume.vitest.ts`, `retry.vitest.ts`, `run-control.vitest.ts`, `run-logic-review.vitest.ts`, `run-record.vitest.ts`, `runner-hardening.vitest.ts`, `runner-kill.vitest.ts`, `runner-support.ts`, `runner.vitest.ts`, `secret-matcher.vitest.ts`, `secrets.vitest.ts`, `session-resume.vitest.ts`, `shared-lease.vitest.ts`, `slot-accounting.vitest.ts`, `spend-window.vitest.ts`, `status.vitest.ts`, `team-roles.vitest.ts`, `until-continue.vitest.ts`, `workflow.vitest.ts`.

`BT/apps.vitest.ts`, `BT/runner.vitest.ts` and `BT/secrets.vitest.ts` also import the changed deep-loop `executor-audit.ts`.

Every file below under `DT` imports or reads a changed deep-loop module (`executor-audit.ts`, `deep-research-ledger-schema.ts` through its index, `deep-research-ledger-types.ts` or `deep-research-contract.ts`):
- `executor-audit.ts` importers: `executor-audit-cli-branch-receipts.test.ts`, `executor-audit-receipts.test.ts`, `stress/cli-adapter/cli-codex.vitest.ts`, `stress/cli-adapter/fanout.vitest.ts`, `stress/cli-adapter/fixtures/adapter-suite.ts`, `unit/cli-matrix.vitest.ts`, `unit/dispatch-failure.vitest.ts`, `unit/dispatch-iteration.vitest.ts`, `unit/executor-adapter-capabilities.vitest.ts`, `unit/executor-audit-abort.vitest.ts`, `unit/executor-audit-async-faults.vitest.ts`, `unit/executor-audit-async-parity.vitest.ts`, `unit/executor-audit-ledger-projection.vitest.ts`, `unit/executor-audit-process-group.vitest.ts`, `unit/executor-audit-run-directory.vitest.ts`, `unit/executor-audit.vitest.ts`, `unit/executor-provenance-mismatch.vitest.ts`, `unit/fanout-run.vitest.ts`, `unit/post-dispatch-receipt-validator.vitest.ts`.
- Schema index importers: `integration/deep-research-postflip-fanout.vitest.ts`, `unit/append-mode-event-cli.vitest.ts`, `unit/deep-research-ledger-schema.vitest.ts`, `unit/deep-research-reducers.vitest.ts`, `unit/mode-append-gateway.vitest.ts`, `unit/synthesis-closeout-writes.vitest.ts`.
- `deep-research-ledger-types.ts` importers: `unit/deep-research-run-open.vitest.ts`, `unit/workflow-restart-lifecycle.vitest.ts`.
- Projection contract byte reader: `unit/check-projection-coverage.vitest.ts`.
- `legacy-compatibility.ts` has no direct test importer and is exercised through the six schema index importers above.

Two new test files also import changed modules: `BT/provider-reset-delay.vitest.ts` and `DT/unit/executor-audit-provider-reset.vitest.ts`.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes both new test files first so they fail against the old code. Implementation adds the parser and row field, the carry through dispatch and runner, the route wait and constant, the four ledger compatibility lines and the doc rows. Verification runs the new and neighboring tests, the whole bots suite, every typecheck, the affected deep-loop tests and the bots-tui Rust checks, then checks the diff stays inside the named files.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

| File | Also changed by |
|------|-----------------|
| `runtime/lib/request-drain.ts` | `001-chain-step-loss-notice` (the parent phase map says both children touch different functions in this file) |
| `runtime/lib/request-queue.ts` | `001-chain-step-loss-notice` (the parent Files to Change lists phases 001 and 002 for this file) |
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Structured and prose reset extraction, past and unparseable rejections, tool-result ignore, `PROVIDER_RESET_MAX_MS` value, `routeOutcome` floor and cap boundaries, schema and projection acceptance | vitest in `provider-reset-delay.vitest.ts` and `executor-audit-provider-reset.vitest.ts` |
| Integration | Audited sync and async runner writing `resetAt`, stub child `runBot` carrying `resetAt`, `drain` with pinned clock persisting `notBefore`, and a second drain before and after `notBefore` reading the same request from disk | vitest with stub node child processes and `botWorld` temp roots |
| Regression | Existing provider-wait, request-queue, runner, runner-hardening and channel-queue-retry-ceiling cases, the whole bots vitest suite, affected deep-loop tests, bots and deep-loop typechecks, and bots-tui `cargo test` and `cargo clippy` | vitest, tsc through npm scripts, cargo |

The full bots suite, both typechecks and the bots-tui cargo checks are required before handback because the parent handoff criteria name them. No test calls a real model, provider, credential or network.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `001-chain-step-loss-notice` merge into the integration branch | Internal, parent handoff | Yellow | A text conflict in `request-drain.ts` and possibly `request-queue.ts`. The seams are one branch and one constant block, so rebase keeps both |
| Deep-loop ledger schema compatibility for the optional row field | Internal | Green | None if updated in the same change. Without it a ledger-backed failure row with `resetAt` would fail upcast |
| Repo-local Node modules under both runtimes | Internal | Green | No install is needed and no dependency is added |
| Rust toolchain for the bots-tui cargo checks | External, host toolchain | Yellow | The parent handoff cannot be claimed. Run the commands in the integration worktree before handback |

<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A real or stub provider line yields a wrong long wait, a provider-wait or queue regression appears, or the full bots suite fails after the change.
- **Procedure**: Revert the one commit with `git revert <sha>`. No queue file needs migration because no queue field changed, and rows without `resetAt` read as the ten-minute floor on the old code. Revert the ledger compatibility lines in the same commit so schema and writer stay matched.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The parent handoff from 001 and the builder worktree | Implementation |
| Implementation | The failing test files and the recorded baseline | Verification |
| Verification | Implementation | The coordinator's merge into the integration branch |
<!-- /ANCHOR:phase-deps -->

---
