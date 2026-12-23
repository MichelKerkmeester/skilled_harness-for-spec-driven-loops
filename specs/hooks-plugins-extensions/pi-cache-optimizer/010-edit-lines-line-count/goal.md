---
title: "Goal: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "edit lines line count goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/pi-cache-optimizer/010-edit-lines-line-count"
    last_updated_at: "2026-12-23T06:46:29Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "172bcf86-1980-42fe-bc8a-5cf330f50e25"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Stop avoidable `edit_lines` refusals in Pi, check the edits it makes and let the behavior benchmark run on Pi 1.11.0.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The read states the line count. The refusal itself stays as strict as it is |
| D2 | `line_count` stays optional in the schema, so the tool can return its own corrective error |
| D3 | pi-modulator is not installed and its reminder trial is not run |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npm test` and `tsc --noEmit` in `.pi/extensions/pi-cache-optimizer` both exit 0
- [x] `node --test .skilled/hooks/post-edit-quality/tests/*.test.cjs` reports 0 failures, with the Pi suite included
- [x] `behavior-bench-run.test.cjs` prints `all assertions passed` with Pi 1.11.0 as the pinned version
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
| Baselines | Done | Extension 120 of 120, hook suite 9 of 9, `tsc` exit 0 |
| Fixes and closeout | Done | Commit 73259eecec9, 136 and 14 tests pass, benchmark passes, fourth review APPROVED |

### Deviations and findings

| Item | Note |
|------|------|
| Level 2 instead of Level 1 | `recommend-level.sh` printed Level 1. The complete workflow puts 100 to 499 lines at Level 2 |
| Planning without explorer agents | The operator's standing rule is no native agents unless asked, so the exploration ran inline |
<!-- /ANCHOR:log -->
