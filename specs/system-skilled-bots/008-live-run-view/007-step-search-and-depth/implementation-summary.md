---
title: "Implementation Summary"
description: "The operator finds any step, copies it whole and sees what Codex changed in its files."
trigger_phrases:
  - "step search and depth implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/007-step-search-and-depth"
    last_updated_at: "2026-12-23T01:05:00Z"
    last_updated_by: "evidence-collector"
    recent_action: "Built find, copy and the Codex patches and filled the evidence"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs"
      - ".skilled/skills/system-skilled-bots/runtime/tests/run-steps-diff.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-step-search-and-depth"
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
| **Spec Folder** | 007-step-search-and-depth |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You find any words in the steps with `Ctrl+F` and copy a whole step with `c`. A Codex run with its own worktree now shows what it changed in a file, where it showed only the path before.

### Phase 7: step-search-and-depth

`Enter` goes to the newest match and opens its step when it is folded. `n` and `N` go to the next and the previous match. The line at the bottom says `2 of 2` or `no match`. `Esc` closes the find and brings your place back.

Codex reports no change text. So the runner compares the file on disk with the commit the run started from. Such a change starts with `all changes so far`, because it holds everything since the start and not one step alone.

Git never runs inside the tree of the bot and starts no program that the repository names. A link out of the tree, an ignored file, a binary file and a file above 1 MB show their path only.

### Files Changed

Paths start at `.skilled/skills/system-skilled-bots/runtime/` unless they start with a dot or `specs/`.

| File | Action | Purpose |
|------|--------|---------|
| `lib/run-steps-diff.ts` | Created | The change of one file |
| `lib/run-steps-recorder.ts`, `lib/run-steps.ts`, `lib/runner.ts` | Modified | Ask for the change and hand over the tree |
| `lib/README.md` | Modified | The row of the new module |
| `tests/run-steps-diff.vitest.ts` | Created | Four tests with real repositories |
| `bots-tui/src/state/live.rs`, `bots-tui/src/update/live.rs`, `bots-tui/src/keys/live.rs` | Modified | Find, copy and their keys |
| `bots-tui/src/screens/mod.rs`, `bots-tui/src/screens/live_run.rs`, `bots-tui/src/components/step_row.rs`, `bots-tui/src/components/footer_keys.rs` | Modified | The find line, the marks, the label and the key hint |
| `bots-tui/src/keys/tests.rs`, `bots-tui/tests/golden/` | Modified | Row counts and recorded frames |
| `../shared-contract.md`, `specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md` | Modified | One sentence on the change so far |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modified | The four keys |
| `bots-tui/README.md` | Modified | The four keys |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The change of a file was built first, because it touches files a bot controls. Its tests plant the traps such a bot could plant and first show with plain git that each trap works. Find and copy followed on the live view of phase 005. The tests of the change ran at 00:24 on 2026-12-23, the find and copy tests at 01:14. Nothing is committed since the checkpoint 8c73ac10747.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Compare copies in a temp folder | Git in the tree of the bot would read a config the bot can write |
| Say `all changes so far` on every such change | It is not the change of one step and must not look like one |
| Clean both file texts before they are compared | A secret with short lines would show line by line in a patch |
| Copy the stored text of the whole step | What you paste is complete and already cleaned |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `tests/run-steps-diff.vitest.ts` with `tests/run-changes.vitest.ts`, 2026-12-23 00:24 | 2 files, 18 passed, 0 failed |
| Library tests with `live`, `step_row` and `markdown`, 01:14 | 113 passed, 0 failed. The five find, copy and label tests are among them |
| `--test live`, 01:14 | 36 passed, 0 failed, 1 ignored |
| Whole runtime suite, 01:41, during phase 008 | 4,006 passed, 27 failed, 10 skipped of 4,043. No red test is in `run-steps-diff` |
| `npm run typecheck`, 01:41 | Exit 0 |
| Whole crate, format and lints in this state | Last gate of 2026-12-23: 1,613 passed, 0 failed, 2 ignored |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A Codex run in your own checkout shows paths only.** The checkout also holds your own changes.
2. **The change is of the whole run so far.** Codex gives nothing that would show one step alone.
3. **A file that holds only a part of a stored secret with short lines can show that part.** The cleaner knows whole values.
4. **Find reads the steps the app still holds.** Steps above the limit of 2,000 are gone from it.
5. **No paid Codex run with a file edit was made.** Only the tests show the change.
<!-- /ANCHOR:limitations -->

---


