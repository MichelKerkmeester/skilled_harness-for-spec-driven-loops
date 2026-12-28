---
title: "Implementation Summary: Normal agent work on the server"
description: "Nothing is built yet. The plan is written and waits for the yes of the operator."
trigger_phrases:
  - "cloud agent work implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work"
    last_updated_at: "2026-12-28T20:06:55Z"
    last_updated_by: "generate-context"
    recent_action: "Reviewed the first bots cloud module, faults in scratch/review.md"
    next_safe_action: "Fix the module, then join the three parts"
    packet_purpose: "Purpose: The operator gives a task from the Mac, closes the laptop and later fetches finished commits."
    blockers:
      - "Two logins on the server"
    key_files:
      - "specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/scratch/build-contract.md"
      - "specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/scratch/review.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-020-cloud-agent-work"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "e9607f82-09bc-4452-b0ec-593c5bd07b34"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-28T20:06:55Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 25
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
|---|---|
| **Spec Folder** | 020-cloud-agent-work |
| **Completed** | Not completed |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing yet. The phase holds a plan.

### Files Changed

| File | Action | Purpose |
|---|---|---|
| None | None | The build waits for a yes |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered. The facts behind the plan were read on the server and in the documentation of Claude Code on 2026-12-28.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| A container of its own for agent work | A session in the bots container can read the state of every bot |
| Use the background sessions of Claude Code | The version on the server already starts, lists, opens and stops them |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Tests | Not run, there is no code |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Three facts are open.** The trials T002 and T003 answer them, and they need the logins on the server.
<!-- /ANCHOR:limitations -->

