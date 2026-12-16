---
title: "Review: 002-grouped-panel"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "002-grouped-panel review"
importance_tier: "normal"
contextType: "general"
---
# Review: 002-grouped-panel

This is a review after the merge, done as a UI reviewer on the integrated screen. The child merged into the integration branch without the independent review the other parts got.

Scope:
- The child's commits are `67929edcbbe`, which removes the light theme, and `7a9f129f6c9`, which adds the grouped panel and the header line. They reached the redesign branch in `16fd084362d`.
- The behaviour was then checked again at HEAD `7babf5c6a28`, after the tabs removal (005, merge `a93d5571cb9`) landed on top.
- Crate: `.skilled/skills/system-skilled-bots/runtime/bots-tui` (`$C` below).

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F1 | P1 | `$C/src/components/sidebar.rs:579-583` (`page_title_line`, added by 005 in `8b82321db68`); `$C/src/style/sheet.rs:119` (`row_picked` is `bold().reversed16()`) | **Introduced by 005; 002's D004 rule no longer holds at HEAD.** At 16 colours and in mono, the page title draws the bot's name in reverse video on every frame, whichever zone has focus. With the panel focused, the screen shows two reverse-video names: the panel's selected row and the page title. Probes: 602 (80x24, `TERM=xterm`), 604 (140x40), 605 (`--mono`), 606 (`NO_COLOR=1`, 60x14) and 607 (70x16). Each shows `ESC[1;7mhello` on the panel row and again on the title row. At 002's own tip (`7a9f129f6c9`, shot 7-7a9f/700) the title drew bold only, with no reverse. The `reversed16` on `row_picked` itself came from this child (`git log -S` names `7a9f129f6c9`). 005's title reused that role for a name that is not a selection. | D004 put reverse video on the selected name "only in the focused zone", because two equal marks "hid which zone the keys act on". Every 16-colour, `--mono` or `NO_COLOR` user now sees two marks while the panel holds the keys. | Draw the title name with `row` plus bold, not `row_picked`. Or apply reverse only when `state.zone` is the page. Add a tier test: the panel is focused at 16 colours, and exactly one cell run carries `REVERSED`. |
| F2 | P2 | `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md:46` (written by 006 in `3dcc12e7555`) | AC-003's amended sweep and AC-012's `rg -n -i 'light\|theme-list' …/screenshots` now print one line: "the light theme is removed, so the light shots 92 and 104 stay out of the shot list". The allowed filter has `light theme was removed`, not `is removed`. | Two of this child's Met rows fail their own command at HEAD. | Reword the line without "light", or add the phrase to the documented filter. |
| F3 | P2 | `$C/src/components/sidebar.rs:489` (`panel_name_line`: `gap … .max(1)` then `clip_spans`) | When a long name leaves no room for its age, the age is cut mid-token rather than dropped. At 100x30 (probe 810030, side panel 25 columns wide), rows read `? triage-failed 30m…` and `✗ nightly-report 1h…`. | `30m…` reads as a different age. The rule is that no text is clipped mid-word. | Drop the age whole when name, one blank and age do not fit; clip the name before the age. |
| F4 | P2 | `$C/src/components/header.rs:300-307` (`top_bar`) | Header segments are placed without a fit check. Below about 48 columns a segment is cut mid-word: `bots  ? 3 need you · ◐ 1 work` at 30x10 (probe 8004), and a lone `◐` at 24x8 (8003). At 60, 70 and 80 columns the line fits. | A count with no number, or a cut word, misreads the state. | Add a segment only when it fits whole; otherwise stop. |
| F5 | P2 | `$C/src/screens/bot_panel.rs:88-94`; `$C/src/update/mod.rs:556-560` | A folded group (Scheduled, Done, Idle) opens only by a mouse click on its heading, and mouse input is opt-in. Two keyboard paths exist. ↑↓ walks into a folded group and opens it while its bot is shown (probe 201, `▾ Idle 1`). The folded heading stays a single row otherwise. The mockup (`oneshot.js` `panelEntries` and `key`) makes each quiet heading a cursor stop: Enter or → opens it and ← folds it. | It is hard to see a quiet group's members without walking bot by bot. This is minor, because the walk does reach every bot. | Give quiet headings a cursor stop with Enter/→/← as in the mockup, or accept this and note the deviation in the summary. |
| F6 | P2 | `$C/src/state/attention.rs:520-538` (`step_order`) | ↓ on the last bot wraps to the first (probe 202: from `inbox-triage` in Idle to `hello` in Needs you). The mockup clamps. | This is a small surprise on a long list. | Clamp at both ends, or keep the wrap and say so in the help text. |
| F7 | P2 | `$C/src/update/reads.rs:56-61` (board fetch after the merged refresh) | A bot whose only schedule source is the board (`bots list`) is grouped Done for about the first 5 seconds after launch, then moves to Scheduled. Probes 1610 to 1650 (1 to 5 s) show `▾ Done 2`. Probe 1660 (6 s) shows `▾ Scheduled 1` with `archive`. The cause is UNKNOWN: the board fetch is issued in `refresh`, but no board row had landed in the first poll window. Confirming it needs a call log with timestamps. | On first paint the panel puts a bot in the wrong group. Real Activity reads usually carry a scheduled row too, which hides this. | Find why the first board read lands late, and add a test that lands status, inbox and board together and asserts Scheduled. |
| F8 | P2 | `002-grouped-panel/acceptance-criteria.md:21`, `:92-94` | The closure still says "Closeable: No / Nothing is built yet", and the frontmatter says `completion_pct: 0`. The metadata says Complete and every row says Met. | The packet contradicts itself. | Reconcile the closure statement and the frontmatter. |

