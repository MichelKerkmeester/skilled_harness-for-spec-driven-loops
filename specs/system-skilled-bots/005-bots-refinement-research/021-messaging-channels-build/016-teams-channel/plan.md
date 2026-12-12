---
title: "Implementation Plan: Phase 16: teams-channel"
description: "Adds a Teams transport with a loopback webhook behind the VM's HTTPS ingress, full Bot Framework token validation and Adaptive Card answers."
trigger_phrases:
  - "teams channel plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 16: teams-channel

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The channel's state folder: conversation references and the cached key set |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
A loopback server receives activities, validates the token, and hands messages and card submits to the shared path. Proactive sends use the stored conversation reference. Tests sign tokens with a local key set served by a fake key endpoint. No live send runs in this phase; every check uses a local fake server.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 002 and 005 are merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The install guide lists the Azure steps as operator actions
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Signed inbound webhook on loopback

### Key Components
- **Token validator**: Issuer, audience, expiry, signature, key cache
- **Webhook server**: Loopback, one route
- **Sender**: Proactive send and update by conversation reference

### Data Flow
Teams calls the public hostname; the ingress forwards to loopback; the validator checks the token; the activity goes to the shared path; replies go out proactively.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds an inbound webhook, so the addendum lists the surfaces that guard it.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| Ingress (named tunnel or TLS proxy on the VM) | Exposes loopback services | unchanged; a new hostname is OA-7 | N/A in tests |
| Verb policy from phase 005 | Tier b: answer, start and chat | unchanged | `npx vitest run --no-coverage tests/channel.vitest.ts -t tier` |
| `answer.ts` roster and lock | The security gate | unchanged | `npx vitest run --no-coverage tests/answer.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and builds a local key set and token signer. Implementation adds the name, the validator, the webhook, the sender and the cards. Verification runs the forged-token table, card answers and conformance, then the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Token validation table: each claim forged once | vitest with `node:crypto` |
| Integration | Webhook with signed activities; card submit; proactive send to a fake service | vitest with `node:http` |
| Manual | Live Teams after OA-7 only | The operator's tenant |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 002 and 005 | Internal | Yellow until merged | No name list or tier rule |
| Operator action OA-7 | External | Red until the operator acts | Live check only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A forged token passes, the webhook binds beyond loopback, or the suite fails.
- **Procedure**: Revert the phase merge commit and uninstall the Teams webhook job.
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
