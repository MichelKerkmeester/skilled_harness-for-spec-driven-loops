---
title: "Feature Specification: Bots open items"
description: "Finished bots packets left a secret check with a gap, a design rule without a program behind it, small faults in the app, 252 open boxes and two wishes without a plan. Nine phases close or decide them."
trigger_phrases:
  - "bots open items phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the phases, the goals and the build loop"
    next_safe_action: "Run the build loop in 007-loop-build-and-landing"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-015-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Bots open items

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | None |
| **Parent Packet** | system-skilled-bots |
| **Predecessor** | 014-bots-server-hosting |
| **Successor** | None |
| **Handoff Criteria** | Every phase is complete, the bots suites pass on macOS and Linux and `validate.sh --strict --recursive` prints `RESULT: PASSED` on every line |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Finished bots packets left open ends that no packet owns. One stored secret can pass the shared check, one rule of the design bot is only an instruction, the app keeps small faults, 252 open boxes hide what is really left and two wishes from the research on chats have no plan.

### Purpose
Nothing that can be done without a live run stays open in the bots packets, and the operator can decide on the rest.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A stored secret that a text shows broken over several lines.
- A program check that keeps the design bot inside the files of its branch.
- Six small faults of the terminal app.
- A verdict with proof for every open box in packets 001 to 008 without 007.
- Two plans: several questions at once, and a message to a bot that is running.

### Out of Scope
- Stage two approvals inside a batch and paid live runs and a push. Each waits for its own yes.
- Live factory runs, runs with a paid model and the release of the Linux app. They wait for the operator.
- Hosting on a server. Packet 014 does that.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `runtime/lib/dispatch.ts`, `runtime/lib/secret-matcher.ts`, `runtime/factory/outgoing-text.ts` | Modify | 001 | One join of lines for the check of stored secrets |
| `runtime/factory/` | Modify | 002 | The check on files a branch did not change |
| `runtime/bots-tui/` | Modify | 003 | Six small faults and a test for each |
| `tasks.md` of packets 001 to 008 | Modify | 004 | Proven boxes only |
| `plan-questions.md`, `plan-steering.md` | Create | 005, 006 | The two plans, in their phase folders |

Paths that start with `runtime/` are under `.skilled/skills/system-skilled-bots/`.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-secret-over-lines/ | A stored secret broken over lines is found | In Progress |
| 2 | 002-design-bot-guard/ | The design bot cannot edit a file its branch did not change | In Progress |
| 3 | 003-small-app-findings/ | Six small faults of the app, each with a test | In Progress |
| 4 | 004-old-open-boxes/ | A verdict for each of 252 open boxes | Complete |
| 5 | 005-plan-many-questions/ | The plan for several questions at once | Complete |
| 6 | 006-plan-message-to-running-bot/ | The plan for a message to a running bot | Complete |
| 7 | 007-loop-build-and-landing/ | The loop that builds, reviews and lands phases 001 to 006 | In Progress |
| 8 | 008-build-many-questions/ | Several questions in one run from the plan of 005 | In Progress |
| 9 | 009-build-message-to-running-bot/ | A message to a running Pi bot from the plan of 006 | In Progress |

### Phase Transition Rules

- Phases 001 to 006 share no file and run at the same time. Phase 007 holds their loop
- Each phase MUST pass `validate.sh` before it closes
- The operator approved the build of all open bots work on 2026-12-26
- The whole suites run once, in the loop of packet 014, after the landings of both packets
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-secret-over-lines | 002-design-bot-guard | None. The two do not touch | Both landings pass |
| 002-design-bot-guard | 003-small-app-findings | None. The two do not touch | Both landings pass |
| 003-small-app-findings | 004-old-open-boxes | None. The two do not touch | Both landings pass |
| 004-old-open-boxes | 005-plan-many-questions | None. The two do not touch | Both landings pass |
| 005-plan-many-questions | 006-plan-message-to-running-bot | None. The two do not touch | Both landings pass |
| 006-plan-message-to-running-bot | 007-loop-build-and-landing | All six landings are verified | `loop.cjs status` prints `"stop":"done"` |
| 007-loop-build-and-landing | 008-build-many-questions | The current bots work has landed and the batch shape of the plan of 005 is frozen | Both landings pass |
| 008-build-many-questions | 009-build-message-to-running-bot | The several questions build has landed on local main | Its landing passes |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

None. The operator chose to build both plans on 2026-12-26, several questions first and messages to a running bot after it. The choices stand in the two plan files. Each build gets a phase of its own once the landings of this packet are done.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Hosting**: See `../014-bots-server-hosting/spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
