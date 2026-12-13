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

First pass status: changes requested (two P1), first-pass counts p0=0 p1=2. The re-check below replaces these counts.

## Re-check after b37f3dd5421 and 5c70a7d663c

Scope: the fix commit `b37f3dd5421` and the picture retake `5c70a7d663c` on `worktrees/703-bots-redesign-005-tabs`.

Evidence sources:
- **Probes:** `capture.sh --no-window` only, with my own shot lists and output folders in the scratchpad. The binary was a release build of HEAD's `src`, built in a scratch copy of the crate; that copy's `src` is byte-identical to the worktree's (`diff -rq`). Each run used a throwaway `SKILLED_BOTS_STATE_ROOT` and the harness's own temporary `HOME`. I deleted both afterwards. I captured no real window and took no focus.
- **Mutation runs:** in the scratch copy only, never in the worktree.

### Gates (from HEAD)

- `cargo fmt --check`: exit 0.
- `cargo clippy --locked --all-targets -- -D warnings`: exit 0.
- `cargo test --locked --no-fail-fast`: exit 0. 1140 passed, 0 failed, 0 ignored, up from 1131. Per binary:
  - lib 590, answer_flow 55, architecture 6, chat 221, cli_client 19
  - conversations 11, design_md 2, end_to_end 21, gallery 5, golden 8
  - interposer 5, notices 1, panes 54, pty_smoke 34, render_keys 108

### Status of the first-pass findings

| ID | Status | Evidence |
|----|--------|----------|
| F1 | Fixed | Probe 801 (80x24, panel focused): the footer reads `Enter expand   Tab page   ↑↓ bot   / commands   ? help   Ctrl+D exit`, with no `Enter open`. Probe 802 (140x40): `Enter open   Tab page …`. `label_rows` now keeps a row only when `resolving_row` returns that same row. Test: `the_panel_footer_names_only_the_enter_that_runs`. |
| F2 | Fixed, with one path uncovered (new F14) | `hostile_text_never_reaches_the_frame_raw` passes. For each drawing path I removed the `printable` cleanup in a scratch copy and reran the test. It **fails** without the cleanup on: the panel's question (`sidebar.rs:111`), the panel's bot name (`:473`), the page title's name (`:580`), the folded row's question (`bot_page.rs:170`), the folded row's name (`:169`), the open card's question (`layout/overlay.rs:628`) and the card head's name (`question_card.rs:85`). The menu cleans twice (`state/palette.rs:164` and `palette_panel.rs:187`): the test fails only when both are removed; either layer alone covers the other. It **passes** without the cleanup on the resting timeline card's question (`question_card.rs:105`), see F14, and on `layout/overlay.rs:283`, which feeds only the docked measure and draws nothing on the card. `two_thousand_bots_draw_the_panel_under_16ms` and `a_wide_bot_name_is_cut_on_a_cell_boundary` replace the budget and clip tests. |
| F3 | Fixed | Probe 801: the title and the schedule line both end at column 76. Retaken shots 121 and 126 line up by eye. |
| F4 | Fixed | Retaken shot 121: the expired card draws `approve once · deny` with no `Alt+N → answer`. |
| F5 | Fixed | Probe 822 (80x24): a typed answer, then Esc on the unarmed card, returns to the replies with `> later please` still shown and the footer back to `Enter arm … Esc close`. Probe 823: Enter on the typed row resumes typing with the words intact. Test: `esc_walks_back_from_an_armed_typed_answer_with_a_filter_on` covers five presses: disarm, leave typing, close the card, clear the filter, move the focus. |
| F6 | Open (P2, recorded limitation 2) | `open_prompt(.., false)` is still called only from the test module (`update/overlay.rs:711`). The `[Typing, NotOnCard]` row and the docked measure (`layout/overlay.rs:502`, `:598`, `:756`) remain. `list_row_at` is gone. |
| F7 | Fixed; one item withdrawn | `state_word`, `done_unseen`, `PaneKind` and the vestigial parameters are removed. I withdraw `column_rule`: `screens/mod.rs:497` calls it, so I miscounted it as dead. |
| F8 | Mostly fixed; residue in F15 and F16 | The closure statement, frontmatter, CHK-020/021, the test-map open-item rows and the `src` READMEs are reconciled. |
| F9 | Fixed | `vr_09_folded_ask_draws_from_16_body_rows`. Shot 126 (80x24) shows the folded ask row above the composer. |
| F10 | Fixed | Ctrl+P rows added in the Help, Health and Detail contexts. Test: `ctrl_p_opens_the_page_menu_from_every_sheet`. |
| F11 | Fixed | `the_ask_line_outranks_a_verb_on_a_bot_named_ask`. |
| F12 | Fixed | See the mouse section below. |

