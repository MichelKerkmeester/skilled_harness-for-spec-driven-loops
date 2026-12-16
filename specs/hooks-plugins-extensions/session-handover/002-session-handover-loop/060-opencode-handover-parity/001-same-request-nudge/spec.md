---
title: "Feature Specification: Phase 1: same-request-nudge"
description: "On OpenCode 2.5.1 the handover nudge reaches the model one request after the step that crossed the threshold. The bridge's context hook now hands the plugin the latest stored assistant usage, so the nudge lands in the next request."
trigger_phrases:
  - "same request nudge"
  - "phase 1 same request nudge"
  - "opencode nudge one request late"
  - "bridge latest usage"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: same-request-nudge

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `worktrees/752-opencode-handover-parity` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 2 |
| **Predecessor** | None |
| **Successor** | 002-idle-continuation |
| **Handoff Criteria** | The three OpenCode plugin test files pass with the new ordering tests, and a live `opencode run` with the plugin loaded completes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the OpenCode handover parity work. It changes only when the nudge reaches the model. It does not start any new turn.

**Scope Boundary**: the bridge's `context` hook and the plugin's `experimental.chat.system.transform` handler, plus their tests.

**Dependencies**:
- OpenCode 2.5.1 `ctx.session.context({ sessionID })`, which returns stored `SessionMessageInfo` entries. Assistant entries carry optional `tokens: { input, output, reasoning, cache: { read, write } }` (`@opencode/schema@2.5.1` `session-message.js`, `token-usage.js`).

**Deliverables**:
- The bridge gives the transform a lazy `readLatestUsage()`.
- The plugin applies it before building output.
- Ordering tests for both event orders, duplicates, restart, compaction and a failing read.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The plugin learns a step's token usage only from the `message.updated` event the bridge maps from `session.step.ended` (`.opencode/plugins/session-handover.js` usage block in the `message.updated` handler). When the next request's `context` hook runs before that event reaches the plugin, the transform has no usage to act on, so the nudge waits one more request. The probe below shows the request after the crossing step gets 0 system entries and the request after that gets the nudge.

### Purpose
The request that follows the threshold-crossing step carries the nudge, whichever order the hook and the usage event arrive in.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/001-same-request-nudge/scratch/probe-request-order.mjs
request 1 (step 1 crossed 90/100, its usage event not yet delivered): 0 system entries
request 2 (after the usage event): 1 system entries
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read the latest stored assistant usage after the last completed compaction inside the bridge's `context` hook and expose it to the transform as `hookInput.readLatestUsage()`, a function that resolves to `{ messageId, tokens }` with `tokens` converted by `toV1Tokens`, or to `null`. It reads only when called, because every bridged plugin with a transform gets its own `context` hook and ten plugins register one.
- Create plugin state in the transform when it is missing and await `readLatestUsage()` and apply its result through the same dedup the `message.updated` path uses.
- Queue the nudge from that usage before the transform builds its output.
- Add tests for each event order, a duplicate event, a restarted host, compaction and a failing context read.

### Out of Scope
- Starting a new turn after the final answer - phase 002 owns the idle continuation.
- Changing the fill math in `context-usage.cjs` - the existing `fillFromOpenCodeTokens` already reads the v1 token shape `toV1Tokens` produces.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.opencode/plugins/lib/v2-bridge.js` | Modify | `context` hook adds a lazy `readLatestUsage()` to the transform input |
| `.opencode/plugins/session-handover.js` | Modify | transform awaits `readLatestUsage()`, creates state and applies the usage before output |
| `.opencode/plugins/tests/v2-bridge.test.cjs` | Modify | bridge tests for `readLatestUsage()` selection and fail-open |
| `.opencode/plugins/tests/session-handover.test.cjs` | Modify | plugin ordering tests |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With usage at 90 of a 100-token window delivered only through `readLatestUsage()`, the first transform after the step returns the nudge. |
| REQ-002 | A `message.updated` event for the same assistant message id after that transform queues no second nudge, and a `readLatestUsage()` result with an id the event already handled queues none either. |
| REQ-003 | The bridge's `context` hook selects the newest assistant message with `tokens` that comes after the newest `compaction` message with `status: "completed"`, and `readLatestUsage()` resolves to `null` when none qualifies. |
| REQ-004 | A thrown or rejected `ctx.session.context` call makes `readLatestUsage()` resolve to `null`, and the request still gets the other system entries. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A transform for a session the plugin holds no state for, with a persisted nudge level of 1 and usage above the threshold, returns the nudge again, as the existing restart rule does for the event path. |
| REQ-006 | A live `opencode run` on 2.5.1 with the plugin enabled completes a turn, so the extra `session.context` read inside the hook does not stall the request. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The scratch probe prints `1 system entries` for request 1 once it passes `readLatestUsage()` the way the bridge does.
- **SC-002**: `node --test` on the three OpenCode plugin test files passes with more tests than the baseline of 76, 53 and 11 and no failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `ctx.session.context` on 2.5.1 | Without it there is no usage before the event | Fail open: `readLatestUsage()` resolves to `null`, and the event path still delivers one request late as today |
| Risk | Reading session history inside the hook that builds the request could stall or slow it | High | REQ-006 live run, and the read runs only when session-handover's transform calls it |
| Risk | Both paths process the same step and nudge twice | Med | One dedup key, `lastAssistantMessageId`, set by whichever path sees the id first |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: At most one `ctx.session.context` call per model request, made only by session-handover's transform, and a backward scan that stops at the first qualifying message or compaction marker.
- **NFR-P02**: N/A for throughput: the hook runs once per model request.

### Security
- **NFR-S01**: N/A: no new input crosses a trust boundary; the data is the session's own stored messages.
- **NFR-S02**: Only `id` and `tokens` leave the bridge; no message text is passed to the plugin.

### Reliability
- **NFR-R01**: Any error in the usage read is swallowed in the bridge, never surfaced to the request.
- **NFR-R02**: The existing 140 baseline tests keep passing.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a session with no assistant message, or none with `tokens`, resolves `readLatestUsage()` to `null`, and the transform behaves as today.
- Maximum input: a long session is scanned from the end, so cost tracks the distance to the newest qualifying message, not the history length.
- Failure path: a throw from `ctx.session.context` or a missing method resolves `readLatestUsage()` to `null` with no error.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Two source files, two test files, about 120 lines |
| Risk | 12/25 | Runs on every model request; ordering bugs double or drop a nudge |
| Research | 8/20 | 2.5.1 typings read; live ordering confirmed only through REQ-006 |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does `ctx.session.context` already start at the last compaction? Decision: scan for the marker anyway, so either answer is correct.
<!-- /ANCHOR:questions -->

---
