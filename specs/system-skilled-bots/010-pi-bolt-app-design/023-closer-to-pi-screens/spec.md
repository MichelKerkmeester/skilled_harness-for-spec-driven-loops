---
title: "Feature Specification: Closer to Pi screens"
description: "All seventeen approved screens of the bots terminal app are built close to Pi-Bolt, in four phases."
trigger_phrases:
  - "closer to pi screens"
  - "phase 23 closer to pi screens"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens"
    last_updated_at: "2026-12-30T00:30:00Z"
    last_updated_by: "claude-code"
    recent_action: "Split the seventeen screens over four phases"
    next_safe_action: "Write the specs of the four phases"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4e07eca7-2fef-4ba0-87bb-d1c2af08826c"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---

<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->
<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Closer to Pi screens

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-skilled-bots/010-pi-bolt-app-design |
| **Predecessor** | 022-one-call-refresh |
| **Successor** | None |
| **Handoff Criteria** | All seventeen screens stand in the real app at 120 and 80 columns, a fresh reviewer finds no P0 or P1 beside the proposals and both suites pass on macOS and Linux |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The app still reads as another program than Pi-Bolt. A run row with a clock stands above the work, health and settings open as pages with their own header, several questions stand in one long list and an empty conversation shows two centred lines. The operator approved seventeen mockups that close this gap, each drawn at 120 by 40 and 80 by 24.

### Purpose
The operator reads, answers and looks things up in one transcript with one input place, as in Pi-Bolt, and every safety step of an answer stays.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level, beside `goal.md` and the operator's answers in `decision-record.md`. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The seventeen screens in `scratch/proposals/`, each at two sizes, drawn by the real app
- The shared rules in `scratch/RULES.md`: columns, one closing line for a turn, the footer and the place of a list or a question
- Tabs for several questions in one ask, which need no new runtime field because the payload already holds each question with its options
- Changing a setting on screen and keeping it for the next start
- The README, screenshots, design system, skill and related docs that show or describe these screens

### Out of Scope
- Short labels for questions, which would need a new runtime field, so the tabs say Question 1 to Question 8
- Checkboxes, notes and previews in a question
- Facts the app does not have, such as context use or a percentage done
- Any change to the checks of a permission or to the two steps of an answer
- A release, which is its own question to the operator

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-skilled-bots/app/src/` | Modify | 001, 002, 003 | Layout, components, keys and state of the screens |
| `.skilled/skills/system-skilled-bots/app/tests/` | Modify | 001, 002, 003 | Frames, golden files and key tests |
| `.skilled/skills/system-skilled-bots/app/design-system/` | Modify | 004 | Pages and pictures of the changed parts |
| `.skilled/skills/system-skilled-bots/` guides and `changelog/` | Modify | 004 | README, user guide, architecture, status skill and release entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-conversation-and-start/ | The shared look of a turn and the footer, and the screens done, command, queued, failed, group, group-open, run and start | Complete |
| 2 | 002-questions-and-permissions/ | The screens ask, ask-send, ask-many, ask-many-send, approve and approve-send, with every check of today | Complete |
| 3 | 003-lists-and-settings/ | The screens bots, health and settings as lists in the place of the input, and settings that change on screen | Complete |
| 4 | 004-picture-check-and-docs/ | The real app beside all seventeen proposals at two sizes, both suites on macOS and Linux and the docs that change along | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-conversation-and-start | 002-questions-and-permissions | The eight screens draw as proposed and the shared look stands | `001-conversation-and-start/acceptance-criteria.md` |
| 002-questions-and-permissions | 003-lists-and-settings | Every check of a permission holds and an answer still takes two steps | `002-questions-and-permissions/acceptance-criteria.md` |
| 003-lists-and-settings | 004-picture-check-and-docs | The three lists work by key and by mouse and a changed setting is kept | `003-lists-and-settings/acceptance-criteria.md` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None. The operator ordered all proposals on 2026-12-30.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
