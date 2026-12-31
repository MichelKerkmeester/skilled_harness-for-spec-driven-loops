---
title: "Feature Specification: Rupert upgrades for Skilled Bots"
description: "Twelve features Skilled Bots takes from the open source agent swarm Rupert, one phase each, after the research of phase 001."
trigger_phrases:
  - "rupert upgrades for skilled phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled"
    last_updated_at: "2026-12-30T07:05:00Z"
    last_updated_by: "lead"
    recent_action: "Split the picked features into one phase each"
    next_safe_action: "Start phase 003 once the app phases are on main"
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
# Feature Specification: Rupert upgrades for Skilled Bots

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Packet** | system-skilled-bots |
| **Predecessor** | 015-bots-open-items |
| **Successor** | None |
| **Handoff Criteria** | Each picked phase meets its requirements and validates |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled Bots answers, runs on a schedule and works from a queue. It does not yet watch something and stay quiet, follow up on promises, let one bot ask another or show itself to a new user. Rupert, an open source agent swarm, does several of these.

### Purpose
Skilled Bots gets the twelve features the operator picked on 2026-12-30, each as the smallest build that works here.

> **Phase-parent note:** This spec.md is the only authored document at the parent level. Plans, tasks and decisions live in the phase folders listed below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The research of Rupert and its ranking
- Twelve features, one phase each: all ten ranked ideas, bots that ask each other and chats that are not kept

### Choices of the operator
- Meeting notes come from any text file in a folder the operator names. No transcriber is required.
- The demo uses the AI login of the user. A pretend model was offered and not picked.
- Bots may ask each other, only where a fixed list allows it.
- The twelve features are built after the app phases 001 to 004 of `010-pi-bolt-app-design/023-closer-to-pi-screens` are on `main`. On 2026-12-30 the operator answered "Yes, after the app", which replaces the "Not yet" of that morning.
- Chats that are not kept sit behind a feature flag and are switched for each single chat of a bot.
- Each feature is the smallest and most efficient build that works, with few fast tests. On 2026-12-30 the operator said "Prevent over engineering, and slow test bloat along the way" and "We want efficient architectures and setups". This holds in every session and after every hand-over.

### Out of Scope
- The server parts of Rupert, which need a database service or an open port
- Any change that weakens approvals, sandboxes or hidden secrets
- A new skill mode, as none of the features needs one

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-skilled-bots/` | Modify | 002 to 013 | Each phase lists its own files in section 3 of its `spec.md` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-research-rupert-upgrades-for-skilled/ | Fifteen research rounds over Rupert, ending in ten ranked ideas | Complete |
| 2 | 002-watches/ | A bot looks at a number and tells the operator once when something stays wrong | Complete |
| 3 | 003-quiet-hours/ | No notices at night and no repeats, while questions, approvals and failed runs always pass | Complete |
| 4 | 004-old-secrets-notice/ | Names a stored secret that is older than a limit and never its value | Complete |
| 5 | 005-forgotten-promises/ | A ready-made bot that finds what was promised in writing and not done | Complete |
| 6 | 006-checkable-findings/ | A research bot writes down what would prove it wrong and comes back on that date | Draft |
| 7 | 007-tickets-from-meeting-notes/ | A ready-made bot that proposes ClickUp tickets from any text notes, each with its own yes | Complete |
| 8 | 008-one-command-demo/ | One command that shows bots working on invented data and sends nothing out | Draft |
| 9 | 009-clickup-catch-up/ | The ClickUp poll goes on by itself after a very large backlog | Complete |
| 10 | 010-self-undoing-update/ | A server update goes back to the old version when the new one is not healthy | Complete |
| 11 | 011-important-work-first/ | A bot with little budget left spends it on the most important requests | Complete |
| 12 | 012-bots-ask-each-other/ | A bot asks another bot one question when a fixed list allows it | Draft |
| 13 | 013-chats-not-kept/ | A switch for each chat that keeps no text of it, behind a feature flag | Draft |

### Build order

1. Calm first: 003, then 002 and 004.
2. Ready-made bots: 005, 007 and 006.
3. Repairs and upkeep: 009, 010 and 011.
4. The two with the largest reach into safety and records: 013, then 012.
5. The demo last, so it can show the new bots: 008.

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-research-rupert-upgrades-for-skilled | 002-watches | The operator picked the features | The choices in section 3 |
| 002-watches | 003-quiet-hours | 003 is built before 002 sends a notice, as both share delivery | The tests of 003 pass first |
| 003-quiet-hours | 004-old-secrets-notice | None, the builds do not depend on each other | Each phase validates alone |
| 004-old-secrets-notice | 005-forgotten-promises | None, the builds do not depend on each other | Each phase validates alone |
| 005-forgotten-promises | 006-checkable-findings | None, the builds do not depend on each other | Each phase validates alone |
| 006-checkable-findings | 007-tickets-from-meeting-notes | None, the builds do not depend on each other | Each phase validates alone |
| 007-tickets-from-meeting-notes | 008-one-command-demo | None, the builds do not depend on each other | Each phase validates alone |
| 008-one-command-demo | 009-clickup-catch-up | None, the builds do not depend on each other | Each phase validates alone |
| 009-clickup-catch-up | 010-self-undoing-update | None, the builds do not depend on each other | Each phase validates alone |
| 010-self-undoing-update | 011-important-work-first | None, the builds do not depend on each other | Each phase validates alone |
| 011-important-work-first | 012-bots-ask-each-other | None, the builds do not depend on each other | Each phase validates alone |
| 012-bots-ask-each-other | 013-chats-not-kept | None, the builds do not depend on each other | Each phase validates alone |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- The recipes of phases 002, 005 and 007 are merged by packet 007 of this track: `watch-check` into `project-manager` in its phase 017, `forgotten-promises` and `meeting-tickets` into `follow-ups` in its phase 016. Their commands and code stay. Phase 012 touches the project manager, which starts no other bot in its first version.
- The questions of each feature stand in the last section of its `spec.md`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