### Mouse arm-then-send

`on_click` (`update/mod.rs`) maps a card reply through `card_reply_at`, which reads the drawn transcript window:
- A first click runs `Pick`, which arms the reply. Only a click on the reply that is already armed, with the cursor on it, runs `SendArmed`.
- A click on the question, or on any card while the confirm line is open, takes nothing.
- Without `--mouse` a click acts on nothing.

Test: `a_click_on_a_card_reply_arms_it_and_a_second_click_sends_it` asserts at 140x40 and 80x24 that one click sends nothing and the second click sends.

One single click does send: a click that lands on a reply the keyboard already armed. That click is the deliberate second step of arm-then-send, so I accept it. A stray click on any other reply only moves the arming. The harness cannot send mouse events, so this rests on the code and the test, not a probe.

### New findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F13 | P1 | `$C/src/layout/overlay.rs:613-623`, `$C/src/layout/chat.rs` (card window) | On the real screen at 60x14, a typed answer is written blind. Probe 831: page opened with Alt+N, `3`, then typed `later please`. The other replies fold, but the window still ends at `❯ 3. Type an answer…` and `↓ 2 more lines · Ctrl+O read all`. Neither the `typing · Enter arms your answer` line nor the typed `> later please` line is in view, while the footer (`Enter arm  Esc replies …`) shows the card is in typing mode. `a_short_screen_keeps_the_typed_answer_in_view` passes, but its `flow` state carries no transcript. On the real page the `↑ 7 lines above` marker and the stacked panel rows take the rows the folded card needed. The release binary the builder used for the retake behaves the same (probe 841). | The phase's own stated case, a typed answer at 60x14, fails on the real screen path while its test passes. The operator types without seeing the words. | While the card is typing, scroll the window to end on the typed line, as `ask_scroll` does for the question. Rewrite the test on a page that holds the fixture transcript and the stacked panel, and assert that `> hold` is drawn. |
| F14 | P2 | `$C/tests/render_keys.rs` (`hostile_screen`) | The hostile screen lands no `show` timeline, so the resting card in the timeline never draws. Removing `printable` from `question_card.rs:105` leaves the sanitize test green. | That card draws untrusted question text on every page whose bot waits. | Land a `show` payload in `hostile_screen` that carries the hostile item, and assert on the resting card before Alt+N. |
| F15 | P2 | `$C/README.md:17-19, 57, 152-215, 246-263`; `manual-testing-playbook/terminal-screen/mouse-click-targets.md:3-35, 125, 170-213, 330`; `$C/tests/panes/README.md:41` | Docs outside the source folder still describe the removed model. The crate README's key table still names `Alt+1` to `Alt+4`, the `[` and `]` tab cycle, Activity, Inbox and Routines rows, list `Enter` and `d`, and "the Chat tab". The mouse playbook drives a tab strip, an Inbox row and the docked answer panel, and its anchors table names the deleted `list_row_at`. `tests/panes/README.md` lists the deleted `inbox.rs`. | Someone working from the README or running the playbook is steered to keys and targets that no longer exist. | Rewrite them in the docs phase, or now if this phase is meant to leave no tab text. Either way, record the decision in the summary's seams list; it already names `terminal-screen.md` and `tabs-and-navigation.md`. |
| F16 | P2 | `acceptance-criteria.md` AC-006 | The row is marked Met, and its evidence admits the order is five presses, nearest first. Its Given/When/Then still says four presses, typing before arming. | A Met row whose Then contradicts what was observed. | Amend the wording, or supersede the row with a new AC that states the five-press nearest-first order. See ruling (1). |
| F17 | P2 | `$C/src/keys/mod.rs` (`label_priority`), `$C/src/keys/overlay.rs` | At 80x24, typing on the card shows `Enter arm  type answer  Bksp delete  Esc replies  Ctrl+C close  Ctrl+D exit` (probe 821) and drops `Tab bots`. At 140x40 it is kept (probe 824). | See ruling (2). | Rank `Tab bots` above `type answer`, which names no key, and `Bksp delete`, which is universal. |
| F18 | P2 | `$C/tests/fixtures/payloads/show-hello.json:88`; the harness scenario for shot 121 | Retaken shot 121 shows the card `expired`, because the timeline fixture's `expiresAt` is `2026-11-26T21:12:04.000Z`. `fresh-expiry` moves only the inbox read's expiry, not the `show` payload's. So the picture shows no answer key, and the panel and title say `Needs you` beside an expired card. | The coordinator wants 121 to show a live card. As it stands the picture shows the expired state. | Give the capture a `show` payload with a far-future or capture-relative `expiresAt` (a `fresh-expiry` twin for `show`), then retake 121. |

