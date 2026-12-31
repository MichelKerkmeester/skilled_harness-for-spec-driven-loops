---
title: "Feature Specification: A resumed bot reads newer memory"
description: "A bot that goes on after an answer gets the facts its memory files hold at that moment, not those of the day it asked."
trigger_phrases:
  - "resumed bot reads newer memory"
  - "phase 3 resumed bot reads newer memory"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: A resumed bot reads newer memory

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 3 |
| **Predecessor** | 002-resumed-bot-knows-what-was-done |
| **Successor** | None |
| **Handoff Criteria** | Its tests pass on macOS and Linux and the folder validates |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Bots keep the thread specification.

**Scope Boundary**: The memory blocks inside the prompt of a run that goes on after an answer. Every other word of that prompt stays as it was.

**Dependencies**:
- None on the other phases

**Deliverables**:
- The current memory blocks in every resumed prompt
- Documents that state the new rule in place of the old one
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot that asks a question stops, and its prompt is stored with the facts of that moment. When the operator stores or removes a fact before the answer, the resumed run still gets the old facts. This is a written choice of today: a resumed run sends its parked prompt as it was.

### Purpose
A fact the operator stores, corrects or removes while a bot waits holds for the run that goes on after the answer.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'if \(resumeItem === null && definition.memory\)|const placed = placeWorkingLine|basePrompt: resumeItem === null' backend/lib/runner.ts
2880:    if (resumeItem === null && definition.memory) {
3063:      const placed = placeWorkingLine(prompt, workingPlace);
3739:          basePrompt: resumeItem === null ? prompt : resumeItem.basePrompt ?? resumeItem.prompt,

$ rg -n 'MEMORY_LIMITS =|export function renderMemoryBlock' backend/lib/memory.ts
25:export const MEMORY_LIMITS = Object.freeze({ entries: 60, bytes: 3600, text: 400 });
228:export function renderMemoryBlock(path: string, entries: readonly MemoryEntryInput[]): string | null {

$ rg -n "item-withdrawn', cause, resumeItem" backend/lib/runner.ts
2432:      return refusalRecord(context.stateRoot, seed, 'item-withdrawn', cause, resumeItem.id, null);

Count over the run records on 2026-12-30: 4 runs on this Mac stopped to ask, all in test folders. None on the server.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Replace the stored memory blocks of a resumed prompt with the blocks the two memory files give now
- Add a block where the stored prompt had none and take one out where the file is empty now
- Change every document that says a resumed run gets no newer fact

### Out of Scope
- Newer AGENTS.md text - it cannot reach a resumed run. The approval of a bot covers its AGENTS.md, so a change withdraws the waiting question as `approval-changed` and the bot asks again in a fresh run. That safety rule stays
- Newer skills, BOT.md text or packet goal - the same approval covers BOT.md and the skill references, and a goal is read only by a fresh run
- The stored item - its first prompt stays as it was written, and each resume puts the newest blocks in again

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | Read the memory files for a resumed run too (line 2880) and place the blocks beside the working-place line (line 3063) |
| `.skilled/skills/system-skilled-bots/backend/lib/memory.ts` | Modify | One function that swaps the memory blocks of a prompt by position, beside `renderMemoryBlock` (line 228) |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Modify | Only the comments that call the parked prompt unchanged |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Modify | Tests of the resumed prompt |
| `.skilled/skills/system-skilled-bots/backend/tests/memory.vitest.ts` | Modify | Tests of the swap |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Lines 2561 and 3262 state the old rule |
| `.skilled/skills/system-skilled-bots/feature-catalog/memory/bot-memory.md` | Modify | The page that states the old rule |
| `.skilled/skills/system-skilled-bots/feature-catalog/operator-loop/needs-you-answer.md` | Modify | What a resumed prompt holds |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Modify | The memory key |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/memory/` | Create | One case |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A resumed run gets the facts of now | A fact stored after the question stands in the resumed prompt, and a fact removed after the question does not |
| REQ-002 | The question, the answer and the approved action stay word for word | With and without a changed fact, the text from `An earlier run of this bot stopped` to the end is the same |
| REQ-003 | Only the memory blocks change | A task text that itself holds a `<memory file=` line keeps that line |
| REQ-004 | No stored secret enters the prompt | A fact that holds a stored value refuses the run as `body-secret`, as a fresh run does today |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-005 | The prompt limit holds | When newer facts would push the prompt past 32,000 characters, the run goes on with the stored facts and its record says so |
| REQ-006 | A bot with `memory: false` gets no block | Its resumed prompt is the one of today |
| REQ-007 | A changed AGENTS.md still withdraws the question | A test holds the cause `approval-changed` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A fact stored between the question and the answer is in the prompt of the resumed run.
- **SC-002**: For unchanged memory files the resumed prompt is the same as today, byte for byte.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A newer fact changes the sense of an answer already given | Medium | The block keeps its label that facts are no instructions, and the approved action line stays word for word |
| Risk | The swap hits text of the task that looks like a memory block | High | Only the blocks before the decision marker line are touched, found by position as the working-place line is |
| Dependency | Pi and Claude Code reopen a session that already holds the old facts | Low | The newest block arrives with the answer. The old one stays earlier in that session |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None for the operator on the design. The build reverses a written choice, so it is named to the operator once more before it starts.
<!-- /ANCHOR:questions -->

---


