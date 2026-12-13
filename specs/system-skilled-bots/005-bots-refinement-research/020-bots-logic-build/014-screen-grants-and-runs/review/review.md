---
title: "Review: 014-screen-grants-and-runs"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "014-screen-grants-and-runs review"
importance_tier: "normal"
contextType: "general"
---
# Review: 014-screen-grants-and-runs

UI review of `git diff 6113862f93b..HEAD` in worktree `733-r020-014` (HEAD `046d65eaaba`), judged against the child spec, its acceptance criteria and the one-screen decisions in `019-one-screen-redesign` (spec.md, decision-record.md D004, D009, D010).

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F1 | P1 | `src/state/palette.rs:306` (detail format in `page_runs`), drawn by `src/components/palette_panel.rs:184` | A `run detail` menu entry draws `<state> (<reason>) <age>: <run-id>` and the menu hard-clips a long detail at the panel edge with no ellipsis. At 80x24 the failed run reads `failed (git push rejected) 18d ago: 20261124T205000Z-aa`, and at 60x14 it reads `...18d ago: 2026112`. | The bar for this screen is nothing clipped mid-word, and the part cut is the identifier of the entry the operator picks. 80x24 is the main size and any run with a reason hits it. | Drop the run id from the detail (the sheet title already names it) or put it first and shortened, and clip the detail at a word with the ellipsis glyph. Add a frame case at 80x24 and 60x14 that no menu row runs into the border. |
| F2 | P2 | `src/update/shell.rs:172-180` (`PaletteRun` picks `entries[selected]`), `src/update/shell.rs:85-89` (re-read on every menu open) | Menu selection is an index. Every menu open shows the grants of the last read and issues a new read. If that read lands with a grant added or removed, the row under the cursor changes. Enter then picks another grant, or another command after the grants, than the one the operator chose. | The confirm line names the grant, the bot and the kind, so nothing is revoked until the operator confirms a named grant. Grant ids are `<bot>.<kind>`, so a stale id still targets the named scope. The jump is still a real surprise on the command that undoes a grant. | Keep the selection by grant id across a grants re-read, or hold the revoke rows until the read lands. Add a test that a `GrantsListed` landing before Enter keeps the highlighted grant, and one that a re-read during the confirm leaves `palette.revoke` unchanged. |
| F3 | P2 | `src/update/shell.rs:380-384` | `state.grants.error` and `last_ok_at` are written but never read. A failed `grants list --json`, such as a newer contract, leaves the menu silently without revoke rows, or with the rows of an older read and no note. | The operator cannot tell "no live grants" apart from "the grants read failed". | Draw one note row in the menu when the last grants read failed. |
| F4 | P2 | `src/components/health_page.rs:52-63` (unchanged code, reached by the new `run_rows`) | At 16 colours the run sheet draws each `Setting` heading (`bot`, `reason`, `started`, `steps`) in reverse video, because the shared sheet styles headings with `row_selected`. Probe 50 (80x24, 16 colours) shows four reversed rows. Mono draws them bold only. | D004 keeps reverse video for the one selection at low colour, so the sheet looks like four rows are selected. This was already true on the health and settings sheets; the run sheet extends it. | Give sheet headings their own role, without `REVERSED` in `weights16`. |
| F5 | P2 | `tests/panes/timeline.rs:100-117` | No test moves `state.now` past an open question's expiry while the page is open. Every expired fixture is already past its time when the test starts. | `item_expired` runs on each draw against `state.now`, and no cache sits in between, so by reading the count rises and the card leaves the page. No test pins that. | Add one case: draw, move `now` past one open item's `expires_at`, and check the count goes from N to N+1 and the card leaves. |
| F6 | P2 | `src/data.rs:317-318` | The `first_write` doc comment still says "an answer, a verb or a rename", but the match now holds `Revoke` too. | A stale comment on the write-priority rule. | Name the revoke in the comment. |
| F7 | P2 | `src/state/timeline.rs:217-222`, `src/update/shell.rs:239-246` | `expired_open` keeps a bot after its group empties. A later expiry on that bot then shows its expired questions as open cards, with no fold the operator asked for. | Small state leak across reads. | Drop the bot from `expired_open` when its page has no expired item. |
| F8 | P2 | `tests/render_keys.rs` (`g-7f3a`), `tests/fixtures/payloads/grants.json` | The test and picture grant ids (`g-7f3a`, `grant-20261125T200000Z-7f3a`) are ids the real CLI refuses with `grant-id-invalid`. Real ids are `<bot>.<kind>` (`state-root.ts` `grantIdParts`). | No test or picture shows a real id or a real revoke round trip. I checked the argv forms against the real CLI by hand (below). | Use a `hello.send` style id in the samples. |

