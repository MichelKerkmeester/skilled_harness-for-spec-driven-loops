---
title: "Implementation Plan: Phase 2: idle-continuation"
description: "The bridge maps the raw 2.5.1 experimental.idle hook to a plugin hook that can read stored usage and queue a synthetic continuation. Session-handover admits one continuation per held nudge, so a turn that ends near the limit still gets the nudge."
trigger_phrases:
  - "idle continuation plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: idle-continuation

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (ES modules), Node 22 and Bun under OpenCode |
| **Framework** | OpenCode 2.5.1 plugin API through the v1 bridge in `.opencode/plugins/lib/v2-bridge.js` |
| **Storage** | None new; one in-memory field, `continuedNudge`, on the plugin's session state |
| **Testing** | `node --test` on `.opencode/plugins/tests/*.test.cjs` |

### Overview
When a plugin defines `experimental.session.idle`, the bridge registers `ctx.session.hook('experimental.idle', ...)` and calls it with `{ sessionID, background, readLatestUsage, continueSession }`. Session-handover's handler reads the stored usage, because the idle hook runs before the final step's usage event, and applies it through the dedup the transform uses. If the session then holds a pending nudge, or an active one it would still push, and no continuation went out for that nudge yet, the handler calls `continueSession` once. The continuation's request runs the transform, which delivers the nudge.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `node --test` on the three OpenCode plugin test files prints `fail 0` for each, with counts above 82, 56 and 11
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Adapter maps a host hook to a plugin hook with capability functions.

### Key Components
- **Bridge idle mapping (`v2-bridge.js`)**: the only place with the raw 2.5.1 `ctx`, so it owns the `synthetic` call and the stored-usage read.
- **Plugin idle handler (`session-handover.js`)**: owns the nudge state, so it decides whether a continuation is owed.
- **Shared stored-usage helper (`session-handover.js`)**: one copy of the dedup step for the transform and the idle handler.

### Data Flow
The answer step ends and OpenCode runs `experimental.idle`. The bridge calls the plugin's handler. The handler awaits `readLatestUsage()`, applies it, queues the nudge when the fill crosses, and calls `continueSession`. The bridge admits a queued synthetic message with `resume: true`, so the same execution runs another step. Its request runs the `context` hook, and the transform pushes the nudge. The next idle finds the nudge already continued and admits nothing, so the execution ends and the bridge's `session.idle` alias reaches the other plugins.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `v2-bridge.js` setup | Registers mapped hooks | update | `v2-bridge.test.cjs` idle mapping cases |
| `session-handover.js` transform | Applies stored usage inline | update, behavior unchanged | phase 001 ordering tests still pass |
| `session-handover.js` idle handler | None | create | `session-handover.test.cjs` idle cases and the probe |
| `ask-surface-guard.js`, `opencode-goal.js` | Act on `session.idle` | unchanged | live probe order: `session.execution.succeeded` after the continuation |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the phase 001 test counts and measures today's behavior with the probe. Implementation lands one brief at a time through DeepSeek V4.1 Flash on cli-pi: the shared helper, the transform switch to it, the idle handler, the bridge mapping, then the two test sets. Verification reruns the tests and the probe, then a live `opencode run`. The ordered tasks are in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Handler admission, once-per-nudge, skips, fail-open | `node --test` |
| Integration | Bridge mapping through a fake 2.5.1 `ctx` | `node --test` in `v2-bridge.test.cjs` |
| Manual | One live turn with the plugin enabled | `opencode run` 2.5.1 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| OpenCode 2.5.1 `experimental.idle` and `session.synthetic` | External | Green, proven by the live probe | Turn still ends holding the nudge |
| Phase 001 `readLatestUsage` | Internal | Green | Handler would miss the final step's usage |
| cli-pi with DeepSeek V4.1 Flash | Internal | Green | Conductor writes the change inline |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a live session continues more than once for one nudge, or the idle hook stalls the end of a turn.
- **Procedure**: revert the phase commit; phase 001 still delivers the nudge on the operator's next prompt.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 001 complete | Implementation |
| Implementation | Setup baseline | Verification |
| Verification | Implementation | Parent close |
<!-- /ANCHOR:phase-deps -->

---
