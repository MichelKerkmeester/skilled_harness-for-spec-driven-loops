---
title: "Goal: Make the bots screen look like the four approved Astra mockups"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "astra mockup fidelity goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/016-astra-mockup-fidelity"
    last_updated_at: "2026-12-20T07:31:08Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Make the bots screen look like the four approved Astra mockups

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** A reader who sets the bots screen beside the four approved mockups sees the same surfaces, bands, inks and density in the Claude palette, at the mockup size and in the published captures.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | "Astra layout, Claude palette": canvas, panel and composer stay `#1F1F1F`; no separate panel, header or footer surfaces are added. |
| D2 | Astra 6.3 through cli-codex at medium effort builds each change, one brief per change, and the orchestrator runs the full crate gate after each. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [ ] `bash $G` prints `failed 0` with at least 1241 passed and exits 0.
- [ ] `014/scratch/verify/retake.sh` prints `0 older than the last crate commit`.
- [ ] A published pairs page shows each approved mockup beside the real screen at the mockup size.
- [ ] `validate.sh <016> --strict` prints `RESULT: PASSED`.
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
| T001-T003 | Done | Baseline 1241/0; card 64 columns on `#211e1d` (`b733a5f561a`) |
| T004 | Done | Run detail band, delivery ink, rule ink (`88900ae8f85`), gate 1243/0 |
| T005-T014 | Pending | - |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | - |
<!-- /ANCHOR:log -->
