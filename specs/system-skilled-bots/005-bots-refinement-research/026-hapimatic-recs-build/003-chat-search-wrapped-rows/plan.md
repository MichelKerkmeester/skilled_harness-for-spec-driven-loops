---
title: "Implementation Plan: Phase 3: chat-search-wrapped-rows"
description: "Replace the per-row containment test in bots-tui's transcript_matches with matching over each message's logical text, joined by the copy path's wrap rules, and map every hit to the first display row it starts on. Add the failing cases in tests/chat.rs and prove them against the whole crate and runtime gates."
trigger_phrases:
  - "chat search wrapped rows plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: chat-search-wrapped-rows

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021 (`rust-version` 1.92) crate `bots-tui` under `.skilled/skills/system-skilled-bots/runtime/bots-tui` |
| **Framework** | bots-tui layout module `src/layout/chat.rs`, pure functions over `State` and `ChatLine`, with ratatui in the crate |
| **Storage** | None. The search lives in `State.transcript_search` in memory and no file or schema changes |
| **Testing** | `cargo test --locked` and clippy for the crate, with the whole bots vitest suite and typecheck as the shared gates |

In this document `$C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `$R` is `.skilled/skills/system-skilled-bots/runtime`.

### Overview
`transcript_matches` in `$C/src/layout/chat.rs:718-734` stops testing one wrapped display row at a time. It walks the `ChatLine::Text` rows of each message, builds the message's logical text using `TextLine.join` exactly as the copy path does, searches the lowercased logical text for the lowercased query, and maps every hit to the index of the display row that holds the match's first character. The returned `Vec<usize>` keeps its shape, so `chat_search_line`, `Enter`, `n`, `N` and `transcript_search_jump` keep working without edits. New cases in `$C/tests/chat.rs` cover one split phrase at two widths, zero hits across messages and hard breaks, a wrapped markdown reply, a word cut and the search jump.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The builder's worktree is off the integration branch, and the baseline counts of `cargo test --locked`, clippy, the whole bots vitest run and typecheck are written in `goal.md` section 4
- [ ] The new cases in `$C/tests/chat.rs` fail against the unchanged code, and their failing lines are written in `goal.md` section 4

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $C && cargo test --locked)` prints no FAILED line, `cargo clippy --locked --manifest-path $C/Cargo.toml --all-targets -- -D warnings` exits 0 and `cargo fmt --manifest-path $C/Cargo.toml --check` exits 0
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and `npm --prefix $R run typecheck` exits 0
- [ ] Spec, plan and tasks name the same two changed files, and the plan lists every test file that imports `layout::chat`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure matching-function replacement. No new module, no new public item, no new option, no state or schema field.

### Key Components
- **`transcript_matches`** in `$C/src/layout/chat.rs:718-734`: the only production function changed.
- **A private helper beside it** (if the builder keeps the body readable) that turns consecutive `ChatLine::Text` rows into a lowercased logical character list with a parallel vector naming the display row of each character. The helper stays private, so the crate's public surface is unchanged.
- **`TextLine.join`** at `$C/src/layout/chat.rs:42` and `$C/src/text/markdown.rs:62-72`: the join value each display row already carries for the copy path.
- **The copy join rules** at `$C/src/selection.rs:126-135`: `Join::Space` inserts one space, `Join::Cut` inserts nothing and continuation text drops its leading hang indent, and `Join::Line` starts a new logical line.

### Data Flow
The lowercased query comes from `state.transcript_search`. `chat_lines(state, chat_width(state))` supplies the display rows. For each message block of consecutive `ChatLine::Text` rows, the function appends each row's lowercased characters beside the row's `chat_lines` index. The first row of a message is appended whole. A continuation row inserts one space mapped to that continuation row when its join is `Join::Space`, inserts nothing when it is `Join::Cut`, and starts a fresh segment when it is `Join::Line`. The continuation text is trimmed at the start before it is appended, removing any markdown hang indent. Each message block flushes separately, so no match can cross a message boundary. The function scans the logical chars for the needle chars, takes the row index attached to each match's first character, and returns those indexes in transcript order with a repeated starting row dropped.

### The exact seam
The production edit is one function body in `$C/src/layout/chat.rs` at lines 718-734, plus its doc comment at lines 715-717. The early returns for no search and an empty query stay as they are. The `chat_lines` call already at line 726 stays the source of rows. Nothing in `$C/src/update/chat.rs`, `$C/src/screens/mod.rs`, `$C/src/layout/frame.rs`, `$C/src/state/` or the runtime TypeScript files moves.

