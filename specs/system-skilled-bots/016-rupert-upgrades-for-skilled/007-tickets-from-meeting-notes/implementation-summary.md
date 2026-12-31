---
title: "Implementation Summary: Phase 7: Tickets from Meeting Notes"
description: "Nothing is built yet. This packet holds the corrected spec for the meeting notes ticket recipe and waits for its build turn."
trigger_phrases:
  - "tickets from meeting notes implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes"
    last_updated_at: "2026-12-31T06:55:14Z"
    last_updated_by: "generate-context"
    recent_action: "Committed two landed features locally and applied the tickets change"
    next_safe_action: "Review the conflict in command-assets.vitest.ts and finish the tickets repairs"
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
      sessionId: "39751c9c-9db8-43c6-bc58-c5a09cb26574"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-31T06:55:14Z"
      locatorKind: "transcript_path"
      version: 1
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
| **Spec Folder** | 007-tickets-from-meeting-notes |
| **Completed** | Not started |
| **Level** | 2 |
| **Status** | Draft |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. This packet holds the spec, plan, tasks and acceptance criteria for Phase 7 and waits for its turn.

### Phase 7: tickets-from-meeting-notes

The planned bot reads plain text meeting notes from one folder the operator names and proposes tickets, each with the exact sentence it comes from. A precheck stays quiet when no new or changed note exists, with the default schedule every 15 minutes. Each proposal becomes one `ticket-proposal` review item in the needs-you inbox, answered in the app, in a linked chat or with `bots answer`. ClickUp is called only in the operator process after a yes answer. Without a list id or the `clickup-api` secret no review item is made and `bots tickets list` prints the Markdown list.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| No files yet | Not changed | The build follows the ordered tasks in `tasks.md` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered. Only the five spec documents of this phase were written. No code, test, build or server command was run.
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
| Build | Not started. The packet is Draft |
| Tests | Not run. This phase writes spec documents only |
| Spec validation | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes --strict` is the command run for this packet |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No code yet** The recipe, the `bots tickets` verb and the tests are planned in `tasks.md` and are not built.
<!-- /ANCHOR:limitations -->

---
