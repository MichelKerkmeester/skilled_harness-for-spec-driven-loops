---
title: "Review: 003-bot-page-timeline"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "003-bot-page-timeline review"
importance_tier: "normal"
contextType: "general"
---
# Review: 003-bot-page-timeline

This is a review after the merge, done as a UI reviewer on the integrated screen.

Scope:
- The child's commit is `cb1aecde1e1`, which draws the selected bot's page as one timeline. It merged in `cf9c00612fd`.
- The behaviour was then checked again at HEAD `7babf5c6a28`, after the tabs removal (005, merge `a93d5571cb9`).
- Crate: `.skilled/skills/system-skilled-bots/runtime/bots-tui` (`$C` below).

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F1 | P1 | `$C/src/state/timeline.rs:265` (`utc_day`); `$C/src/layout/chat.rs:514-516`; `$C/src/components/timeline_event.rs:127-129` (`day_name`) | Day lines and their names ("Today", "Yesterday") use UTC days, not the operator's local day. The screen already has the local zone: `lib.rs:375` `local_offset`, which `state/attention.rs:351` uses for "answered today".<br><br>Probe 500 ran with `TZ=America/Los_Angeles` at about 00:50 PST. It drew a `Today` line between a turn from 10:31 PST the day before and a run from 18:00 PST the day before. Both are "Yesterday" for the operator. UTC (probe 501) draws the same, and Amsterdam (502) happens to be right for that data. | West of UTC, every afternoon is split under a wrong "Today" line. East of UTC, the hours after local midnight are labelled "Yesterday". The page's one claim about time is wrong on a plausible path: any operator not on UTC. | Bucket by `local_day`, as attention does (offset from `state.local_offset`), in `page_lines` and `day_name`. Add a test with a fixed non-zero offset and entries on both sides of UTC midnight. |
| F2 | P2 | `$C/src/layout/chat.rs:515-521` | A day line draws only where the day changes, so the oldest day on the page has no name. In probe 300, the run from 24 Nov has no line above it; only `25 Nov` appears, under it. The mockup starts every timeline with a day line (`oneshot.js` ONE(), `{ t: 'day' }` first). | The first block's date is left to inference. | Draw the first item's day line too, or once the window is scrolled to the top. |
| F3 | P2 | `$C/src/screens/bot_page.rs` (compact page under the stacked panel) with 006's layout | On short stacked screens the page drops what REQ-001, REQ-005 and NFR-R01 promise. At 60x14 the schedule line never draws (probes 130, 330). A failed run read gives no `runs unavailable` line (probe 1101). No `stale` mark draws either. At 70x16 the same happens unless the page is expanded (121 against 320). The mockup's compact head keeps the schedule on the title row (`oneshot.js` `botPage`, `compact`). | A bot's schedule and a failed source vanish on a phone-sized terminal with no sign. | When the schedule line does not fit, fold `↻ <schedule>` and the stale or unavailable word into the title row, as the mockup does. |
| F4 | P2 | `$C/src/components/schedule_line.rs` (right part) | NFR-R01 asks for the stale mark "in the page title". The build puts `stale` at the schedule line's right edge (probe 1102: `stale · e edit · p pause`; 1103 at 70x16). | Spec wording against the build. | Amend NFR-R01 to the schedule line, or move the mark. |
| F5 | P2 | `$C/src/keys/chat.rs:118-125` (`b bot`, `ChatPick`) | **At HEAD; owner 005.** `b` on the page still opens the old "choose a bot" picker over the page (probe 513), and the footer names `b bot` at 140 and 60 columns. This phase's out-of-scope note gave "the bot picker" to 005 to delete. | It is a second bot list beside the panel, against D001's "each bot exactly once". | Delete the picker and its row as 005 planned, or record why it stays. |
| F6 | P2 | `$C/src/components/schedule_line.rs` | A `nextFireAt` in the past reads `next run 16d ago` (probe 300, fixture `show-hello-live.json`). | It reads as a contradiction. A stale index can serve a past fire. | Say `due since 16d` or `overdue`, or drop the part. |

## What holds at HEAD, and where 005 changed it

