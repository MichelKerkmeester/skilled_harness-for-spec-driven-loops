---
title: "Implementation Summary"
description: "A board can tell per topic how it worked before, what changed and how it works now."
trigger_phrases:
  - "before and after page implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/017-before-and-after-page"
    last_updated_at: "2027-01-01T10:00:00Z"
    last_updated_by: "generate-context"
    recent_action: "Before and after page built and checked"
    next_safe_action: "None in this phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-017-before-and-after-page"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 017-before-and-after-page |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The view Overview ends with a part "Before and after". Each topic shows how it worked, what changed and how it works now, with its related specs as buttons. `note --change` in `scripts/board.cjs` writes a topic and `assets/system/organisms/changes/changes.js` draws it.

On a phone every view ends 16 px above the bottom bar, whatever the height of the home bar. A group title in List may take three lines, with its icon and count on the first.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/organisms/changes/` | Created | The part |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/` | Modified | Decisions, List, Overview and the phone layout |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/` | Modified | The command, the stored list and the scan |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modified | The writing rules, the command and the catalog |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The lead did it in one session without workers.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The story stands on Overview | The operator chose it over a page of its own and over Decisions |
| The bar stands in the page and sticks to its end | A fixed bar needs a guessed space, and the home bar of a phone broke that guess |
| A topic keeps its place when it is written again | The page tells a story, so its order matters |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `board.test.cjs`, `guard.test.cjs`, `records.test.cjs` | PASS, 138 of 138 |
| `build-previews.cjs --check` | PASS, `previews: current` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No command takes a topic off.** Writing the same title again replaces it. To drop one, remove it from `board-notes.json`.
<!-- /ANCHOR:limitations -->

---


