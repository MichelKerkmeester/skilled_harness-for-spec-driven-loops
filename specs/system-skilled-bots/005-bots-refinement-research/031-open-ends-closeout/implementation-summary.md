---
title: "Implementation Summary"
description: "The red CI checks pass locally, every bots phase and parent reads Complete, and the terminal screen gives run reasons in plain words."
trigger_phrases:
  - "open ends closeout implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout"
    last_updated_at: "2026-12-22T04:51:49Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the packet with all nine criteria Met"
    next_safe_action: "None, the software factory work gets its own packet"
    packet_purpose: "Purpose: Every open end of `system-skilled-bots` is closed with evidence or carries a written reason for staying open."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout/goal.md"
      - "specs/system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout/tasks.md"
    session_dedup:
      fingerprint: "sha256:7f0fcb80d6dde4d425b8adb53f12891e38ea28462dfbccd3bdb4a51816bdaf3f"
      session_id: "scaffold-031-open-ends-closeout"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "af92fce5-4033-43d8-bc48-d2fec6e61c2f"
      workspace: "/Users/michelkerkmeester/worktrees/public/789-bots-open-ends-closeout"
      savedAt: "2026-12-22T04:51:49Z"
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
| **Spec Folder** | 031-open-ends-closeout |
| **Completed** | 2026-12-22 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The checks that were red on main pass on this tree, every phase and parent of the bots skill reads Complete, and the terminal screen tells you why a run ended in plain words.

**CI.** Eight workflows failed on main for causes that had nothing to do with each other. Another session repaired them on main while this packet was in review, and by your answer main's versions were kept. This packet adds what main lacked: valid test types in the deep-loop runtime, a sign-in stub for one more test, a narrower rewrite replay, a check that a new phase names its parent and two deadlines a busy machine can keep.

**Terminal screen.** A run that hit its limit reads `Ran out of time` in the attention list, the sidebar, the timeline, the activity rows and the run menu. A code the table does not know still prints as itself. A bot that never ran opens its page on its name instead of two lines halfway down.

**Channel setup.** The docs, the hints and the refusals all say `bots setup channel <channel>`. The old order still works.

**Phases.** One run of both whole suites closed the 17 phases that waited for it, then the parents above them. `004-continuous-improvement` is closed at cycle 06 on your answer.