### Invariant
The logical text of a message must equal the text the copy path produces for that message (`selection.rs:126-135`) at the current width. A returned index must be the `chat_lines` index of the first display row that contributes the first character of a match. Adversarial cases pinned by tests: a phrase split by `Join::Space`, a word split by `Join::Cut`, a phrase across a `Join::Line` hard break, a phrase across two messages, a phrase inside a wrapped markdown reply with a hang indent, a mixed-case query, and two matches starting on one row.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding. The table lists every surface that reads the changed function or the wrapping data it consumes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `transcript_matches` (`$C/src/layout/chat.rs:718-734`) | Tests each drawn text row for the query | update | New and existing cases in `$C/tests/chat.rs` print no FAILED line |
| `chat_search_line` (`$C/src/layout/chat.rs:241-276`, call at `:248`) | Counts matches for the search line | unchanged, reads the new indexes | Search line count case and existing `tx_16_ctrl_f_finds_and_steps_through_transcript_matches` |
| `transcript_search_jump` (`$C/src/update/chat.rs:100-113`) | Scrolls the window to the matched row | unchanged, receives the first row of a split hit | Jump case for a split match and existing `tx_26_a_search_hit_under_a_tall_reply_is_drawn` |
| `transcript_search_key` (`$C/src/update/chat.rs:183-251`, Enter at `:230`) | Steps matches, reopens typing and closes with scroll restored | unchanged | Existing `tx_16_ctrl_f_finds_and_steps_through_transcript_matches` and `tx_16_matches_keep_their_place_while_replies_land` |
| `draw_search_marks` (`$C/src/screens/mod.rs:81-129`) | Marks the query's cells per drawn screen row | unchanged, listed out of scope | `git diff --name-only -- $C/src/screens` prints nothing |
| `TextLine`, `ChatLine` and wrapping (`$C/src/layout/chat.rs:31-43`, `:402-461`, `$C/src/text/mod.rs:198-232`, `$C/src/text/markdown.rs:62-72`) | Produce rows and their join values | unchanged producers | `cargo test --locked --test architecture` and existing frame targets pass |
| CLI conversation search (`$R/lib/conversation.ts:1058-1068`) | Searches stored message text in a conversation | not a consumer | `git diff --name-only -- $R/lib/conversation.ts` prints nothing |
| `$C/tests/chat.rs` | Holds the existing search cases and helpers | update | New cases fail first and then pass |
| `$C/tests/answer_flow/card.rs`, `$C/tests/answer_flow/prompt_list.rs`, `$C/tests/chat/flow.rs`, `$C/tests/gallery/chat.rs`, `$C/tests/gallery/timeline.rs`, `$C/tests/panes/budget.rs`, `$C/tests/render_keys.rs` | Import `bots_tui::layout::chat` | unchanged consumers | Whole `(cd $C && cargo test --locked)` prints no FAILED line |
| `$C/tests/architecture.rs` | Scans every source file under `src/` for imports and look words | unchanged verifier | `(cd $C && cargo test --locked --test architecture)` prints no FAILED line |
| `$C/src/layout/README.md` | Lists the public items of `chat.rs` | not a consumer of a signature change, no public item is added | `git diff --name-only -- $C/src/layout/README.md` prints nothing |

Required inventories:
- Same-class producers: `rg -n 'to_lowercase\(\)' $C/src` finds the row test in `transcript_matches` and the drawn-cell highlight in `screens/mod.rs`, and no other transcript matcher. `rg -n 'transcript_matches' $C` finds only `layout/chat.rs`, `update/chat.rs`, `tests/chat.rs` and `layout/README.md`.
- Consumers of changed symbols: `transcript_matches` is called only from `chat_search_line` (`layout/chat.rs:248`), `transcript_search_jump` (`update/chat.rs:104`) and `transcript_search_key` (`update/chat.rs:232`, `:244`), plus `searched_line` in `tests/chat.rs:2042`.
- Matrix axes: message role (human wrapped text and bot markdown), join kind (`Join::Space`, `Join::Cut`, `Join::Line`), width (split and not split), case (lower, upper and mixed), and boundary (one message, two messages). Each required row is pinned by a case in `tests/chat.rs`.
- Algorithm invariant: logical text equals the copy path's text for each message, and a hit returns the first display row of its first character. Adversarial cases are listed under The Invariant above.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baselines and writes the new cases first, so they fail against the old code. Implementation changes only the `transcript_matches` body and its doc comment in `src/layout/chat.rs`. Verification runs the chat and architecture targets, the whole crate suite with clippy and fmt, then the whole bots vitest suite and typecheck.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

None. The parent phase map says the phases share no behavior (`../spec.md:123`) and 003 is independent of 004 (`../spec.md:129`), and sibling phases 001, 002 and 004 change only TypeScript runtime files. This phase changes only two files under `runtime/bots-tui`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `transcript_matches` on a human turn split by `Join::Space`, a word split by `Join::Cut`, a message with a `Join::Line` hard break, two separate messages, a wrapped markdown reply, case variants and empty query | `cargo test --locked --test chat` |
| Integration | Ctrl+F typing, search line count, Enter jump to the first row of a split hit, `n` and `N` stepping, replies landing while a search is open | `cargo test --locked --test chat` on the existing reducer helpers in `tests/chat.rs` |
| Regression | Every test file that imports `layout::chat`, the architecture scanner, golden frames, gallery and render keys | `(cd $C && cargo test --locked)` |
| Shared gates | Whole bots vitest suite and typecheck, plus clippy and fmt on the crate | `npx vitest run --no-coverage`, `npm --prefix $R run typecheck`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo fmt --check` |

Every new case is written first and run against the unchanged code, where it must fail. Each acceptance row names its case. The research's static counterexample is proved at the layout function and reducer levels, not in a live terminal.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| None to start | Internal | Green | The phase starts at once in its own worktree |
| Rust 1.92 toolchain with clippy and rustfmt, already used by the crate | Internal | Green | Existing crate gates cannot run, no new install is added |
| Whole bots vitest suite and typecheck from `$R` | Internal | Green | Shared merge gate cannot be recorded, the crate change is independent of TypeScript files |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A single-row match stops returning its row, a split phrase returns a row other than the one holding its first character, a phrase matches across a message or hard break, or an existing crate test fails after the change.
- **Procedure**: Revert the one commit with `git revert <sha>`. The function is pure and the state holds no new field or file, so no stored data or schema needs migration.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | The failing test cases and the baseline | Verification |
| Verification | Implementation | 004-cost-pricing-model's merge order only, as the parent phase map records no dependency |
<!-- /ANCHOR:phase-deps -->

---