### Rulings

1. **Five-press Esc ladder against AC-006's four.** I agree with the coordinator: accept the behaviour and amend AC-006's wording. Nearest step first is the correct undo order. In AC-006's own Given, the arming happened after the typing, so the arming is the nearest thing. Each press undoes exactly one layer, and the typed words survive the second press (probes 822 and 823). REQ-006's list ("typing, an armed card, a filter, focus back to the panel") reads as the kinds of step, not a fixed sequence for every stack. The AC's Then should say: "Esc undoes one layer per press, nearest first: the arming, the typing (the words kept), the card, the filter, then the page's focus; no press quits." Until that wording lands, F16 stays open.
2. **`Tab bots` dropped from the 80x24 typing footer.** I disagree with keeping it as is. The mockup keeps `tab bots` in the typing hints even under 70 columns (`oneshot.js:192`, `['tab', 'bots']` among the first three, which survive `slice(0, 3)`). Tab is the way off the card that leaves the words in place. The footer instead spends room on `type answer`, which is no key, and on `Bksp delete`. This is F17, P2.

### Other checks

- **Pictures:**
  - Shot 121: the stagger is gone; it shows the expired card (F18).
  - Shot 126: shows the folded ask row at 80x24.
  - I read 121 and 126 by eye. The other retakes changed by a few bytes each, from the alignment and footer.
- **Comment hygiene:** added lines in `b37f3dd5421` carry no spec path, phase number or task id.

First re-check status: changes requested (one P1: F13), first re-check counts p0=0 p1=1. The second re-check below replaces these counts.

## Second re-check after 1412b1b006a and 7be8473bf0a

Scope: the fix commit `1412b1b006a` and the retake of picture 121 in `7be8473bf0a`.

Method:
- **Probes:** `capture.sh --no-window` only. The binary was a release build of HEAD's `src` in a scratch copy, byte-identical to the worktree's (`diff -rq`). Each run used a throwaway `SKILLED_BOTS_STATE_ROOT` and the harness's own temporary `HOME`, deleted afterwards. No real window was captured and focus was never taken.
- **Long conversation:** the 40-message `conv-long-wrapped.json`, re-addressed to `hello` in a scratch file and served as `chat-transcript`. Alongside it: `show=file:show-hello-live.json` and `inbox=fresh-expiry`.
- **Mutation runs:** in the scratch copy only.

### Gates (from HEAD)

