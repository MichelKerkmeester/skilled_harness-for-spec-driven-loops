---
title: "Implementation Summary"
description: "The history lookup now opens Claude sessions whose tools finished while the message was still being written."
trigger_phrases:
  - "split message and missing results implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/001-history-lookup-handover-integration/013-split-message-and-missing-results"
    last_updated_at: "2026-12-23T10:04:17Z"
    last_updated_by: "claude"
    recent_action: "Joined split Claude messages and kept calls without a result"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-split-message-and-missing-results"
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
| **Spec Folder** | 013-split-message-and-missing-results |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A fresh session can now look up 889 of the 892 stored Claude Code sessions. Before, 824 opened.

A tool can finish while its message is still being written. The reader now joins all lines of that message into one turn. A call that never got a result stays in its turn and is named in `metadata.callsWithoutResult`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/shared/session-readers/claude.mjs` | Modified | Join the lines of one message id |
| `.skilled/hooks/shared/session-readers/project.mjs`, `project.d.mts` | Modified | Accept a call without a result |
| `.skilled/hooks/session-handover/history/lib/history.ts` | Modified | Keep the turn and name the call |
| Three test files | Modified | Cover both cases |
| Two READMEs | Modified | State the rule |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Both suites ran, then the history build, then the survey over every stored session. The operator approved the merge to main, and every suite ran again on the merged result.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Join on the message id, not on line order | Results can land between the lines, so order says nothing |
| Remove the error code | Nothing raises it, and a dead code misleads an adapter author |
| Keep refusing repeated results | The order of such a session cannot be trusted |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/hooks/shared/tests/session-readers/*.test.mjs` | 81 of 81 (was 79) |
| `npm run build` and `npm test` in `.skilled/hooks/session-handover/history` | 141 of 141, build exit 0 |
| Survey of 892 sessions | 889 readable (was 824) |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Three stored sessions stay refused.** They hold the same tool result more than once.
2. **A real gap in the middle was never seen.** No stored session has one, so only tests prove that case.
<!-- /ANCHOR:limitations -->

---


