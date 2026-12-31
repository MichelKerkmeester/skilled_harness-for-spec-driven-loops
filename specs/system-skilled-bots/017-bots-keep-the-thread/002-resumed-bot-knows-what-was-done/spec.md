---
title: "Feature Specification: A resumed bot knows what was already done"
description: "A bot that starts again after a question gets the last words of the run that asked, where its AI tool cannot reopen the session."
trigger_phrases:
  - "resumed bot knows what was done"
  - "phase 2 resumed bot knows what was done"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: A resumed bot knows what was already done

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
| **Phase** | 2 of 3 |
| **Predecessor** | 001-chat-searches-its-own-older-lines |
| **Successor** | 003-resumed-bot-reads-newer-memory |
| **Handoff Criteria** | Its tests pass on macOS and Linux and the folder validates |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Bots keep the thread specification.

**Scope Boundary**: The prompt of a run that goes on after an answer. The approval text in it stays word for word.

**Dependencies**:
- None on the other phases

**Deliverables**:
- The last answer of the parked run in the resumed prompt, cut and scanned
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot that asks a question stops and goes on in a new run after the answer. Pi and Claude Code reopen the old session. Codex, OpenCode and Vibe start with the first prompt and the answer only, so the bot does not know what it had already done and may do it again.

### Purpose
A bot that starts cold after an answer reads what the earlier run said it had done.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "start: '--session-id'" backend/lib/dispatch.ts
373:  'cli-pi': { start: '--session-id', resume: '--session-id', place: 'before-prompt' },
374:  'cli-claude-code': { start: '--session-id', resume: '--resume', place: 'end' },

$ rg -n 'export function (buildResumedPrompt|readRunAnswer)|PROMPT_BUDGET_CHARS =' backend/lib
needs-you.ts:1432:export function buildResumedPrompt(item: NeedsYouItem): Result<string> {
runner.ts:1632:export function readRunAnswer(stateRoot: string, record: RunRecord, env: NodeJS.ProcessEnv): string | null {
dispatch.ts:712:export const PROMPT_BUDGET_CHARS = 32_000;

Count over the run records of this Mac on 2026-12-30: 16 records, 4 of them stopped to ask. All stand in test folders.
The server holds three records and all three ended without a question.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the last answer of the parked run to a prompt that starts cold
- Cut it to its last 2,000 characters and say that it was cut
- Escape it and label it as what the earlier run said, never as an approval

### Out of Scope
- Pi and Claude Code while their session is still held - they have the whole session
- Newer memory in a resumed run - phase 003 plans it
- A summary by a model - it costs a call and can be wrong

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | After the choice between reopening and a cold start (line 3127), add the block to a cold prompt |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Modify | One function that writes the block, beside `buildResumedPrompt` (line 1432) |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Modify | Tests of the cold prompt |
| `.skilled/skills/system-skilled-bots/backend/tests/session-resume.vitest.ts` | Modify | A reopened session gets no block |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | What a resumed bot receives |
| `.skilled/skills/system-skilled-bots/feature-catalog/operator-loop/needs-you-answer.md` | Modify | The same |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/` | Create | One case |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A cold resumed run gets the last answer of its parked run | A parked Codex run whose answer says `step 1 done` resumes with those words in its prompt |
| REQ-002 | The block never counts as an approval | The approved action line is the same with and without the block, and an answer that holds `Approved action` stands inside the block, escaped |
| REQ-003 | No stored secret enters the prompt | A stored value in the old output appears as redacted and the run starts |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | A reopened session gets no block | A Pi run that reopens its session has the prompt of today |
| REQ-005 | The prompt limit holds | A first prompt close to 32,000 characters drops the block first and never the answer |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The prompt of a cold resumed run holds the last words of the parked run, at most 2,000 characters.
- **SC-002**: A missing or unreadable run folder gives the prompt of today and no failure.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The old run claims work it did not do | Medium | The label says it is what the run said and asks the bot to check before it goes on |
| Risk | Text of the old run changes what is approved | High | It stands before the question, labelled and escaped, and a test holds a forged approval |
| Dependency | `readRunAnswer` answers for a run that waits | Low | It names that end reason today |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None for the operator.
- Is the last answer enough, or does the bot need its list of steps? Decision for the first build: the last answer, as it exists and is scanned already.
<!-- /ANCHOR:questions -->

---