- `cargo fmt --check`: exit 0.
- `cargo clippy --locked --all-targets -- -D warnings`: exit 0.
- `cargo test --locked --no-fail-fast`: exit 0. 1141 passed, 0 failed, 0 ignored. Per binary:
  - lib 590, answer_flow 55, architecture 6, chat 221, cli_client 19
  - conversations 11, design_md 2, end_to_end 21, gallery 5, golden 8
  - interposer 5, notices 1, panes 54, pty_smoke 34, render_keys 109

### Status of the re-check findings

| ID | Status | Evidence |
|----|--------|----------|
| F13 | Fixed for typing; a nearby gap remains (new F19) | The window now ends on the typed line when the card is the page's last entry (`typing_tail`), and every keystroke on a typing card reveals it. Opened from the page with the long conversation loaded, `3` then typing, the typed line and the latest words stay in view at every size probed. 60x14 (961) and 60x12 (964) show `typing · Enter arms your answer` and `> hold it`. 70x16 (963) shows the tail of a 70-character answer (`> ase until the changelog lands and the cache bump is verified`), so the caret's end is what draws. 80x24 (962) shows the whole card with the typed line. Two caveats: at 60x14, 60x12 and 70x16 the question line itself scrolls off while typing, so only the typed rows show (F20); and the rewritten `a_short_screen_keeps_the_typed_answer_in_view` asserts the question too, which holds only for the short fixture. |
| F14 | Fixed | In the scratch copy, removing `printable` from the resting card's question (`question_card.rs:105`) now fails `hostile_text_never_reaches_the_frame_raw` with "the resting card at 140x40 drew hostile text". So does removing it from the card head's name (`:85`). The restored copy passes. |
| F15 | Partly fixed; residue in F21 | The crate README, `tests/panes/README.md` and `mouse-click-targets.md` are rewritten. |
| F16 | Fixed | AC-006 now reads "Esc is pressed five times … the nearest step undoes first, one per press: the arming, the typing (the words kept), the card, the filter, then the keys move". |
| F17 | Fixed | Typing on the card keeps `Tab bots` at 80x24, 70x16, 60x14 and 60x12 (shots 96014, 96012, 97016, 98024, 961 and 964). `Esc stop` with a send out keeps its place at 80 columns (971: `Enter queue  Ctrl+J new line  Esc stop  ? every key  Tab bots  Ctrl+D exit`) and at 60 (972: `Enter queue  Esc stop  ? every key  Tab bots  Ctrl+D exit`). Test: `the_typing_footer_keeps_tab_bots_on_a_narrow_bar`. |
| F18 | Fixed as asked; the new wording is rated below | Picture 121 now shows a live card: `expires in 26646d`, `approve once · deny`, `Alt+N → answer`. |
| F6 | Open (P2, recorded limitation) | Unchanged. |

**Earlier fixes still holding (checked on HEAD):**
- **F1:** the 80x24 panel footer still reads `Enter expand   Tab page …` (953).
- **F5:** Esc on an unarmed typed answer still returns to the replies with the words kept. Probe 954 reached the replies with the footer back to `Esc replies … Tab bots`; the card there was out of view, see F19.
- **F3:** title and schedule line still end on one column (953).
- The full suite passes.

