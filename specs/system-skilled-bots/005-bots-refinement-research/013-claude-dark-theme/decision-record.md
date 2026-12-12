---
title: "Decision Record: Claude Code dark theme for the bots terminal screen"
description: "The operator decisions behind the phase-1 Orca look on the dark page, carried by tasks T029 to T033."
trigger_phrases:
  - "claude dark theme operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/013-claude-dark-theme"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the phase-1 Orca look decisions"
    next_safe_action: "Operator merges the 679 branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Claude Code dark theme for the bots terminal screen

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

The decisions of the first pass and the reopened scope are recorded in `implementation-summary.md`'s Key Decisions. Its "change the dark page only" row, which kept the light theme's boxed look, was amended on 2026-12-12: decision D009 in `specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/decision-record.md` removes the light theme. The rows below are the operator's choices for the phase-1 Orca look, built as `7b5485c2759`. The citation relink that followed as `f7e7277393a` was a path fix, not an operator decision, and is carried by T035.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | No purple anywhere on the dark page. | Not stated. | The reopened scope's periwinkle needs-you and selection | T029 |
| Q002 | What needs you takes one orange, `#d77757`, for its glyph and its words, with no light orange. | Not stated. | The reopened scope's periwinkle needs-you | T030 |
| Q003 | The picked row is a soft `#2a2726` band plus a bold name, with no `❯` and no `▏`. | Not stated; it is option A of the selection drawing. | The periwinkle `❯` selection | T031 |
| Q004 | The active tab is a filled `#403e3d` pill with an orange count badge. | Not stated. | Accent text for the active tab | T032 |
| Q005 | Two columns: from 100 columns the bots column on the left, the list above the detail on the right; never a third column. | Not stated. | None | T033 |
<!-- /ANCHOR:operator-decisions -->
