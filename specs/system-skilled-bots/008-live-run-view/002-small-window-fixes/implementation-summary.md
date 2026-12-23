---
title: "Implementation Summary"
description: "Every question can be answered and every value read in a small window. The final gate is still open."
trigger_phrases:
  - "small window fixes implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/002-small-window-fixes"
    last_updated_at: "2026-12-23T02:10:36Z"
    last_updated_by: "claude-code"
    recent_action: "Recorded in ADR-001 what the new card replaced"
    next_safe_action: "Test the send at each size, then run the final gate"
    packet_purpose: "Purpose: The operator can read and answer every question, see who waits and read every value in full at any window size from 24 columns by 8 rows."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/008-live-run-view/scratch/workflows/parallel-1.js"
      - "specs/system-skilled-bots/008-live-run-view/002-small-window-fixes/tasks.md"
      - "specs/system-skilled-bots/008-live-run-view/decision-record.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-small-window-fixes"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "91cef1fb-9294-4373-b11e-7a05132c3c90"
      workspace: "/Users/michelkerkmeester/worktrees/public/795-live-run-view"
      savedAt: "2026-12-22T17:44:24Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 90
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
| **Spec Folder** | 002-small-window-fixes |
| **Completed** | Built 2026-12-22, not closed: the final gate is open |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

In a small terminal window you can now read and answer every question, see who waits and read every value in full. A number typed at a waiting question also answers it instead of going to the bot as a chat message.

### Phase 2: small-window-fixes

An answer is sent only after every line of the question was drawn, and only after two presses. The answers and the send line stay in place while the question scrolls. A waiting question of the shown bot opens by itself, with one answer per line, and takes a click.

Below 60 columns you see the list or the page, and Tab switches. A bot name gets the whole first line of its row. Key hints get shorter before they are dropped. A failed read of the questions is named in the top line. Run detail, health, help, first run and the command menu wrap their text instead of cutting it.

### Files Changed

Paths stand under `.skilled/skills/system-skilled-bots/`.

| File | Action | Purpose |
|------|--------|---------|
| `runtime/bots-tui/src/` (`app.rs`, `model.rs`, `components/`, `keys/`, `layout/`, `screens/`, `state/`, `style/`, `text/`, `update/`) | Modified | The early answer fix, REQ-022 and the five units |
| `runtime/bots-tui/tests/` and `tests/golden/*.txt` | Modified | New tests and recorded frames |
| `runtime/bots-tui/design/` (`DESIGN.md`, `mockups.md`, `chat-mockups.md`) | Modified | The new layout rules and frames |
| `runtime/bots-tui/README.md`, folder READMEs, `USER-GUIDE.md`, `ARCHITECTURE.md`, `skilled-bot-status/references/terminal-screen.md`, feature catalog, playbook | Modified | The documents of `plan.md` section 5 |

Later phases of the packet change some of the same files in this worktree.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The units were built in copies, merged into the worktree file by file and then reviewed. The reviewer fixed two serious faults: a closed question could show answers without its question line in a short window, and the health sheet showed no key at 24 columns. The corrected `phone-grid.md` scenario then ran in a real terminal with the test executor at 46x36, 92x12, 40x24 and 24x24 (task T066). No paid model was used. The last test runs are in the table below.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| All five small window changes, with the list or the page below 60 columns | The operator approved them (Q002). It replaces the list above the page |
| Alt+N before the first questions read holds the keys | No question could open yet, so a number went to the bot as a message |
| A waiting question of the shown bot opens by itself and takes clicks | The operator typed an answer at an unopened question and it went to the bot (REQ-022) |
| Send only after the whole question was drawn, on the second press | A burst of Enter could send a question nobody saw |
| The first key hint always stays. A status that does not fit beside it is cut or left out | The way out must stay visible from 24 columns |
| Below 60 columns a warning such as `status failed` wins over `N failed` | Without it the warning showed nowhere at 24x8 |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `cargo test --locked --no-fail-fast` on the crate, 2026-12-22 on the uncommitted tree | Exit 0, 1388 passed, 0 failed, 1 ignored (golden). It includes tests of later phases |
| The same with `NO_COLOR=1` | Exit 0, 1388 passed, 0 failed, 1 ignored |
| `cargo clippy --locked --all-targets -- -D warnings` and `cargo fmt --check` | Both exit 0 |
| Searches of `plan.md` section 5 documents for the removed layout | Print nothing |
| Real terminal, `phone-grid.md` at four sizes | Every frame matched, recorded in task T066 |
| Comparison of the two design copies, 2026-12-23 | Both `diff` commands print nothing |
| Release build | Not run. Waits for the final gate |

