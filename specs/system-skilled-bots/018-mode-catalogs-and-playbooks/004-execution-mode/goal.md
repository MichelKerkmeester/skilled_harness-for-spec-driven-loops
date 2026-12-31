---
title: "Goal: Phase 4: execution-mode"
description: "The execution mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "execution mode goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/004-execution-mode"
    last_updated_at: "2026-12-30T19:27:24Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-execution-mode"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: execution-mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The execution mode shows what it does and how to test it, without a paid run.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | New ids come from BOT-350 to BOT-399 and are never used again. |
| D2 | Every new scenario is free. It uses `stub-executor`. |
| D3 | A page says only what the code does today. A planned page that the code speaks against is dropped with its reason in the log. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `find .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog -mindepth 2 -name '*.md' | wc -l` prints at least 24, and `find .skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l` prints at least 83. A worker that drops a planned page because the code or an existing page speaks against it records the reason in `goal.md` section 4.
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
| Work | Done | The page on the guards of a run, a section on taking back and holding an answer, and the scenarios BOT-350 to BOT-359 |
| Review | Done | `scratch/review.md` ends with P0 0, P1 1, P2 5. The lead repaired all six |

### Deviations and findings

| Item | Note |
|------|------|
| Page on taking back and holding an answer | Not a page of its own. `needs-you-answer.md` owns the answers and got a section |
| Page on standing grants | Dropped. The same page already covers them, with the kinds that always ask |
| Scenario on `--as` | Dropped. BOT-042 of the status mode proves it |
| Scenario on a skill proposal | Dropped. BOT-032 proves it |
| P1 of the review | BOT-115 still asked for a search under a second after its proof changed to a receipt count. A right run would have failed by its own rule |
| Older pages | Every older page of the mode that the lane could run was run. Nine were stale or raced a clock and are repaired |
| Read of the lead | BOT-352 took a time with a flag only GNU `date` knows, BOT-351 expected the exit status of a Linux `ls`, the frontmatter of the new page was no valid YAML, and the exit list lacked status 7 |
| Fault in the code | The hidden secret prompt refused on Linux before the first key. Repaired on its own in ed2101d07bf |
<!-- /ANCHOR:log -->