### New findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F19 | P1 | `$C/src/update/lists.rs:82-86` (`open_card`), `$C/src/update/overlay.rs:434-439` (`reveal_card`), the transcript and timeline read reducers | Alt+N to a question on another bot's page reveals the card before that bot's conversation has loaded. When the conversation lands, the window falls back to the newest turn and the card leaves the screen. Probe 950: from archive at 60x14, Alt+N, then the 40-message transcript lands. The screen shows only the newest bot turn and `↑ 437 lines above`, while the footer reads `Enter arm  ↑↓ move  Esc close  Tab bots`: the keys of a card that is not drawn. The same happens at 80x24 and 70x16 (98024, 97016: typed answer and card both off screen until the next key). It happens whenever the question is older than the conversation's newest turn, the normal case once the operator keeps chatting after a bot asks. The next keystroke on a typing card reveals it again (962). From a page whose conversation had already loaded, Alt+N shows the card correctly (960). A blind send cannot happen: `SendArmed` refuses while the reply is out of view and pages to it first. But Enter arms blind, and the answer path the phase made the only one shows nothing to answer. | The tests miss it because every card fixture puts the question last on the page. | Re-run `reveal_card` when a transcript or timeline read lands while a card is open on that page and the operator has not scrolled since opening. Add a test that opens the card with Alt+N from another bot, then lands a long transcript whose turns postdate the question, and asserts the card's head and replies are in view. |
| F20 | P2 | `$C/src/layout/chat.rs` (`typing_tail`, reveal) | With a long conversation, a typed answer at 60x14, 60x12 or 70x16 shows the typing line and the words but not the question. The window opens on `↑ 10 lines above` (961, 963, 964). The rewritten test asserts `Ship the release?` stays in view, which holds only for the short fixture. | The words are no longer written blind, which was F13's point. Seeing what is being answered on a short screen is secondary. | Optionally keep the question row as the window's first row while typing, or narrow the test's comment to the fixture it covers. |
| F21 | P2 | `skilled-bot-status/references/terminal-screen.md` (84 tab mentions), `manual-testing-playbook/terminal-screen/tabs-and-navigation.md` (48), `feature-catalog/terminal-screen/terminal-screen.md` (17) | These still describe tabs. `tabs-and-navigation.md` also anchors the deleted test `the_label_reads_the_shown_tabs_own_read`. The summary's seams list names the first two but not the feature-catalog page. | Ruling below: this is the docs phase's work. A seams list that misses a file lets it slip through that phase too. | Add `feature-catalog/terminal-screen/terminal-screen.md` and the dead playbook anchor to the summary's seams list for 008. |

### Rulings

**Picture 121's `expires in 26646d` (P2, pictures only, no code defect).** The deadline reads as broken in a published picture: a 73-year countdown no real item has, next to `asked 17d ago`. Use a capture-relative deadline (now + 2h, so it reads `expires in 2h`, or now + 40m to match the mockup's `expires in 40m`). The shim serves static files, so that needs a `fresh-expiry`-style scenario for `show` that rewrites `expiresAt` at serve time, as the inbox's already does. It is best done with punch item 4, which makes every fixture time capture-relative so the same picture stops reading `17d ago` everywhere; that item belongs to phase 008. If 121 must publish before 008, the two-hour deadline alone is still better than 2099. The screen itself draws far deadlines correctly, so nothing changes in code.

**The two status reference docs.** They belong to phase 008, not this one. This phase's spec lists "Docs and pictures - phase 008" under Out of Scope, and the summary already names both files in its seams list. This phase already rewrote the crate README and the mouse playbook, which go beyond its scope, but that does not move the remaining docs into it. Carry them to 008 with the additions in F21.

Second re-check status: changes requested (one P1: F19), second re-check counts p0=0 p1=1. The third re-check below replaces these counts.

## Third re-check after a034dbc58a9 and 91442ebfb31

Scope: the fix commit `a034dbc58a9` and the retake of picture 121 in `91442ebfb31`.

Method:
- **Probes:** `capture.sh --no-window` only. The binary was a release build of HEAD's `src` in a scratch copy, byte-identical to the worktree's (`diff -rq`). Each run used a throwaway `SKILLED_BOTS_STATE_ROOT` and the harness's own temporary `HOME`; both, and the harness's temporary roots, were deleted afterwards. All scratch files stayed under my scratchpad. No real window was captured and focus was never taken.
- **Long conversation:** the same 40-message conversation re-addressed to `hello`, with `show=fresh-file:show-hello-live.json` and `inbox=fresh-expiry`. Every Alt+N probe starts from archive's page, so the hello conversation lands after the card opens.

### Gates (from HEAD)

