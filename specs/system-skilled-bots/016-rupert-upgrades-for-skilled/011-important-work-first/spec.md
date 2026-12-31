---
title: "Feature Specification: Phase 11: important-work-first"
description: "A bot with a spend window runs queued requests in arrival order, so a low-value request can spend the last of the window before a more important one runs. This phase adds a three-level priority to queued requests through `bots enqueue` and orders a bot's waiting requests only when a priority other than normal waits and the rest of its window cannot cover them all."
trigger_phrases:
  - "important work first"
  - "phase 11 important work first"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-important-work-first"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: important-work-first

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 11 of 13 |
| **Predecessor** | 010-self-undoing-update |
| **Successor** | 012-bots-ask-each-other |
| **Handoff Criteria** | The new and existing queue tests pass on macOS and Linux, the docs agree and a bot with no waiting request above normal priority keeps today's order |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the A bot with little budget left spends it on the most important requests specification.

**Scope Boundary**: Add an optional priority to a queued request, a cost guess from past runs and a drain order rule for a bot with a spend window. Do not change how the spend window pauses a bot or how requests enter the queue.

**Dependencies**:
- The request queue and drain in `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` and `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts`
- The spend window reader in `.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts`

**Deliverables**:
- `priority` on a request record and `--priority` on `bots enqueue`
- A drain order rule that applies only to a bot with `maxWindowCostUsd` and a waiting request above normal priority, when its window does not cover all that waits
- Tests, guide, catalog, playbook and changelog updates
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The drain runs queued requests in the order they arrived, by `enqueuedAt` then file name. A bot with a spend window spends its capped budget in that same order and is paused after a run crosses the cap. When a queue holds more work than the rest of the window can pay for, a low-value request that arrived first can take the last money and a more important request waits or is quarantined as paused.

### Purpose
Let an operator mark a queued request as high or low. A bot with a spend window then runs its most important waiting requests first when the window is too small for all of them and at least one waiting request carries a priority other than normal.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -n "priority" .skilled/skills/system-skilled-bots/backend/lib/request-record.ts .skilled/skills/system-skilled-bots/backend/lib/request-queue.ts .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts
(exit 1, no output)

