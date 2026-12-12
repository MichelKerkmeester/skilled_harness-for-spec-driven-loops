---
title: "Implementation Plan: Phase 2: listener-credentials"
description: "Adds a terminal branch for rejected credentials to the Telegram and Slack listen loops, moves the three listeners onto one capped backoff, and makes the listen verb exit 0 after a rejection."
trigger_phrases:
  - "listener credentials plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: listener-credentials

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+ |
| **Framework** | The bots channel listeners |
| **Storage** | Needs-you items in the state root |
| **Testing** | vitest with fetch and socket fixtures |

### Overview
Each listen loop gains one check before its sleep: a rejected credential raises one item and returns. Transient faults go through a backoff helper extracted from the Signal listener, so all three listeners share one cap. The CLI turns the listener's return into exit 0 and one line.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The Telegram probe's 401 check and Slack's rejected codes are located with file and line
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Terminal error branch inside a polling loop

### Key Components
- **`channel-telegram.ts` and `channel-slack.ts`**: The two listen loops that gain the terminal branch
- **`listener-backoff.ts`**: One capped doubling delay, read by Telegram, Slack and Signal; three users earn the shared helper

### Data Flow
A poll or connect fails, the loop classifies the failure as rejected or transient, a rejection raises one item and returns, a transient fault waits the next backoff step and retries.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup locates the existing 401 and rejected-code checks and records the baseline. Implementation writes the fixtures, adds the terminal branches, extracts the backoff and changes the listen exit. Verification runs the whole runtime suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Backoff steps and cap | vitest |
| Integration | Each listener's `start()` with a rejected-token fixture | vitest with a stub transport |
| Manual | A real revoked token, only after the operator provides one | The listen verb |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The channel transport stubs in the runtime tests | Internal | Green | No fixture can stand in for a real token |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A healthy listener stops on a transient error.
- **Procedure**: Revert the phase merge commit; the backoff extraction and the terminal branch are separate commits so either can go alone.
<!-- /ANCHOR:rollback -->
