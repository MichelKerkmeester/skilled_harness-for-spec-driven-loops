---
title: "Goal: Enforce the Loop row round cap for list and graph loops in the deep-loop runner"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "loop round cap goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/009-loop-round-cap"
    last_updated_at: "2026-12-19T08:24:18Z"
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
# Goal: Enforce the Loop row round cap for list and graph loops in the deep-loop runner

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A list or graph loop stops as `capped` once an unverified unit has used as many attempts as the Loop row round cap allows.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A round in a list or graph loop means attempts per unit: a unit's Nth work row is its round N, and status reports the highest round any unit has used. |
| D2 | The failure cap keeps precedence, so when both caps are reached the stop stays `no_progress`. |
| D3 | A row's `round` field keeps recording the loop's status round, so no state reader changes. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The Measured Behavior packet in `spec.md` prints `"stop":"capped"` after one `record --run`, and a second `record --run` exits 1.
- [x] `node --test tests/loop.test.cjs` from `.skilled/skills/system-deep-loop/deep-loop/scripts` reports no failure beyond the one recorded baseline failure.
- [x] `rg -n 'attempts without verifying' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md .skilled/skills/system-deep-loop/deep-loop/feature-catalog` prints a line in each of the three changed docs.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/009-loop-round-cap --strict` prints `RESULT: PASSED`.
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
| spec.md | Done | `validate.sh --strict` RESULT: PASSED with scaffold warnings in the other docs |
| Baseline suite | Done | `node --test tests/*.test.cjs` printed tests 223, pass 222, fail 1 |
| Runner fix | Done | `ec42567a148`, suite tests 229, pass 228, fail 1 (baseline case) |
| Docs | Done | `a5f9e7eb637`, docs review APPROVED on the second pass |

### Deviations and findings

| Item | Note |
|------|------|
| Level | The level helper said 1. Level 2 is kept because the workflow puts 100 to 499 LOC at Level 2. |
| Baseline failure | `tests/loop.test.cjs:2041` (symlinked non-git packet) fails before this change and is out of scope. |
<!-- /ANCHOR:log -->
