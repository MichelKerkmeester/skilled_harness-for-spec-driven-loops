# Review round 1

Range reviewed: `1f1edac563f^..b5a49111b66`, the bots-tui `src` and `tests` folders without `tests/golden/`.

Two reviewers ran in parallel: cli-opencode DeepSeek (`opencode-go/deepseek-v4.1-flash#max`) and cli-vibe Mistral (`mistral-5-flash`). Their raw reports are `.vibe-scratch/rv/findings-deepseek.md` (P0=0 P1=3) and `.vibe-scratch/rv/findings-mistral.md` (P0=0 P1=1) in the 785 worktree. The coordinator checked every finding against the code before giving it a verdict. Each fixed finding has a test that fails without its fix.

All fixes landed in commit `f245e30ed02`. The crate gate on that tree passed 1,238 tests with 0 failed.

## Findings

### 1. P1: `card_rest_window` subtraction underflow

Reported by DeepSeek #1 and Mistral #1. Verdict: confirmed. A lone card whose time does not parse, in a window one row longer than the page, evaluated `len - rows` with `len < rows`. That panics in debug and hides the card's last two lines in release.

Fix: `src/layout/chat.rs` uses `len.saturating_sub(rows)`. Test: `a_lone_card_one_row_short_of_the_window_cuts_from_its_head`. Status: fixed in `f245e30ed02`.

### 2. P1: halfwidth katakana sound mark width

Reported by DeepSeek #2. Verdict: confirmed. `unicode-width` measures `ｶﾞ` as one column while ratatui's buffer and diff measure it as two, so the link backend missed the wide span and a half-overlapping redraw left a blank column after each glyph.

Fix: `src/components/pane_frame.rs` `cell_width` calls ratatui's `CellWidth::cell_width`. Test: `a_halfwidth_katakana_with_its_sound_mark_keeps_its_two_columns_after_a_redraw`. On the old width the replayed row read `xｶﾞ ｶﾞ ｶﾞ ｶﾞ` with gaps. Status: fixed in `f245e30ed02`.

### 3. P1 (DeepSeek) and P2 (Mistral): waiting bots ranked by their newest question

Reported by DeepSeek #3 and Mistral #6. Verdict: confirmed as P1, because the doc and the commit both promise the longest-waiting question first. A bot with questions at t=100 and t=900 ranked behind a bot at t=500.

Fix: `src/state/attention.rs` ranks the waiting group by a new `longest_wait`, the bot's oldest open question. Test: `a_bot_with_two_questions_ranks_by_its_oldest` in `src/update/attention_tests.rs`. Status: fixed in `f245e30ed02`.

### 4. P2: stacked panel kept the old two-column inset

Reported by DeepSeek #4 and Mistral #2. Verdict: confirmed. Below 60 columns the stacked panel text started two columns right of the page text under it.

Fix: `src/screens/mod.rs` `draw_stacked_panel` starts the text at `pane.x` and the list one column left of it. `tests/golden/tiers.txt` was rewritten for the new columns. Status: fixed in `f245e30ed02`.

### 5. P2: stacked panel click target wider than the drawn list

Reported by DeepSeek #5 and Mistral #3. Verdict: confirmed. A click on the blank edge column selected the bot on that row.

Fix: `src/update/mod.rs` `panel_hit_at` uses the drawn list's columns. Test: an edge click added to `click_stacked_lands_on_the_drawn_bot_and_the_strip_brings_the_list_back` in `tests/panes/panel.rs`. Status: fixed in `f245e30ed02`.

### 6. P2: next-run UTC label read the offset at now

Reported by DeepSeek #6 and Mistral #5. Verdict: confirmed. Across a daylight saving change the row printed a summer clock with a UTC suffix.

Fix: `src/screens/bot_page.rs` `schedule_rows` reads the offset at the fire time and drops the label when the time does not parse. Test: `next_run_names_utc_from_the_offset_at_the_fire`. Status: fixed in `f245e30ed02`.

### 7. P2: open tab shows Done when the Activity read is stale

Reported by DeepSeek #7 and Mistral #4. Verdict: confirmed, deferred. The cause is the older `group_of` fall-through to Done for a run with no exit reason, which this range made visible on the open tab. The sidebar column already showed the same glyph before this range. Fixing it means changing how `group_of` classifies a run in flight, which reaches past this loop's scope. Status: deferred to a follow-up.

### 8. P2: rule test doc claimed the rule shows after a long title

Reported by DeepSeek #8. Verdict: confirmed as a doc defect. The behavior, a cut title with an ellipsis and no rule after it, is the intended one at that width, and the test asserts it.

Fix: the doc on `a_rule_stays_whole_without_a_title_and_cuts_a_long_one` in `src/components/rule.rs` now says the long title leaves no room for the rule. Status: fixed in `f245e30ed02`.

## Result

Every P1 is fixed, and one P2 is deferred with its cause named.

RESULT: P0=0 P1=0
