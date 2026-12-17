---
title: "Goal: Phase 8: deep-loop-phased-folder"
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
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/008-deep-loop-phased-folder"
    last_updated_at: "2026-12-17T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "None. Every completion criterion is met"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "bb9bff4c-9638-40c4-99c7-903017da2bf5"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 8: deep-loop-phased-folder

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make `/deep:research`, `/deep:review` and `/deep:loop` place every new run in a child phase of a phase parent and scaffold the follow-up phases its conclusion calls for as siblings under that parent.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A plain packet is refused, never converted into a phase parent. |
| D2 | A folder that already holds this mode's run state resolves to `use`, so older runs still resume or extend in place. |
| D3 | Fan-out lineages skip the folder guard and the follow-up step, because they write inside their root run's folder. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/unit/phased-folder.vitest.ts`, run from `.skilled/skills/system-deep-loop/runtime`, prints `Tests  14 passed (14)` and exits 0.
- [x] `rg -c phased-folder.cjs .skilled/commands/deep/assets/deep-research.yaml .skilled/commands/deep/assets/deep-review.yaml .skilled/commands/deep/assets/deep-loop.yaml` prints a count of at least 2 for each of the three files.
- [x] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2` and exits 0.
- [x] `node .skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs resolve --mode research --candidate specs/system-speckit/spec-authoring-and-continuity/001-goal-parent-single-limit` prints `"decision":"refuse"` and exits 2.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/008-deep-loop-phased-folder --strict` prints `RESULT: PASSED`.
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
| Resolver, tests and command wiring | Done | 14 of 14 unit cases, drift `OK commands=2`, full deep-loop suite 4573 passed and 0 failed |
| Packet docs | Done | `validate.sh --strict` printed `RESULT: PASSED` for this child |

### Deviations and findings

| Item | Note |
|------|------|
| Goal written after the build | The goal records a phase that was already built, so every criterion was checked when it was written. |
<!-- /ANCHOR:log -->