### Baseline before the first change

`cargo test --locked --no-fail-fast --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml`, 2026-12-22, exit 0.

| Test target | Passed | Failed | Ignored |
|-------------|--------|--------|---------|
| lib unit tests | 640 | 0 | 0 |
| bin unit tests (`bots_ui`) | 0 | 0 | 0 |
| `answer_flow` | 62 | 0 | 0 |
| `architecture` | 6 | 0 | 0 |
| `chat` | 226 | 0 | 0 |
| `cli_client` | 21 | 0 | 0 |
| `conversations` | 11 | 0 | 0 |
| `design_md` | 4 | 0 | 0 |
| `end_to_end` | 21 | 0 | 0 |
| `gallery` | 5 | 0 | 0 |
| `golden` | 11 | 0 | 1 |
| `interposer` | 5 | 0 | 0 |
| `notices` | 1 | 0 | 0 |
| `panes` | 86 | 0 | 0 |
| `pty_smoke` | 35 | 0 | 0 |
| `render_keys` | 124 | 0 | 0 |
| doc tests | 0 | 0 | 0 |
| Total | 1258 | 0 | 1 |

### Changed frames at 80x24 and 120x40

Compared with the recorded frames of the base commit. Each name stands for its color, mono and ascii entries. A frame can stand in more than one line. The lines sort the frames by the place of the change, and the changed text was not read frame by frame for this list.

