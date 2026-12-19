---
title: "Goal: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "readme user value pass goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-doc/document-standards/009-readme-user-value-pass"
    last_updated_at: "2026-12-19T08:56:23Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "009-readme-user-value-pass"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** Make the listed hook, parent hub, mode and runtime READMEs tell a reader what each does for them and when to use it, with working references, no voice-rule hard blockers and a hook README template that starts the same way.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The only content added to each target README is a short user-value opening. Technical sections, headings and anchors stay unchanged so inbound links keep working. |
| D2 | Broken references are repaired at their owning README, and the target list in `scratch/targets-and-approach.md` is the frozen set. |
| D3 | Drafting uses DeepSeek V4.1 Flash at high effort through OpenCode Go in small batches, and every draft passes `structure-check.py`, `hvr_scan.py` and `validate_document.py`. |
| D4 | The hook README template overview opens with user value before naming the core file or switches. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [x] Every listed target README opens with a user-value paragraph and `validate_document.py` prints `VALID` for it
- [x] Every listed broken reference resolves from its owning README
- [x] `hvr_scan.py` prints `hard blockers: 0` and a ceiling of at least 85 for every target README, including `mcp-bladebro` and `deep-review`
- [x] `structure-check.py` prints `headings same: True` and `anchors same: True` for every modified README
- [x] The hook README template overview opens with user value before any core file or switch name
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG
<!-- FILL: Record each step with its command output. Keep this table current. GOOD: T001 Done. `ls logs/archive | wc -l` printed 3. WEAK: Progress is good. -->

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Packet authoring | In Progress | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and `goal.md` filled for review |

### Deviations and findings

| Item | Note |
|------|------|
| None | None |
<!-- /ANCHOR:log -->
