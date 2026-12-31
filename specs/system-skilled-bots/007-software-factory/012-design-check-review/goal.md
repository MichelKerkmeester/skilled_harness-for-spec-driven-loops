---
title: "Goal: Phase 12: design-check-review"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "design check review goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/012-design-check-review"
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
# Goal: Phase 12: design-check-review

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give the operator one short report on hierarchy, clarity, consistency and the empty and error states of a branch or the live site.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The review reports only, on a branch and on the live site. |
| D2 | The first version uses no login, no click and no form. |
| D3 | At most 10 findings per report, each marked as measured or as a judgment. |
| D4 | Its memory is on, shared with the other checks of `design-check`. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given a page that loads a script from a host outside the list, when it is photographed, then the request is refused and the report names the host.
- [ ] Given a page that posts on load, when it is photographed, then the post is refused and listed.
- [ ] Given a review run that changed a file, when its result is read, then no publish job exists.
- [ ] Given a finding without a picture, when it is parsed, then the answer ends as `finding-invalid`.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/backend` exit 0, and `recipe-instantiate.cjs --check` prints no `FAIL`.
- [ ] Live and waiting for the operator: run one review of a branch and one of the live site, after the operator's yes to a cap.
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
