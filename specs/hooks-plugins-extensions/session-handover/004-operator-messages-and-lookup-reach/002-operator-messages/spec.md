---
title: "Feature Specification: Phase 2: operator-messages"
description: "Carry the messages the operator typed after the first one to every later session."
trigger_phrases:
  - "operator messages"
  - "phase 2 operator messages"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: operator-messages

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 3 |
| **Predecessor** | 001-lookup-reach |
| **Successor** | 003-single-recovery-instruction |
| **Handoff Criteria** | Its acceptance criteria are met in its own commit |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the session handover changes. It ships on its own and needs no other phase.

**Scope Boundary**: only the files listed below.

**Dependencies**: none

**Deliverables**: the change, its tests and its documents
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A handover carries only the operator's first message of the first session. A limit typed later reaches the next session only when the sender happens to write it down.

### Purpose
The next session receives what the operator said, with old tasks marked as handled.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: the counts come from local session logs, read 2026-12-30 by the research packet `z_other/016-in-session-handover-upgrades`.

101 of 356 relaunched Claude sessions held operator messages. Of their 218 messages of 20 characters or more, 87 were quoted in the note. The largest session held 2,780 characters. In a sample of 692 user turns, 433 were background task notices.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Collect, redact and store the operator's later messages at `prepare`
- Keep them across every later hop, within 4,000 characters
- Print them at the claim, dated and labelled as handled

### Out of Scope
- Slash command arguments and question tool answers - the note's `Active command:` line and quoted answers cover them
- Bot runs - planned in the bots track

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Modify | Collect, bound, store and read later operator messages |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Modify | Record them at `prepare`, print them at `claim` |
| `.skilled/hooks/session-handover/handoff-protocol.md` | Modify | State the new behavior |
| `.skilled/hooks/shared/session-readers/` (`claude.mjs`, `index.mjs`, their declarations, `README.md`) | Modify | Return the messages typed while a turn runs, which Claude Code logs apart |
<!-- /ANCHOR:scope -->

---


<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `prepare` stores the operator's later messages with their time, and every later hop keeps them |
| REQ-002 | Only text the operator typed is stored. Hook text, task notices, messages from other sessions and command wrappers are not |
| REQ-003 | `claim` prints the carried messages in their own fence, says their limits still apply, says not to repeat their tasks and says an approval covered only the change it answered |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The carried block holds at most 4,000 characters, drops the oldest first and says how many were left out |
| REQ-005 | Secrets are redacted before a message is stored. When the redactor cannot load, no later message is stored and `prepare` still succeeds |
| REQ-006 | A one-time login code of 6 to 8 digits is redacted when a word such as code, OTP or 2FA stands beside it or when it is the whole message. Other numbers stay |

> Acceptance criteria live in `acceptance-criteria.md`, which decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The next session receives what the operator said, with old tasks marked as handled.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | An old task is repeated, or hook text passes as the operator's words | High | The label is pinned by a test, and unknown leading tags are left out |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: `prepare` reads the session once for both the first instruction and the later messages.
- **NFR-R01**: A failure to collect messages never fails a handover.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a session with no later operator message adds no field, and the claim prints what it prints today.
- Maximum input: one message over 1,000 characters is cut with a mark, and the whole block stops at 4,000.
- Failure path: a field that does not decode is ignored, as `operator_instruction` is today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | Two source files, about 180 lines plus tests |
| Risk | 14/25 | Carried text can steer the next session |
| Research | 3/20 | Done |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose a 4,000 character block on 2026-12-30, against a measured maximum of 2,780 for one session.
<!-- /ANCHOR:questions -->

---


