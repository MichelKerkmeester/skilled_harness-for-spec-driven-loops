---
title: "Implementation Summary: Browser for bots"
description: "The phase is planned and measured. Nothing is built yet."
trigger_phrases:
  - "browser for bots implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/012-browser-for-bots"
    last_updated_at: "2026-12-26T14:50:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the phase"
    next_safe_action: "Ask the operator for a yes before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-012"
      parent_session_id: null
    completion_pct: 0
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
| **Spec Folder** | 012-browser-for-bots |
| **Completed** | Not completed, planned on 2026-12-26 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing yet. `spec.md`, `plan.md` and `tasks.md` hold a plan that stands on measured facts, and the build waits for a yes of the operator.

### Files Changed

None outside this folder.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The facts were measured in throwaway containers on arm64. Their scripts and outputs lie in `../scratch/browser-for-bots/`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A closed network around the browser | One wall closes the control port, the own machine and every way around the proxy |
| The proxy holds the only list of sites | A second list in the browser could disagree with it |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Build | Not started |
| Measured facts | `net.txt`, `px.txt`, `pol.txt` and `codex.txt` in `../scratch/browser-for-bots/` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **All bots share one user.** A program of one bot can use the browser of another. Separate hosts keep them apart.
2. **Only arm64 was measured.** The proof on real amd64 needs a push for CI or the server of phase 008.
<!-- /ANCHOR:limitations -->
