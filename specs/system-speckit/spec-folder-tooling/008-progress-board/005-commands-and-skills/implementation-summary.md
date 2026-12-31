---
title: "Implementation Summary: Commands and skills"
description: "Five commands ask the same question once and take --board."
trigger_phrases:
  - "progress board commands and skills implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/005-commands-and-skills"
    last_updated_at: "2026-12-31T00:57:48Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Phase closed with evidence"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-sum-005"
      parent_session_id: null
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
| **Spec Folder** | 005-commands-and-skills |
| **Completed** | 2026-12-31 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`/deep:loop`, `/create:goal`, `/speckit:plan`, `/speckit:complete` and `/speckit:implement` take `--board=live|local|none` and ask the fixed question when the flag is missing. The three skills point at the rule file, and the handover note holds a `Board:` line.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Workers built it in a staging clone, and the lead moved it into the branch item by item with the loop runner. The code stands in commit `6d280357935`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The question stands in one file | Each run then uses the same words |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `check.cjs commands` | 48 passed, 0 faults |
| `sync-runtime-mirrors.cjs --check` | PASS, 124 mirrors in sync |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. None known.
<!-- /ANCHOR:limitations -->

