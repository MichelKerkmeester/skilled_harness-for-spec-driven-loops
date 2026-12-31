---
title: "Implementation Summary: Phase 7: Tickets from Meeting Notes"
description: "A ready-made bot reads meeting notes and proposes tickets. ClickUp gets one only after a yes."
trigger_phrases:
  - "tickets from meeting notes implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes"
    last_updated_at: "2026-12-31T07:31:12Z"
    last_updated_by: "generate-context"
    recent_action: "Landed and pushed the ClickUp catch-up with version 1.21.0.0"
    next_safe_action: "Review the GitHub run 52923630039 and then close phases 007, 009 and 010"
    packet_purpose: "Purpose: Give the operator one opt-in bot that reads plain text files from one folder, proposes only what the notes support and creates one ClickUp ticket for each proposal the operator approves on its own."
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-007-tickets"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "8b40cb4c-d5a0-42f0-9e8c-65d4271cd316"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-31T07:31:12Z"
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
| **Spec Folder** | 007-tickets-from-meeting-notes |
| **Completed** | 2026-12-31 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The recipe `meeting-tickets` reads plain text notes from one folder and proposes one ticket per action, each with its exact sentence. Each proposal is one review item. A yes creates the ClickUp task in the operator process, and a failed create call is never sent twice.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs` | Modified | The verb `bots tickets` |
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | Created | Scan, collect, state and the create call |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Modified | Settles the review item |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modified | Writes the items after a completed run |
| `.skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/` | Created | The recipe |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it and the lead repaired, cut and landed it as `3f281a5fbeb`. Version 1.21.0.0 names it. No release and no tag was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Read any plain text file in one named folder | The operator may have no meeting notes tool or no Skilled Transcriber, so the source stays open |
| Use the existing precheck marker for quiet runs | No scheduler or runner change is needed and no model call starts when nothing is new |
| Make each proposal one needs-you review item | The operator answers in the app, in a linked chat and with `bots answer` through the existing review path |
| Set the list id once per bot with the folder | The state file holds both settings and no shared ClickUp config is needed |
| Keep the ClickUp call outside the bot process | The bot only proposes data. The operator process posts one ticket after a yes answer |
| Hold a `sending` state before the create call | A half failed call can never make a second ticket and `bots tickets resolve` clears it |
| Compare seen files by digest and keep refused titles | A changed file counts as new and a refused title does not come back |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52928444616 |
| BOT-365 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No real ClickUp call and no real model run.** The tests and BOT-365 use stand-ins.
2. **Plain text only.** The bot reads `.md`, `.txt`, `.vtt` and `.srt` and no recording.
<!-- /ANCHOR:limitations -->

---
