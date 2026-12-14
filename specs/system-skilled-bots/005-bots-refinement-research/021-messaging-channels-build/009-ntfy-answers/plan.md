---
title: "Implementation Plan: Phase 9: ntfy-answers"
description: "Adds answer buttons to ntfy notices that post single-use HMAC tokens to an anonymous write-only reply topic, read by the bot over an outbound stream."
trigger_phrases:
  - "ntfy answers plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: ntfy-answers

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | Issued-token records under the channel's state folder, removed on burn or expiry |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
Each prompt notice gets up to three actions whose bodies carry `itemId:choice` and a token. The bot keeps an outbound JSON stream open on the reply topic, verifies and burns each token, and hands the answer to the same verb, roster and lock path as every channel. No live send runs in this phase; every check uses a local fake server.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 005, 006 and 008 are merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference describes the reply-topic ACL the operator sets
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Capability tokens over an untrusted pipe

### Key Components
- **Token issuer**: Binds `itemId:choice` to an HMAC and records it
- **Reply-topic reader**: Outbound stream, verify, burn, answer

### Data Flow
Prompt to notice with actions; phone press to reply topic; reader verifies and burns the token; answer path runs the verb check, roster check and lock.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds an answer path, so the addendum lists the surfaces that decide who may answer.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| Verb policy from phase 005 | Forbids start and chat on tier d | unchanged | `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` |
| Holders from phase 006 | Lets a prompt sit in several places | update: ntfy as a holder | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t ntfy` |
| `answer.ts` roster and lock | The security gate | unchanged | `npx vitest run --no-coverage tests/answer.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the token issuer, the actions, the reader and the holder wiring. Verification runs replay, forgery, expiry and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Token issue, verify, burn and expiry | vitest |
| Integration | Fake ntfy server with a JSON stream: press, replay, drop and reconnect | vitest with `node:http` |
| Manual | Live press after OA-2 only | The operator's phone |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 005, 006 and 008 | Internal | Yellow until merged | No policy, no holders, no transport |
| Operator action OA-2: reply topic set to anonymous write-only | External | Red until the operator acts | Live check only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any test answers a prompt twice or finds a credential in a notice, or the suite fails.
- **Procedure**: Revert the phase merge commit; ntfy falls back to notify-only from phase 008.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 005, 006 and 008 merged | Implementation |
| Implementation | Baseline recorded and the measured lines re-checked | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