$ rg -n "listInboxInSendOrder" .skilled/skills/system-skilled-bots/backend/lib/request-queue.ts .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts
.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts:558:export function listInboxInSendOrder(folders: QueueFolders, positionOf?: (conversationId: string, idempotencyKey: string) => number): string[] {
.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:63:  listInboxInSendOrder,
.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:849:  const listed = listInboxInSendOrder(folders, messagePosition(stateRoot, identity));

$ rg -n "callEstimateUsd|windowSpend\(|evaluateSpendWindow\(" .skilled/skills/system-skilled-bots/backend/lib/gateway.ts .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts .skilled/skills/system-skilled-bots/backend/lib/runner.ts
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:4237:    const spendWindow = evaluateSpendWindow({
.skilled/skills/system-skilled-bots/backend/lib/gateway.ts:681:export function callEstimateUsd(body: Buffer, model: string | null): number | null {
.skilled/skills/system-skilled-bots/backend/lib/gateway.ts:1098:      const reserved = reserveCall(paths, token, token.maxCostUsd, callEstimateUsd(body, model) ?? token.maxCostUsd, now());
.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:307:export function windowSpend(input: WindowSpendInput): Result<number> {
.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:507:export function evaluateSpendWindow(input: EvaluateSpendWindowInput): Result<SpendWindowEvaluation> {
.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:534:  const spent = windowSpend({

$ rg -n "WAIT_AGE_BOUND_MS|waitedPastBound" .skilled/skills/system-skilled-bots/backend/lib/request-queue.ts .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts
.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts:65:export const WAIT_AGE_BOUND_MS = 6 * 60 * 60_000;
.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts:862:export function waitedPastBound(request: Pick<QueuedRequest, 'enqueuedAt'>, now: Date): boolean {
.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts:863:  return now.getTime() - Date.parse(request.enqueuedAt) > WAIT_AGE_BOUND_MS;
.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:78:  waitedPastBound,
.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:940:    if (route.kind === 'defer' && waitedPastBound(request, now())) {
```

The request listing orders by `enqueuedAt` then file name (`request-queue.ts:558-586`). The drain calls that listing once (`request-drain.ts:849`). The spend window sums finished run records and gateway ledger entries only (`spend-window.ts:307-363`). It is checked after a run record lands (`runner.ts:4237`). The only cost estimate in the code prices one live gateway call from its HTTP body (`gateway.ts:681-693`). No queued request carries a cost. So the cost of a request that has not run is not measurable today. The build guesses it with the rule in section 3, which the lead accepted on 2026-12-30.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an optional `priority` field to a queued request with three values: `high`, `normal` and `low`. An absent field means `normal`. Add `--priority <level>` to `bots enqueue`. Only `bots enqueue` sets a priority in this phase.
- Order the waiting requests of a bot with `maxWindowCostUsd` only when at least one waiting request has a priority other than `normal` and the spend left in its window is less than the guessed total cost of all its waiting requests. Sort its requests `high` then `normal` then `low` inside the inbox slots that bot already holds, with ties in today's send order.
- Guess the cost of one waiting request as the highest metered or gateway cost of one finished run of the same bot inside the current window, read from run records. When the window holds no such run the cost is unknown and counts as not covered. Read the spent amount with the existing `windowSpend`.
- Treat a `low` request older than `WAIT_AGE_BOUND_MS` (6 hours since `enqueuedAt`) as `normal` for ordering so it does not wait for ever.
- Keep the waiting requests of one conversation in their mutual send order under any reorder.
- Leave the order unchanged when the window spend cannot be read or the spend-window state record is damaged.

### Out of Scope
- Changing the spend cap, pause notice or resume floor behavior - this phase only decides order before the pause and never alters spend accounting.
- Reordering a claimed or running request - the drain only reorders entries in the inbox.
- Reordering another bot's request slots - an affected bot changes only which of its own requests fill its own slots.
- Letting chat, event, commit or chain producers set a priority - all of them write `normal` by default in this phase.
- A new state file, database, open port, model or provider - all state stays in request files and the existing spend state under the state root.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | Modify | Add the priority type, the three values, the optional request field and its validation |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Modify | Peek priority and add the stable slot-preserving order helper with the conversation and age rules |
| `.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts` | Modify | Add a cost guess helper beside `windowSpend` using the same window rules |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Modify | Decide which bots qualify and apply the order before the existing run loop |
| `.skilled/bin/bots.cjs` | Modify | Add the `--priority` option, usage line, validation and pass through to the request |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-priority.vitest.ts` | Create | Tests for the record field, the qualification rule, the cost guess and the drain order |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document `--priority` and the order rule |
| `.skilled/skills/system-skilled-bots/feature-catalog/requests/request-queue.md` | Modify | Describe the request field and the CLI option |
| `.skilled/skills/system-skilled-bots/feature-catalog/requests/queue-drain.md` | Modify | Describe the drain order rule |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/request-queue/priority-with-short-window.md` | Create | Manual scenario for a bot with a short window and the next free BOT number |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the row for the new scenario |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | Changelog file of the next version |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A queued request may carry `priority` with one of three values: `high`, `normal` or `low`. `bots enqueue --priority <level>` writes it. An absent value means `normal`. Only `bots enqueue` sets a priority in this phase. | `bots enqueue` with `--priority high` exits 0 and the request file holds `"priority": "high"`. A build without a priority writes no `priority` key. `--priority urgent` exits 2 and prints `bots: --priority takes high, normal or low`. |
| REQ-002 | `validateRequest` accepts a request with no priority and with one of the three values, and refuses any other value with reason `request-field-invalid` and detail `priority`. | A test passes each valid value and rejects `urgent`, an empty string, a number and null. |
| REQ-003 | A bot without `maxWindowCostUsd`, or a bot with no waiting request whose priority is other than `normal`, keeps today's exact send order. | A drain test with mixed priorities and no request above normal runs requests in `listInboxInSendOrder` order. The same holds with a non-normal request but no `maxWindowCostUsd`. |
| REQ-004 | For a bot with `maxWindowCostUsd` and at least one waiting request with a priority other than `normal`, when the spend left in the window is less than the guessed total cost of all its waiting requests, its waiting requests are ordered `high`, then `normal`, then `low` inside the same inbox slots that bot held. Ties keep today's send order. | A drain test with a short window runs an earlier `low` after a later `high`, leaves another bot's slot unchanged and keeps same-priority ties in send order. With a window that covers the guessed total, today's order stays. |
| REQ-005 | The guessed cost of one waiting request is the highest metered or gateway cost of one finished run of that bot inside the current window, read from run records. When the window holds no such run the cost is unknown and the condition counts as not covered. The spent amount comes from `windowSpend`. | A test with run records at $1 and $3 in the window guesses $3 per waiting request. A test with no run record in the window applies the priority order when the priority levels differ. |
| REQ-006 | A `low` request whose `enqueuedAt` is older than `WAIT_AGE_BOUND_MS` (6 hours) is ordered as `normal`. | A drain test with a 7-hour-old `low` request, a recent `normal` request and a short window keeps the `low` before the `normal`. |
| REQ-007 | Waiting requests of one conversation keep their mutual send order under a reorder. | A drain test with two waiting requests of one conversation and one high request of the same bot keeps the two conversation requests in send order. |
| REQ-008 | When the window spend cannot be read or the spend-window state record is damaged, the drain keeps today's order and does not fail the pass. | A drain test with a damaged spend-window state file returns a normal drain report and runs requests in today's order. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-009 | No new state file or package dependency is added, and old request files without a priority still validate and rebuild to the same bytes. | The package manifest is unchanged. The old-request byte test in `request-record.vitest.ts` still passes. No file is created under `spend-windows/` or the request folders for a priority alone. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The new `queue-priority.vitest.ts` suite passes on macOS and Linux with no model call and no network call.
- **SC-002**: The existing request record, request queue, queued run, definition and spend-window test suites pass unchanged.
- **SC-003**: `bots enqueue <id> --source test --event-id e1 --priority high` exits 0 and the inbox file holds `"priority": "high"`, while `--priority urgent` exits 2 with the refusal.
- **SC-004**: A bot with no waiting request above normal priority runs waiting requests in the same order as before. A bot with `maxWindowCostUsd` and a short window runs a later `high` request before an earlier `low` request.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Existing files `request-queue.ts`, `request-drain.ts` and `spend-window.ts` | Any signature change could break queue tests | Add new fields and helpers only and reuse existing exports unchanged |
| Risk | The cost guess uses a past run cost, so it can be above or below the real cost of a waiting request | Priority order may apply when the window would in fact cover all work, or not apply when it is short | The guess only changes order, never spend or pause behavior. The lead accepted this rule on 2026-12-30 |
| Risk | A low request can starve behind high and normal requests | Low work waits longer than its arrival order | A low request older than 6 hours is ordered as normal |
| Risk | A reorder could split a conversation and answer lines out of order | A person receives answers in the wrong order | Waiting requests of one conversation form a block that keeps its mutual send order, covered by REQ-007 |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- Drop the `priority_queue` BOT.md key. A priority exists only when a person gives `--priority`, so that is the opt-in.
- Guess the cost of a waiting request from the highest metered or gateway cost of one finished run of that bot inside the current window. Treat an empty window as not covered.
- Reuse `WAIT_AGE_BOUND_MS` from `request-queue.ts:65` as the 6 hour bound for a low request.
- Let only `bots enqueue` set a priority in this phase. Chat, event, commit and chain producers write no priority.
<!-- /ANCHOR:questions -->

---
