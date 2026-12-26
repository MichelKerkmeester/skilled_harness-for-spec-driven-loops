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
    last_updated_at: "2026-12-26T18:36:49Z"
    last_updated_by: "generate-context"
    recent_action: "Merged the browser wiring with the other builds and repaired the way in for Pi"
    next_safe_action: "Review the merged builds and the repaired browser part"
    packet_purpose: "Purpose: A bot uses a browser as an agent uses Aside, by command and by finding and clicking targets by eye, while it reaches only the sites its owner allowed."
    blockers: []
    key_files:
      - "tasks.md"
      - "goal.md"
      - "scratch/way-in-shipped.txt"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-012"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "d39bb5ca-fafa-4de2-b72c-8ff1b9bcb7ea"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-26T18:36:49Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 65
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
