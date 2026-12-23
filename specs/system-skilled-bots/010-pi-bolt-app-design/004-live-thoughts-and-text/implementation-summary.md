---
title: "Implementation Summary"
description: "A thought and an answer grow in the bots app while the bot writes them, and a stored secret stays hidden."
trigger_phrases:
  - "live thoughts and text implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text"
    last_updated_at: "2026-12-23T16:11:52Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified live thoughts and answers"
    next_safe_action: "Build 005-live-command-output"
    packet_purpose: "Purpose: The operator reads a thought while it grows, and never sees more of a stored secret than today."
    blockers: []
    key_files:
      - "review.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-live-thoughts-and-text"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "24ea3829-ee15-4527-9785-9372db556b14"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/809-pi-bolt-app-design"
      savedAt: "2026-12-23T16:11:52Z"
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
| **Spec Folder** | 004-live-thoughts-and-text |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now read a thought and an answer in the bots app while the bot writes them. Claude Code and Pi send their text in pieces, and each piece joins the same step. The finished text then takes the place of the pieces.

### The hold-back rule

Letters are shown only as far as no later letter can turn their end into a stored secret. An ordinary text therefore shows up to its last blank. When the rule fails, nothing live is written and the finished step still comes.

### The run and its log

Live events do not count against the output limit of a run and are taken out of the saved log at its end. With `live_steps: false` each runtime starts with the exact command line it had before.

### The bots list

The line under a bot shows the title of a thought without its markdown marks.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `lib/hold-back.ts` | Created | How much of a growing text may be shown |
| `lib/step-text.ts` | Created | The cleaning and cutting of one string, for finished and live text |
| `lib/live-lines.ts` | Created | Which output lines are live events |
| `lib/run-steps.ts`, `lib/run-steps-recorder.ts` | Modified | Read the pieces and write the live records |
| `lib/runner.ts`, `lib/dispatch.ts` | Modified | Arguments of a run, and live events outside the log limit |
| `lib/run-control.ts`, `lib/run-record.ts`, `lib/definition.ts`, `lib/sandbox.ts`, `lib/secret-matcher.ts` | Modified | The title of a growing step and the answer of Pi in JSON mode |
| `bots-tui/src/state/live.rs`, `bots-tui/src/model.rs` | Modified | Add letters to a step |
| `bots-tui/src/components/sidebar.rs` | Modified | A title without markdown marks |
| `tests/` | Modified | The acceptance test, the readers, the arguments and three recorded runs |
| The shared contract, `USER-GUIDE.md`, `ARCHITECTURE.md` and the README files | Modified | Live text |

The paths stand in `.skilled/skills/system-skilled-bots/runtime/`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Two `mistral-5-flash` workers reviewed the code and an Opus high reviewer judged the pictures in two rounds. `review.md` holds every finding with its answer. The code review found one real leak: the first word of a stored secret could show when a very long indent followed it. Two new tests failed on it and pass since the fix.

The operator agreed to one real run each of Claude Code, Codex, Pi and Vibe.

| Runtime | Result of the real run |
|---------|------------------------|
| Claude Code | Completed. 34 text pieces and one whole thought piece. The saved log fell from 28 KB to 12 KB. The whole answer came within about 0.17 seconds, so its steps file holds no live record. Replayed line by line it grows |
| Codex | Completed. No pieces, no thought and one whole answer |
| Pi | Completed. 130 text pieces and 5 live records, and the final text is right |
| Vibe | Failed before a model answered, `Invalid API key` for `MISTRAL_API_KEY`. Two worker runs with more than 50 entries each show whole entries only |
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The rule judges the whole text each time | Judging only its end let the start of a secret through. At 50,000 letters this takes 9 to 15 ms for ordinary text and about 100 ms for base64 alone |
| Only new letters are written | A record with the whole text each time would fill the steps file |
| The repeated output of a Pi command in the log gets no new limit | By calculation it is at most about 450 MB in the default 15 minutes, and it leaves the log when the run ends |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| vitest suite on main | 6,034 passed, 0 failed, 10 skipped |
| vitest suite on the final code | 6,082 passed against 6,034, 0 failed, 10 skipped in both |
| `cargo test --locked` before this phase and on the final code | 1,658 and 1,659 passed, 0 failed |
| `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check`, `npm run -s typecheck` | All exit 0 |
| Pictures of the running app | 10 PNG files in `pictures/`, no open P0 or P1 |
| Acceptance criteria | 10 of 10 `Met`, none waived, see `acceptance-criteria.md` |
| Checklist in `tasks.md` | 9 of 9 P0 and 3 of 3 P1 |
| Browser testing | Not applicable, this is a terminal app |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not every runtime grows.** Codex and Vibe send no pieces. OpenCode was not run and is UNKNOWN. A very short answer can arrive whole from any runtime.
2. **No Vibe bot ran to its end.** The one real run failed on its key.
3. **A secret of several lines can stop the live text early.** The finished cleaning then changes text above the secret, so the live text is no longer its beginning. It shows no more of the secret, and the finished text replaces it.
4. **A title can start in the middle.** This happens when the start of a long thought is no longer in the last 128 KB of the steps file, the part the bots list reads.
5. **The log of a Pi run can grow large while it runs.** Pi repeats the output of a command in each event, and older versions repeated the whole message too.
6. **The list can lag behind the chat.** It says only `now` while a thought begins and names the step before while an answer grows (findings 2 and 3 of `review.md`).
7. **Small differences in wording stay.** The hint about rows above has three forms, and `Last:` takes room before a finished thought (findings 4 and 5).
8. **The operator has not seen the pictures yet.** They stand in `pictures/`.

No skill beyond `system-skilled-bots` changed. The next step is phase 5, `../005-live-command-output/`.
<!-- /ANCHOR:limitations -->