- `cargo fmt --check`: exit 0.
- `cargo clippy --locked --all-targets -- -D warnings`: exit 0.
- `cargo test --locked --no-fail-fast`, three full runs:
  - **Run 1:** exit 0. 1143 passed, 0 failed, 0 ignored. Per binary:
    - lib 590, answer_flow 57, architecture 6, chat 221, cli_client 19
    - conversations 11, design_md 2, end_to_end 21, gallery 5, golden 8
    - interposer 5, notices 1, panes 54, pty_smoke 34, render_keys 109
  - **Run 2:** exit 101. 1142 passed, **1 failed**: `pty_smoke::tx_15_a_ctrl_c_in_the_editor_leaves_the_screen_up` panicked at `tests/pty_smoke.rs:551` with "the screen never drew "exited with a signal" within 15s". The last screen still held the `kept draft` composer.
  - **Run 3:** exit 0. 1143 passed, 0 failed.
- That test run alone six times: 6 of 6 pass (exit 0 each).

### Status of the second re-check findings

| ID | Status | Evidence |
|----|--------|----------|
| F19 | Fixed | **The card returns when the conversation lands.** Alt+N from archive, then the conversation lands; the card is back in view at 60x14 (16014a), 70x16 (17016a) and 80x24 (18024a), with `↓ 40 newer messages` under it. **Card keys only while a card line draws.** After three PageDowns the card is off screen and the footer reads only `Tab bots   Ctrl+D exit` at all three sizes (16014b, 17016b, 18024b). **Answer keys bring the card back instead of acting.** From that state, `1` brings the card back at 80x24 and 60x14 with `Enter arms Approve once` and nothing armed (28024c, 26014c). Enter does the same with nothing armed (28024e). **A scroll by the operator is respected.** After the PageDowns, a nine-second pause let a poll land (header `read 0s ago`), and the window stayed where the operator put it with no card keys (28024d). |
| F20 | Fixed | While typing with the long conversation below, the question stands above the typed line at 60x14 (36014t), 60x12 (36012t) and 70x16 (37016t). Each shows `Ship the release?`, `❯ 3. Type an answer…`, `typing · Enter arms your answer` and the typed line's newest words (`> nd the cache bump is verified on main today please`). |
| F21 | Fixed | The summary's hand-off list for the docs phase now names the feature-catalog page and the playbook pages that point at the deleted test. |
| F18 (121) | Fixed | See "Picture 121" below. |
| F6 | Open (P2, recorded limitation) | Unchanged. |

### The four "keys: the prompt" goldens

`tests/golden/lists.txt` has four entries: `the prompt with no choice`, `with choices`, `typing an answer` and `typing over choices`, all at 80x24.

The fixture now gives the overlay's item the prompt's own id (`tests/golden.rs:1387`), so the page finds the card it draws:
- Before the fix, the drawn body was a resting `approve once · deny … Alt+N → answer` card.
- Now the drawn body is the open card: numbered replies, the hint line, and the typing rows. Where the card does not fit its window, it folds to the typed row.

The diff touches only rows 12-18 (the card) and their style lines. No row-23 footer text and no row-23 style line changed. The fix is right and the footers are unchanged.

### New findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| F22 | P2 | `$C/src/update/overlay.rs:443-449` (`reveal_card`), `$C/src/layout/chat.rs` (`card_scroll`) | When the card is taller than the window, revealing it ends the window on the card's last line. At 60x14 and 70x16 the resting card then shows only `3. Type an answer…` and `Enter arms Approve once`, with the head and `Ship the release?` scrolled off (16014a, 17016a, 26014c), while the footer offers `Enter arm  ↑↓ move`. | No blind send is possible: Enter only arms, and the arming line says which reply it arms. But on a short screen the operator sees no question after Alt+N. The typing window already keeps the question in view (F20). | When the whole card cannot fit, reveal from the head through the question (`ask_scroll` already computes that) rather than ending on the last line. |
| F23 | P2 | `$C/tests/pty_smoke.rs:3153-3205` (`tx_15_a_ctrl_c_in_the_editor_leaves_the_screen_up`) | Flaky under full-suite load: 1 failure in 3 full runs, 0 in 6 runs alone. The test predates this phase (from `75c52a860a7`), and this phase does not touch its path. The cause is UNKNOWN. The likely suspect is timing: the Ctrl+C is pressed the moment `editor-sleeps` appears, and the editor's 5-second sleep plus the 15-second wait leave little room on a loaded machine. Confirming that needs a failing run with timestamps. | This is very likely the builder's unnamed failure; their run had three. My three runs showed only this one, though `interposer_passes_a_paste_with_escapes_whole` failed the same way under load in the builder's first-pass summary. A gate that fails one run in three gets ignored. | Track it outside this phase. Lengthen the editor's sleep, or have the editor wait for the signal instead of a fixed sleep, and record the failure rate before and after. |

