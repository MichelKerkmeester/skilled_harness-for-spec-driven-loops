---
title: "Goal: Phase 5: scheduling-mode"
description: "The scheduling mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "scheduling mode goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/005-scheduling-mode"
    last_updated_at: "2026-12-30T19:27:25Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-scheduling-mode"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 5: scheduling-mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The scheduling mode shows what it does and how to test it, without a paid run.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | New ids come from BOT-290 to BOT-329 and are never used again. |
| D2 | Every new scenario is free. It uses `launchctl-intercept.cjs` and the `systemd` fixtures. |
| D3 | A page says only what the code does today. A planned page that the code speaks against is dropped with its reason in the log. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `find .skilled/skills/system-skilled-bots/skilled-bot-scheduling/feature-catalog -mindepth 2 -name '*.md' | wc -l` prints at least 7, and `find .skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l` prints at least 17. A worker that drops a planned page because the code or an existing page speaks against it records the reason in `goal.md` section 4.
- [x] Each new command block ran on the server with `launchctl-intercept.cjs` and the `systemd` fixtures and printed what its page expects.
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
| Work | Done | One new section, the scenarios BOT-290 to BOT-297 and the repair of BOT-181 |
| Review | Done | `scratch/review.md` ends with 0 open P0 and P1. Its two P2 points are repaired |

### Deviations and findings

| Item | Note |
|------|------|
| Page on the jobs with a reserved id | Dropped. `launchd-installer.md` already names both ids, their labels and their refusals |
| Page on the checks before an install | Dropped. The same page owns them. The one gap, the metered key, is a new section there |
| BOT-181 | Its stand-in did not know `show-environment`, which the installer asks for since the metered key check came. The stand-in answers it now |
| Exit status 7 | The list of exit codes in the playbook lacked it. The other five indexes get it with the root work |
<!-- /ANCHOR:log -->
