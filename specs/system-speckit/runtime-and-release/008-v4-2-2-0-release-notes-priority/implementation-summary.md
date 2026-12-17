---
title: "Implementation Summary"
description: "The v4.2.2.0 changelog and release body now lead with /deep:loop and the command-only spec automation switch, then handover and spec kit, with the CLI removals after them."
trigger_phrases:
  - "v4 2 2 0 release notes priority implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/runtime-and-release/008-v4-2-2-0-release-notes-priority"
    last_updated_at: "2026-12-17T22:18:43Z"
    last_updated_by: "generate-context"
    recent_action: "Republished Barter v4.2.2.0 notes and trimmed the root README"
    next_safe_action: "Verify both release pages read in the new order"
    packet_purpose: "Purpose: A reader of the changelog or the release page meets loops first, then command-only mode, then handover and spec kit, with the removals after them."
    blockers: []
    key_files:
      - ".skilled/changelog/skilled/v4.2.2.0.md"
      - "README.md"
    session_dedup:
      fingerprint: "sha256:e93eba13d15ae55928eb2ad645d8e01df2ee29a084e88ff88fb070b0aa76cff8"
      session_id: "scaffold-008-v4-2-2-0-release-notes-priority"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "14fff9f1-40d1-4b3c-974a-07b98b2f246c"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T22:18:43Z"
      locatorKind: "transcript_path"
      version: 1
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
| **Spec Folder** | 008-v4-2-2-0-release-notes-priority |
| **Completed** | 2026-12-17 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The v4.2.2.0 changelog now opens with `/deep:loop` and the command-only spec automation switch. Handover and spec kit follow, and the Devin, Cursor and DeepSeek Harness removals come after them.

### Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead

The title is now "v4.2.2.0, /deep:loop Arrives and Spec Automation Can Turn Off Outside Commands". The opening has four leads in priority order, Why This Release follows the same order, and the command-only switch has its own H2 with one added bullet saying the Skilled source keeps it off while a sandbox or vendoring project turns it on in its own flag file. The H2 sections and the 45 glance rows run Dynamic Deep Loops, Cost Tracking, Spec Automation Can Turn Off Outside Commands, Spec Gate, Session Handover, Spec Validation, Runtime Hooks, Skill Advisor and Environment Settings, then the runtime, CLI, Obsidian, style, browser, code quality and benchmark sections. The breaking-changes box and Upgrade Notes are unchanged.

### Follow-up: Barter notes and README trim

Barter's `skilled-coder` v4.2.2.0 notes keep command-only mode first, because Barter turns it on, and then lead with `/deep:loop`, handover and spec kit ahead of the CLI removals. The root README loses about 350 words of benchmark, loop runner and advisor routing detail, and each cut links the README that already holds it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/changelog/skilled/v4.2.2.0.md` | Modified | New title, description, opening and section order |
| `specs/system-speckit/runtime-and-release/graph-metadata.json` | Modified | Lists the new child packet |
| `barter/ai-speckit/overlays/framework/changelog/skilled-coder/v4.2.2.0.md` | Modified | Barter notes reordered |
| `README.md` | Modified | Front-page internals trimmed |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A scripted transform moved whole sections and asserted every anchor, H4 and `#c-` link survived. `check_changelog_shape.py` then passed and `build_release_notes.py` built the release body, which replaces the body of GitHub release `v4.2.2.0`. The tag did not move.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Loops first, then command-only mode | Operator answer 2026-12-17: "Loops first, then command-only". |
| Push main and replace the release body, tag unchanged | Operator answer 2026-12-17: "Push and update release (Recommended)". The shipped code is the same, only the notes change. |
| Move sections whole instead of rewording them | The content was checked at release, so the reorder keeps every bullet and adds one. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `check_changelog_shape.py .skilled/changelog/skilled/v4.2.2.0.md` | PASS, files=1 fail=0 |
| `build_release_notes.py ... --out body.md` | Exit 0, 69,654 bytes |
| `gh release edit v4.2.2.0` then `gh release view` | Exit 0, live body equals the build apart from one trailing newline, tag unchanged at `22456f53aa0` |
| Barter `check_changelog_shape.py`, then `gh release view -R Barter-BV/ai-speckit` | PASS, live body equals the build |
| README `validate_document.py`, `check_readme_references.py`, `check_derived_readme_counts.py` | VALID, unresolved=0, failures=0 |
| Anchor, H4 and `#c-` link survival | Asserted by the transform, bullets equal the original plus one |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Release body replaced in place.** GitHub keeps no history of a release body. The pre-update body was saved to the session scratchpad before the edit, and the old changelog stays in git history.
<!-- /ANCHOR:limitations -->

---
