---
title: "Goal: Phase 5: listener-health-and-retention"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "listener health and retention goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/005-listener-health-and-retention"
    last_updated_at: "2026-12-13T02:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and logged the evidence"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-005"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 5: listener-health-and-retention

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make status tell the truth about listeners and stop job logs and chat transcripts from growing without bound.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Health lives beside the lease; status derives up, degraded, credential-rejected or down from both. |
| D2 | Listener jobs restart only on a nonzero exit. |
| D3 | Retention runs in the existing status retention pass, not a new job. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run --no-coverage tests/status.vitest.ts -t listener` prints 0 failed with degraded and credential-rejected cases.
- [ ] `npx vitest run --no-coverage tests/status-index.vitest.ts` prints 0 failed with an over-cap agent log trimmed and an old conversation pruned.
- [ ] `npx vitest run --no-coverage tests/installer.vitest.ts tests/systemd-backend.vitest.ts` prints 0 failed with listeners restarted on failure only.
- [ ] `npx vitest run --no-coverage` in the bots runtime and `cargo test --locked` in bots-tui report 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991` |
| Baseline | Done | Detached copy of `bf660fbff54`: 16 targeted vitest files 587 passed, 0 failed; `cargo test --locked --no-fail-fast` 1309 passed, 0 failed, 1 ignored |
| Phase built | Done | 16 targeted vitest files 603 passed, 0 failed; typecheck exit 0; cargo 1310 passed, 0 failed; fmt and clippy exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole vitest suite | Not run in the builder worktree by the build brief's rule; the coordinator's merge run is the whole-suite gate |
| Retention trigger | Runs on the status rebuild's pass, since a plain read applies no retention by design |
| Health path | In `channel.ts` beside the lease path rather than `state-root.ts` |
<!-- /ANCHOR:log -->
