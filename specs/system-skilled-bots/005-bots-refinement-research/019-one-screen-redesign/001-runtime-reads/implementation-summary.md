---
title: "Implementation Summary: Phase 1: runtime-reads"
description: "The bots CLI now has bots list, every bot of the checkout once in its most urgent group, and bots show <bot>, one bot's timeline joined on item id. The screen's combined read takes --all, and the crate parses the answer and both new documents."
trigger_phrases:
  - "runtime reads implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/001-runtime-reads"
    last_updated_at: "2026-12-13T09:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the three post-merge review P1 findings"
    next_safe_action: "Coordinator merges the fix into the integration branch"
    blockers: []
    key_files:
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/lib/board.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/timeline.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/status.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/status-index.ts"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "How many past runs can one timeline show? Up to 200, the newest kept, bounded by the status index, which keeps 1000 run rows per identity shared by all its bots."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-runtime-reads |
| **Completed** | 2026-12-12 |
| **Level** | 2 |
| **Base** | `746da901e5e` on `worktrees/679-bots-claude-code-dark-match`, not committed |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Two read verbs and the crate types that parse them. Nothing the screen draws changed.

- **`bots list [--json] [--state <group>]`** runs the four reads the screen already makes (inbox, status, activity, routines) inside one process, each exactly as its own verb, and folds them through `lib/board.ts` into one row per bot: `id`, `group`, `openItems`, `schedule`, `nextFireAt`, `lastRun`. The group is the first that applies of `needs_you` (an open item), `failed` (the newest finished run failed), `working`, `scheduled` (a queued request or a fire), `done` (the newest finished run is done or stopped) and `idle`. Rows of other identities are left out. A failed source fails the read, because a board missing one would misplace bots.
- **`bots show <bot> [--json] [--answered]`** joins the bot's transcript, its activity rows, its inbox items and its routine through `lib/timeline.ts`. The schedule entry comes first, then `message`, `run` and `item` entries oldest first. A bot message of the form `needs you: <question> (item <id>)` is dropped when that item is shown, so a chat-origin question draws once. A source that fails is marked `"error"` in `transcript`, `runs` or `items` and the read still exits 0. The newest 200 runs are kept, with `truncated: true` past that. An unknown bot prints `bots: no bot named <id>` and exits 2; under `--json` it gets the CLI contract's usage object instead (see Post-Merge Review Fixes).
- **Answered items read back:** `inbox --json --all --with ...` no longer refuses. `--all` reaches the inbox part only, because on `status` it means hidden identities. The inbox JSON already carried `answer` on every row, so no field was added there.
- **Crate:** `InboxItem.answer: Option<Answer>` (serde default), `BoardPayload`, `TimelinePayload` with a `kind`-tagged `TimelineEntry` that skips an unknown kind, and `Program::list_argv` and `Program::show_argv`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs` | Modified | `list` and `show` in usage, `VERB_SPECS`, `LIGHT_VERBS`; `--state` and `--answered`; the `--all` refusal lifted; the capture helper shared by the refresh and the two verbs |
| `runtime/lib/board.ts` | Created | The one-bot-once reduction |
| `runtime/lib/timeline.ts` | Created | The per-bot join keyed on item id |
| `runtime/tests/board.vitest.ts`, `timeline.vitest.ts` | Created | Precedence, dedup, answered read, failed source, truncation, CLI cases |
| `runtime/tests/cli-run.vitest.ts` | Modified | The `--with takes no --all` refusal row removed, since the refusal is gone |
| `runtime/tests/command-assets.vitest.ts` | Modified | `list` and `show` recorded as CLI-only until the commands are re-pointed |
| `runtime/tests/import-closure.vitest.ts` | Modified | `board.ts` and `timeline.ts` must reach no runner module |
| `bots-tui/src/model.rs` | Modified | `Answer`, `InboxItem.answer`, the board and timeline types, two parse tests |
| `bots-tui/src/cli/argv.rs`, `tests/cli_client.rs` | Modified | The two argv builders and their tests |
| `bots-tui/src/state/attention.rs` | Modified | One test literal gains `answer: None` |
| `scratch/before/*.json` | Created | The four old reads saved on the fixture world before any change, kept as the byte-check evidence |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baselines and the four old reads were captured on a fixture world (a `botWorld()` with a done run, a stopped run, a parked question and an answered item) before any edit. Then the runtime modules, the CLI wiring, the crate types and the tests landed, and every gate was rerun from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| `list` runs the four existing verbs in process rather than reading the stores again | The board then cannot disagree with the reads it replaces, and it costs what the combined read costs |
| Only the newest finished run decides `failed` or `done` | A failure the bot has since run past is no longer the most urgent thing about it |
| `show` accepts a bot the checkout defines, or its alias | It matches `chat`; a bot with rows but no `BOT.md` still gets a `list` row but no page |
| No run-record fallback for deep history | The snapshot keeps far more than 20 runs per bot (see Verification), so the planned fallback is not needed |
| `answer` modelled as a struct, not a string | The runtime prints an object with text, time, who and scope |
| `PAYLOAD_CONTRACT` stays 1 | Both verbs are additive and no shipped binary calls them; the bump belongs to the CLI phase, as `plan.md` records |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before | After |
|-------|--------|-------|
| `npx vitest run --no-coverage` (runtime) | 104 files, 1975 passed | 106 files, 1990 passed, exit 0 |
| `cargo test --locked --no-fail-fast` | 1349 passed, 1 failed, 1 ignored (see Known Limitations) | 1354 passed, 0 failed, 1 ignored, exit 0 |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
| `npm run typecheck` (runtime) | - | exit 0 |
| Four old reads on the fixture world vs `scratch/before/` | - | four `diff` runs exit 0 |
| `list --json` on the fixture world | `unknown verb: list`, exit 2 | exit 0, 15 rows, 0 duplicate ids |
| `show nobody --json` | - | exit 2, the usage object with `no bot named <value>` on stdout (after the post-merge fix; first build: prose on stderr) |
| `inbox --json --all --with status` | `--with takes no --all`, exit 2 | exit 0, the answered row carries `answer` |

**Timeline depth.** `lib/status-index.ts` puts no per-bot cap on the snapshot: `readIndex` returns every run row, and retention (`planRetention`, run only on a build) keeps the newest `indexRowsPerIdentity` rows per identity, 1000 by default in `lib/repo-config.ts`, shared by all the identity's bots. Run folders keep 200 per bot. `show` keeps the newest 200 runs, so one timeline shows up to 200 past runs, fewer only when the identity's 1000 rows are split across many busy bots.

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | `list --json` at most 120% of the combined read | median of 7: 0.31 s vs 0.30 s, 103% | Pass |
| NFR-S01 | No state-root file changes during `list` or `show` | `board.vitest.ts` fingerprints every file's path, size and mtime before the first read, after a run ends and on an index left behind, and finds no change. The first build's case warmed the index before its snapshot and missed the write; the post-merge fix closed it | Pass |
| NFR-R01 | An unreadable transcript still prints runs and items | `timeline.vitest.ts`: `transcript: "error"`, runs and items kept | Pass |
<!-- /ANCHOR:verification -->

---

## Post-Merge Review Fixes

This phase merged without the independent review its siblings got. The review written afterwards (`review/review.md`, REQUESTED_CHANGES, three P1) is fixed here.

- **F1, the reads wrote the index.** `list` and `show` ran the status and activity reads in process, and those build a missing index (with retention) or write refreshed rows into a stale one. Both verbs now pass a read-only flag the command line cannot set. With it, `openIndexInMemory` in `lib/status-index.ts` loads the index file's bytes into an in-memory database, or fills one from the run records and items when the file is missing or a write-ahead file holds newer pages, and the stale refresh runs on that copy only. No build, no retention, no refresh reaches the disk. `status`, `activity` and the combined `--with` read keep their own behaviour. The write-nothing test now fingerprints every file's path, size and mtime before the first read on a fresh state root, after a run ends and on an index left behind; it failed on the old code.
- **F2, raw refusal objects in plain output.** The captured reads still run in the machine form, but their stderr is passed through `proseRefusals`, which turns each refusal object back into the line the plain verb prints, unless the outer call asked for `--json`.
- **F3, unknown bot under `--json`.** The coordinator decided after the review that the CLI contract in `../../020-bots-logic-build/010-cli-contracts-and-status-reads/` wins over this phase's first edge-case line. `show <unknown> --json` (and an ambiguous alias) now exits 2 through the usage path: the usage object on stdout with the typed id masked as `<value>`, nothing on stderr. The plain form keeps its prose line. `spec.md`'s edge case, AC-007 and the timeline test say so.
- **P2 findings.** F4 (freezing the `list` and `show` shapes in the payload-contract suite plus a catalog entry) and F5 (more golden steps) are each more than a one-line change and stay open for the coordinator.

| Check (post-merge fix) | Before | After |
|-------|--------|-------|
| The 12 targeted vitest files the review ran, plus the status and activity files | 12 files, 160 passed | 12 files, 161 passed (one new case) |
| Final targeted set, with `cli-run` and `import-closure` | - | 14 files, 263 passed, exit 0 |
| `npm run typecheck` | exit 0 | exit 0 |

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Baseline cargo run had one failure.** `pty_smoke::interposer_passes_a_paste_with_escapes_whole` failed once while the vitest suite ran in parallel, before any crate change. The final run, alone, passed it with 0 failed. Read as load-sensitive, not confirmed: a rerun of the baseline commit alone would confirm it.
2. **A chat run is both a reply and a run entry.** Only the item id is joined, as the plan says; a page that wants one line per chat turn has to fold the run with the message that shares its `runId`.
3. **`show` for a bot with history but no `BOT.md`** exits 2, while `list` still lists that bot.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Emit `answer` on answered rows (T008) | Only the refusal lifted and `--all` passed to the inbox part | The inbox JSON already carried `answer` |
| Files to Change lists 8 files | Also `cli-run.vitest.ts`, `command-assets.vitest.ts`, `import-closure.vitest.ts` and one literal in `attention.rs` | A removed refusal, the verb-ownership guard, the light-verb guard and the new struct field each touch an existing test |
| Run records read when the depth is under 20 | Not built | The depth is far above 20 |