## What I verified and how

- **Tests.** `cargo test --locked --no-fail-fast` in the crate: 1152 passed, 1 failed, exit 101. The one failure was `cli_client::io_12_pause_keeps_the_write_deadline` (`pause timed out after 1s`), a 1 s deadline test on the `run-slow` fixture. Rerun alone: `cargo test --locked --test cli_client -- io_12` printed 4 passed, 0 failed, three runs out of three. The diff does not touch that test or its code path; the fixture `bots` change only adds the `grants` and `runs` arms. I read it as a load flake, separate from the known `interposer_passes_a_paste_with_escapes_whole`, and do not count it as a finding. The interposer test did not fail in this run.
- **Clippy.** `cargo clippy --locked --all-targets -- -D warnings` exit 0, no warning printed.
- **Revoke on one key.** Enter while listing maps to `PaletteRun` (`When::NotConfirming`), which only sets `palette.revoke`. Enter and `y` map to `PaletteConfirm` only under `When::Confirming`, and `Cond.confirming` now uses `Palette::confirming()`, which covers the revoke. Wheel, click and paste are all blocked during a revoke confirm (`update/mod.rs:475, 746, 1114`). `PaletteConfirm` also refuses unless `palette_confirm_shown` holds. Revoke runs only on `palette.revoke`, which holds the grant by value, so a re-read during the confirm cannot change the target. The worker is one thread, so a grants read issued before a revoke cannot land after it and bring the grant back.
- **Refusal.** In headless probe 17, the shim was switched to fail `grants` between the first and second Enter. The status row showed `bots: index locked` and the page was otherwise unchanged. `on_revoked` with an error keeps `grants.rows` and issues nothing.
- **Real CLI argv**, run against a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`. `grants list --json --repo <r>` printed `{"version":1,"grants":[]}`, exit 0. `grants revoke --repo <r> -- g-nope` and `-- --all` both printed `bots: grant-id-invalid: ...`, exit 4, so the `--` keeps an id from being read as a flag. `runs show --json --repo <r> -- r-nope` printed the `run-unknown` refusal object, exit 4. The `grants list` JSON field names match `StandingGrant`.
- **Run detail content.** `run_rows` draws the bot, exit reason, class, refusal and detail, start time, duration, cost, steps, the answer and the run folder. Every payload string goes through `printable`. Nothing new reaches the screen beyond what `bots runs show` already prints. The answer is the runner's, which already carries `[redacted: ...]` for secrets. The run folder and kept tree are the absolute paths the CLI prints, as the health sheet already does; the screen abbreviates no path anywhere. `parse_run` refuses a payload for another run, and `on_run_shown` drops a reply for a sheet no longer showing that run.
- **Paging.** The change is limited to the `state.health` branch of `scroll_help`, which covers the health, settings and run sheets; the help panel path is unchanged. Probes paged the run sheet by PgDn at 70x16 (34 to 36) and 60x14 (37, 64 to 67). Each page started on the row after the last row of the page before, nothing was skipped, and the last page clamps. The settings sheet at 60x14 (48, 49) also paged with no skip.
- **Headless probes.** I ran 57 shots through `capture.sh --set desktop --no-window` with my own `BC_SHOTS` and `BC_OUT` in my scratch folder, from the release build of this HEAD. The harness set `HOME`, `XDG_STATE_HOME` and `SKILLED_BOTS_STATE_ROOT` to its own temp root and opened no window.
  - At 80x24 the folded line reads `▸ 30 expired questions · Ctrl+P expired shows them`.
  - The `expired` command opens the group and moves to the page end, which is the stated limitation.
  - The revoke confirm line drew whole and wrapped at word breaks at 80x24, 70x16 and 60x14, at truecolor, 16 colours and mono.
  - Esc on the confirm stepped back to the filtered list (15), and both Enter (16) and `y` (18) showed `Revoked grant ...; hello asks again`.
  - The 16-colour frames use only palette indices 0 to 15. The mono frames carry no colour code, only bold, dim and reverse. In mono the reverse falls on the page title, the menu title and the selected entry.
  - The probe could not scroll the page up to the group line at 70x16 or 60x14: Up and PgUp did not move the page in this harness, with or without the new fixture. There I rely on `expired_questions_fold_into_one_group_with_a_count`, which checks those sizes.
- **Comment hygiene.** I scanned the added `//` and `#` lines for spec paths and for REQ, AC, ADR, task and phase ids; none found.
- **Acceptance criteria.** AC-001, AC-002, AC-004 and AC-005 hold on what I ran. AC-003 holds for the sheet, which draws nothing cut at all three sizes. F1 is about the menu entry that opens it, not the sheet.