## What holds at HEAD, and where 005 changed it

| Behaviour | 002 tip | HEAD | 005's change |
|-----------|---------|------|--------------|
| Each bot once, in its most urgent group (AC-001) | Met | Met. Probe 101 (140x40, 9 bots): `triage-failed` has a failed run and an open item, and stands only in Needs you. | None |
| Group order and folds | Met | Met. Needs you, Failed and Working are open. Done and Idle are folded unless they hold the shown bot (`▸ Idle 1`, `▾ Done 2` with archive shown). Within a group, the newest change comes first: hello 2m, digest 9m, triage-failed 30m. | None |
| Header line (AC-002) | Met | Met at 80, 70 and 60 columns: `bots  ? 3 need you · ◐ 1 working · ✗ 2 failed  read 2s ago`. `status failed` takes the right edge when the read fails (probe 1104). F4 applies below about 48 columns. | None |
| Selection band and focus at truecolor and 256 colours (REQ-005) | Band only on a focused panel | Met. Probe 293 bands the panel row (`48;2;42;39;38`) only while the panel is focused, and the page title has no band. | 005 added Tab, which first makes a keyboard-focused panel reachable. |
| Reverse video at 16 colours and in mono (AC-005) | One reverse name | **Two** reverse names (F1) | Its `page_title_line` |
| Never colour alone (AC-007) | Met | Met at 16 colours (probe 604). Needs you is a bold red `?` with `Needs you`; Failed is a plain red `✗` with `Failed`. | None |
| Stale panel on a failed board read (NFR-R01) | - | Met. Probe 1104 shows `Bots 4 · stale` and the footer reads `✗ bots: list --json exited 1: index locked`. | None |
| Light sweep (AC-003, AC-012) | Printed nothing | Prints one line (F2) | 006, not 005 |

The `--theme light` notice is written before the screen starts (`src/lib.rs:519`), so it stays in the main buffer. It is covered by `removed_theme`, which passes. The `write-frames.sh` guard (`design/write-frames.sh:56-60`) refuses more than 10 changed frames unless `BOTS_FRAMES_ACCEPT=1` is set, as AC-004 says.

## What I ran

