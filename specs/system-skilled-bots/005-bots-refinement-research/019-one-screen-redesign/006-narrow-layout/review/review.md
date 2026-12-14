---
title: "Review: 006-narrow-layout"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "006-narrow-layout review"
importance_tier: "normal"
contextType: "general"
---
# Review: 006-narrow-layout

This is a review after the merge, done as a UI reviewer on the integrated screen.

Scope:
- `5d58342a53d` stacks the bots panel above the page under 100 columns.
- `3dcc12e7555` retakes the pictures and closes the phase.
- It merged in `692a1583627`, before 005, even though this spec names 005 as a dependency.
- The behaviour was then checked at HEAD `7babf5c6a28`, after the tabs removal (005, merge `a93d5571cb9`).
- Crate: `.skilled/skills/system-skilled-bots/runtime/bots-tui` (`$C` below).

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F1 | P1 | `$C/src/screens/mod.rs:464-467` (the strip passes `state.page_expanded` as its hint flag, whatever the zone); `$C/src/keys/shell.rs:455-466` (`Esc list` / `CollapsePage` is a Page row only) | **The state became reachable when 005 bound Tab.** With the page expanded and the panel holding the keys, the strip still reads `Esc all bots`, but Esc does nothing (probe 13501, 70x16). You reach this state with Tab from the expanded page, or with Tab off a card after Alt+N.<br><br>The footer in that state reads `Enter expand   Tab page   ↑↓ bot`. The page is already expanded, so Enter only moves focus (probe 13500), and ↑↓ changes the bot in the strip (13502). The code's own comment says the strip names Esc "only where that key gives the list back". The mockup's panel handler collapses on Esc while expanded (`oneshot.js`, `key`: `k === 'Escape' && st.expanded`). | A key the screen names does nothing on a direct path. The only way back to the list is Tab, then Esc. | Add a Panel row `[Expanded] Esc → CollapsePage`, or collapse the page when Tab gives the panel the keys. Label Enter `Enter page` while expanded. Add a key test at 80x24: Alt+N, Tab, Esc gives the list its rows back. |
| F2 | P2 | `$C/src/screens/bot_page.rs:717` (the title is laid out at the pane width `g.width`, then set into the stacked rule between `── ` and ` ───`) | The page title is cut mid-word on short stacked screens. At HEAD, every probe at 70x16 and 60x14 reads `Alt+N next waiti…` (110 to 131, 320, 330). At this phase's own tip the same rule cut `· 4 me…` at 60x14 (shot old6/145). | No text should be clipped mid-word. Here the key hint is the text that is lost. | Lay the title out at the width the rule leaves, so the right part drops whole when it does not fit. |
| F3 | P2 | `$C/src/screens/bot_panel.rs:144-191` (the window keeps the shown bot); `$C/src/update/chat.rs:339-351` (`start_bot`: the last chatted bot, else the first chat bot) | On launch at 80x24 the stacked panel scrolls Needs you out of view when the start bot sits in a quiet group. The default fixture shows `↑ 2 more`, nightly-report and archive (probe 110), and the nine-bot fixture shows `↑ 6 more` with only Done (111). Only the header count says that anyone waits. | The purpose of this phase is that "the operator sees the grouped list ... [and] which bots need them" on a narrow terminal. The first screen defeats it. | Start on the first bot in attention order when no bot was chatted with, or keep the top group in the window when the shown bot is in a quiet group. |
| F4 | P2 | `$C/src/screens/bot_panel.rs:144-145` (`rows < 3` takes the first rows) | With 2 panel rows (60x14), the window ignores the shown bot and the name and news pairing. It draws `Needs you 2 / ? hello` with no news line while the page shows archive (probes 130, 131). | The list and the page disagree about which bot is shown. | With fewer than 3 rows, draw the shown bot's two lines, as the expanded strip does. |
| F5 | P2 | `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md:46` | This phase's picture notes write "the light theme is removed, so the light shots 92 and 104 stay out". That line makes 002's AC-003 and AC-012 sweeps print again. | Two Met rows of 002 fail their own command at HEAD. | Reword the line without "light". |
| F6 | P2 | `006-narrow-layout/acceptance-criteria.md:21` | `completion_pct: 0` while the status is Complete and every row is Met. | Stale metadata. | Set it to 100. |

## Requirements on the real screen at HEAD

