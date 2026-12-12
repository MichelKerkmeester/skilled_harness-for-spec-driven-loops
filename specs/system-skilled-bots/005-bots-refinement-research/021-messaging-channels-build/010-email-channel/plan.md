---
title: "Implementation Plan: Phase 10: email-channel"
description: "Adds an answer-only email channel over SMTP and IMAP IDLE that trusts only the operator's own server's DKIM verdict plus a per-prompt token."
trigger_phrases:
  - "email channel plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: email-channel

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The channel's state folder: last seen UID per mailbox |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The transport sends a notice with numbered choices and a token, and an IDLE loop hands new mail to the answer parser. The parser reads the topmost Authentication-Results, checks the authserv-id and the aligned DKIM pass, then the token and the choice, then the verb, roster and lock path. No live send runs in this phase; every check uses a local fake server.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 002, 005 and 006 are merged
- [ ] The baseline pass count is recorded in `goal.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference describes the trust rule
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Untrusted inbound with layered verification

### Key Components
- **Mail client interface**: SMTP send and IMAP IDLE, faked in tests
- **Answer parser**: Header trust, token, choice

### Data Flow
Notice out over SMTP; reply in over IDLE; parser checks header trust, token and choice; the shared answer path resolves the prompt.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds an answer path on a spoofable channel, so the addendum lists the surfaces that decide who may answer.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| Verb policy from phase 005 | Answer only on tier c | unchanged | `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` |
| Holders from phase 006 | Lets email hold a prompt | update | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t email` |
| `answer.ts` roster and lock | The security gate | unchanged | `npx vitest run --no-coverage tests/answer.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes the raw message fixtures. Implementation adds the name, the interface, the parser, the IDLE loop and the job. Verification runs genuine, forged and token cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Authentication-Results parsing and alignment | vitest with raw fixtures |
| Integration | Fake mail client: notice, reply, IDLE re-issue, reconnect | vitest |
| Manual | Live mailbox after OA-3 only | The operator's mailbox |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 002, 005 and 006 | Internal | Yellow until merged | No name list, policy or holders |
| Operator action OA-3: mailbox, app password, authserv-id, approved mail library | External | Red until the operator acts | Live check and the real client binding only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any test accepts a forged header or a missing token, or the suite fails.
- **Procedure**: Revert the phase merge commit and uninstall the email listener job.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 002, 005 and 006 merged | Implementation |
| Implementation | Baseline recorded and the measured lines re-checked | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
