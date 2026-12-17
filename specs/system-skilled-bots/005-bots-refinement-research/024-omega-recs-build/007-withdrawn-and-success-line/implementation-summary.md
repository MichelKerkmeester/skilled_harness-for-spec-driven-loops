---
title: "Implementation Summary"
description: "A removed, disabled or re-approved bot's open question now reads withdrawn everywhere and takes no answer or resume, and the status and run-detail surfaces count the runs completed since the approval now in force."
trigger_phrases:
  - "withdrawn and success line implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/007-withdrawn-and-success-line"
    last_updated_at: "2026-12-16T22:55:00Z"
    last_updated_by: "build-007"
    recent_action: "Built the withdrawn state, refusals, approval key, success line and screen frames"
    next_safe_action: "Review and merge the child"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-007-withdrawn-and-success-line"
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
| **Spec Folder** | 007-withdrawn-and-success-line |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A decision item whose bot was removed, disabled or re-approved under other files now derives `withdrawn` with its cause, refuses its answer and resume as `item-withdrawn`, holds no bot and draws in the screen's folded group. Every run record carries an approval key, and `bots status`, `runs show` and the run-detail sheet draw the success line since the approval now in force.

### Phase 7: withdrawn-and-success-line

`withdrawnCause()` derives the state on every read from the existing checkout's missing `BOT.md`, the disabled switch, or the approval key against the parked record's key, with the documented fallbacks for a missing checkout root, a keyless record and an unreadable record. `listNeedsYouItems` applies it once per item with per-bot and per-record caches, so the holds, board, inbox and show reads all see the new state without storing it. `answer.ts` and the resume path refuse `item-withdrawn`, and the drain quarantines the refused resume with that cause.

`approvalKeyOf()` hashes the pinned definition, config, AGENTS digests and sorted reference pins, ignoring `approvedAt` and `approvedBy`. The runner stamps it after the approval step and `summarizeRecord` carries it into the index. The status bot row and the run detail count summaries whose key equals the current approval's key, grouping done and failed through the exported activity `runGroup()`, and print `since approval <approvedAt>: <done> of <n> runs done` or `no runs yet`. The activity read drops items the listing derives as withdrawn from its Needs you group, and a standing grant refuses a withdrawn item as `item-withdrawn` rather than answering it.