| Item | Verdict | Evidence |
|------|---------|----------|
| REQ-001: 99 columns stacked, 100 side by side | Met | Probe 89930 (99x30) stacks the panel and footer `Enter expand`. Probe 810030 (100x30) draws the side panel and footer `Enter open`. |
| REQ-002: at least 8 panel rows from 20 rows, page keeps composer plus 5 | Met | 80x24 (111): title plus 7 entry rows. 80x20 (88020): the title moves into the rule, 7 entry rows, and the page keeps 6 timeline rows and the composer. 80x19 (88019) keeps 5 and the composer. |
| REQ-003: Enter expands, Esc gives back, Tab moves focus | Met from the page. Fails from the panel while expanded (F1). | 203: the strip, its rule and the page take all but 3 rows, and focus is on the page. 204 and 515: Esc gives the list back and focuses the panel. Tab arrived with 005 (`Tab page` / `Tab bots`). |
| REQ-004: clicks use the draw's split | Met by test | `click_stacked` and the panel click tests pass. The harness cannot send mouse events. |
| REQ-005: column tests rewritten | Met | Per AC-005; the panes binary passes 54. |
| NFR-R01: every size draws | Met for the sizes probed | 24x8 and 30x10 draw (8003, 8004). Their header cut is 002's F4. |

**Where 005 changed it:** 005 bound Tab, so the panel can hold the keys while the page is expanded, which is F1's state. It changed the page title to `name  State · asked … Alt+N next waiting`, which F2 now cuts. It fixed the stacked footer's double Enter (its F1): the stacked panel footer now reads `Enter expand   Tab page   ↑↓ bot   / commands   ? help   Ctrl+D exit` (200). Before 005, the panel could take focus only by mouse, so Enter-to-expand had no keyboard path (shots old6/140 to 143 show Tab and Enter doing nothing in the panel).

## What I ran

- `cargo clippy --locked --all-targets -- -D warnings`: exit 0.
- `cargo test --locked --no-fail-fast`: exit 0. 1143 passed, 0 failed, 0 ignored. panes 54, golden 8, pty_smoke 34, lib 590.
- **Headless probes.** `capture.sh --no-window` only: no window, no focus.
  - State: each run had a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`, deleted afterwards.
  - Binaries: release builds of HEAD and of `692a1583627` (the integration with this phase, before 005), made from `git archive` in the scratchpad.
  - Sizes: 140x40, 100x30, 99x30, 99x20, 80x24, 80x20, 80x19, 70x16, 60x14, 30x10 and 24x8, with the default fixture and a nine-bot fixture.
  - Captures: `/private/tmp/claude-501/s/689296424160/scratchpad/work/019-ui-review/shots/` (sets 1, 2, 8, 12, 13, old6).
- Comment hygiene: the added lines of `5d58342a53d` hold no spec path, phase number or task id.

Not checked: a live resize from 120 to 80 columns while expanded. The harness has no resize step.

COUNTS p0=0 p1=1

## Re-check after the UI fixes

Range checked: `git diff worktrees/679-bots-claude-code-dark-match...HEAD` (618c5ce3bfe, 8261f784ec0, 12facef2960, 6dc30b1047d).

| ID | Sev | Status at HEAD | Evidence |
|----|-----|----------------|----------|
| F1 | P1 | Fixed | A Panel row `[Expanded] Esc → CollapsePage` labelled `Esc list` was added (`$C/src/keys/shell.rs:491-501`). The strip names `Esc all bots` only when Esc resolves to `CollapsePage` in the live context stack (`$C/src/screens/mod.rs:464-472`). The panel's Enter reads `Enter page` while the page is expanded (`shell.rs:447-466`). Headless capture at 80x24: Esc, Tab, Enter, Tab (shot 99) draws the strip with `Esc all bots` and the footer `Enter page   Tab page   ↑↓ bot   Esc list`; one more Esc (shot 89) gives the list its rows back (`Bots 4`, `▾ Done 1`) with `Enter expand`. Test: `panes::panel::esc_on_the_focused_strip_gives_the_list_back`. With the new Esc row removed in a copy of the crate, it fails (1 failed). |
| F2 | P2 | Fixed | The title in a rule is laid out one column narrower (`$C/src/screens/bot_page.rs:676-690`). At 60x14 (shots 95 to 98) the title reads `── hello  Needs you · asked 17d ago   Alt+N next waiting ───` whole. Test: `the_title_on_a_rule_keeps_its_key_whole`. |
| F5 | P2 | Fixed | Same line as 002 F2; the sweep no longer prints it. |
| F3 | P2 | Not fixed | At 80x24 (shot 94) the stacked panel still opens on `↑ 2 more` with Needs you scrolled out of view. |
| F4, F6 | P2 | Not fixed or not checked | Untouched by this range. |

What I ran: `cargo test --locked --no-fail-fast` (1140 passed, 1 failed: the known `pty_smoke` paste flake, which passed alone), `cargo clippy --locked --all-targets -- -D warnings` (exit 0), the mutation above, and `capture.sh --no-window` with the release build of HEAD and a fresh `$TMPDIR` state root and home.

COUNTS p0=0 p1=0
