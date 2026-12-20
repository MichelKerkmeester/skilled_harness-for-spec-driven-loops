RETURN: PASS | escalation=NONE | confidence=HIGH

## Code Implementation Result

**Mode:** 4 (Test Add) — golden test plus inline fixture data, no production code touched
**Files:** `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt` (new)
**Verification:** PASS
**Quality Gate:** NO_BLOCKER_FOUND | p0_blocking=0 | unverified=none
**Command:** `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` (full suite)
**Exit Code:** 0 (1233 passed, 0 failed)
**First Failing Assertion:** N/A
**Escalation:** NONE
**Confidence:** HIGH
**Not checked:** ink-level comparison against the generator's RGB legend was not done cell by cell. The frames record at Mode::Color (16-colour) as the dispatch specifies, so the text rows are the diff surface. One interim full-suite run and two pty_smoke runs failed intermittently on timing-sensitive PTY tests; see the note below.

### Summary

sk-code routing (advisor re-confirmed post-compaction: skillId sk-code, confidence 0.90): Rust ratatui crate, test-add intent, verification via the crate's cargo test, fmt and clippy. The work adds a `golden_mockups` test that records four frames to `tests/golden/mockups.txt` through the same `check`/`compare_or_write` path `golden_withdrawn_states` uses, each entry recorded once at its own size in Mode::Color, named `Mockup 1 Main screen`, `Mockup 2 Pinned question`, `Mockup 3 Bots panel preview`, `Mockup 4 Run detail`. All fixture data is inline in `golden.rs` under a `mockup_*` helper set, each frame fixing its own clock and zone offset. `mockups.txt` is registered in `golden_files()`, so `state_table_is_complete` covers it and passes. `dl_sweep_every_recorded_state_keeps_its_cells` and `mono_draws_the_same_symbols` iterate only the lists, panels and chat entries; withdrawn and tiers are not in them either, so mockups correctly stay out per that precedent. Nothing under `src/` was changed. The git footprint is exactly the two files above.

Verification evidence, all run from the repository root:

- `BOTS_GOLDEN_WRITE=1 cargo test --locked … --test golden golden_mockups` → `test golden_mockups ... ok`, exit 0
- same command without the env var (read-back) → `ok`, exit 0
- full `--test golden` binary → `10 passed; 0 failed`, including `state_table_is_complete` and `golden_mockups`
- `rg -c '^=== Mockup' …/tests/golden/mockups.txt` → `4`
- `cargo fmt --check …` → exit 0, no output
- `cargo clippy --locked --all-targets … -- -D warnings` → exit 0, `Finished` with no warnings
- `cargo test --locked …` (full crate) → exit 0, `1233 passed; 0 failed`
- `node .skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs --files …/tests/golden.rs` → `NO_BLOCKER_FOUND`, p0_blocking=0, unverified=[]

One honesty note on the full suite. An earlier full run and two standalone pty_smoke runs failed intermittently on `interposer_passes_a_paste_with_escapes_whole` and `tx_25_print_writes_the_conversation_to_the_scrollback_on_exit`, a different test each time, both timeout-based and both passing in isolation. I stashed my change and ran the baseline three times (all passed) and the changed tree four times (two failed). All seven runs executed the byte-identical binary `pty_smoke-9c3da498f2b497f1`; `golden.rs` is a separate test target that those runs never compile, and nothing in `src/` or `pty_smoke.rs` reads `tests/golden/`. The final full run passed clean at 1233/0. I read this as environmental flakiness in the PTY timing tests, not a regression, but the baseline sample is small.

### Remaining differences from the target frames, with reasons

All four frames share two causes. The generator wraps every row in outer `│` borders the code never draws. The code's bots column is a quarter of the terminal width clamped to 25 to 40 columns, so at 100 columns it draws 25 where the generator drew 30; everything right of the panel sits about six columns left of the target and long names truncate (`nightly-rep…`).

Mockup 1 (100x28):
- Tab strip row: target `✓ archive ×    hello ×   digest ×`, recorded `archive ×    ? hello ×   ? digest ×`. The code draws a Done bot's tab glyph only while a finished-run notice is active, and that same notice replaces the header's `Updated 4s ago`, which the target also shows, so the two cannot coexist. The `?` glyphs follow the group rule and hello and digest must wait for the panel below to list them.
- Schedule row: `Next 30 Nov 09:00` against target `Next Mon 09:00`. `short_date` always draws day, month, clock; it has no weekday form.
- Page rows 4 to 5: the code draws a scroll marker row `↑ 3 lines above · PgUp` and the `Today` divider scrolls out of view, where the target draws `Today … PgUp  43 earlier` with everything visible. The code's per-turn meta lines and marker row take rows the target does not have, so the transcript overflows.
- Run event row: `09:00  ✓ run done` against target `09:00  ✓ Scheduled run finished in 12s`. The time now matches; the head wording is a fixed code string.
- Turn rows: the code draws a meta line under each turn (`ada → archive · 1m ago`, `archive · now`); the target omits them and `meta_line` always draws.
- Composer row: `❯ Summarize…` against target `WRITE  archive ❯ Summarize…`. The mode chip and bot name live in the footer in the code.
- Panel rows: NEEDS YOU draws digest (3m) above hello (8m); the target draws hello above digest. The panel sorts newest-change first and the age reads the same item timestamp, so an older item cannot draw above a newer one through fixture data.
- Panel DONE heading draws a `▾` open marker the target does not have.
- Header row, footer row and the turn times 09:14/09:15 match the target.

