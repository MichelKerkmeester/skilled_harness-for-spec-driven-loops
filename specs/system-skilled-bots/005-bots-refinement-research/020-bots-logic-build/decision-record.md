---
title: "Decision Record: Bots logic, reliability, security and Skilled integration build"
description: "The operator's binding answers this build honors, and the planning decisions that shaped its fourteen phases and its loop graph, recorded on 2026-12-12."
trigger_phrases:
  - "bots logic build decisions"
  - "bots logic build operator answers"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the binding operator answers and the planning decisions"
    next_safe_action: "Run the loop: build 001, 002 and 003 in their own worktrees"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Bots logic, reliability, security and Skilled integration build

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

D001 to D007 are the operator's answers, given before planning and passed to this packet in the coordinator's planning brief. They bind every phase.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| D001 | The hosting target is one always-on Linux VM. | One machine keeps listeners, the drain and schedules in one place. | None | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/004-runner-signal-handler/spec.md, specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/005-listener-health-and-retention/spec.md |
| D002 | "Claude duet" means the hosted model is Claude Code cloud sessions plus scheduled tasks. | It names what runs beside the VM; no phase here changes the hosted model. | None | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/spec.md |
| D003 | GPT models run only on the GPT provider, never on DevPass. | The operator's provider rule. | None | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets/spec.md |
| D004 | No bypass or skip-permission mode for any executor, the builders and any probe included. | Safety: a probe or a build never widens its own permissions. | None | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets/spec.md, specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes/spec.md |
| D005 | Never photograph a real screen; pictures are headless frames. | Pictures must be reproducible and hold no private data. | None | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/014-screen-grants-and-runs/spec.md |
| D006 | The bots terminal screen is dark only; there is no light theme. | The operator removed the light theme. | None | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/014-screen-grants-and-runs/spec.md, specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/005-listener-health-and-retention/spec.md |
| D007 | Old CLI verbs keep their own output plus a one-line notice. | Scripts and habits that read the old output keep working. | None | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/010-cli-contracts-and-status-reads/spec.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:planning-decisions -->
## Planning Decisions

These are the planner's choices, not the operator's. Each one names what would change it.

| ID | Decided | Why | Would change if |
|----|---------|-----|-----------------|
| P001 | Fourteen phases: wave 1 in three, wave 2 in three, wave 3 in four and wave 4 in four. The brief suggested splitting a wave into two children; this goes further. | Each wave mixes unrelated areas (runner core, channel listeners, the definition checker, the advisor, the CLI, the screen), and wave 4's ten items each need a design note, so two children per wave would each run well past a day. | The operator prefers fewer, larger phases; then 001 to 003, 004 to 006 and 007 to 010 can merge pairwise without changing any task. |
| P002 | Each build waits on every merge of the previous wave, plus the research's explicit dependencies. | It keeps the synthesis's wave order, and it lets each worktree branch from a base that already holds the code it extends (the routing table, the terminal credential state, the refusals). | The research's order is revised. |
| P003 | A `gate-019-screen` item gates 014's build on the one-screen redesign's screen phases being Complete. | 014 adds to a layout 019 is still changing; building first would mean building twice. | 019 is abandoned or its screen phases are dropped. |
| P004 | Level 1 phases still carry `acceptance-criteria.md`. | The loop's evidence bar is each phase's acceptance criteria; the validator gates them only from Level 2, so the build verify also checks for an Unmet row. | The level helper is rerun with larger estimates and a phase becomes Level 2. |
| P005 | Builds link the checkout's gitignored `node_modules` folders into their worktree instead of installing packages. | No phase adds a dependency, and linking avoids an install that would need its own approval. | A phase finds it must add a dependency; then it stops and asks. |
| P006 | Executors: `opus-high` for phases holding a medium-risk item (004, 006, 010, 011, 012, 013), `opus-medium` for the rest. | The brief's rule: opus-high for M-L or L effort or medium or high risk. No item is rated M-L or L. | A phase's risk is re-rated. |
<!-- /ANCHOR:planning-decisions -->
