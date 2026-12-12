---
title: "Implementation Plan: Phase 13: matrix-adapter"
description: "Adds a Matrix transport for unencrypted rooms over the client-server API, with a persisted sync token and an idempotent transaction id on every send."
trigger_phrases:
  - "matrix adapter plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: matrix-adapter

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The channel's state folder: the `next_batch` token |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
A long-poll loop calls `/sync` and hands room messages to the shared inbound path. Sends use `PUT` with a transaction id from the entry key and part, which makes an uncertain retry safe on this one channel. Encrypted rooms are refused. No live send runs in this phase; every check uses a local fake server.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 001, 002 and 003 are merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference describes Matrix and its encryption limit
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Long-poll adapter with idempotent writes

### Key Components
- **Sync loop**: Persisted token, per-room ordering
- **Sender**: Transaction id per part, error classification from phase 001

### Data Flow
Sync to inbound path to answer path; queue entry to sender with a transaction id; receipts per part.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds a channel, so the addendum lists the shared surfaces a new channel touches.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| One channel-name list | Lists every channel | update: add `matrix` | `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` |
| Conformance suite | Holds every transport to the contract | update | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` |
| Listener job renderers | One job per channel | update | `npx vitest run --no-coverage tests/installer.vitest.ts -t matrix` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and builds a fake homeserver. Implementation adds the name, the loop, the sender and the encryption refusal. Verification runs the transaction id, resume, encryption and conformance cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Transaction id derivation | vitest |
| Integration | Fake homeserver: sync, resume, 429, encrypted room, repeated send | vitest with `node:http` |
| Manual | Live room after OA-4 only | A homeserver the operator uses |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 001, 002 and 003 | Internal | Yellow until merged | No classifier, name list or pacing |
| Operator action OA-4 | External | Red until the operator acts | Live check only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A repeated send posts twice in a test, plaintext reaches an encrypted room, or the suite fails.
- **Procedure**: Revert the phase merge commit and uninstall the Matrix listener job.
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