| Behaviour | 003 tip | HEAD | 005's change |
|-----------|---------|------|--------------|
| Schedule line first, then one timeline from oldest to newest, with the newest entry above the composer (AC-001) | Met | Met at 140x40 and 80x24 (probes 300, 310, 500). Order: schedule, the failed run of 24 Nov, the `25 Nov` day line, the turns, the working run, the card. The `done` run that wrote the reply folds into it. F3 covers short screens. | None |
| One read-only card per open question (AC-002) | Met | Met. One card per item; the folded `? hello asks: … · Alt+N → answer` row draws only where the timeline holds no card for that item (8001, 8002). | Made it the answer surface (004 and 005) |
| Turns on the page | All turns of the conversation | Only the shown bot's turns. 004's tip, before 005, drew `@digest …` turns on hello's page (shot 7-692a/704); HEAD does not (300). | 005 (`own_turns`) |
| Page title | `hello · <first message> · 4 messages` | `hello  Needs you · asked 17d ago … Alt+N next waiting` | 005 |
| Separate band inks (AC-004) | Met | Met. Turn band `#373737` (probe 293, `48;2;55;55;55`) against the selection band `#2a2726`. | None |
| `runs unavailable` (AC-005) | Met | Met at 140x40 (probe 1100, muted line under the schedule line); missing at 60x14 (F3) | None |
| Failed run keys `r retry · a ask why` | Met | Drawn on the entry (300); `a` and `r` are bound in Main and Page | None |
| Stale page on a failed `show` (NFR-R01) | Met | The page keeps its last good entries and shows `stale` (1102, 1103); placement per F4 | None |

## What I ran

- `cargo clippy --locked --all-targets -- -D warnings`: exit 0.
- `cargo test --locked --no-fail-fast`: exit 0. 1143 passed, 0 failed, 0 ignored. The chat binary passed 221.
- **Headless probes.** `capture.sh --no-window` only, with private tmux sockets: no window, no focus, no Orca or Paradev.
  - State: each run had a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`, deleted afterwards.
  - Binaries: a release build of HEAD, plus release builds of `cb1aecde1e1` and `692a1583627` made from `git archive` in the scratchpad.
  - Payloads: the harness's `show-hello-live.json`, plus scratch payloads for the time zone case (`tz-transcript.json`, `tz-show.json`) and a runs-error `show`.
  - Sizes: 140x40, 80x24, 70x16 and 60x14.
  - Captures: `/private/tmp/claude-501/s/689296424160/scratchpad/work/019-ui-review/shots/` (sets 1, 3, 5, 7-*, 11).
- Comment hygiene: the added lines of `cb1aecde1e1` hold no spec path, phase number or task id.

Not checked: NFR-P01 timing.

COUNTS p0=0 p1=1

## Re-check after the UI fixes

Range checked: `git diff worktrees/679-bots-claude-code-dark-match...HEAD` (618c5ce3bfe, 8261f784ec0, 12facef2960, 6dc30b1047d).

| ID | Sev | Status at HEAD | Evidence |
|----|-----|----------------|----------|
| F1 | P1 | Fixed | `local_day` moved to `$C/src/state/timeline.rs:269-274` and reads `state.local_offset`. `page_lines` buckets by it (`$C/src/layout/chat.rs:512`) and `day_name` compares against `local_day(state, state.now)` (`$C/src/components/timeline_event.rs:126-128`). No other caller of `utc_day` draws a day. Tests: `chat::timeline::day_lines_follow_the_operators_own_day` (a fixed -8 h offset, entries on both sides of UTC midnight) and the unit test `timeline_event_names_the_operators_own_day`. With `page_lines` put back on `utc_day` in a copy of the crate, `day_lines_follow_the_operators_own_day` fails (1 failed). Not seen on screen: the capture fixtures are 17 days old, so no shot can show a midnight split. |
| F5 | P2 | Fixed | 12facef2960 removed the `b` key and the picker. See the `005-remove-tabs-keymap` review. |
| F2, F3, F4, F6 | P2 | Not fixed | Untouched by this range. |

What I ran: `cargo test --locked --no-fail-fast` (1140 passed, 1 failed: the known `pty_smoke` paste flake, which passed alone), `cargo clippy --locked --all-targets -- -D warnings` (exit 0), and the mutation above in a copy under `$TMPDIR`.

COUNTS p0=0 p1=0