Mockup 2 (100x28):
- Tab strip: an extra `?` on digest, same group rule as mockup 1; the target marks only hello.
- Panel order: same newest-first swap, digest above hello.
- Card title `DECISION  2 of 2` against target `1 of 2`. The count follows the next-waiting walk, which uses the same newest-first order, so hello walks second.
- Page rows 5 to 11: the code's chrome (scroll marker `↑ 7 lines above · PgUp · …`, the meta line `hello · 1m ago`) pushes the 09:12 You turn out of view; the target shows both turns under a `Today` divider.
- Rows 25 to 26: the code draws a divider row above the draft notice and indents the notice; the target draws the notice alone at the page's left.
- The card body matches the target line for line: hello asks, Expires in 12m, Ship the release?, the three options with ❯ on Approve once, the REVIEW sentence, the Enter and Esc keys. Header, schedule line (`On demand`) and footer match.

Mockup 3 (100x26):
- Tab strip: recorded `archive ×   ? hello ×   ? digest ×    × nightly-report ×` against target `archive ×   hello ×   digest ×`. The fixture now opens the three target tabs; the shown bot always gets its own tab (`tab_order` appends it) and the `?` glyphs follow the group rule.
- Panel order and the `nightly-rep…` truncation: same causes as mockup 1.
- `Next run   26 Nov 02:00` against target `Tomorrow 02:00 UTC`: `short_date` has no Tomorrow form.
- Rows 16 to 17: the Delivery block (`Delivery` / `Report generated. Delivery not confirmed.`) is absent. The preview's delivery row reads the health run read, and setting health would draw the whole run-detail sheet over the page, so the fixture leaves health empty and the ask and Enter hints sit three rows higher than the target.
- Archive's DONE news line `18 files archived` now draws, matching the target; the fixture lands archive's show read for it.
- The PREVIEW header with Enter Open tab, the failure band (`× Upload timed out`, `Last run failed 12m ago. No retry in progress.`), the schedule line, the three last-run steps at 02:00/02:01/02:02 with their glyphs, the ask and Enter hints and the footer all match the target.

Mockup 4 (100x27):
- Structure: the code draws the sheet in the main pane beside the header and the bots panel; the target draws it full-screen with no header or panel. Every row therefore sits at a different position, and the panel column (FAILED 1, the selected hello row at 1d, DONE 3 folded) has no counterpart in the target.
- Diagnosis row: `× FAILED    Git rejected the push (environment)` against target `× FAILED    Git rejected the push`. The code appends the exit class, and a class in author, environment, hub or budget (or a non-waiting operator) is required for the FAILED band to draw at all.
- WHERE TO LOOK Reason row: `Git rejected the push (environment)` against target `executor-failed (git)`. One reason string feeds both the headline and the Reason field, so no single fixture value can match both target wordings.
- WHAT HAPPENED rows: the code's templates draw `started from schedule`, `delivery to ops on telegram sent: message 4411`, `kept its tree at /trees/hello-aa11bb22 on bots/hello-aa11bb22, f…`, `ended Git rejected the push (environment): The remote branch cha…` in that order. The target draws different wording in a different order, with the failure step before the kept-tree step.
- RUN RECORD facts row: the code drops the rightmost fact pairs until the line fits the pane width, so `Since approval   2 of 3 runs done` is dropped; the target shows all three facts on its full-width row. Even the shortest possible values cannot fit beside the panel at 100 columns.
- The sheet's last content row draws past the pane frame, so the panel separator and bottom rule are absent on it. The pre-existing withdrawn success sheet frame shows the same behavior.
- Matches: the title `RUN DETAIL    hello    /    24 Nov 21:50` with Esc Back to hello (the +1 hour zone offset makes the dispatch draw 21:50 as the target does), the consequence line, the Local changes kept and Delivery sent values (`Telegram / ops / message 4411`), the Tree and Branch paths, the run id, Duration 4.2 min and Cost $0.0123, and the footer.

### Assumptions the fixture relies on

- Clocks: mockup 1 now is 2026-11-25T09:15:04Z at UTC, mockup 2 09:14:04Z at UTC, mockup 3 02:14:04Z at UTC, mockup 4 21:14:04Z at +3600 seconds. Each chat read lands four seconds before its frame's now so the header draws `Updated 4s ago`.
- Mockup 1's run event time and the panel's 1h age are read from two separate payloads, the timeline and the status read. The fixture carries the event at 09:00:00 with its final message at 09:00:12 while the status read keeps the dispatch at 08:15:04, so both of the target's times draw at the cost of a run whose dispatch and completion event sit 45 minutes apart. Mockup 3 already worked this way: the status dispatch 02:02:04 is the age basis for `12m` while the timeline steps sit at 02:00 to 02:02.

### Out Of Scope

None observed. No P2 follow-ups were noted beyond the differences listed above, which are drawing-code matters the dispatch forbids closing from the test side.

### Spec Drift

update_recommended: false
reason: none
affected_spec_docs: none

---

What is now yours to do: review the recorded frames in `tests/golden/mockups.txt` against `scratch/mockup-frames.md` and decide whether any of the listed drawing-code differences (panel width, tab glyphs, row order, date forms, sheet placement) should become amendments to the build plan. Nothing else is outstanding on my side; the intermittent pty_smoke flakiness is worth a separate look if it recurs on your machine.
