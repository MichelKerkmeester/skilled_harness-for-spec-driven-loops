---
title: "Implementation Summary: Quiet hours and repeat window for delivery"
description: "A bot keeps the notice of a finished run until morning and tells the same news only once."
trigger_phrases:
  - "quiet hours implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours"
    last_updated_at: "2026-12-31T00:30:23Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase on GitHub run 52888568263"
    next_safe_action: "Review the parent spec for the next open phase"
    packet_purpose: "Purpose: A completed-run notice waits until a quiet window ends and the same news from two runs inside a repeat window goes out once."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-003-quiet-hours"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "e2b5a53a-3ef8-45c2-b409-c2234183d10e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-31T00:30:23Z"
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
| **Spec Folder** | 003-quiet-hours |
| **Completed** | 2026-12-31 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The delivery settings of `BOT.md` take `quietHours` and `repeatWindow`. A completed notice waits inside the quiet window, and the same news inside the repeat window goes out once. Questions, approvals, failed runs and replies to a person always pass.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Modified | Reads and refuses the two keys |
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Modified | Holds, releases and compares notices |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Modified | Releases held notices on a scheduled drain |
| `.skilled/bin/bots.cjs` | Modified | Releases them on a drain and a listener tick |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it and the lead repaired, cut and landed it as `0a966894dd6`. Version 1.20.0.0 names it. No release and no tag was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Put both keys inside the existing `delivery` object | The operator already sets delivery there and no new surface is needed |
| State lives in hold and recent files under the identity state root | The skill keeps state in files with no database service |
| Leave both keys off by default | A bot of today keeps its current delivery until it names a window |
| A reply to a person passes both windows | A run whose request carries a reply target is never held and never counted as a repeat. The windows cover only notices to the declared targets |
| No new periodic job | A held notice goes out with the first delivery pass after the window. The guide states this limit plainly |
| An absent `timeZone` uses the time zone of the host | The host clock is the default and a bot declares its own zone only when it needs one |
| The same-news check leaves out the kept-worktree line | Two notices with the same bot id, outcome word, exit reason and pull request are the same news even when one kept a worktree |
| A notice carries no text of the answer | Two completed runs with different answers count as the same news (`backend/lib/delivery.ts:272`) |
| `.opencode/bin` and `.opencode/skills` are symbolic links to `.skilled` | No separate source or doc copy exists to edit |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52888568263 |
| BOT-362 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No release at the window end.** A held notice goes out with the first delivery pass after the window.
2. **One extra notice.** A stop between a send and the note of it may send it twice, never lose it.
<!-- /ANCHOR:limitations -->

---
