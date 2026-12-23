---
title: "Feature Specification: Live view of what each bot does and a terminal app that works in small windows"
description: "Shows a bot's steps, tool calls and thinking summaries while it works, and makes every question in the bots terminal app answerable in a small window."
trigger_phrases:
  - "live run view"
  - "bots show follow"
  - "small window bots app"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view"
    last_updated_at: "2026-12-22T14:07:46.000Z"
    last_updated_by: "claude-code"
    recent_action: "Phase parent written with the operator answers and the shared contract"
    next_safe_action: "Build phases 001 and 002, then 003"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "32e74bc6-1de8-4ac8-ae97-5e6bc748c039"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Live view of what each bot does and a terminal app that works in small windows

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | None. This is a top-level packet of the track |
| **Parent Packet** | None |
| **Predecessor** | `007-software-factory`, which exists only on the branch `worktrees/792-software-factory` |
| **Successor** | None |
| **Handoff Criteria** | Every phase is Complete with strict validation passed, and the whole runtime suite and the whole crate gate pass from the final state |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
While a bot works, the operator sees only `run working`. No screen and no command shows its thinking, its tool calls or its file changes, and after the run only the result is left. In a small window the app also hides what the operator needs: at 40 columns by 24 rows a long question cannot be answered at all, because the app ignores Enter without saying so.

### Purpose
The operator can follow every step of a working bot from any window size, read a finished run back, and answer every question wherever they are.

> **Phase-parent note:** Planning, tasks and acceptance live in the child folders of the Phase Documentation Map. The parent holds this map, `shared-contract.md` for the shapes more than one phase uses and `decision-record.md` for the operator's answers.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Remove a stored secret of several lines from a run's output, also when a bot prints it as plain text
- The five small-window changes of `scratch/small-window/report.md`, and the answer number that reached a bot as a chat message right after the app started
- A cleaned, capped `events.jsonl` per run, written while the run goes, for Codex, Claude Code, OpenCode, Pi and Vibe
- `bots show <bot> --follow`, which prints those steps live
- A full live view in the terminal app, a step block in the chat, the current step in the bots list, and search inside the view

### Out of Scope
- Raw thinking of Codex and Claude, which their providers do not hand out. Only summaries exist
- Live steps from the E2B and Daytona remote sandboxes and from delegated cloud runs. They return their output at the end or write no log here
- Steps in channel messages, notices or another bot's prompt
- Word-by-word text. A secret split over two pieces would slip through
- A factory screen. The operator chose a factory command that opens this app instead, and that belongs to `007-software-factory`

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/` | Modify and create | 001, 003, 004, 006, 007 | Secret scan, step readers, recorder, dispatch arguments, progress |
| `.skilled/bin/bots.cjs` | Modify | 003 | `show --follow` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/` | Modify and create | 002, 005, 006, 007 | Small windows, live view, chat block, bots list, search |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modify and create | 001, 003, 004, 006, 007 | Tests of the changes above |
| `specs/system-skilled-bots/003-openbot-parity-build/contracts/` | Modify | 003, 004, 006, 007 | The shapes other packets read |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> Each phase is a child spec folder that can be executed on its own.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-multi-line-secret-scan/ | A stored secret of several lines is removed from a run's output | Complete |
| 2 | 002-small-window-fixes/ | The five small-window changes and the early answer that became a chat message | Complete |
| 3 | 003-step-recorder-and-follow/ | Steps of Codex, Claude Code and OpenCode are recorded and printed live by `bots show --follow` | Complete |
| 4 | 004-pi-and-vibe-steps/ | The same for Pi and Vibe | Complete |
| 5 | 005-live-view-screen/ | The full live view on Ctrl+T | Complete |
| 6 | 006-chat-and-bots-list-steps/ | The step block in the chat and the current step in the bots list | Complete |
| 7 | 007-step-search-and-depth/ | Search, copying a step and the run's file changes so far | Complete |
| 8 | 008-design-perfection/ | Visible thinking, the approve and reject card with permissions that end, a page to take them back and the four approved design points | Complete |

### Phase Transition Rules

- Two lines of work run beside each other because they touch different files: 001, 003 and 004 in the runtime, and 002 and 005 in the app
- 003 starts after 001, since both change `runner.ts`. 005 starts after 002 and after 003 has fixed the output of `--follow`
- 006 and 007 change both sides. 006 starts after 004 and 005, and 007 starts after 006
- Each phase passes strict validation before the next phase in its line begins

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-multi-line-secret-scan | 003-step-recorder-and-follow | One shared function removes known secrets, several lines included | The phase's vitest cases pass |
| 002-small-window-fixes | 005-live-view-screen | The one-thing-at-a-time layout below 60 columns stands | The crate gate passes |
| 003-step-recorder-and-follow | 004-pi-and-vibe-steps | The step readers have one shared shape per runtime | `run-steps` tests pass for three runtimes |
| 003-step-recorder-and-follow | 005-live-view-screen | `--follow --jsonl` prints the contract's records and its exit codes are fixed | The command's tests pass |
| 004-pi-and-vibe-steps | 006-chat-and-bots-list-steps | All five runtimes write steps | `run-steps` tests pass for five runtimes |
| 005-live-view-screen | 006-chat-and-bots-list-steps | One step row component draws a step at any width | The gallery test holds it |
| 006-chat-and-bots-list-steps | 007-step-search-and-depth | The steps are visible in the chat, the list and the view | The crate gate passes |
| 007-step-search-and-depth | 008-design-perfection | The live view, the chat steps and the search stand in the worktree with their recorded frames. The runtime items of phase 008 may start before that | The crate gate passes |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Does thinking text arrive under the operator's real logins? UNKNOWN until the approved paid runs of phases 003 and 004.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Shared contract**: `shared-contract.md`
- **Operator answers**: `decision-record.md`
- **Plan of record**: `scratch/live-view/plan-of-record.md`, with the prototype in `scratch/live-view/proto/` and the screens in `scratch/live-view/mockups/frames.txt`
- **Small-window review**: `scratch/small-window/report.md`, with its mockups in `scratch/small-window/mocks.py`
