---
title: "Goal: Research what system-skilled-bots can take from the Omega agent framework"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "omega research goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/023-omega-research"
    last_updated_at: "2026-12-13T07:12:03Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Research what system-skilled-bots can take from the Omega agent framework

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
**Objective:** Give the bots skill a cited, ranked list of what to take from Omega for each mode and its runtime, and what to leave.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One `/deep:research` loop of exactly ten iterations, native executor, Opus at medium effort, stop policy max-iterations. |
| D2 | Omega and the earlier study are read-only data; nothing is installed, built or run from them. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
- [x] `ls research/iterations/iteration-*.md | wc -l` prints 10.
- [x] `research/research.md` exists with ranked recommendations per bots mode and a do-not-take list.
- [x] `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG
Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Research run | Done | 10 iterations, stop reason maxIterationsReached, `research/research.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Iterations 1 and 10 focus | The orchestrator wrote the focus: iteration 1 had no reducer focus yet, iteration 10 had "all tracked questions are resolved". |
| Q1 tick | Iteration 1 recorded its answer without the `Q1:` prefix, so the box closed only at iteration 9. |
<!-- /ANCHOR:log -->
