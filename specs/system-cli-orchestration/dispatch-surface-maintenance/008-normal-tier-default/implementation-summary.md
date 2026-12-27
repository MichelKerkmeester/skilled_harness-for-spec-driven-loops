---
title: "Implementation Summary"
description: "Codex, Pi and OpenCode run on the normal tier until someone asks for fast."
trigger_phrases:
  - "normal tier default implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/dispatch-surface-maintenance/008-normal-tier-default"
    last_updated_at: "2026-12-27T09:37:27Z"
    last_updated_by: "claude"
    recent_action: "Made the normal tier the default"
    next_safe_action: "None, the packet is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-normal-tier-default"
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
| **Spec Folder** | 008-normal-tier-default |
| **Completed** | 2026-12-27 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Your usage allowance lasts longer. Codex dispatches and Pi use the normal tier until you ask for fast.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `cli-codex/SKILL.md`, references, assets and playbook | Modified | Pass `service_tier="default"`, and `fast` only on request |
| `codex-dispatch.cjs`, `rule-experiment.py`, `.env.example` | Modified | Default tier in the helpers |
| `pi-fast-mode-w-subagent-support/src/config.ts` and tests | Modified | Fast Mode starts off |
| `cli-opencode/references/providers-and-models.md` | Modified | Dispatch the base slug |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The affected test files ran after the change. The full suites did not run, because only default values and text changed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep passing the tier on every dispatch | A user's own Codex config can say fast, and an explicit flag wins |
| Leave saved Pi settings alone | A saved `true` can be a choice |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Pi extension tests | All seven files passed |
| `cli-codex.vitest.ts` and `typo-flags.vitest.ts` | 45 passed, 1 skipped |
| `check_changelog_shape.py` on both notes | PASS |
| A live Codex run with `service_tier="default"` | Not run yet, the allowance was used up |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Saved Pi settings.** A Pi install that saved Fast Mode as on keeps it on. Run `/fast off` once.
<!-- /ANCHOR:limitations -->

---


