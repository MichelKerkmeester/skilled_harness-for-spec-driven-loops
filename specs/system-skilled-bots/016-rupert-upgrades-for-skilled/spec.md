---
title: "Feature Specification: Rupert upgrades for Skilled Bots"
description: "What Skilled Bots takes from the open source agent swarm Rupert: the research and four builds that wait for a pick."
trigger_phrases:
  - "rupert upgrades for skilled phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled"
    last_updated_at: "2026-12-30T07:05:00Z"
    last_updated_by: "lead"
    recent_action: "Finished the research and drafted four builds"
    next_safe_action: "Review the ranking and pick a phase"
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
| **Status** | Draft |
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
Skilled Bots answers, runs on a schedule and works from a queue. It does not yet watch something and stay quiet, follow up on promises or show itself to a new user without a login. Rupert, an open source agent swarm, does several of these.

### Purpose
Skilled Bots takes the ideas of Rupert that fit, each as the smallest build that works here.

> **Phase-parent note:** This spec.md is the only authored document at the parent level. Plans, tasks and decisions live in the phase folders listed below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The research of Rupert and its ranking
- Four builds, each only after a yes of the operator

### Out of Scope
- The server parts of Rupert, which need a database service or an open port
- Any change to approvals, sandboxes or hidden secrets
- A new skill mode, as none of the ideas needs one

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `001-research-rupert-upgrades-for-skilled/research/research.md` | Create | 1 | The synthesis with ten ranked ideas |
| `001-research-rupert-upgrades-for-skilled/research/lineages/` | Create | 1 | The rounds of the two workers |
| `.skilled/skills/system-skilled-bots/backend/lib/watch-rule.ts` | Create | 2 | State of one rule: armed, lasting, fired and cooling. Without it every operator writes this alone |
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Modify | 2 | Quiet window and repeat window |
| `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts` | Modify | 2 | Row for old secrets |
| `.skilled/skills/system-skilled-bots/assets/recipes/` | Modify | 2 | The watch recipe |
| `.skilled/skills/system-skilled-bots/assets/recipes/` | Modify | 3 | Three recipes |
| `.skilled/skills/system-skilled-bots/backend/lib/claims.ts` | Create | 3 | The claims file. No record holds a due date and an outcome today |
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposal.ts` | Create | 3 | A proposed ticket and its yes, in the shape of `skill-proposal.ts` |
| `.skilled/skills/system-skilled-bots/scripts/` | Modify | 4 | The demo script |
| `.skilled/skills/system-skilled-bots/assets/recipes/` | Modify | 4 | Two demo recipes with their files |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | 4 | The demo as the first step |
| `.skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts` | Modify | 5 | Catch-up with limits |
| `.skilled/skills/system-skilled-bots/backend/lib/host-deploy.ts` | Modify | 5 | Timer that restores |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Modify | 5 | Priority of a request |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-research-rupert-upgrades-for-skilled/ | Fifteen research rounds over the open source agent swarm Rupert, ending in ten ranked ideas for Skilled Bots | Complete |
| 2 | 002-watches-and-calm-notices/ | Bots that watch a number and speak up only when it lasts, with quiet hours, no repeats and a notice for old secrets | Draft |
| 3 | 003-ready-made-bots/ | Ready-made bots for forgotten promises, findings that can be proven wrong and tickets proposed from meeting notes | Draft |
| 4 | 004-one-command-demo/ | One command that starts bots on invented data and sends nothing out | Draft |
| 5 | 005-host-and-queue-upkeep/ | Catch up after a long ClickUp outage, a server update that goes back by itself and the most important work first | Draft |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-research-rupert-upgrades-for-skilled | 002-watches-and-calm-notices | The operator picks the next phase | The pick is written in the spec of that phase |
| 002-watches-and-calm-notices | 003-ready-made-bots | None, the builds do not depend on each other | Each phase validates alone |
| 003-ready-made-bots | 004-one-command-demo | None, the builds do not depend on each other | Each phase validates alone |
| 004-one-command-demo | 005-host-and-queue-upkeep | None, the builds do not depend on each other | Each phase validates alone |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Which of the phases 002 to 005 are built, and in which order? The research advises that order.
- May bots ask each other? The lead advises to wait until two real bots need it.
- May the demo use a pretend model? The lead advises yes, for the demo only.
- Should there be chats that are not kept? They help with client data and cost the record.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