COUNTS p0=0 p1=1

## Re-check of the fix

Re-check of `240399765fb` in the same worktree, judged on the bar the brief set for F1: fixed at 80, 70 and 60 columns with no clipping mid-word anywhere in the menu.

| ID | Severity | Status | What I saw |
|----|----------|--------|------------|
| F1 | P1 | Partly fixed | The run entry now reads `run detail aa11bb22 failed (git push rejected) 18d ago` and draws whole in the filtered menu at 80x24, 70x24, 70x16 and 60x14, so the id is never the part cut. The new cut is at a character, not at a word, so mid-word cuts remain elsewhere in the menu (below). |
| F1-R | P1 | Open | At 70 columns six unfiltered rows end mid-word, such as `Clear the terminal and draw the whole screen…` and `Open the conversation's fields under the tra…`. At 60 columns most rows with a sentence do, such as `write this conversation to the she…`, `read another of hello's conversati…`, `run detail aa11bb22 failed (git push rejected…` and the revoke entry `hello: send without asking until 2…`, which cuts the grant's end time down to one digit. The filtered menu at 60x14 shows the same for `d detail` (`under the t…`), `p pause` (`after a confi…`) and `is:answered` (`answered qu…`). Each cut now ends on the ellipsis, where the old code ran into the edge, so this is no regression, but the menu still clips mid-word at 70 and 60. Fix: in `entry_line`, clip at the last blank that fits before the ellipsis, and keep the character cut only for a single word longer than the room, such as the long bot id in the golden rows. |
| F2 | P2 | Fixed | `on_grants_listed` keeps the highlighted entry, matched by grant id for a revoke row and by command for the others. |
| F5 | P2 | Fixed | `an_open_question_joins_the_group_when_the_clock_passes_its_expiry` moves `now` past an open item's expiry and checks the count rises and the card leaves. |
| F3, F4, F6, F7, F8 | P2 | Not in this commit | Unchanged. |

How I checked:

- **Frames.** 31 headless shots through the `004-open-items-fixes` `capture.sh --set desktop --no-window` with my own `BC_SHOTS` and `BC_OUT`, run with `HOME` and `SKILLED_BOTS_STATE_ROOT` under a fresh `$TMPDIR` folder, from the release build of this HEAD. Payloads `show-hello.json` and `grants.json`, the page opened with Alt+N. I read the text frames: the menu unfiltered and filtered by `detail`, `revoke`, `run`, `pause`, `answer` and `expired` at 80x24, 70x24, 70x16 and 60x14, plus the whole 38-entry menu at 80x70, 70x70 and 60x70. At 80 columns no menu row is cut. The PNG render step failed (no PIL); text frames were enough.
- **Short id.** `short_run_id` keeps the tail after the stamp. Real ids are `<stamp>-<8 hex>` (`runner.ts:468`), so the tail is 32 random bits and tells a page's runs apart; an id with no `-` stays whole.
- **Golden rows.** The five changed rows in `tests/golden/panels.txt` are the long-bot-id `pause` confirm rows, which now end on `…` (or `...` in ascii) at the panel edge. They are the intended effect of the ellipsis and nothing else in the file moved.
- **New tests on the old code.** I copied the crate, reverted only the three `src` files of the commit and ran the new tests. `run_detail_entry_names_its_run_and_fits_the_menu` failed (`80 columns: the entry does not name its run: "... 10m ago: 20261125T2104  "`) and `a_grants_read_landing_before_enter_keeps_the_highlighted_grant` failed on its `assert_eq`. `an_open_question_joins_the_group_when_the_clock_passes_its_expiry` passed on the old code, as F5 expected: it pins behaviour that already held. The run entry test accepts any cut that ends on `…`, so it does not catch F1-R.
- **Tests.** `cargo test --locked --no-fail-fast`: 1155 passed, 1 failed, exit 101. The failure was `tx_15_a_ctrl_c_in_the_editor_leaves_the_screen_up` (`the screen never drew ... within` its limit), a pty test with a time limit. Rerun alone (`--test pty_smoke -- tx_15`) three times: 2 passed, 0 failed each time. I read it as a load flake.
- **Clippy.** `cargo clippy --locked --all-targets -- -D warnings`: exit 0, no warning.
- **Regressions.** Beyond the golden rows above, no frame I took shows a change outside the menu's detail column.

