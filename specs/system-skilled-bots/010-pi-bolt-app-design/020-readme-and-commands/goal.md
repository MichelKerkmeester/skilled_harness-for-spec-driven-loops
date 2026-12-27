---
title: "Goal: Phase 20: readme-and-commands"
description: "The durable directive of phase 20 and the criteria that decide when it is done."
trigger_phrases:
  - "readme and commands goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/020-readme-and-commands"
    last_updated_at: "2026-12-27T18:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Planned the phase"
    next_safe_action: "Start with T001"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "49c669f9-9746-49e6-8bb3-4ed7a704b666"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 20: readme-and-commands

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show a new reader what Skilled Bots does, how it looks and how to start, and bring its four commands in line with the rules for commands.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The README is `.skilled/skills/system-skilled-bots/README.md`, in the style of the README at the repository root. |
| D2 | Features and pictures come first, details stand in the guides. |
| D3 | The commands keep their names, arguments and answers. |
| D4 | Workers are `opencode-go/muse-ember-1.1` through OpenCode, `#max` for the code and `#high` for documents. Each works in a copy, a second run reviews, the lead lands it on local `main`. A push needs its own yes. |
| D5 | README files, screenshots, the design system folder, the skill and related documents move in the same change. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-skilled-bots/README.md` exits 0.
- [x] The same check exits 0 on each file of `.skilled/commands/bots/*.md`.
- [x] `scratch/readme-facts.md` names a new place for each fact that left the README.
- [x] `validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/020-readme-and-commands --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|'` on its `acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Asked for | Done | Operator, 2026-12-27: "root readme is currently badly written and should highlight features and screenshots better, prefer shorter paragraphs smart usage of bulets etc more like skilled repo root readme" |
| Commands asked for | Done | Operator, 2026-12-27: "Also commands need to slign with sk create command" |

### Deviations and findings

| Item | Note |
|---|---|
| Closed | Every criterion is met on 2026-12-27 |
| Reading taken | "Root readme" is the README of the bots skill, since the same sentence names the one of the repository as the example |
<!-- /ANCHOR:log -->