**Live checks.** The Seatbelt probe has a row for claude, opencode and pi: each starts, does not nest and is confined. A bot cannot start a Claude cloud task, because `--cloud requires an interactive terminal`. The same command under a pseudo-terminal started one session. Delegation stays off.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs`, `.skilled/commands/bots/schedule.md`, `.skilled/skills/system-skilled-bots/runtime/lib/` | Modified | Refusals and hints name `setup channel` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/` | Modified | Plain reason words, the empty page, their tests and goldens |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modified | The renamed hints, and two longer deadlines in `delegate.vitest.ts` |
| `.skilled/skills/system-skilled-bots/` docs and metadata | Modified | One command name, corrected line pointers in `ARCHITECTURE.md` and version 1.0.3.0 |
| `.skilled/skills/system-skilled-bots/changelog/v1.0.3.0.md` | Created | The release note for the above |
| `.skilled/skills/system-deep-loop/runtime/tests/` | Modified | Test type fixes in ten files, one of them with a `security` stub |
| `.skilled/skills/sk-doc/scripts/tests/test_doc_rewrite_guard.py` | Modified | Replays only the file the case reads |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/test-phase-system.sh` | Modified | Checks the parent id of an appended phase |
| `.skilled/bin/lib/compiled-routing/activation/system-skilled-bots/manifest.json` | Regenerated | Matches the edited skill |
| `specs/system-skilled-bots/` 003, 004 and 005 | Modified | Closing evidence, statuses and phase maps |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Both whole suites ran on the unedited tree first, so a later failure could be told apart from an old one. Every red check was reproduced locally from its CI log before it was changed. Then main was merged in twice, with main's version kept in each of the 30 conflicts. The suites then ran on the edited tree, the waiting phases were closed on that run, and the suites and the CI commands were rerun on the merged tree.

An independent read-only review followed. All three parts, the code and both halves of the docs, ended APPROVED with no P0 and no P1. The rounds before it asked for changes in the docs, and those were made. The last round left four P2 suggestions, which are applied.

### Deviations from the plan

- The review ran through the Pi CLI on DeepSeek V4.1 Flash instead of the `@review` agent, because your standing rule allows no native agent worker. It ran in rounds, and the docs were split in two after the first.
- The red CI list grew from four jobs to eight workflows once the baseline suites had run.
- `npm run typecheck:tests` in the deep-loop runtime was broken by an earlier commit and is fixed here, though no workflow runs it.
- The empty bot page was moved to the top of the page, because its own spec asked for that and the code did not do it.

### Skill updates

`system-skilled-bots` is at 1.0.3.0. Edits in other skills touch tests only and change no behaviour a user sees.

### Browser testing

Not applicable. The change has no web page, and the terminal screen is covered by the crate's frame tests.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One whole-suite run closes many phases | The phases waited for the same run, so running it once from the final state answers all of them. |
| Main's version wins each merge conflict | CI already passed with it. It is Q001 in `decision-record.md`. |

### Mockup gaps left as they are

Each row is a difference between the bots screen and the four approved mockups that the phases of `003-openbot-parity-build/020-terminal-ux-build` recorded.

| Gap | Recorded in | Why it stays |
|-----|-------------|--------------|
| No outer border, so right-aligned text sits two columns further right | 013, 015 | The app has no outer border by design |
| The `▾` caret before an open group heading | 013, 015 | It is the app's fold mark and shows the group can close |
| Run event wording and the `PgUp  N earlier` count | 013, 015 | Both come from the run log and the fixture data, not from layout |
| The title stays on its rule under 24 rows | 015 | A divider row of its own would cost a short terminal one row of its list |
| `Retry in progress` where mockup 3 reads `No retry in progress` | 016 | The capture data holds a run that is retrying, so the screen is right |
| Shot 132's header has no `Updated` age | 016 | It is a state of that capture, not a layout gap |
| `Upload timed out` in mockup 3 | 016 | The run record holds the code `timeout` and no cause. The screen now reads `Ran out of time` instead of the raw code |
| `Git rejected the push` and its two detail lines in mockup 4 | 018 | No run record carries that text, so the screen reads `Postcheck failed` |
| Clock times, the schedule day and the header age | 018 | They follow the moment of capture |
| The bypass mark can lag a revoke made in another terminal by up to 30 seconds | 017 | The screen reads grants every 30 seconds, and `r` reads at once |
| Mockups 1 and 2 still draw the old `WRITE` chip | 019 | They are the approved record, and 019 leaves a redraw to the operator |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Acceptance criteria | 9 of 9 Met, none waived, in [`acceptance-criteria.md`](./acceptance-criteria.md) |
| Whole suites | Both runs of 2026-12-22 were made in three shards on the tree merged with main. Bots, on `c113ae494f4`: 3,558 passed, 9 skipped, 0 failed. After it only documents and workflow files changed, and the four bots test files that read the documents were rerun: 110 passed. Deep-loop, on `1c6480cd67f`: 4,694 passed, 10 skipped, 0 failed. Both suites ran once more on the closing commit `f221b61339c` while another session used the machine. Three tests failed there: a codex deadline case in `delegate.vitest.ts`, the live tree facts case and one account switch case in `quota-failover-run.vitest.ts`. The codex case had a tenth of a second to start, so its deadline was raised like its neighbour's. All three files were then rerun whole and print 0 failed |
| Terminal crate in UTC | 1,258 passed, 0 failed, 1 ignored, on 2026-12-22 after the last edit |
| `cargo fmt --check`, clippy with `-D warnings`, the bots typecheck, the deep-loop typecheck and `typecheck:tests` | Exit 0 |
| Formerly red CI commands | Every group exits 0 on 2026-12-22, the design copy step and the five OpenCode battery unit test files (77 passed) among them. |
| Packet validation | `RESULT: PASSED` for this packet and the edited packets |
| Independent review | Approved, no P0 or P1. Its last four P2 suggestions are applied |
| GitHub Actions on main | On main before this change, seven of the eight formerly red workflows were green at `32369991397`. `Bots Runtime Tests` failed there, and no run of it exists yet for main's fix `8d673fa2f1b` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **CI has not run on this change.** Every command passes on macOS here. The push to main is the first Linux run.
2. **A bot cannot start a Claude cloud task.** `claude --cloud` needs an interactive terminal. It started one session under a pseudo-terminal. The routine `/fire` route is untested.
3. **Codex cloud is untested.** The installed codex has no `codex cloud`, so that leg stays open.
4. **The improvement loop's held work is not built.** File locks for `routine-state.ts` and `run-record.ts`, a chain recovery sweep and seven cycle 04 P2s are listed in `004-continuous-improvement` and need their own packet.
5. **Boxes stay open in some Complete phases.** Outside this packet, 48 `goal.md`, 149 `plan.md` and 24 `tasks.md` files under 001, 003, 004 and 005 hold at least one unticked box, while their packets read Complete on their acceptance criteria. They were not reopened. Two boxes in `019/005` stay open for reasons written in its `tasks.md`.
6. **The local OpenCode battery fails on 2.5.1.** The installed version has a built-in `automation` namespace the battery does not know. CI pins 2.3.2.

### Next steps

1. Read the workflows on GitHub after the push, `Bots Runtime Tests` first.
2. Start the software factory packet: bots that run graph loops over spec packets, with cloud agents connected to GitHub and ClickUp.
<!-- /ANCHOR:limitations -->

