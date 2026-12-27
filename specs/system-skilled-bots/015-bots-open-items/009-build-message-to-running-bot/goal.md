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
    last_updated_at: "2026-12-27T04:52:33Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed with one waived checklist row"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-009-015"
      parent_session_id: null
    completion_pct: 100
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

- [x] The transformed Pi arguments carry `--mode rpc` once and no trailing prompt. Evidence: steer.vitest.ts:290 shows one rpc pair with no prompt in the receipt args.
- [x] A steer during a run reaches the stand-in and the final answer names the steer text. Evidence: steer.vitest.ts:306 shows the final answer equals the steer text.
- [x] An undelivered steer queues exactly one chat request with the same conversation id. Evidence: steer.vitest.ts:499 shows one chat fallback key with the same conversation.
- [x] A secret steer text is refused with no send and no fallback. Evidence: steer.vitest.ts:537 shows a refused acknowledgment with reason body-secret and no fallback.
- [x] The help loops and the owner check pass with `steer` in the verb table. Evidence: ubuntu shard 1 log line 1443 shows cli-verb-aliases passed and ubuntu shard 2 log line 893 shows command-assets passed.
- [x] The one batch run of tests passes on the merged tree. Evidence: ubuntu shard 3 log line 714 shows steer.vitest.ts passed and line 762 shows runner.vitest.ts passed.
- [x] `validate.sh specs/system-skilled-bots/015-bots-open-items/009-build-message-to-running-bot --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Build | Done | Landed on main and passed in the GitHub shards on commit dd2a3cf713b and evidence stands in `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Cases came after the code | CHK-002 asks for the stand-in cases before the first code change. The log of the build shows the first code edit at 19:21:36 on 2026-12-26 and no case before it, so the box stays open |
| Operator decision on CHK-002, 2026-12-27 | Asked "May the phase 'message to a running bot' (015/009) close with one unmet checklist row?", the operator answered "Yes, close with a waiver (Recommended)". The option said: "I record your decision at that row and do not mark it as met. The order can no longer be proven afterwards." The waiver covers this one row |
| Built beside its neighbour | Phases 008 and 009 were built at the same time in separate copies after the operator asked for more builders at once. They land in the order of the plan |
<!-- /ANCHOR:log -->
