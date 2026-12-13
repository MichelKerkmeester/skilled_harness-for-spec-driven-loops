---
title: "Review: 005-remove-tabs-keymap"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "005-remove-tabs-keymap review"
importance_tier: "normal"
contextType: "general"
---
# Review: 005-remove-tabs-keymap

Scope: the phase's own commits on `worktrees/703-bots-redesign-005-tabs` over base `303919a79f0`: `8b82321db68`, `5d407b517a6`, `23242da6fb9`, `355d3f8a737`, `06e9ac92acc`, `918977b37f0`, `9048058daf1`. The two integration merges (`d9eaba0714a`, `d5aafa35263`) were left out, as the task asked. Crate: `.skilled/skills/system-skilled-bots/runtime/bots-tui` (`$C` below).

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F1 | P1 | `$C/src/keys/shell.rs:55-63`, `$C/src/components/footer_keys.rs:44-75` | Below 100 columns with the panel focused, the footer reads `Enter expand  Enter open`. The phase added the Panel `Enter open` row (FocusPage). The `STACK_ROWS` `Enter expand` row shadows it, so that Enter never runs. The footer removes duplicates by label, not by key, so both labels draw. Seen in a headless probe at 80x24 (shot 905 below). No golden covers the stacked panel's footer. | REQ-007 says every Enter does what the footer names. Here the footer names an Enter that does something else, on every terminal narrower than 100 columns. | Give the `Enter open` row a not-stacked condition, or make `label_rows` skip a row whose key an earlier holding row in the stack already takes. Add a footer test at 80x24 with the panel focused. |
| F2 | P1 | `$C/tests/panes/sanitize.rs` (deleted), `$C/tests/panes/budget.rs` (deleted); `scratch/test-map.md` | REQ-008 asks for the sanitize, budget, clip and states edge cases to be rewritten against the panel and page, "not deleted". The phase deleted `control_characters_never_reach_the_buffer` and named two narrower tests as cover: a unit test of `printable` and the status-row test. The deleted test fed a hostile inbox item (ESC, NUL, DEL, C1, U+202E) through the whole drawn frame. That inbox text now draws in five places: the panel's news line, the page title, the card, the palette's `answer` entries and the folded ask row. No frame-level test covers any of them. The code does call `printable` there today (`sidebar.rs:111`, `question_card.rs`, `palette_panel.rs:187`), so I found no live leak. The 16 ms budget test was dropped too. `sixty_bots_scroll_with_counts_and_keep_the_shown_bot` checks the behaviour but not the time. | Inbox text crosses a trust boundary: bots write it. If a later change drops a `printable` call, no test fails. AC-008 is worded more weakly than REQ-008, so the row reads Met while REQ-008 is not. | Add one whole-frame test that lands a hostile inbox item and status row. Draw at 140x40 and 80x24, with the card open and the palette listing `answer`. Assert that no drawn cell holds a control character or a bidi override. |
| F3 | P2 | `$C/src/screens/bot_page.rs` (title line), `$C/src/components/schedule_line.rs:52-90` | The title's right part (`Alt+N next waiting`) ends one column further right than the schedule line's `e edit · p pause`. Probe text: line widths 77 against 76 at 80 columns, and 137 against 136 at 140. The mockup ends both lines at `RW-1` (`oneshot.js:167-169`, both `lr(..., [..., S(' ')], RW)`). | You can see the stagger in shots 27, 121 and 124. | Pad both right parts the same way. |
| F4 | P2 | `$C/src/components/question_card.rs:110-137` | A resting card whose item has expired still draws `approve once · deny … Alt+N → answer`, with `expired` on its head (probes 901 and 902). Arming is refused correctly (`an_expired_item_never_arms`). | The summary's decision row says "no surface can offer an answer the CLI will refuse", but the card still offers one. | When `expires_at <= now`, draw the gone line without the `Alt+N → answer` hint. |
| F5 | P2 | `$C/src/keys/overlay.rs` (Esc rows), `$C/src/layout/overlay.rs:373-378` | The card has no Esc rung for typing. On an unarmed card with a typed answer, Esc closes the whole card (Overlay Esc `[NotConfirming, NotArmed]` runs Close). With the replies folded, the card offers no way back to the listed replies. `esc_ladder` tests composer typing and card arming separately, never AC-006's own case (typing on an armed card). In that case the presses run: disarm, close the card, clear the filter, give the panel the keys. | Pressing `3` on an approve card by mistake leaves only the typed row on screen. Esc then closes the card, and once anything is typed, reopening it comes back in typing mode. | Add an Overlay Esc `[OnCard, Typing, NotArmed]` row that goes back to the reply list and keeps the buffer. Add a four-press test of AC-006's own Given. |
| F6 | P2 | `$C/src/update/overlay.rs:369`, `:707`; `$C/src/keys/overlay.rs:175`, `:311`; `$C/src/layout/overlay.rs:501`, `:597`, `:606`, `:776` | The off-card prompt path is still compiled. `open_prompt(.., false)` is called only from the test module (`:707`). `Enter send [Typing, NotOnCard]` and `Enter pick [NotOnCard, ..]` cannot fire in production. `ask_shown`, `layout` and `list_row_at` still measure a docked rect, and the card's arrow keys run `reveal_row` against it, which has no visible effect. | NFR-R01 says the key table test fails on an orphan row. T017's "dock geometry removed" is only partly true. This is recorded as limitation 2. | Move the eleven reducer tests onto the card. Then delete the NotOnCard rows and the docked measure. |
| F7 | P2 | `$C/src/components/activity_row.rs:24`, `:147`; `$C/src/components/pane_frame.rs:71`, `:182`; `$C/src/layout/pane.rs:80`; `$C/src/keys/chat.rs:563-570` | The removed list code left pieces behind. `state_word`, `done_unseen` and `column_rule` have no callers; they are `pub`, so clippy stays quiet. `list_rect` takes an unused `_captioned` parameter and `geometry` takes an unused `_kind`. The Detail row's help still says "return to the list". | This is dead code that the brief asked to check. | Delete the three functions and the two parameters, and reword the help text. |
| F8 | P2 | `$C/src/README.md:109`, `$C/src/layout/README.md:119`, `$C/src/components/README.md:66,77,79,117`; `acceptance-criteria.md` closure and frontmatter; `tasks.md` CHK-020 and CHK-021; `scratch/test-map.md` filter rows | Several docs are stale: (1) The READMEs still name `overlay_panel::draw`, `chat_status.rs`, `inbox_row.rs` and `overlay_panel.rs`, yet the summary says the `src` README dropped them. Punch item 6 also asked for a clean components index. (2) The closure statement in `acceptance-criteria.md` still reads "Closeable: No … AC-004 is unmet", and its frontmatter still says `completion_pct: 90` and "Build the missing palette homes". (3) `tasks.md` CHK-020 still says AC-004 is Unmet, and CHK-021 still shows 1154/2 ignored. (4) The test map still says "no panel filter is built (open item)". | The packet contradicts itself about whether it is complete. | Reconcile the closure statement, the frontmatter, CHK-020 and CHK-021 and the test-map rows. Prune the three READMEs. |
| F9 | P2 | `$C/src/layout/chat.rs:131-138` | `chat_ask_item` hides the folded ask row below sidebar width "where the status row already carries the notice". This phase deleted that status row (`chat_status.rs`), so the reason no longer holds. At 80x24, on a page whose timeline holds no card, only the title (`Needs you · asked …`, `Alt+N next waiting`) and the stacked row name the question. | The rationale is stale, and the behaviour now depends on a component that no longer exists. | Either draw the folded row at narrow widths too, or reword the comment to the reason that still holds. |
| F10 | P2 | `$C/src/keys/*` (Health, Help, Detail contexts) | Ctrl+P binds in Main, Composer and Card but not in the Health, Help or Detail sheets. REQ-003 says "every context". | Minor: those are modal sheets that Esc closes. | Bind it in those contexts, or narrow REQ-003's wording. |
| F11 | P2 | `$C/src/state/palette.rs:332-370` | The menu ranks entries by the first word of the line only, and a verb's detail (`bots run -- <id>`) counts for that match. So on a page whose bot id starts with `ask`, typing `ask @x hi` ranks `run` above `ask`, and Enter opens a `bots run` confirm. | The confirm step prevents harm, but the operator's line does not run. | Rank entries matched by command name above entries matched by detail. |
| F12 | P2 | `$C/tests/render_keys.rs` (removed `tx_26_a_click_on_an_ask_choice_takes_the_key_path`) | With `--mouse`, a click on a card reply no longer picks it. The empty page still promises "click · any bot, row, button" (probe 901). | A small mouse regression the builder chose to accept ("no requirement names them"). | Route a card reply click to Pick, or drop "button" from the hint. |

