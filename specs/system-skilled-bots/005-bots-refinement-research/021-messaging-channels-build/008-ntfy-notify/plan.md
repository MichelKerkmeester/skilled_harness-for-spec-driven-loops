---
title: "Implementation Plan: Phase 8: ntfy-notify"
description: "Adds ntfy as a send-only delivery target that posts a title and a deep link to a private topic on a deny-all server."
trigger_phrases:
  - "ntfy notify plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: ntfy-notify

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | None beyond the queue; the token sits in the existing secrets store |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
A small transport posts one request per notice. The descriptor marks it tier d with only `sendText`, so phase 005's policy already forbids it from answering or starting. Setup checks the server is deny-all. No live send runs in this phase; every check uses a local fake server.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 002 is merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every requirement's acceptance command exits 0
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference describes ntfy and the iOS upstream note
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Send-only HTTP adapter

### Key Components
- **`lib/channel-ntfy.ts`**: Builds the minimal notice and posts it
- **Setup check**: Reads the server's access setting and refuses an open one

### Data Flow
A notice is queued for `ntfy`; the drain hands it to the transport; the transport posts title and link with the token header; the receipt is the ntfy message id.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the name, the transport and the setup check. Verification runs the fake-server cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Notice body builder | vitest |
| Integration | Fake ntfy server: deny-all and open, offline, token placement | vitest with `node:http` |
| Manual | Live notice after OA-2 only | The operator's phone |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Operator action OA-2 | External | Red until the operator acts | Live check only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any test finds prompt text in a notice body, or the suite fails.
- **Procedure**: Revert the phase merge commit and remove the `ntfy` target from any bot.
<!-- /ANCHOR:rollback -->

---
