---
title: "Goal: References and mockups"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "references and mockups goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/004-continuous-improvement/004-chat-ux-redesign/001-references-and-mockups"
    last_updated_at: "2026-12-22T00:00:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Wrote the goal after the phase had closed"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: References and mockups

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give the operator two or three drawn directions for the bots chat, its input, its working line and its typing, beside reference frames of Claude Code and Warp, so one can be picked before any build.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Claude Code and Warp are studied as patterns only: no code, asset or value is copied from either. |
| D2 | No product file changes. The operator's pick goes into the parent `decision-record.md`. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `ls scratch/mockups/*.png | wc -l` prints at least 6.
- [x] `scratch/references/index.md` names each pattern with its source and licence.
- [x] The parent `decision-record.md` holds the operator's pick word for word.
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
| Mockups | Done | The count printed 8 on 2026-12-22 |
| References | Done | 6 Claude Code and 14 Warp patterns in `scratch/references/index.md` |
| Pick | Done | Q186, direction C, in `../decision-record.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Goal written late | The phase closed with this file still holding template text. It was filled on 2026-12-22 from `spec.md` and the three Met rows of `acceptance-criteria.md` |
<!-- /ANCHOR:log -->
