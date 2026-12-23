# Baseline before the live view landed in the app

Taken on 2026-12-22 in the shared worktree. It already held the finished small-window fixes and the merged runtime work, and none of the live view of the app.

## Crate

`cargo test --locked --no-fail-fast` with `CARGO_BUILD_JOBS=4`: exit 0, 1,317 passed, 0 failed, 1 ignored (`mockup_pictures` in `golden`).

| Target | Passed |
|---|---|
| lib | 671 |
| bots-ui binary | 0 |
| answer_flow | 88 |
| architecture | 6 |
| chat | 228 |
| cli_client | 21 |
| conversations | 11 |
| design_md | 4 |
| end_to_end | 21 |
| gallery | 5 |
| golden | 11, 1 ignored |
| interposer | 5 |
| notices | 1 |
| panes | 86 |
| pty_smoke | 35 |
| render_keys | 124 |
| doc tests | 0 |

`budget::two_thousand_bots_draw_within_ten_times_a_ten_bot_frame` in `panes` compares two times and fails now and then on a busy computer. Run 25 times on this baseline it failed 3 times, and 1 time out of 25 after the merge. `cli::tests::a_stop_flag_ends_a_send_that_honours_sigterm` has a time limit and can fail under load too.

## Runtime

Not run here. These totals are from the reports of the agents that ran the suite as 4 shards with `--maxWorkers=2`.

| When | Passed | Failed | Skipped | Of |
|---|---|---|---|---|
| Review of the step recorder, before the last runtime merge | 3,636 | 3 | 10 | 3,649 |
| After the last runtime merge, the number to compare with | 3,672 | 0 | 10 | 3,682 |

The 3 failures of the first row were two tests in `shared-lease.vitest.ts` (a connection closed after an idle time) and one in `bridge.vitest.ts`, which passed when run alone. In the second row shards 3 and 4 ran again after a changed test in `runner.vitest.ts`, and shards 1 and 2 did not.
