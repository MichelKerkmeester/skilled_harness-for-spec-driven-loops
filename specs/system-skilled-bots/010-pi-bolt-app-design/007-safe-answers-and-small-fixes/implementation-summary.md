---
title: "Implementation Summary"
description: "A yes needs a meant Enter, and a secret too short to hide is named."
trigger_phrases:
  - "safe answers and small fixes implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/007-safe-answers-and-small-fixes"
    last_updated_at: "2026-12-24T09:42:20Z"
    last_updated_by: "generate-context"
    recent_action: "Closed phase 007 with both suites green"
    next_safe_action: "Go on with phase 008"
    packet_purpose: "Purpose: The operator gives a yes only on purpose and knows which stored secrets the app cannot hide."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs"
      - ".skilled/skills/system-skilled-bots/runtime/lib/secrets.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-safe-answers-and-small-fixes"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "57c6f503-1298-4312-ac01-34279dc99b96"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/824-pi-chat-build"
      savedAt: "2026-12-24T09:42:20Z"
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
| **Spec Folder** | 007-safe-answers-and-small-fixes |
| **Completed** | 2026-12-24 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A held Enter or a double press no longer approves anything. Enter sends an answer only once the send line has stood for 350 ms and no other Enter came in that time. A click on `Send` keeps the guard it had.

### Secrets too short to hide

A stored secret under 8 characters is never hidden. `bots secret set` now says so on stderr, and a run that uses one shows a note with its name. The value stands in neither.

### Scrolling the steps

The steps view no longer stops on a row without words, and a wheel up never moves it down.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/app.rs`, `bots-tui/src/event.rs` | Modified | The wait, and a time for each key from when it is read |
| `bots-tui/src/update/live.rs`, `bots-tui/src/update/mod.rs` | Modified | Rows without words |
| `lib/secrets.ts`, `lib/run-steps.ts`, `lib/secret-matcher.ts`, `lib/dispatch.ts` | Modified | The warning, the note and one shared length |
| `tests/secrets.vitest.ts`, `tests/run-steps.vitest.ts` | Modified | Warning and note |
| `ARCHITECTURE.md`, the README files and the vault page of the feature catalog | Modified | The same facts in words |

The code paths stand in `.skilled/skills/system-skilled-bots/runtime/`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`mistral-5-flash` workers wrote the code and the tests, and the main session read every diff and ran the suites. Two more workers reviewed the first commit. One found that a slow redraw still let a double press send, and the second commit fixes that. The first tests of the fix passed without it, so a third commit replaced them with tests through the real loop. The worker saw the new double press test fail with the fix switched off.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A key gets its time when it is read | A key that waits behind a slow frame would look later than it was |
| The wait counts from the end of the frame | The operator sees the line only then |
| A resize starts the wait again | The send line moves |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runtime suite | 6,108 passed against 6,105 before this phase, 0 failed, 11 skipped in both |
| `cargo test --locked` on a clean copy of `68ee255ff2d` | 1,670 passed against 1,662, 0 failed, 2 ignored |
| `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check`, `npm run -s typecheck` | All exit 0 |
| Enter held for 2 seconds in the running app, permission and question, 120 by 40 and 80 by 24 | Nothing sent, and one Enter after it sent one answer. This ran on the first commit, the later ones are covered by tests |
| `bots secret set` with an invented value of 7 characters | Exit 0, warning on stderr, value on neither stream |
| Acceptance criteria | 6 of 6 `Met`, none waived |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A short secret stays visible.** It is named, not hidden, as decision D2 says.
2. **The slow terminal tests take about 7 seconds each.** They wait in real time.
<!-- /ANCHOR:limitations -->
