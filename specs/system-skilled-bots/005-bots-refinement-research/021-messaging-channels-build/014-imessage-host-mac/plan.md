---
title: "Implementation Plan: Phase 14: imessage-host-mac"
description: "Adds a macOS-only, answer-only iMessage transport that polls the Messages database read-only and sends through osascript, gated on the operator's terms flag."
trigger_phrases:
  - "imessage host mac plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 14: imessage-host-mac

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | The channel's state folder: the last handled row id |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The transport checks its gate first and exits with a clear message when the platform or the flag is wrong. On a Mac it polls `chat.db` read-only for rows after the last id, hands linked senders' numbered replies to the answer path, and sends through `osascript` with arguments only. Tests build their own database and stub `osascript`.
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
- [ ] The channel reference names the gate and the terms caveat
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Gated local adapter over a read-only database

### Key Components
- **Start gate**: Platform and operator flag
- **Poller**: Read-only `chat.db`, last row id
- **Sender**: `osascript` with arguments only

### Data Flow
Gate check; poll new rows; linked handle with a choice number goes to the answer path; notices go out through `osascript`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds an answer path on a spoofable channel, so the addendum lists the surfaces that decide who may answer.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| Verb policy from phase 005 | Tier e: answer after link, never start | unchanged | `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "tier e"` |
| Listener job renderers | One job per channel | update: launchd only | `npx vitest run --no-coverage tests/installer.vitest.ts -t imessage` |
| `answer.ts` roster and lock | The security gate | unchanged | `npx vitest run --no-coverage tests/answer.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes the fixture-database builder. Implementation adds the name, the gate, the poller, the sender and the job. Verification runs the gate, no-start and injection cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Gate decisions; argument passing to `osascript` | vitest |
| Integration | Fixture database polling; answer from a linked handle | vitest with `better-sqlite3` |
| Manual | Live Mac run after OA-5 only | The operator's Mac |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 002 and 005 | Internal | Yellow until merged | No name list or tier e rule |
| Operator action OA-5 | External | Red until the operator acts | The transport stays off |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The gate lets the transport start on Linux or without the flag, a message runs as AppleScript, or the suite fails.
- **Procedure**: Revert the phase merge commit and remove any iMessage launchd job.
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