## Coordinator questions

**(1) Is the question card missing at 80x24 in shot 121?** No. It is out of view because of the capture fixture, not because of the size. The capture CLI's `show` verb prints `"entries":[]` for every bot (`$C/tests/fixtures/bots:155-158`), so no captured page has an open item in its timeline. Only an Alt+N card shows up, as in shot 118. At 140x40, shot 27 shows the folded `? hello asks: … · Alt+N → answer` row in the card's place. At 80x24 that row is hidden by `!state.sidebar()` (F9).

I checked this with headless probes (`capture.sh --no-window`, own shot list, output in the scratchpad), using `show=file:show-hello.json`:
- At 80x24 expanded (shot 901) the card draws with `Ship the release?` and its choices.
- At 80x24 not expanded (shot 905) it draws too.
- At 140x40 (shot 902) it draws above the composer.

So the card renders at every size once the timeline read holds the item. If 121 should show the card the mockup draws, retake it with `show=file:show-hello.json`.

**(2) Should `p pause` show on bots with no schedule?** Show it as it is. The mockup draws `e edit · p pause` on `inbox-triage`, whose line reads "no schedule · runs when you ask" (`oneshot.js:49`, `:169`). The runtime also gives pause a real effect there: `runner.ts:1823` refuses every run of a paused bot, the asked ones included, and `event-intake.ts:262`/`:603` drop event runs. The line already switches to `p resume` for a paused bot (`schedule_line.rs:76-85`, `pause_verb`). One optional improvement: the help text could say that pausing stops asked runs too. No finding.

