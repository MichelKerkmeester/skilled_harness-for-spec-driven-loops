---
title: "Implementation Summary"
description: "The bots terminal app has a design system folder with checked pages, pictures and lists."
trigger_phrases:
  - "design system folder implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/018-design-system-folder"
    last_updated_at: "2026-12-27T18:11:39Z"
    last_updated_by: "generate-context"
    recent_action: "Pushed the design system folder to main as 262d5fe89c6"
    next_safe_action: "Create phase 019-app-folder with its plan, then split the skill into app, backend and scripts"
    packet_purpose: "Purpose: A person who knows the design system of the Skilled Transcriber finds the same thing in the same place for the bots terminal app."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/010-pi-bolt-app-design/018-design-system-folder/scratch/compare.md"
      - "specs/system-skilled-bots/010-pi-bolt-app-design/018-design-system-folder/spec.md"
    session_dedup:
      fingerprint: "sha256:382133572bc39197e36943adfae7ba97bbae422b4af3b15c631d6b722f7367c5"
      session_id: "353b8a7f-3302-45d6-8348-a35183563077"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4f0b2e9a-3267-48c9-b62e-013fa9fedcb4"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-27T18:11:39Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 018-design-system-folder |
| **Completed** | 2026-12-27 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The bots terminal app has a design system folder with the layout of the Skilled Transcriber. It describes 35 parts, 5 token files and 13 pages of the app, each with a README, links to its code and, where it draws something, a picture. Guides, recipes, a start page and an HTML catalogue stand beside them.

Scripts write the lists and links. Checks compare the folder with the code and fail when a state, picture, link, token or README section is wrong. The app itself looks and acts as before.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/bots-tui/design-system/` | Created | The folder, its scripts and their tests |
| `runtime/bots-tui/design/` | Modified | Keeps the two frame documents and their script |
| `runtime/bots-tui/tests/` | Modified | Hold parts, pages and tokens to the code |
| `scripts/component_pictures.py` | Modified | Draws the page pictures too |
| `skilled-bot-status/references/design-system/` | Created | Folder rule, README template and five recipes |
| `.github/workflows/bots-runtime.yml` | Modified | Runs the checks |

The paths without `.github` start at `.skilled/skills/system-skilled-bots`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Muse Ember workers wrote the pages side by side in their own copies. Eight other workers then compared the pages with the code. The lead checked their repairs, looked at all 78 pictures and planted faults to prove the checks. The result is commit 9daf6b1c037 on local `main`. It is not pushed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A new folder beside `design/` | The frame tests, CI and a script read the two frame documents where they stand |
| No logo and no icon files | The app draws the word `BOTS` and text signs, so such files would show something the app does not have |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Whole app suite on macOS | 2,004 passed, 0 failed, 2 ignored, `cargo fmt --check` and clippy exit 0 |
| Whole app suite on Linux, in a container with Node.js, `lsof` and an init process | 2,004 passed, 0 failed, 2 ignored, `cargo fmt --check` and clippy exit 0 |
| `component-pages.py --check` | `issues 0`, 209 links |
| `check-readme-shape.py` | 95 documents, `issues 0` |
| Tests of the folder scripts | All five files pass |
| Planted faults | Each one was caught, one only after a repair of the check |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **CI has not run it yet.** The new step in `bots-runtime.yml` runs after the next push.
2. **Four oddities of the app stay.** The readers found them, and `scratch/page-review.md` names them. This phase does not change the app.
<!-- /ANCHOR:limitations -->

---