### Rulings

**Esc closing an off-screen card the footer no longer offers: accept.**
- Closing answers nothing, so it cannot cause the blind-answer problem the gate exists for.
- A typed draft is stashed on close (the `Close` arm keeps a non-empty buffer).
- Probe 28024x shows Esc on an unseen card returning the page to its own keys with nothing sent.
- REQ-007 says every key the footer names must do what it says. A working key the footer leaves out does not break that.
- On an off-screen card that is armed or typing, Esc brings the card back rather than disarming or stopping the typing, because those act on the card. That matches "answer keys bring the card back".
- One optional improvement: offer `Esc close` on the footer even while the card is off screen, since it acts honestly there. No finding.

**Picture 121:** it now reads `expires in 40m`, with `approve once · deny` and `Alt+N → answer`, matching the mockup's live card (`oneshot.js:17`, `expires in 40m`). The capture shim's `fresh-file:` form moves every `expiresAt` to read time plus 40m30s, so it reads the same on any day. Accepted. The `asked 17d ago` and `17d ago` beside it remain punch item 4, in phase 008.

Review status: approve with P2 notes (no open P0 or P1).
COUNTS p0=0 p1=0

## Review of the b key removal

Range checked: 12facef2960 (removes the `b` key and the bot picker) and 6dc30b1047d (its pictures and D013), read against `git diff worktrees/679-bots-claude-code-dark-match...HEAD`. The decision itself is not reopened: no `b`, no picker, named conversations through Ctrl+P, a Tab note for a page with no bot, and no per-bot Ctrl+P entry are taken as given.

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| B1 | P2 | `$C/src/state/mod.rs:555`; `$C/src/update/chat.rs:310-344`; `USER-GUIDE.md:1459` | A real launch with several bots never shows the Tab note. `start_state` sets `start_on_chat`, so the first status read that lists any bot picks the last bot chatted with, else the first in sorted order, and opens the composer. Headless shot 91 (140x40, fresh state root, no `lastBot` in the fixture) opens on `archive` with `❯   Message archive`. `No bot chosen. Press Tab and pick one in the bots list.` is drawn only on a page with no chosen bot after that start choice is spent. The commit message's "a first visit with several bots now chooses none and says to press Tab" describes the `start_on_chat = false` path the tests use. | The behaviour is fine and matches the code's own doc comment on `start_bot`. Only the description is wider than what a real first launch does. | Say in the summary or D013 that a real launch still opens on the last or first bot, and that the Tab note covers a page left with no bot. |
| B2 | P2 | `manual-testing-playbook/conversations/chat-switch-bot.md:258` | Triage step 2 says the screen opens on the Tab note when "the first status read listed no bot". With no bot, the page draws `No bots installed.` (`CHAT_NO_BOTS`, `$C/src/components/empty_state.rs:24`). The Tab note needs at least one bot. | A tester following the triage reads the wrong cause. The commit says these playbook steps were rewritten from the code and not run live. | Name `No bots installed.` for an empty read, or drop the step. |
| B3 | P2 | `$C/src/keys/README.md:69`; `$C/src/state/README.md:81`; `$C/tests/gallery/README.md:70` | Three READMEs still name what was removed. The keys README lists a `picking` fact on `Cond`, which no longer exists (no `picking` field in `src`). The state README says "typing or picking stands in `Composer`". The gallery README names `picker_entry` and `picker_row_entry` builders, which `tests/gallery/chat.rs` no longer has. | Stale names in the code maps send a reader to code that is gone. | Drop the three names. |

