---
title: "Review: 004-inline-answer"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "004-inline-answer review"
importance_tier: "normal"
contextType: "general"
---
# Review: 004-inline-answer

This is a review after the merge, done as a UI reviewer on the integrated screen.

Scope:
- `a122bf57a7c` answers an open question on its card with two presses.
- `2659e9267c8` defers the answer_flow card migration.
- It merged in `d1946ee7547` and `4df28a94b3e`, and closed in `7babf5c6a28`.
- The behaviour was then checked at HEAD `7babf5c6a28`, after the tabs removal (005, merge `a93d5571cb9`).
- Crate: `.skilled/skills/system-skilled-bots/runtime/bots-tui` (`$C` below).

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F1 | P1 | `$C/src/update/overlay.rs:254-275` (`MoveDown` and `MoveUp` call `reveal_row` on `layout::overlay::layout`, the docked list's measure, which moves `overlay_view.top` and not the page window); `:164-172` (`SendArmed` with the cursor off the card only sets `reveal`); `:443-449` (`reveal_card`) | On a card taller than its window, ↑↓ moves the cursor out of view and the window does not follow. At 70x16 and 60x14 a resting card shows `1. Approve once` and `↓ 3 more lines`.<br><br>Probe 1400 (60x14): ↓↓ puts the cursor on `2. Deny`, out of view, and nothing on screen changes. Enter arms Deny out of view: the footer turns to `Enter send armed`, but no armed row and no `armed:` line is drawn. Further Enters (probe 1401) do nothing: no `answer` call in the CLI log, no movement, the footer unchanged. Probe 1402 (70x16) shows the same ↓↓ with no visible change. At 80x24 (1403) the card fits and ↓↓ shows `❯ 2. Deny / Enter arms Deny`.<br><br>The release build of the integration before 005 (`692a1583627`, shots 14-692a) behaves the same, so this comes from this child together with 006's short page, not from 005. | It happens at two of the three target sizes. The footer names `↑↓ move` and then `Enter send armed`, and both look dead. The operator arms a reply they cannot see and then cannot send or see it. No blind send happens, because the out-of-view guard holds. | On the card, move `chat_view.scroll_from_bottom` so the cursor row is drawn (the card counterpart of `reveal_row`). Make the `SendArmed` out-of-view branch scroll to the armed row rather than calling `reveal_card`, which ends on the same place. Add a 60x14 key test: ↓↓ then Enter then Enter writes `deny` once, and each step draws the cursor row. |
| F2 | P2 | `$C/src/components/scroll_marker.rs:126`; `$C/src/keys/chat.rs:84`, `:210` | A card cut by its window shows `↓ 3 more lines · Ctrl+O read all`. While the card holds the keys, Ctrl+O is not bound: only the Page row and the typing Composer row bind it. Probe 510 (70x16) shows that Ctrl+O changes nothing. | A key named on screen does nothing. | Draw the card's own marker without the Ctrl+O part (for example `↓ 3 more · ↑↓`), or bind Ctrl+O in the card context. |
| F3 | P2 | `004-inline-answer/acceptance-criteria.md:21`, `:41`, `:84-88`; `implementation-summary.md:26` | `7babf5c6a28` made AC-001 Met. The closure still reads "Closeable: No, AC-001 is carried by 005". The metadata says `Status: Implemented` and `completion_pct: 95`, while `spec.md` says Complete. | The packet contradicts itself about closure. | Set the closure to Yes with the 57-pass evidence, `completion_pct: 100`, and Status Complete. |

## Acceptance criteria and requirements on the real screen at HEAD

| Item | Verdict | Evidence |
|------|---------|----------|
| AC-001, the 46 tests on the card | Met at HEAD | answer_flow 57 passed. 005 moved the tests onto the card. Before 005 they ran on the docked panel, per D012. |
| AC-002 / REQ-002, Enter arms and then sends | Met where the card fits; see F1 below 24 rows | Probes 301 and 311 show the first Enter drawing `❯ 1. Approve once` and `armed: Approve once · Enter sends it · Esc takes it back`. Probe 400 shows the second Enter writing `answer --scope once … approve` once. A free question arms nothing on Enter (91405, `1-4 picks a reply · Enter sends it`). `1` arms `email` and Enter sends it (951, 952). |
| AC-003 / REQ-003, the composer never answers | Met | `composer_never_answers` passes. The page's Enter opens typing (`Enter type`). |
| AC-004 / REQ-004, a grant is never the default and keeps its confirm | Met | Probe 91401: the first Enter arms `Approve once`. Probe 950 and 954: the grant row, armed and then sent, opens `Approve this and stop asking …? Enter confirms · Esc back · nothing is written yet`, and no answer is logged. |
| AC-005 / REQ-005, receipt and follow | Met | Probes 304, 314 and 324: `⊘ Denied · next: digest asks Which channel? · Alt+N`; hello moves to Done and the panel opens Done to keep it. Probes 400 and 403 show `✓ Approved once · next: …`. |
| AC-006 / REQ-006, Alt+N | Met | Probes 300, 310, 320 and 330 land on hello's card in rank order, with the stacked page expanded below 100 columns. |
| AC-007 / REQ-007, expired while armed | Met by test | `expired_while_armed` and `an_expired_item_never_arms` pass. The harness cannot expire an item between two key presses. |
| One-press `y` and `n` | Accepted | `y` writes `approve --scope once` in one press (955) and `n` denies (304). The spec keeps their meaning ("`y` and `n` keep their meaning") and the footer names both. |

Harness note: the fixture CLI never closes an answered item. The next refresh still lists the item open, so about 2 seconds after a send the card returns and the receipt clears (probe 401 against 400). With the real runtime the item closes, so this is not a defect.

**What 005 changed:** it removed the docked panel and the off-card path to it. It moved the 46 tests onto the card, so AC-001 closed. It added `Tab bots` to the card's footer, and it brings the card back when its conversation lands (its F19). The F1 cursor and window gap is the same before and after 005. 005's own review recorded the docked `reveal_row` as its P2 F6 but not this effect.

## What I ran

- `cargo clippy --locked --all-targets -- -D warnings`: exit 0.
- `cargo test --locked --no-fail-fast`: exit 0. 1143 passed, 0 failed, 0 ignored. answer_flow 57, render_keys 109, lib 590.
- **Headless probes.** `capture.sh --no-window` only: no window, no focus.
  - State: each run had a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`, deleted afterwards.
  - CLI calls: read from each shot's fixture log, copied into the capture folder as `<shot>.cli.log`.
  - Binaries: release builds of HEAD, `2659e9267c8` and `692a1583627`.
  - Payloads: a grant inbox built from `tests/fixtures/payloads/inbox.grant.json` with a live expiry.
  - Sizes: 140x40, 80x24, 70x16 and 60x14.
  - Captures: `/private/tmp/claude-501/s/689296424160/scratchpad/work/019-ui-review/shots/` (sets 3, 4, 5, 9, 10, 13, 14, 14-692a).
- Comment hygiene: the added lines of `a122bf57a7c` hold no spec path, phase number or task id.

COUNTS p0=0 p1=1

## Re-check after the UI fixes

Range checked: `git diff worktrees/679-bots-claude-code-dark-match...HEAD` (618c5ce3bfe, 8261f784ec0, 12facef2960, 6dc30b1047d).

| ID | Sev | Status at HEAD | Evidence |
|----|-----|----------------|----------|
| F1 | P1 | Fixed | ↑↓ on the card now set `follow` (`$C/src/update/overlay.rs:280`, `:292`), and `reveal_cursor` moves `chat_view.scroll_from_bottom` so the card window draws the cursor's reply (`overlay.rs:472-490`, window maths in `$C/src/layout/chat.rs:904-990`, `card_window_end`, `cursor_scroll` and `card_window`). An arming Enter on an unseen reply now moves to it and arms nothing (`overlay.rs:156-161`), and the armed Enter off the card follows instead of calling `reveal_card` (`overlay.rs:186-189`). The footer drops `Enter send armed` while the armed reply is not drawn (`$C/src/components/footer_keys.rs:51-71`). Tests: `answer_flow::card::the_cursor_stays_in_view_at_60x14` and `..._at_70x16` (↓↓, Enter, Enter writes `deny` once, and each step draws the cursor row). With the `reveal_cursor` call removed in a copy of the crate, both fail (2 failed). Headless capture at 60x14 (shots 95 and 96): the fixture's card is expired, so it has no cursor, but ↓↓ brings all three replies and the status line into view where the resting card showed `1. Approve once` and `↓ 3 more lines`. |
| F2 | P2 | Not fixed | Shot 95 still draws `↓ 3 more lines · Ctrl+O read all` on the card at 60x14. |
| F3 | P2 | Not checked | The closure metadata was not reread in this pass. |

What I ran: `cargo test --locked --no-fail-fast` (1140 passed, 1 failed: the known `pty_smoke` paste flake, which passed alone), `cargo clippy --locked --all-targets -- -D warnings` (exit 0), the mutation above, and `capture.sh --no-window` with the release build of HEAD and a fresh `$TMPDIR` state root and home.

COUNTS p0=0 p1=0
