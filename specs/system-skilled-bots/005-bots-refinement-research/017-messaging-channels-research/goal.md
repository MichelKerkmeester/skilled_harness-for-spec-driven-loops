---
title: "Goal: Phase 17: deep research on messaging channels for system-skilled-bots"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "messaging channels research goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research"
    last_updated_at: "2026-12-12T15:58:48Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "deep-research-017-messaging-channels"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 17: deep research on messaging channels for system-skilled-bots

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** Give the bots runtime a ranked, evidence-backed plan for which messaging channels to support next and how they should work.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The run is research only: no bots code changes and nothing built or run from a reference repository. |
| D2 | Ten iterations on native Opus subagents at medium effort, stop policy max-iterations. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [x] `ls research/iterations/iteration-*.md | wc -l` prints 10.
- [x] `research/research.md` exists and holds a ranked recommendation list.
- [x] `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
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
| Ten-iteration run | Done | 10 iteration records; stop reason maxIterationsReached; `research/research.md` |

### Deviations and findings

| Item | Note |
|------|------|
| maxDurationMinutes 240 instead of the template 120 | Ten Opus iterations can exceed two hours, and the brief requires exactly ten iterations |
<!-- /ANCHOR:log -->
