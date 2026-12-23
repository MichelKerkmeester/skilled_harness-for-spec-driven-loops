# Baseline before the design work

Collected on 2026-12-23 from notes and logs, without a new run. A copy means a copy of the crate that one builder worked in.

## Crate, whole runs before the design work

| When, 2026-12-22 | State | Result |
|---|---|---|
| 21:07 | Copy with the reader, the store, the step row and the keys of the live view. `../../005-live-view-screen/scratch/built-names.md` gives the same count for the shared worktree | 1,388 passed, 0 failed, 1 ignored |
| 22:05 | Copy with the search and the smaller rest | 1,395 passed, 0 failed, 1 ignored |
| 23:09 | Copy with the screen of the live view, the last whole run | 1,411 passed, 2 failed, 2 ignored |

The two failed tests of 23:09 are `flow::worker_reads_go_on_while_a_send_is_out` in `chat` and `io_12_pause_keeps_the_write_deadline` in `cli_client`. Both work with time limits. Why they failed was not looked into here.

The merged crate in the shared worktree never ran whole before the design work. Five of its targets ran there on 2026-12-23 at 00:29: lib 767, `chat` 228, `golden` 11 with 1 ignored, `live` 31 with 1 ignored and `panes` 100. Together 1,137 passed, 0 failed, 2 ignored.

## Runtime, last whole run before the design work

| When | State | Result |
|---|---|---|
| 2026-12-22, after the last runtime merge | Four shards, from the merge report in `../../007-step-search-and-depth/scratch/baseline.md` | 3,672 passed, 0 failed, 10 skipped of 3,682 |
| 2026-12-22 23:18 | Shard 1 of 4 alone, after later repairs | 1,181 passed, 0 failed, 1 skipped of 1,182 |

## Runtime during the design work

The whole suite ran on 2026-12-23 at 01:41 in four shards and ended at 01:52. The typecheck exited 0. This is a state on the way and no baseline.

| Shard | Passed | Failed | Skipped | Of |
|---|---|---|---|---|
| 1 | 1,296 | 16 | 1 | 1,313 |
| 2 | 942 | 3 | 5 | 950 |
| 3 | 752 | 8 | 2 | 762 |
| 4 | 1,016 | 0 | 2 | 1,018 |
| All | 4,006 | 27 | 10 | 4,043 |

The 27 red tests stand in 12 files: `approval-ladder` 5, `cli-run` 5, `channel-webpush` 4, `channel-link` 3, `channel-matrix` 2, `resume` 2 and one each in `channel-list-alignment`, `delegate`, `import-closure`, `channel-imessage`, `command-assets` and `isolation`. Others repair them.
