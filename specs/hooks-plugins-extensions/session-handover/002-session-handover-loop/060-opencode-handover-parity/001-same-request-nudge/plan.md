---
title: "Implementation Plan: Phase 1: same-request-nudge"
description: "The bridge's context hook reads the latest stored assistant usage and hands it to the plugin's transform, which applies it through the existing dedup before building output. Ordering tests and a live OpenCode 2.5.1 run prove it."
trigger_phrases:
  - "same request nudge plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: same-request-nudge

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (ES modules), Node 22 and Bun under OpenCode |
| **Framework** | OpenCode 2.5.1 plugin API through the v1 bridge in `.opencode/plugins/lib/v2-bridge.js` |
| **Storage** | None new; the nudge level file the plugin already writes |
| **Testing** | `node --test` on `.opencode/plugins/tests/*.test.cjs` |

### Overview
The bridge's `context` hook calls `ctx.session.context({ sessionID })`, scans from the end for the newest assistant message with `tokens` after the last completed compaction, and resolves `hookInput.readLatestUsage()` to `{ messageId, tokens: toV1Tokens(tokens) }`. The read happens only when the transform calls the function, since ten bridged plugins register a transform and each has its own `context` hook. The plugin's transform creates state when it has none and runs that usage through the same dedup and queue path `message.updated` uses, before it builds output. The scratch probe and new ordering tests prove the nudge lands in the request after the crossing step.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test` on the three OpenCode plugin test files prints `fail 0` for each, with counts above 76, 53 and 11
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Adapter passes snapshot.

### Key Components
- **Bridge `context` hook (`v2-bridge.js`)**: the only place with the raw 2.5.1 `ctx`, so the only place that can read stored usage before the request is built.
- **Plugin transform (`session-handover.js`)**: owns the dedup key and the nudge queue, so it applies the usage.

### Data Flow
OpenCode builds a request and runs the `context` hook. The bridge adds `readLatestUsage()` to `hookInput`. The transform awaits it, so the bridge reads stored messages and selects the newest qualifying usage; the transform then applies it, queues the nudge and pushes it into `output.system`, which the bridge copies into `event.system`. The later `message.updated` for the same id is dropped by the dedup.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `v2-bridge.js` `context` hook | Calls the transform with `sessionID` and `model` | update | `v2-bridge.test.cjs` readLatestUsage cases |
| `session-handover.js` transform | Queues from `pendingUsage` only | update | `session-handover.test.cjs` ordering cases |
| `session-handover.js` `message.updated` handler | Records usage, owns the dedup key | unchanged | duplicate-event test |
| Other plugins with `experimental.chat.system.transform` | Receive `hookInput` | not a consumer | they ignore unknown input fields; `rg -n "chat.system.transform" .opencode/plugins` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the 2.5.1 message shape and the test baseline. Implementation changes the bridge hook, then the plugin transform, then adds tests, one brief each, built by DeepSeek V4.1 Flash through cli-pi. Verification reruns the three test files and the probe, then a live `opencode run`. The ordered tasks are in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Bridge usage selection and fail-open; plugin ordering, dedup, restart, compaction | `node --test` |
| Integration | Bridge plus plugin through a fake 2.5.1 `ctx` | `node --test` in `v2-bridge.test.cjs` |
| Manual | One live turn with the plugin enabled | `opencode run` 2.5.1 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| OpenCode 2.5.1 `session.context` | External | Green, typed in `@opencode/client@2.5.1` | Nudge stays one request late |
| cli-pi with DeepSeek V4.1 Flash | Internal | Green | Conductor writes the change inline |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a live run stalls in the `context` hook, or a session gets the nudge twice for one step.
- **Procedure**: revert the phase commit; the event path alone restores today's one-request-late delivery.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup baseline | Verification |
| Verification | Implementation | Phase 002 |
<!-- /ANCHOR:phase-deps -->

---
