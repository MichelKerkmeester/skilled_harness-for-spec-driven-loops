---
title: "Implementation Plan: Phase 15: web-push-pwa"
description: "Adds a minimal home-screen web app with VAPID push written on node:crypto, sending title-and-link notices and taking token-checked answers."
trigger_phrases:
  - "web push pwa plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 15: web-push-pwa

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The channel's state folder: subscriptions and issued tokens |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
A loopback server serves the page and the answer endpoint. A push module signs VAPID headers and encrypts payloads with `node:crypto`, checked against published vectors. Answers use the same single-use token scheme as phase 009. No live send runs in this phase; every check uses a local fake server.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phases 002 and 005 are merged
- [x] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [x] Every acceptance row is Met
- [x] The affected test files pass in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0; the whole suite is the coordinator's merge gate
- [x] The channel reference names the HTTPS requirement and the iOS caveat
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Self-hosted push with capability tokens

### Key Components
- **Push crypto**: VAPID and payload encryption
- **Page server**: Loopback page, subscription and answer endpoints

### Data Flow
Prompt to push with title and link; phone opens the page; a button posts the token; the endpoint verifies, burns and hands the answer to the shared path.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds an answer path on a shared-secret channel, so the addendum lists the surfaces that decide who may answer.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| Verb policy from phase 005 | Answer only on tier d | unchanged | `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` |
| Existing HTTPS ingress (named tunnel or TLS proxy) | Exposes loopback services | unchanged; a new hostname is an operator action | N/A in tests |
| `answer.ts` roster and lock | The security gate | unchanged | `npx vitest run --no-coverage tests/answer.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and adds the published encryption vectors. Implementation adds the crypto, the page server, the sender and the answer endpoint. Verification runs vectors, replay and loopback cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | VAPID signing and encryption against published vectors | vitest |
| Integration | Fake push service; answer endpoint with valid, replayed and forged tokens | vitest with `node:http` |
| Manual | Live phone after OA-6 only | The operator's phone |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 002 and 005 | Internal | Yellow until merged | No name list or tier d rule |
| Operator action OA-6 | External | Red until the operator acts | Live check only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Prompt text appears in a push, a token answers twice, the server binds beyond loopback, or the suite fails.
- **Procedure**: Revert the phase merge commit and uninstall the page server job.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 002 and 005 merged | Implementation |
| Implementation | Baseline recorded and the measured lines re-checked | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
