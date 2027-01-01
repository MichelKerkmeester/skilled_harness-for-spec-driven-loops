---
title: "Goal: Loop, build and landing"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog"
    last_updated_at: "2026-12-31T14:45:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Drafted the loop contract"
    next_safe_action: "Review and pin the loop contract"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-007-008"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Finish the feature catalog consolidation

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Every skill keeps its feature catalog in its references and its benchmark output in its playbook, sk-create-skill owns the catalog work, and no documented fact is lost on the way.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Round cap: at most 20 rounds. No-progress exit: the loop stops when one step failed 3 times or no step is ready, and the lead reports the open steps with their last output. |
| D2 | The catalog stands in its own subfolder `references/feature-catalog/` as `feature-catalog.md` and `<category>.md`. Small categories share a file. An app keeps its `feature-catalog/` folder. |
| D3 | Benchmark output stands in `manual-testing-playbook/z_benchmark/`. |
| D4 | `sk-create-feature-catalog` becomes part of `sk-create-skill`. The command `/create:feature-catalog` stays. |
| D5 | Mistral 5 Flash on high through Vibe builds. The lead reviews, runs generators, commits and lands. |
| D6 | No batch starts before Michel approved the ClickUp pilot. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `loop.cjs status --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog` prints `"stop":"done"`.
- [ ] `loop-state.jsonl` holds a `verify_review` row with verdict `pass` before its first work row.
- [ ] `implementation-summary.md` names each step that stayed open, or says none.
- [ ] `validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog --strict` prints `RESULT: PASSED`.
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
| Work before the loop | Done | First versions of the validator, readers, guides and converter |
| Loop | Running | 16 of 23 steps verified on 2027-01-01, `loop-state.jsonl` holds each result |

### Deviations and findings

| Item | Note |
|------|------|
| D2 amended 2027-01-01 | Michel asked for a subfolder ("it should always be placed in a subfolder /references/feature...") and answered "Approved do as recced" to the order that holds it. D2 said "with no folder of its own" before. |
<!-- /ANCHOR:log -->
