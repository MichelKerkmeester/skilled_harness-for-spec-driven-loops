---
title: "Feature Specification: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result"
description: "The history lookup refused a whole Claude Code session when a tool result landed between two lines of one message. This phase joins those lines into one turn and keeps a call that has no result."
trigger_phrases:
  - "split message and missing results"
  - "read a claude session whose tool results arrive"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/810-history-lookup-and-leftovers` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A fresh session could not look up 66 of 892 stored Claude Code sessions. Claude Code can finish a tool while the message is still streaming, so its result lands between two lines of one message. The reader split that message in two, the first half looked unanswered and the whole session was refused.

### Purpose
The history lookup opens a session whose tools finished during streaming, and one call without a result never blocks the rest.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

### Measured Behavior
`all.mjs` read every stored Claude session with the code on main (before) and with this phase (after). It is a one-off script outside the repository.
```text
read 892 of 892 before { ok: 824, INCOMPLETE_TOOL_RESULTS: 66, DUPLICATE_TOOL_RESULT: 2 } after { ok: 889, MISMATCHED_TOOL_RESULT: 1, DUPLICATE_TOOL_RESULT: 2 } sessions with a real gap 0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Join every line of one Claude message id into one turn, with its results after it.
- Accept a tool call without a result, and name it in `metadata.callsWithoutResult`.
- Remove the `INCOMPLETE_TOOL_RESULTS` code, which nothing raises any more.
- Update both READMEs.

### Out of Scope
- Sessions that hold the same result more than once - the order cannot be trusted, so they stay refused.
- The readers of the other runtimes - none of them splits a message.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/shared/session-readers/claude.mjs` | Modify | Join the lines of one message id |
| `.skilled/hooks/shared/session-readers/project.mjs`, `project.d.mts` | Modify | Accept a call without a result |
| `.skilled/hooks/session-handover/history/lib/history.ts` | Modify | Keep the turn and name the call |
| `.skilled/hooks/shared/session-readers/README.md`, `.skilled/hooks/session-handover/history/README.md` | Modify | Describe the new rule |
| `claude.test.mjs`, `project.test.mjs`, `history-projection.vitest.ts` | Modify | Cover both cases |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A session whose tool result lands between two lines of one message reads as one turn with its result. |
| REQ-002 | A repeated, orphan or mismatched result still refuses the whole read. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | A call without a result keeps its turn, and the turn's metadata names the call. |
| REQ-004 | Both READMEs state the rule. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: No stored Claude session is refused for a missing result.
- **SC-002**: The session reader and history suites pass.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Claude Code's session file format | A new layout could split turns again | The reader returns a failure code and never throws |
| Risk | Joining lines that belong to two turns | Low | Lines join only on the same message id, and operator text ends the turn |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty entry list still projects to an empty list.
- Maximum input: all 892 stored sessions were read.
- Failure path: a repeated result returns `store_unreadable`.
- Unfinished last exchange: the history lookup leaves it out, as before.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


