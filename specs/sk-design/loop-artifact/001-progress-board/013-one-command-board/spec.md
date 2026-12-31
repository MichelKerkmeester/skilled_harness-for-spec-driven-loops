---
title: "Feature Specification: Phase 13: one-command-board"
description: "A board takes a hub, two routers, a skill and a reference to read before the first command. This phase gives it one command that does the work and prints a few lines."
trigger_phrases:
  - "one command board"
  - "phase 13 one command board"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: one-command-board

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 15 |
| **Predecessor** | 012-board-design-system |
| **Successor** | 014-token-proof-and-docs |
| **Handoff Criteria** | `/design:board <packet>` gives a page online in three calls |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the progress board specification.

**Scope Boundary**: `board.cjs`, one command file, one call in the save writer and the link to the artifact tool.

**Dependencies**:
- 011-board-data-from-records
- 012-board-design-system

**Deliverables**:
- `board.cjs show` and the command `/design:board`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Before the first command an agent reads 39,649 bytes, about 10,000 tokens: the hub, its router, the mode, its router and one reference. Then it needs six kinds of calls to get a page.

### Purpose
One command with the packet name puts a right board in front of the operator.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
wc -c of the hub SKILL.md and ROUTER.md, the mode SKILL.md and ROUTER.md, and references/progress-board.md
8240 + 11942 + 9779 + 6148 + 3540 = 39649 bytes
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `board.cjs show --packet <dir>`: read, check, build and print the file, the title and the known address
- Add `/design:board <packet>`, a short command file that needs no other file
- Add `--out <dir>` for a packet the agent may not write in
- Print at most 10 lines, and one line per problem with its repair
- Build the board again by itself after each save of the packet, beside the loop runner that already does so after each item

### Out of Scope
- A server or a page that refreshes itself - the loop runner already refreshes the board
- Putting a page online by the script - only the artifact tool of the runtime can do that

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modify | The `show` command and `--out` |
| `.skilled/commands/design/board.md` | Create | The short command |
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts` | Modify | One call to the board after a save |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Modify | One case per rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | `show` works on a packet that never had a board | It exits 0 and prints the path of the page in at most 10 lines |
| REQ-002 | A typed `/design:board` counts as the yes for that packet | No question follows and the answer is stored |
| REQ-006 | A save of a packet with a yes builds its board again, and a broken board never harms a save | `check.cjs refresh` of phase 015 exits 0 |
| REQ-003 | With `--out` nothing changes in the packet | `git status` of the packet is the same before and after |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-004 | The command file is enough by itself | It is at most 2,000 bytes and names no other file to read |
| REQ-005 | The privacy scan still stops a page with a secret | The existing cases pass through `show` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Three calls bring a page online: `show`, the artifact tool and `published`
- **SC-002**: The same three calls work for 5 and for 159 phases
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A page is put online without a yes | High | `show` only builds a local file. A loop or a goal still asks once, as today |
| Risk | A runtime without an artifact tool | Low | The last line names the local file |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


