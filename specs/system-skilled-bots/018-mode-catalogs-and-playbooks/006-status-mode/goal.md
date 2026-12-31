---
title: "Goal: Phase 6: status-mode"
description: "The status mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "status mode goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/006-status-mode"
    last_updated_at: "2026-12-30T19:27:26Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-status-mode"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 6: status-mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The status mode shows what it does and how to test it, without a paid run.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | New ids come from BOT-330 to BOT-349 and are never used again. |
| D2 | Every new scenario is free. It uses `stub-executor`. |
| D3 | A page says only what the code does today. A planned page that the code speaks against is dropped with its reason in the log. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `find .skilled/skills/system-skilled-bots/skilled-bot-status/feature-catalog -mindepth 2 -name '*.md' | wc -l` prints at least 6, and `find .skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l` prints at least 19. A worker that drops a planned page because the code or an existing page speaks against it records the reason in `goal.md` section 4.
- [x] Each new command block ran on the server with `stub-executor` and printed what its page expects.
- [x] Each claim of a new page agrees with the code, checked by a second fresh run and by the lead.
- [x] `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0.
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
| Plan | Done | `spec.md`, `plan.md` and `tasks.md` are written |
| Work | Done | One feature page, the scenarios BOT-330 to BOT-333 and the repair of BOT-041, BOT-219 and BOT-220 |
| Review | Done | `scratch/review.md` ends with P0 0, P1 2, P2 4. The lead repaired all six and ran BOT-333 again |

### Deviations and findings

| Item | Note |
|------|------|
| Page on the run history | Dropped. `status-and-inbox-report.md` has a section on it |
| `bots list` with a bad `--state` | No new scenario. BOT-219 proves it |
| `bots show` with an unknown bot | No new scenario. BOT-220 proves it |
| `bots show --follow` | BOT-220 proves that it ends with its run. BOT-332 proves the refusal inside a bot run |
| `bots routines` | No new scenario. BOT-035 of the scheduling mode proves it |
| First P1 of the review | The page said the joined read writes nothing. The `status` and `activity` parts build the index when it is missing |
| Second P1 of the review | `chat` without a bot has its own message |
| BOT-333 | It compared with `md5sum`, which a Mac can lack, and then two empty lists would have passed. It uses `cksum` and an empty list fails |
| `references/status-and-inbox.md` | It said a refusal prints nothing on stdout. With `--json` it prints one JSON object there. Repaired outside the two packages, as the page belongs to this mode |
<!-- /ANCHOR:log -->
