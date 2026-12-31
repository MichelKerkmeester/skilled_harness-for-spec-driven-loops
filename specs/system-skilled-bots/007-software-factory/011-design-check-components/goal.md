---
title: "Goal: Phase 11: design-check-components"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "design check components goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/011-design-check-components"
    last_updated_at: "2026-12-31T16:50:04Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Rewrote the directive with the Level 3 plan"
    next_safe_action: "Wait for the yes of the operator to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "a2d90f15-09ca-4375-8a9e-9159f5c81f81"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 11: design-check-components

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Tell for every override of a parent component whether it is allowed, justified by the design or not allowed, with proof a program has checked.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | Three results plus a question: `allowed`, `justified`, `not-allowed` and `unclear`. |
| D2 | The component check reports only. It repairs nothing and never adds a permission. |
| D3 | A question stands in the report and parks no bot. |
| D4 | Its memory is on. A fact from it is never proof for a result. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given an answer with a fifth word or none, when it is parsed, then the whole answer ends as `finding-invalid` and no report is made.
- [ ] Given an answer that cites a sentence the file does not hold, when it is checked, then the result becomes `unclear` and names the missing proof.
- [ ] Given an override on a page without a map entry, when the bot calls it `justified`, then the report shows `unclear`.
- [ ] Given a run of the kind `components` that changed one file, when its result is read, then no publish job is written and the item names `report-only-edit`.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/backend` exit 0, and `recipe-instantiate.cjs --check` prints no `FAIL`.
- [ ] Live and waiting for the operator: run the ten prepared cases and one check on the first repository, after the operator's yes to a cap.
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
| Plan | Done | This folder |
| Build | Pending | Waits for the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| Rewrite of 2026-12-31 | Q049 asked for Level 3 and Q050 for a memory of its own for each bot. Nothing is built yet |
<!-- /ANCHOR:log -->
