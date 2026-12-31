---
title: "Goal: A resumed bot knows what was already done"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "resumed bot knows what was done goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/017-bots-keep-the-thread/002-resumed-bot-knows-what-was-done"
    last_updated_at: "2026-12-30T07:40:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "c5c1c243-cff1-416b-b3ac-485dde27d3d6"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: A resumed bot knows what was already done

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A bot that starts cold after an answer reads the last words of the run that asked.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only a cold start gets the block. A reopened session of Pi or Claude Code gets the prompt of today. |
| D2 | The block holds at most the last 2,000 characters and says when it was cut. |
| D3 | The text comes from `readRunAnswer`, which already hides stored secrets. No summary is written. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/resume.vitest.ts tests/session-resume.vitest.ts` in `.skilled/skills/system-skilled-bots/backend` exits 0 on macOS and on Linux.
- [x] A test parks a Codex run whose answer says `step 1 done` and finds those words in the prompt of the resumed run.
- [x] A test puts `Approved action` into the old answer and finds it only inside the escaped block, with the real approved action line unchanged.
- [x] A test with a missing run folder gets the prompt of today and no failure.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/017-bots-keep-the-thread/002-resumed-bot-knows-what-was-done --strict` prints `RESULT: PASSED`.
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
| Spec, plan and tasks | Done | Validated on 2026-12-30 |
| Build | On main as `2287c6dd23d` | GitHub run 52876130030 passed every backend suite on macOS and Linux |
| Manual page | Done | BOT-361 ran on the server and the block stood before the question |

### Deviations and findings

| Item | Note |
|------|------|
| Page path | The spec named the catalog page of the answers in the wrong folder. Corrected to `feature-catalog/operator-loop/` |
| Missing run folder | A first test ran a whole resume without the folder and passed on 2026-12-30. To save a slow test it became a direct call of `readRunAnswer`, which returns nothing for a missing folder. The runner then adds no block |
<!-- /ANCHOR:log -->
