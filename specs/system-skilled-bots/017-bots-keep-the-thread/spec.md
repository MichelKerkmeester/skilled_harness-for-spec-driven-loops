---
title: "Feature Specification: Bots keep the thread"
description: "Three small plans that let a bot find older lines of its chat, know what it had done before a question and read the facts of now after the answer."
trigger_phrases:
  - "bots keep the thread phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/017-bots-keep-the-thread"
    last_updated_at: "2026-12-30T07:20:00Z"
    last_updated_by: "claude"
    recent_action: "Wrote three phase specs"
    next_safe_action: "Review the three specs with the operator"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "template-session"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Bots keep the thread

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Packet** | system-skilled-bots |
| **Predecessor** | 016-rupert-upgrades-for-skilled |
| **Successor** | None |
| **Handoff Criteria** | Each phase meets its requirements and validates |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot loses the thread in three places. In a long chat the oldest lines are left out and it cannot look them up. After a question, three of the five AI tools start again without knowing what the bot had done. And a fact the operator stores while a bot waits does not reach the run that goes on after the answer.

### Purpose
A bot finds what was said, knows what it did and reads the facts of now, without a larger prompt and without seeing the chat of another person.

> **Phase-parent note:** This spec.md is the only authored document at the parent level. Plans, tasks and decisions live in the phase folders listed below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A search limited to one conversation, named in the note of a cut chat
- The last words of a parked run in the prompt of the run that goes on after it
- The facts of now in the prompt of a run that goes on after an answer. This reverses a written choice: `feature-catalog/memory/bot-memory.md`, `USER-GUIDE.md` lines 2561 and 3262 and `skilled-bot-creation/references/bot-definition.md` say today that a resumed run gets no newer fact

### Out of Scope
- Newer AGENTS.md text in a resumed run. It cannot get there: the approval of a bot covers its AGENTS.md, so a change withdraws the waiting question and the bot asks again. That safety rule stays
- A build before the screens of `010-pi-bolt-app-design/023-closer-to-pi-screens` have landed

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-skilled-bots/` | Modify | 001, 002 and 003 | Each phase lists its own files in section 3 of its `spec.md` |
| `.skilled/bin/bots.cjs` | Modify | 001 | The search takes a conversation |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-chat-searches-its-own-older-lines/ | A bot finds older lines of its own chat | Complete |
| 2 | 002-resumed-bot-knows-what-was-done/ | A bot that starts cold after an answer knows what it had done | Complete |
| 3 | 003-resumed-bot-reads-newer-memory/ | A bot that goes on after an answer gets the facts of now | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-chat-searches-its-own-older-lines | 002-resumed-bot-knows-what-was-done | None, the builds do not depend on each other | Each phase validates alone |
| 002-resumed-bot-knows-what-was-done | 003-resumed-bot-reads-newer-memory | None, the builds do not depend on each other. One after the other, because both change the resumed prompt | Each phase validates alone |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

None for the operator now. Settled on 2026-12-30:

- The operator asked for the specs, the goals and a place in the standing work list. The build follows the app screens, in the order 001, 002 and 003.
- Phase 003 reverses a written choice, so it is named to the operator once more before its build starts.
- None of the three cases happened outside test folders so far. That is why the priority stays P2.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
