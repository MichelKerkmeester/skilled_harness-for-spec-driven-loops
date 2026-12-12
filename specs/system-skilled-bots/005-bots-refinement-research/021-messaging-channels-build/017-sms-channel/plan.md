---
title: "Implementation Plan: Phase 17: sms-channel"
description: "Adds an answer-only SMS channel through Twilio with a signature-checked loopback webhook and numbered answers that never collide with carrier keywords."
trigger_phrases:
  - "sms channel plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 17: sms-channel

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The channel's `seen/` records for inbound message ids |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The sender posts to Twilio's REST API. A loopback webhook validates the signature, drops duplicates by message id, and passes a leading choice number from a linked number to the answer path; anything else gets no answer. No live send runs in this phase; every check uses a local fake server.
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
- [ ] The channel reference names the keyword rule and the fees
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Signed inbound webhook on loopback

### Key Components
- **Signature check**: HMAC-SHA1 over URL and sorted parameters, constant-time compare
- **Answer parser**: Leading choice number only

### Data Flow
Twilio calls the public hostname; the ingress forwards to loopback; the signature is checked; a linked number's choice number goes to the answer path.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds an inbound webhook on a spoofable channel, so the addendum lists the surfaces that guard it.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| Ingress (named tunnel or TLS proxy on the VM) | Exposes loopback services | unchanged; a new hostname is OA-8 | N/A in tests |
| Verb policy from phase 005 | Tier e: answer after link, never start | unchanged | `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "tier e"` |
| `answer.ts` roster and lock | The security gate | unchanged | `npx vitest run --no-coverage tests/answer.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and builds a fake Twilio. Implementation adds the name, the sender, the webhook and the parser. Verification runs the signature, keyword and no-start cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Signature computation against Twilio's documented example | vitest |
| Integration | Webhook with valid, forged and duplicate deliveries; keyword bodies | vitest with `node:http` |
| Manual | Live SMS after OA-8 only | The operator's phone |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 002 and 005 | Internal | Yellow until merged | No name list or tier e rule |
| Operator action OA-8 | External | Red until the operator acts | Live check only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A forged signature passes, SMS starts a run, or the suite fails.
- **Procedure**: Revert the phase merge commit and uninstall the SMS webhook job.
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
