---
title: "Goal: Build a message to a running bot"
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
    packet_pointer: "system-skilled-bots/015-bots-open-items/009-build-message-to-running-bot"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-009-015"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Build a message to a running bot

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A running Pi bot reads an operator message before its next model call and a late message lands in its next run.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Pi first on the host dispatch path. The gate stays narrow at read-only runs with live steps. |
| D2 | Steer is the default mode and `--follow-up` waits until the current work stops. |
| D3 | The surface is the `bots steer` verb first. The terminal wiring stays a second step. |
| D4 | An undelivered steer falls back to a queued chat request and at most 20 lines pend per run. |
| D5 | Tests run once at the end by the operator word of 2026-12-26 with a stand-in program only. |
| D6 | No push and no paid live run and no live spike in this phase. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The transformed Pi arguments carry `--mode rpc` once and no trailing prompt.
- [ ] A steer during a run reaches the stand-in and the final answer names the steer text.
- [ ] An undelivered steer queues exactly one chat request with the same conversation id.
- [ ] A secret steer text is refused with no send and no fallback.
- [ ] The help loops and the owner check pass with `steer` in the verb table.
- [ ] The one batch run of tests passes on the merged tree.
- [ ] `validate.sh specs/system-skilled-bots/015-bots-open-items/009-build-message-to-running-bot --strict` prints `RESULT: PASSED`.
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
| Approval of the build | Done | The operator approved the build on 2026-12-26 with "Build both (Recommended)" |
| Operator choices | Decided | All seven recommendations accepted in `../006-plan-message-to-running-bot/plan-steering.md` |
| Build | Merged, not tested | The parts were built in copies side by side and merged in one integration copy, where the type check of TypeScript and Rust exits 0. No test ran and nothing stands on `main` |

### Deviations and findings

| Item | Note |
|------|------|
| Built beside its neighbour | Phases 008 and 009 were built at the same time in separate copies after the operator asked for more builders at once. They land in the order of the plan |
<!-- /ANCHOR:log -->
