---
title: "Goal: Phase 14: executor-bridge"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "executor bridge goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/014-executor-bridge"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 14: executor-bridge

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let a second machine take ready bot runs from the shared state service and run them with its own executors.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The bridge only calls out; it never listens. |
| D2 | Only bots marked `runOn: any` or naming the machine are queued; every other bot runs where it fired. |
| D3 | Every claim and report carries the fence token. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/bridge.vitest.ts)` prints 0 failed.
- [ ] A late report from a lost bridge is refused `lease-fenced`, pinned by a passing test.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/runner.vitest.ts)` prints 0 failed.
- [ ] The whole bots vitest suite reports 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | The integration branch at `862f81264da`, which this branch builds on, printed 142 files passed, 3445 passed, 1 skipped, 0 failed; the built branch printed 3462 passed, 0 failed |
| Build | Pending | Built in worktree `*-r022-014` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The builder records any deviation from the directive here |
<!-- /ANCHOR:log -->
