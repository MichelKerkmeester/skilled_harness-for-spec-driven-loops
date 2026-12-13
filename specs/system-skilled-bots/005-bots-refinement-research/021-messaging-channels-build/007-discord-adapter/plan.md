---
title: "Implementation Plan: Phase 7: discord-adapter"
description: "Adds a Discord transport over the Gateway that acknowledges presses fast, resumes across relaunches and counts identifies against the daily cap."
trigger_phrases:
  - "discord adapter plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: discord-adapter

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | A session file in the channel's state folder: session id, sequence, resume URL and identify timestamps |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The transport opens the Gateway with the DM and mention intents, keeps the session on disk, and on start resumes when it can. Presses are acknowledged with a type 6 response first, then go through the same item lock and answer path as Telegram. Sends and edits go through REST with the phase 001 error classifier, and an identify counter guards the token.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phases 001, 002 and 003 are merged
- [x] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [x] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [x] The install guide and channel reference describe Discord setup and the identify guard
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Long-lived socket adapter with a persisted resume cursor

### Key Components
- **Gateway client**: Heartbeat, resume, identify counter
- **Interaction handler**: Type 6 acknowledgement, then the shared answer path
- **REST sender**: Send, edit, rate-limit headers, error classification

### Data Flow
Gateway event to the interaction handler: acknowledge, lock, answer, edit. Queue entry to the REST sender: send with the classifier, record receipts per part.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds a channel, so the addendum lists the shared surfaces a new channel touches.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| One channel-name list | Lists every channel | update: add `discord` | `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` |
| Conformance suite | Holds every transport to the contract | update: add Discord | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` |
| Listener job renderers | Install one job per channel | update | `npx vitest run --no-coverage tests/installer.vitest.ts -t discord` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and builds a fake Gateway and REST server in the tests. Implementation adds the transport, the session file, the counter and the job. Verification runs resume, ack, cap and 401 cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Identify counter over a rolling 24 hours; edit path selection by age | vitest |
| Integration | Fake Gateway: resume, invalid session, press ack timing, 401 | vitest with a local WebSocket server |
| Manual | Live smoke after operator action OA-1 only | A test server the operator owns |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Node built-in WebSocket client | External | Green | Would need a dependency |
| Operator action OA-1: Discord application and bot token | External | Red until the operator acts | Live smoke only; the build is not blocked |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The fake server shows an identify on a restart with a valid session, or the suite fails.
- **Procedure**: Revert the phase merge commit and uninstall the Discord listener job with the installer.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 001, 002 and 003 merged | Implementation |
| Implementation | Baseline recorded and the measured lines re-checked | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
