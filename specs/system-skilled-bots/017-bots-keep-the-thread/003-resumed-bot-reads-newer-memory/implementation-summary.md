---
title: "Implementation Summary: A resumed bot reads newer memory"
description: "Nothing is built yet. The spec waits for a yes."
trigger_phrases:
  - "resumed bot reads newer memory implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/017-bots-keep-the-thread/003-resumed-bot-reads-newer-memory"
    last_updated_at: "2026-12-30T07:20:00Z"
    last_updated_by: "claude"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-resumed-bot-reads-newer-memory"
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
| **Spec Folder** | 003-resumed-bot-reads-newer-memory |
| **Completed** | 2026-12-31 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A run that goes on after an answer reads the memory facts of that moment. The runner swaps the memory blocks before the decision marker and leaves the task, the question and the answer word for word. When no safe place is found or the new facts pass the limit, the run keeps the stored facts and its record says so.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/backend/lib/memory.ts` | Modified | Swaps the blocks by position |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modified | Reads the files and records a kept prompt |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Modified | Hands the resumed run on |
| `.skilled/skills/system-skilled-bots/backend/tests/memory.vitest.ts` | Modified | Tests of the swap |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Modified | Tests of the resumed run |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it after the yes of the operator, a second run reviewed it and the lead landed it as `fe516c618ed`. Version 1.21.0.0 names it. No release and no tag was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Priority P2 | No stored chat was ever cut and no real run went on after a question so far |
| One swap by position in one prompt | It reuses what the code has |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52928444616 |
| BOT-368 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No real model run.** The tests and BOT-368 use a stand-in.
2. **AGENTS.md is not swapped.** A changed AGENTS.md still withdraws the question.
<!-- /ANCHOR:limitations -->

---