On the screen, `ItemState::Withdrawn` parses the word, the folded group counts expired and withdrawn kinds separately, the palette `expired` command opens both, the withdrawn card shows `Withdrawn` and its cause in words with only `Esc leaves the card`, an `item-withdrawn` refusal moves a card to gone, and the run-detail sheet draws a `since approval` row. Golden frames were added at 80x24, 70x16 and 60x14 in the colour tiers and mono, and the affected published pictures were retaken headlessly.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` | Modified | `approvalKeyOf` over the pinned digests and sorted reference pins |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | Optional `identity.approvalKey` with record validation |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Stamp the approval key after approval; refuse withdrawn resumes |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-context.ts` | Modified | `item-withdrawn` refusal cause, class null |
| `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts` | Modified | `withdrawnCause`, listing derivation and caching, holds skip it; standing grant refuses a withdrawn item |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modified | Refuse `item-withdrawn` after the expiry check |
| `.skilled/skills/system-skilled-bots/runtime/lib/status-index.ts` | Modified | `approvalKey` in the summary |
| `.skilled/skills/system-skilled-bots/runtime/lib/activity.ts` | Modified | Export `runGroup`, `SinceApproval`, counting and line formatter; drop withdrawn items from Needs you |
| `.skilled/skills/system-skilled-bots/runtime/lib/status.ts` | Modified | Withdrawn item rows, hold clearing, success line, checkout scope guard |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-history.ts` | Modified | `sinceApproval` on the run detail and one text line |
| `.skilled/skills/system-skilled-bots/runtime/lib/timeline.ts` | Modified | Carry `withdrawnCause` on item entries |
| `.skilled/bin/bots.cjs` | Modified | Inbox/show withdrawn ordering and cause, status checkout scope, runs show success line |
| `.skilled/skills/system-skilled-bots/runtime/tests/*.vitest.ts`, `queue-support.ts`, `status-support.ts` | Modified | New cases and approval-aware fixtures for the new derivation |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt` | Modified | Regenerated the status block with the success line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Modified | `ItemState::Withdrawn`, `withdrawn_cause`, `since_approval` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/{timeline,context,health,mod,palette}.rs` | Modified | Fold both kinds, counts, counters and sheet row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/{timeline_event,question_card}.rs` | Modified | Group line and withdrawn card words |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/{overlay,palette}.rs` | Modified | Withdrawn panel/card wording and wrapped setting rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs` | Modified | Withdrawn never answers; refusal goes gone |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/*` | Modified/Created | Timeline, card, golden frames, fixtures |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/*` | Modified | Retaken desktop 118/119/127/128, mobile 05/12, index and contact sheet |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `bots-tui/design/DESIGN.md` | Modified | Document withdrawn, its causes and the success line |
| `specs/.../007-withdrawn-and-success-line/*` | Modified | Evidence, tasks, acceptance, goal and summary |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built test-first in worktree `761-r024-007` on the 020/014 base. New vitest cases were run on the unchanged code first and all failed (15 failing cases); new Rust cases failed to compile absent the new model fields and then failed on the old fold line before implementation. After implementation: named vitest files plus `tests/approval-ladder.vitest.ts`, `tests/activity.vitest.ts`, `tests/runner.vitest.ts`, `tests/command-assets.vitest.ts` and `tests/cli-golden-output.vitest.ts` passed 14 files / 396 tests; `npm run typecheck` exit 0; `cargo test --locked` 1191 passed, 0 failed; `cargo clippy --locked --all-targets -- -D warnings` exit 0; `cargo fmt --check` exit 0. Golden CLI output was regenerated with `BOTS_GOLDEN_UPDATE=1` and only the three status lines changed. The copied harness in `scratch/capture/` retook desktop 118/119/127/128 and phone 05/12 with `--no-window`, both runs exit 0.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Key the success window on every pinned approval digest, not BOT.md alone | A config, AGENTS.md or skill change changes the approved setup, so those runs must not share the old window; the same key drives `approval-changed` |
| Derive withdrawal on every read, never store it | Re-enabling a bot or restoring its approval turns its unexpired items open without repairing files |
| Keep the status multi-identity read scoped to the checkout's own identity for removal | Another identity's bot cannot be judged against this checkout root; only the own identity's missing `BOT.md` withdraws its items |
| Draw the group hint only when the chat pane can hold it | The 80x24 frame keeps the short `· Ctrl+P expired` hint; the 70x16 and 60x14 frames draw the counts alone so no row ends in an ellipsis |
| Wrap long setting rows in the health sheet | The `since approval` row must draw whole at 60x14 instead of clipping mid-word |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Named vitest files + approval-ladder + activity + runner + command-assets + cli-golden-output | 14 files, 396 passed, 0 failed, exit 0 |
| `npm run typecheck` | exit 0 |
| `cargo test --locked` | 1191 passed across targets, 0 failed, exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | exit 0 |
| `cargo fmt --check` | exit 0 |
| `cargo test --locked --test golden withdrawn` | 1 passed, 0 failed, exit 0; 36 blocks reviewed |
| Headless capture `--set desktop --no-window` | exit 0; shots 118, 119, 127, 128 |
| Headless capture `--set phone --no-window` | exit 0; shots 05, 12 |
| `validate.sh ... --strict` | RESULT: PASSED |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole vitest suite was not run in this worker.** The task brief restricted vitest to the acceptance-named files plus `command-assets.vitest.ts` and `cli-golden-output.vitest.ts`; the whole-suite gate remains for the conductor's merge verification. Workaround: run `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` at merge time.
2. **Baseline count before edits was not captured** for the same restriction; the final gates and red-first lines are recorded in `goal.md`.
<!-- /ANCHOR:limitations -->

---
