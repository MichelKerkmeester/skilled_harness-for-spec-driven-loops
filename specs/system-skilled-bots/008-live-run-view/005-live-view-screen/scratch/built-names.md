# What phases 002 and 003 built

Read on 2026-12-22 from the recorder's tree: `.skilled/bin/bots.cjs`, `runtime/lib/run-follow.ts`, `run-steps.ts` and `runner.ts`. The rows marked "run" were also seen in a run of that CLI against an empty throwaway repository.

## How `bots show <bot> --follow --jsonl` ends

| Exit | First stderr line | Meaning | `FollowEnd` |
|---|---|---|---|
| 0 | none | `end` was read | `Ended` |
| 0 | none | SIGINT, SIGTERM or a closed pipe stopped the reader, so no `end` stands before it | `Failed`, unless the app itself stopped it |
| 1 | `bots: follow-incomplete: run <id> has no end and its runner is gone` | no last record | `NoEnd` |
| 1 | `bots: steps-unreadable: <errno>` | the file broke while it was read | `Failed` |
| 2 | `bots: unknown option: --follow` | an old CLI (seen in the older CLI, see `spec.md`) | `NoVerb` |
| 2 | `bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run` | inside a bot run | `Failed` |
| 2 | `bots: no bot named <name>` (run) or `bots: <reason>: <name>` | no such bot | `Failed` |
| 2 | `bots: --run needs --follow` (run), `--follow takes no --json`, `--run takes a run id`, `--after takes a whole number` | wrong options | `Failed` |
| 4 | `bots: no-runs: <bot>` | the bot never ran | `NoRun` |
| 4 | `bots: run-unknown: <run>` | `--run` names no run of this bot | `Failed` |
| 4 | `bots: steps-not-kept: No steps were kept for this run.` | nothing kept | `NothingKept` |
| 4 | `bots: steps-file-refused: <run>` | a link or not a regular file | `Failed` |
| 4 | `bots: steps-version-unsupported: <v>` | a higher `v` | `NewerFormat` |
| 4 | the refusal line of the repository itself | no usable state for this checkout | `Failed` |

The exit codes and words match `shared-contract.md` section 2. Two rows are missing there: exit 2 for a bot nobody defined and exit 4 for a refused repository. Both fall under "anything else".

The reader looks at the file every 250 ms. It leaves out a line that is no JSON object or has no number, without a word, so the app's own count of unread lines stays 0 unless the output itself breaks.

## The `end` words

`completed`, `awaiting-decision`, `refused` and `failed`, as in section 1. `reason` stands with `refused` (the refusal's cause) and `failed` (the run's exit reason, `stopped-by-operator` among them).

## Records as built

- `runtime` is the full kind: `cli-codex`, `cli-claude-code` or `cli-opencode`. The view needs its own names for people. Pi and Vibe have no reader in this tree.
- `shares`: Codex `summary`, tool starts, `paths`, cost `none`. Claude Code `summary`, tool starts, `patch`, cost `end`. OpenCode `unknown`, no tool starts, `patch`, cost `step`.
- A result often carries only `id`, `state` and what is new. The `title` and `kind` stand in the first record alone.
- `cut` with `byCli` may stand with `lines` 0 and `chars` 0. Then the size of the cut is not known.
- `title` joins the lines of a command with ` ⏎ `.
- A number may have a fraction (`ms`), so the app rounds it.

## Phase 002, the one-screen layout below 60 columns

Built, read in the shared worktree after the merge. Below 60 columns the app draws the list or the page, whichever holds the keys. The panel above the page is gone, and with it `page_expanded`, `stacked_panel_rows`, `State::stacked`, the `STACKED_*` constants, `draw_stacked_panel`, `Hit::List` and `Action::CollapsePage`.

- `State::one_view()`: the frame has room for one of the two. False without bots
- `State::list_shown()`: the list is the one that is drawn. It reads `State.zone`, so it stays true under a live view opened from the list
- `State::other_view()`: the words of the key to the other view, `Tab Page` or `Tab List`
- `layout::frame::split_in` and `state_split` give the split. The live view's own rectangles come from `layout::live::areas`
- `RULED_SIDEBAR_FROM` (60) and `QUESTION_PAGE_BELOW` (80) in `src/style/metrics.rs`
- `State::sidebar()`, `State::column_width()`, `State::too_small()`, and `question_owed` and `closed_questions` in `State`
- A question opens by itself (`open_shown_question` in `src/update/lists.rs`) only over the page with an empty message box. From the list it waits for `Alt+N`

`state::Step` is taken: it is a step through the bots list. The live view's step is `state::RunStep`.

## Baseline of the crate, T002

`cargo test --locked --no-fail-fast` in the copy, before any change: exit 101, 1,292 passed, 1 failed, 1 ignored. The one failure is `tests/notices.rs`, because the copy holds no `THIRD-PARTY-NOTICES.md` beside the crate.

| Target | Passed |
|---|---|
| lib | 648 |
| answer_flow | 87 |
| architecture | 6 |
| chat | 228 |
| cli_client | 21 |
| conversations | 11 |
| design_md | 4 |
| end_to_end | 21 |
| gallery | 5 |
| golden | 11, 1 ignored |
| interposer | 5 |
| notices | 0, 1 failed |
| panes | 86 |
| pty_smoke | 35 |
| render_keys | 124 |

## Counts after T003 to T012

`cargo test --locked --no-fail-fast` in the copy: exit 0, 1,317 passed, 0 failed, 1 ignored. The library went from 648 to 672 tests. `notices` passes once `THIRD-PARTY-NOTICES.md` stands beside the crate, as it does in the shared worktree. No other target changed its count.

## The shared worktree

Before the merge, `cargo test --locked --no-fail-fast`: exit 0, 1,317 passed, 0 failed, 1 ignored (table in `../../007-step-search-and-depth/scratch/baseline.md`). After the reader, the store, the step row, the areas, the keys and the behavior landed: exit 0, 1,388 passed, 0 failed, 1 ignored. The library went from 671 to 742 tests, no other target changed its count.