What holds, and how I checked it:

- **Nothing still names `b` or the picker on screen or in shipped docs.** A `git grep` outside `specs/` and the goldens for `b bot`, `Press b`, `Choosing a bot`, `choose a bot`, `bot picker`, `picker_entry` and `picker_row` finds only B3's lines and two tests that assert the absence (`$C/tests/pty_smoke.rs:2080`, `$C/tests/render_keys.rs:2162`). The footer, the help groups (`$C/src/state/help.rs:86-92` keeps only `Typing a message`) and the menu (`Command::Conversations` became `Command::Conversation(Option<String>)`, `$C/src/state/palette.rs:49-51`) carry no `b`. Headless shots 91, 93, 94 and 99 draw no `b bot` in any footer.
- **Named conversations are reachable through Ctrl+P.** `conversation_entries` (`$C/src/state/palette.rs:127-155`) lists the bot's own conversation first while a named one is shown, then each named one as `<id>: <title>`. Headless shot 93 (Alt+N to `hello`, Esc, Ctrl+P, type `conversation`) lists `conversation standup: Standup notes`, `1 of 2`. Tests: `io_33_the_menu_lists_and_reads_a_conversation` (`$C/tests/chat.rs:802`) and `id_the_menu_lists_a_conversation_by_its_id_and_title` (`$C/tests/chat/identity.rs:301`).
- **The Tab note.** `CHAT_NO_BOT` reads `  No bot chosen. Press Tab and pick one in the bots list.` (`$C/src/components/empty_state.rs:27`), and `first_visit_chooses_a_lone_bot_and_leaves_several_to_the_panel` pins that several bots leave the page with no bot and no list open. Its reach on a real launch is B1.
- **No dead code.** `pane_title.rs` and `picker_row.rs` are deleted along with their `mod` lines, `ChatMode` is `Main` or `Typing` only (`$C/src/state/chat.rs:152-158`), and no `ChatPick`, picker mode or `picking` condition is left in `src`. `cargo clippy --locked --all-targets -- -D warnings` exits 0.
- **The new test would fail if `b` came back.** `b_on_the_page_does_nothing_and_opens_no_picker` (`$C/src/update/chat.rs:2053-2070`) asserts no effects, an unchanged state and the stack `[Page, Main]` at 80 and 120 columns. In a copy of the crate under `$TMPDIR` I added a page row binding `b` (labelled `b bot`) back. That test failed (1 failed), and so did six `render_keys` tests (`chat_footer_draws_the_three_lines`, `palette_lists_every_binding`, `shell_snapshot_120x40`, `shell_snapshot_80x24`, `tx_14_...`, `ui_23_...`).
- **Outside the shipped tree:** the older capture harness at `004-continuous-improvement/004-chat-ux-redesign/004-open-items-fixes/scratch/capture/shots-desktop.tsv` rows 30 and 31 still press `b`. The commit says the retake used updated shot steps, so that copy is not the one used. It is spec scratch, not product, so it is noted here and not counted.

What I ran: `cargo test --locked --no-fail-fast` (1140 passed, 1 failed: the known `pty_smoke` paste flake `interposer_passes_a_paste_with_escapes_whole`, which passed alone, 1 passed, 0 failed), `cargo clippy --locked --all-targets -- -D warnings` (exit 0), the mutation above, and `capture.sh --no-window` with my own shot list and output under `$TMPDIR`, the release build of HEAD, and `SKILLED_BOTS_STATE_ROOT` and `HOME` set to a fresh `$TMPDIR` folder. No window was opened.

COUNTS p0=0 p1=0
