---
title: "Implementation Summary: A resumed bot knows what was already done"
description: "A bot that starts cold after an answer reads the last words of the run that asked."
trigger_phrases:
  - "resumed bot knows what was done implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/017-bots-keep-the-thread/002-resumed-bot-knows-what-was-done"
    last_updated_at: "2026-12-30T23:18:54Z"
    last_updated_by: "generate-context"
    recent_action: "Landed the resumed prompt block on main"
    next_safe_action: "Review the macOS run on GitHub, then add BOT-361 and close the phase"
    packet_purpose: "Purpose: A bot that starts cold after an answer reads what the earlier run said it had done."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-resumed-bot-knows-what-was-done"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "6eaf74fc-705d-4b68-9319-16235c343c03"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-30T23:18:54Z"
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
| **Spec Folder** | 002-resumed-bot-knows-what-was-done |
| **Completed** | 2026-12-31 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A run that cannot reopen its session gets the last answer of the parked run before the question. It holds at most 2,000 characters, hides stored secrets and says that it approves nothing. A reopened session gets no block.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Modified | Writes the block |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modified | Adds it to a cold start and leaves it out when the prompt grows too long |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Describes what a resumed bot receives |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it test first. A second run found that a dropped block left the folder of the old run in the prompt, and that was repaired. The lead landed it as `2287c6dd23d`. Version 1.20.0.0 names it.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Priority P2 | No stored chat was ever cut and no real run went on after a question so far |
| The block is left out whole when the prompt is too long | The question and the answer must stay |
| One block in one prompt | It reuses what the code has |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites on macOS and Linux | Passed in GitHub run 52876130030 |
| BOT-361 | Ran on the server, the block stood before the question |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **OpenCode and Vibe.** They share the path that the Codex tests cover and were not run themselves.
2. **Missing run folder.** The test covers the reader, not a whole resumed run.
<!-- /ANCHOR:limitations -->

---


