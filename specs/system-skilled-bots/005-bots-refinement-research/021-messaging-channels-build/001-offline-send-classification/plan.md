---
title: "Implementation Plan: Phase 1: offline-send-classification"
description: "Ports Signal's cause-code read into the three cloud transports, adds an offline refusal and a send timeout, and classifies WhatsApp throttling by its error code."
trigger_phrases:
  - "offline send classification plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: offline-send-classification

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The queue folder under the state root; no schema change |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
A shared `errorCodeOf` reads the cause code. Each cloud transport returns a new refusal kind when that code is on the pre-connect allowlist and nothing landed, so the existing drain refusal path re-queues without spending an attempt. Every send gets `AbortSignal.timeout`, and WhatsApp maps its documented throughput codes to a back-off. Tests reuse the transport fixtures and add local servers that refuse, hang and reset.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The baseline pass count is recorded in `goal.md`. Evidence: goal log row `baseline`.
- [x] The Measured Behavior lines are re-checked on the build's base commit. Evidence: goal log row `measured`: no drift.

### Definition of Done
- [x] Every requirement's acceptance command exits 0. Evidence: commands listed per requirement in `implementation-summary.md`, and their files passed in the 2026-12-21 whole suite.
- [x] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] The channel reference names the offline refusal and the timeout. Evidence: `messaging-channels.md` holds the refusal and the timeout row.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Typed send errors classified once, at the transport edge

### Key Components
- **`lib/channel-errors.ts`**: The cause-code reader and the allowlist, the one place both live
- **Cloud transports**: Keep the code, decide offline versus uncertain, pass the timeout
- **`lib/channel-queue.ts` drain**: Treats the new kind like `channel-daemon-unreachable`: re-queue, keep the count, stop the pass

### Data Flow
A send throws; the transport reads the cause code; on an allowlisted code with nothing landed it returns the offline refusal; the drain re-queues the entry and stops; the listener's next tick drains again.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and re-checks the measured lines. Implementation adds the shared reader, the offline refusal, the timeout and the WhatsApp codes. Verification runs the new cases, the old `socket hang up` cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | `errorCodeOf` on a bare error, a cause chain and a missing code | vitest |
| Integration | Each transport against local servers that refuse, hang and reset after the body; the drain's attempt count | vitest with `node:http` |
| Manual | None; nothing is sent through a real channel | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Node 22 or later fetch and `AbortSignal.timeout` | External | Green | No timeout without it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A test shows an entry with a landed chunk re-queued, or the suite fails.
- **Procedure**: Revert the phase merge commit; the queue files keep their schema, so no data migrates.
<!-- /ANCHOR:rollback -->

---