COUNTS p0=0 p1=1

## Re-check of the word cut

Re-check of `77748d1d0df` in the same worktree, judged on the bar F1-R set: no menu detail cut mid-word at 80, 70 or 60 columns, with the character cut kept only for a long token.

| ID | Severity | Status | What I saw |
|----|----------|--------|------------|
| F1-R | P1 | Fixed | `entry_line` now calls `clip_words`. In 49 headless frames on the hello page, every cut menu row ends on the ellipsis after a whole word: 33 cut rows, none mid-word, none at 80 columns. Examples at 60 columns: `write this conversation to the…`, `read another of hello's…`, `aa11bb22 failed (git push…`, `hello: send without asking until…`. Filtered at 60x14, `d detail` reads `under the…` and `p pause` `after a…`. The revoke entry draws whole (`until 20:00 UTC`) in the filtered menu at 80x24, 70x16 and 60x14. |
| F3, F4, F6, F7, F8 | P2 | Not in this commit | Unchanged. |

How I checked:

- **Fallback.** `clip_words` keeps the character cut only when the cut word is wider than half the room or no blank comes before the cut. In the unfiltered menu at 60 columns the detail column is about 33 cells wide, so only a word over about 16 cells keeps a character cut. Bot ids and paths fit that rule, and sentence words do not. No frame I took hit the fallback. The golden panels test passes and the commit leaves `tests/golden/panels.txt` unchanged, so the long-bot-id `pause` confirm rows still draw as before. `kept` is always a prefix of the text, since `clip` pushes the text's own characters, so the byte slice cannot split a character. The ascii ellipsis with a width under 3 returns before the slice. I judge the fallback reasonable and narrow.
- **Strict tests on the old code.** I copied the crate to a temp folder, put back only `palette_panel.rs` and `text/mod.rs` from `77748d1d0df^` and ran the two tests. `run_detail_entry_names_its_run_and_fits_the_menu` failed (`70 columns: the entry is cut mid-word: "... rejected by the remote) 10…"`) and `a_narrow_menu_cuts_the_revoke_entry_on_a_word` failed (`70 columns: the entry is cut mid-word: "... until 2026-12-05 20…"`).
- **Frames.** I ran `capture.sh --set desktop --no-window` from `004-open-items-fixes` with my own `BC_SHOTS` and `BC_OUT`, with `HOME` and `SKILLED_BOTS_STATE_ROOT` under a fresh `$TMPDIR` folder, from the release build of this HEAD. I used payloads `show-hello.json` and `grants.json` and pressed Alt+N twice to reach hello. The frames cover the menu unfiltered and filtered by `revoke`, `run`, `detail`, `pause`, `answer` and `expired`, at 80x24, 70x24, 70x16, 60x14, 80x70, 70x70 and 60x70. A script compared every cut row with the same row drawn whole at 80 columns. No PNG renderer ran; I read the text frames. The four unfiltered 24-row and shorter shots logged `expected text never showed: revoke` because the list scrolls past that row. Their frames still drew and went into the scan. I deleted the temp folders afterwards.
- **Tests.** `cargo test --locked --no-fail-fast`: 1156 passed, 2 failed, exit 101. Both failures were pty tests in `pty_smoke`, `interposer_passes_a_paste_with_escapes_whole` and `tx_15_a_ctrl_c_in_the_editor_leaves_the_screen_up`. Rerun alone three times: 3 passed, 0 failed each time. I read them as load flakes.
- **Clippy.** `cargo clippy --locked --all-targets -- -D warnings`: exit 0, no warning.
- **Regressions.** `clip_words` has one caller, the palette panel, so no other sheet's drawing changed. The full suite, golden rows included, passed apart from the two pty flakes.

COUNTS p0=0 p1=0
