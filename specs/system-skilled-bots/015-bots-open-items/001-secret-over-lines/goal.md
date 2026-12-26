---
title: "Goal: Secret over several lines"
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
    packet_pointer: "system-skilled-bots/015-bots-open-items/001-secret-over-lines"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-001-015"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Secret over several lines

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A stored value is refused in a prompt, an answer or a message no matter where its line was broken.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Joined lines are matched against stored values only, never against the prefix patterns. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/dispatch.vitest.ts tests/answer.vitest.ts tests/conversation.vitest.ts` in `.skilled/skills/system-skilled-bots/runtime` passes with a broken stored value in each. Evidence: the review reran the three files at 229 passed. The cases stand at `dispatch.vitest.ts:198` and `answer.vitest.ts:379` and `conversation.vitest.ts:493`.
- [x] The same three cases fail on the code of commit `ea4ad581efd`. Evidence: the worker report records each case failing by assertion before the fix. The review confirmed the old check holds no joined reading.
- [x] The case `no false alarm` passes with prose, a list and a diff. Evidence: the review checked the discriminating joined token case in `no false alarm` at `dispatch.vitest.ts:217`.
- [x] `npx vitest run tests/factory-outgoing-text.vitest.ts` passes with no case changed. Evidence: the review reran the file at 44 passed with the factory results unchanged.
- [x] `validate.sh specs/system-skilled-bots/015-bots-open-items/001-secret-over-lines --strict` prints `RESULT: PASSED`. Evidence: this closing pass runs the strict check on this folder and the last lines stand in the closing report.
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
| Approval of the build | Done | The operator approved the build of all open bots work on 2026-12-26 |
| Build | Built and landed with the whole suite boxes open | Evidence in `implementation-summary.md` and the second review with p0=0 and p1=0 |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
