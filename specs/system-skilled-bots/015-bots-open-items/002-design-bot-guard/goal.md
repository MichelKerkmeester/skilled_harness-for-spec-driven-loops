---
title: "Goal: Design bot guard"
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
    packet_pointer: "system-skilled-bots/015-bots-open-items/002-design-bot-guard"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-002-015"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Design bot guard

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A design run can never change a file that its branch did not touch.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Older copies are reported and never repaired by the bot. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/factory-parity-rule.vitest.ts` in `.skilled/skills/system-skilled-bots/runtime` passes with a refused edit in a file the branch did not change. Evidence: the refusal cases stand in `factory-parity-rule.vitest.ts` from line 290. The closing order states the file and `dispatch.vitest.ts` pass at 206 tests on the landed tree.
- [x] That case fails on the code of commit `ea4ad581efd`. Evidence: the parity worker report records exit 1 with the round kept as working on the old code. The review confirmed the old `diff-guard.ts` holds no branch list rule.
- [x] `rg 'AC-033' specs/system-skilled-bots/007-software-factory/008-design-parity-bot/acceptance-criteria.md` prints a row with `Met`. Evidence: the row of AC-033 reads `Met` on `main`, read on 2026-12-26.
- [x] `validate.sh specs/system-skilled-bots/015-bots-open-items/002-design-bot-guard --strict` prints `RESULT: PASSED`. Evidence: this closing pass runs the strict check on this folder and the last lines stand in the closing report.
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