**The builder's fold call** (other replies fold whenever an answer is typed, at every size): I agree for short screens; the 60x14 case needs it. At full size it hides choices with no way back while there is no typing rung on the card (F5). Either fold only when the card does not fit, or keep the fold and add the Esc rung from F5.

**The off-card answer path left in the reducer:** nothing in production reaches it (F6). It is acceptable as a recorded limitation, but it keeps orphan key rows alive, which NFR-R01 is meant to catch.

## Acceptance criteria, checked

| AC | Verdict | How checked |
|----|---------|-------------|
| AC-001 tabs gone | Met | `rg -c 'Tab::' src tests` printed nothing, exit 1. `src/screens` holds only `bot_page.rs`, `bot_panel.rs` and `mod.rs`. |
| AC-002 Tab focus, paste | Met | Key table rows 1, 2, 69 and 151; tests pass in the full run. |
| AC-003 Ctrl+P, Ctrl+K | Met (F10 minor) | Rows 7, 50, 66 and 152. |
| AC-004 palette homes | Met | `settings`, `is:needs`, `is:answered`, `answered today` and `ask` are in `palette_listed`. Shots 123, 124 and 125 read by eye. Probe 904 shows the pause confirm. F11 is an edge case. |
| AC-005 digits | Met | No Alt+digit or bracket rows. Digit row 118 is Overlay-only. |
| AC-006 Esc ladder | Met as rungs. The stated scenario is not tested (F5). | Read the key table and `esc_ladder`. |
| AC-007 footer per zone | Partly: fails at the stacked panel (F1) | Probe 905. |
| AC-008 test map | Met as worded; REQ-008 not (F2) | Read `scratch/test-map.md` against the deleted files. |
| AC-009 slash | Met | Row 6 binds `/` in Main; text fields bind no slash. Test passes. |
| AC-010 answer_flow | Met | 55 passed, 0 ignored. |

Punch items checked against the shots:
- **2, 9 (one hint bar, no `Alt+1..4`):** met in 27, 120, 121 and 124.
- **3 (page title):** met (`name  State · asked …`, `Alt+N next waiting` at the right), apart from the one-column stagger in F3.
- **6 (tab leftovers):** footers are clean, but the components README still lists deleted files (F8).
- **7 (expired items never arm):** met for arming; the resting card still offers an answer (F4).
- **8 (only the shown bot's turns):** met. `own_turns` in `state/chat.rs` drops other bots' turns, and shots 120 and 122 show no digest turns.

`--nerd-font` icon: covered by `the_branch_stands_at_the_right_edge_with_its_icon_under_the_nerd_font`, which passes. The harness repo has no git, so no shot shows the branch.

## What I ran

- `cargo fmt --check`: exit 0.
- `cargo clippy --locked --all-targets -- -D warnings`: exit 0.
- `cargo test --locked --no-fail-fast`: exit 0. 1131 passed, 0 failed, 0 ignored. Per binary:
  - lib 590, answer_flow 55, architecture 6, chat 220, cli_client 19
  - conversations 11, design_md 2, end_to_end 21, gallery 5, golden 8
  - interposer 5, notices 1, panes 52, pty_smoke 34, render_keys 102

  This matches the summary.
- Headless probes: `capture.sh --no-window` with `BC_SHOTS` and `BC_OUT` pointed at the scratchpad, on the release binary of `06e9ac92acc`. The harness sets its own temporary `SKILLED_BOTS_STATE_ROOT` and `HOME`; I also exported a scratch `SKILLED_BOTS_STATE_ROOT`. I deleted the temporary roots afterwards. I captured no real window and took no focus.
- Comment hygiene: the added lines of the four code commits hold no spec path, phase number or task/REQ/AC/ADR id.
- Read every phase commit's source diff for the palette, attention filters, the Esc and page-key rows, the edit and pause reducers, card paging and fold, and the ask send queue. Compared the retaken shots (27, 115, 118-125) with `oneshot.js`.

Not checked: the vitest suite, which the phase changed no TypeScript for; cold-start timing (CHK-110); and the `e` editor round trip with a real editor.

Review status: changes requested (two P1).
COUNTS p0=0 p1=2