- `cargo clippy --locked --all-targets -- -D warnings` in the worktree's crate: exit 0.
- `cargo test --locked --no-fail-fast` in the worktree's crate: exit 0. 1143 passed, 0 failed, 0 ignored. Per binary:
  - lib 590, answer_flow 57, architecture 6, chat 221, cli_client 19
  - conversations 11, design_md 2, end_to_end 21, gallery 5, golden 8
  - interposer 5, notices 1, panes 54, pty_smoke 34, render_keys 109
- **Headless probes.** I ran `capture.sh --no-window` from `012-tui-style-trials/scratch/harness`. It uses private tmux sockets, takes no window and no focus, and does not touch Orca or Paradev.
  - Binaries: a release build of HEAD, plus release builds of `7a9f129f6c9` (002 tip), `cb1aecde1e1`, `2659e9267c8` and `692a1583627` (the integration before 005). Each was built from `git archive` into the scratchpad with its own `CARGO_TARGET_DIR`.
  - State: every run had a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`, plus the harness's own temp root. All three were deleted after each run.
  - A nine-bot fixture covered all six groups, a long name, a failed bot that also asks, a working bot, a board-only schedule and an idle bot.
  - Sizes: 140x40, 100x30, 99x30, 80x24, 80x20, 70x16, 60x14, 30x10 and 24x8.
  - Tiers: truecolor, 256 colours (`COLORTERM=`), 16 colours (`COLORTERM= TERM=xterm`), `--mono` and `NO_COLOR=1`.
  - Captures: `/private/tmp/claude-501/s/689296424160/scratchpad/work/019-ui-review/shots/` (sets 1, 2, 6, 7-*, 8, 11 and 16 for this child).
  - The harness's PNG renderer failed (no PIL in the system python), so I judged from the `.txt` and `.ans` captures.
- Comment hygiene: the added code and comment lines of both commits hold no spec path, phase number or task, REQ, AC or ADR id.
- The amended AC-003 sweep and the `find`, run at HEAD (F2).

Not checked: NFR-P01 timing, and clicks. The harness cannot send mouse events; the click tests pass.

COUNTS p0=0 p1=1

## Re-check after the UI fixes

Range checked: `git diff worktrees/679-bots-claude-code-dark-match...HEAD` (618c5ce3bfe, 8261f784ec0, 12facef2960, 6dc30b1047d).

| ID | Sev | Status at HEAD | Evidence |
|----|-----|----------------|----------|
| F1 | P1 | Fixed | `page_title_line` now styles the name with `pane_title_focus` (`$C/src/components/sidebar.rs:581-584`), which is `role(Text).bold()` with no reverse (`$C/src/style/sheet.rs:68`). The welcome heading takes `row_band` instead of `row_selected` (`$C/src/components/welcome.rs:283-290`). Headless capture at 80x24 with `--mono`, panel focused (shot 94): the only reverse-video word on screen is the panel row `archive`; the page title `archive` on the row below the rule is bold only. Test: `panes::panel::one_reverse_video_name_at_low_colour` (`$C/tests/panes/panel.rs`). With the old `row` plus `row_picked` style put back in a copy of the crate, that test fails (1 failed). |
| F2 | P2 | Fixed | `index.md:46` was reworded; the sweep `rg -n -i 'light\|theme-list'` over the screenshot folder no longer prints it. The remaining hits are `highlight`, which the line names were never about. |
| F3 to F7 | P2 | Not fixed | Untouched by this range. |
| F8 | P2 | Not checked | The closure metadata was not reread in this pass. |

What I ran: `cargo test --locked --no-fail-fast` (1140 passed, 1 failed: the known `pty_smoke` paste flake, which passed alone), `cargo clippy --locked --all-targets -- -D warnings` (exit 0), the mutation above in a copy under `$TMPDIR`, and `capture.sh --no-window` with a shot list and output under `$TMPDIR`, `SKILLED_BOTS_STATE_ROOT` and `HOME` pointed at a fresh `$TMPDIR` folder, and the release build of HEAD.

COUNTS p0=0 p1=0