- **REQ-005, the top line names the failed count.** At 80x24 and 120x40: `Chat, loading` `Chat, empty` `Chat, loaded` `Chat, composing` `Chat, sending` `Chat, reply arrived` `Chat, parked with its item id` `Chat, failed with its reason` `Chat, redacted reply` `Chat, unanswered message` `Chat, stale with the rows kept` `Chat, load error with no rows` `chat: the transcript viewer` `Page, every read landed` `Page, only the inbox read` `Page, empty reads` `Header, status failed, rows kept` `Palette and help, filtered` `chat: the transcript's first message` `tiers: the page` `tiers: chat` `tiers: chat composing` `tiers: transcript viewer` `tiers: composer`. At 80x24 only: `chat: the empty draft hint` `chat: the draft after one character` `chat: a send in flight with no draft` `chat: a send at the tool step` `chat: a run stopped by you` `chat: typing zq7` `chat: typing hi` `chat: typing left with hi kept` `chat: typing under the palette` `chat: typing on another tab` `chat: the transcript fixture` `bot page: the timeline` `bot page: a live bypass` `bot page: runs unavailable` `bot page: the card armed` `bot page: the receipt` `chat: a rendered reply with a highlighted block` `chat: typing an empty draft` `chat: typing ac` `chat: typing abc` `chat: typing hello` `chat: the working line three seconds in` `chat: the main chat at the mockup size` `chat: a refused send at the mockup size` `chat: ten messages` `chat: a three line transcript` `chat: a transcript with a fourth line` `chat: a four line transcript that fits` `chat: one numbered message` `chat: two numbered messages` `chat: three numbered messages` `chat: four numbered messages` `chat: five numbered messages` `chat: six numbered messages` `chat: a long message among three` `first run: a repository with a bot` `sweep: chat with a non-ascii message` `sweep: chat typing a non-ascii draft` `sweep: the palette over the page` `sweep: the approval prompt` `sizes: the page` `sizes: a failed status read` `sizes: the chat composer` `composer: the rules at the six-row threshold`.
- **REQ-012 and REQ-013, a bot row gives the name the first line and opens the second with the age.** At 80x24 and 120x40: `Chat, loading` `Chat, empty` `Chat, loaded` `Chat, composing` `Chat, sending` `Chat, reply arrived` `Chat, parked with its item id` `Chat, failed with its reason` `Chat, redacted reply` `Chat, unanswered message` `Chat, stale with the rows kept` `Chat, load error with no rows` `Page, every read landed` `Page, only the inbox read` `Page, empty reads` `Header, status failed, rows kept` `Palette and help, filtered` `chat: the transcript's first message` `tiers: the page` `tiers: chat` `tiers: chat composing` `tiers: composer`. At 80x24 only: `chat: the empty draft hint` `chat: the draft after one character` `chat: a send in flight with no draft` `chat: a send at the tool step` `chat: a run stopped by you` `chat: typing zq7` `chat: typing hi` `chat: typing left with hi kept` `chat: typing under the palette` `chat: typing on another tab` `chat: the transcript fixture` `bot page: the timeline` `bot page: a live bypass` `bot page: runs unavailable` `bot page: the card armed` `bot page: the receipt` `chat: a rendered reply with a highlighted block` `chat: typing an empty draft` `chat: typing ac` `chat: typing abc` `chat: typing hello` `chat: the working line three seconds in` `chat: the main chat at the mockup size` `chat: a refused send at the mockup size` `chat: ten messages` `chat: a three line transcript` `chat: a transcript with a fourth line` `chat: a four line transcript that fits` `chat: one numbered message` `chat: two numbered messages` `chat: three numbered messages` `chat: four numbered messages` `chat: five numbered messages` `chat: six numbered messages` `chat: a long message among three` `first run: a repository with a bot` `sweep: chat with a non-ascii message` `sweep: chat typing a non-ascii draft` `sweep: the palette over the page` `sweep: the approval prompt` `sizes: the page` `sizes: a failed status read` `sizes: the chat composer` `composer: the rules at the six-row threshold`.
- **REQ-009, the new order of the key hints.** At 80x24 and 120x40: `Chat, composing` `Chat, sending` `Palette and help, filtered` `bands: every size with no read landed` `panel: the decision prompt` `panel: the choice prompt` `panel: the typed answer` `panel: a sending answer` `panel: a refused answer` `panel: a gone answer` `panel: an item with a grant` `panel: the grant confirm line` `panel: a bypass on offer` `panel: the bypass confirm line` `panel: a long question scrolled` `answer: the command to re-run` `palette: the filtered menu` `tiers: chat composing` `tiers: answer panel` `tiers: command menu` `tiers: help` `tiers: composer`. At 80x24 only: `chat: the empty draft hint` `chat: the draft after one character` `chat: a send in flight with no draft` `chat: a send at the tool step` `chat: a run stopped by you` `chat: typing zq7` `chat: typing hi` `chat: typing under the palette` `chat: typing on another tab` `chat: the menu lists conversations` `chat: typing an empty draft` `chat: typing ac` `chat: typing abc` `chat: typing hello` `chat: the working line three seconds in` `chat: the main chat at the mockup size` `chat: a refused send at the mockup size` `first run: the page` `first run: the index line says built` `first run: no status read yet` `sweep: chat typing a non-ascii draft` `sweep: the palette over the page` `sweep: the approval prompt` `sizes: the chat composer` `composer: the rules at the six-row threshold` `keys: the chat footer in typing` `keys: the chat footer with a send in flight` `keys: the prompt with no choice` `keys: the prompt with choices` `banner: one pending approval` `banner: two pending approvals` `banner: the answered item left out` `answer: the decision prompt` `answer: the choice prompt` `answer: a send in flight` `answer: a refusal keeps the item` `answer: an expired item` `answer: the standing grant` `answer: the typed line under a re-run` `help: the keys on chat` `help: the keys on activity` `help: the keys on a short inbox` `palette: the routines menu` `palette: a filter that matches nothing` `palette: the body draws blank beside it` `withdrawn: the card` `withdrawn: the run detail success line`.
- **REQ-022, a waiting question shows one answer per line and the rows above it move.** At 80x24 and 120x40: `Chat, empty` `Chat, loaded` `Chat, composing` `Chat, sending` `Chat, reply arrived` `Chat, parked with its item id` `Chat, failed with its reason` `Chat, redacted reply` `Chat, unanswered message` `Chat, stale with the rows kept` `chat: the transcript viewer` `chat: the transcript's first message` `tiers: chat` `tiers: chat composing` `tiers: transcript viewer` `tiers: composer`. At 80x24 only: `chat: the empty draft hint` `chat: the draft after one character` `chat: a send in flight with no draft` `chat: a send at the tool step` `chat: a run stopped by you` `chat: typing zq7` `chat: typing hi` `chat: typing left with hi kept` `chat: typing on another tab` `chat: the transcript fixture` `bot page: the timeline` `bot page: a live bypass` `bot page: runs unavailable` `chat: a rendered reply with a highlighted block` `chat: typing an empty draft` `chat: typing ac` `chat: typing abc` `chat: typing hello` `chat: the working line three seconds in` `chat: the main chat at the mockup size` `chat: a refused send at the mockup size` `chat: ten messages` `chat: a three line transcript` `chat: a transcript with a fourth line` `chat: a four line transcript that fits` `chat: one numbered message` `chat: two numbered messages` `chat: three numbered messages` `chat: four numbered messages` `chat: five numbered messages` `chat: six numbered messages` `chat: a long message among three` `sweep: chat with a non-ascii message` `sweep: chat typing a non-ascii draft` `sizes: the chat composer` `composer: the rules at the six-row threshold` `panel: the bypass confirm line` `panel: a long question scrolled`.
- **REQ-014 and REQ-015, run detail keeps the whole answer and wraps values.** At 80x24 only: `withdrawn: the run detail success line`.
- **REQ-016, help says how many lines are below.** At 80x24 and 120x40: `tiers: help`. At 80x24 only: `help: the keys on chat` `help: the keys on activity` `help: the keys on a short inbox`.
- **REQ-017, the command menu uses plain words.** At 80x24 and 120x40: `palette: the filtered menu` `tiers: command menu`. At 80x24 only: `chat: typing under the palette` `chat: the menu lists conversations` `sweep: the palette over the page` `palette: the routines menu` `palette: the body draws blank beside it` `palette: the confirm line waits` `palette: a short panel gives the confirm line the view` `palette: a long bot id wraps in the confirm line` `palette: a confirm line the view cannot hold`.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Another identity can hold the message box.** While the first questions read has failed, `asks_unread` in `src/update/lists.rs` does not check the identity of a status row. An open question of another identity with the same bot id then holds your message with `Questions not read`.
2. **Some copies are not exact.** The review reported that a long value copied from run detail carries a line break, a wrapped code line can lose a space and a wrapped quote keeps its marks.
3. **Very narrow windows cut text.** At 24 columns the unread line reads `Open question…`, and long names that differ only in the middle look the same. The command menu words are cut at 40 columns and absent at 24.
4. **Very short windows hide answers.** The review reported that at 24x8 an open question with five answers shows two and does not say that more follow.
5. **Phase 008 replaced the question card and the footer rule.** ADR-001 in `decision-record.md` replaces AC-003, AC-008 and AC-009 with AC-023 to AC-025. The operator has not reviewed that decision. The tests that sent an answer at each size went with the old card. `tests/answer_sizes.rs` took their place (AC-002).
<!-- /ANCHOR:limitations -->

---


