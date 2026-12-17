---
title: "Goal: Phase 3: chat-search-wrapped-rows"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "chat search wrapped rows goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/003-chat-search-wrapped-rows"
    last_updated_at: "2026-12-17T09:00:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase and set the durable directive"
    next_safe_action: "Build the phase in its own worktree"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-003"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: chat-search-wrapped-rows

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the bots terminal chat search find a phrase that a soft wrap splits across display rows and land on the first row it starts on.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Matching reads each message's logical text over its consecutive display rows. `Join::Space` joins with one space, `Join::Cut` joins with nothing, `Join::Line` starts a new logical line, continuation rows drop the wrap-added leading hang indent as the copy path does, and messages never join. |
| D2 | A hit maps to the index in `chat_lines` of the display row that holds its first character. `transcript_matches` keeps its `Vec<usize>` signature, oldest-first order, one entry per starting row, case-insensitive literal matching and empty query behavior. |
| D3 | The production change lives only in `transcript_matches` and its doc comment in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`, and tests live in `bots-tui/tests/chat.rs`. No new dependency, public item, config, stored field, index or doc line is added. |
| D4 | The per-row highlight pass in `bots-tui/src/screens/mod.rs` stays unchanged. A split phrase is counted and jumped to at its first row, while drawn-row marks keep the existing rule, which follows the research's smallest change for R4. |
| D5 | Only the idea from hapimatic-core research R4 is used. No hapimatic-core code or text is copied, since that project is AGPL-3.0-only and this repository is MIT. |
| D6 | Verification runs the whole bots-tui `cargo test --locked`, clippy and fmt, the whole bots vitest suite and typecheck, and every new case fails on the unchanged code before its fix. No test needs a network or a running terminal. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime/bots-tui && cargo test --locked --test chat)` prints no FAILED line, with the new cases failing first on the unchanged code: a phrase split by a soft wrap returns its first row at two widths, two messages and a hard break return no hit, a wrapped markdown reply and a cut word return their first row, and the search count plus jump work on a split hit.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime/bots-tui && cargo test --locked)` prints no FAILED line across every target.
- [ ] `cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --all-targets -- -D warnings` exits 0 and `cargo fmt --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --check` exits 0.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` reports 0 failed and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] The code diff changes only `bots-tui/src/layout/chat.rs` and `bots-tui/tests/chat.rs`, with no new public item, dependency or stored data.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-17 against integration HEAD `e783375b738` |
| Baseline | Done | Before any edit, 2026-12-17: `(cd .skilled/skills/system-skilled-bots/runtime/bots-tui && cargo test --locked)` printed `test result: ok` on every target, 1193 passed and 0 failed total (602 lib, 216 chat, 6 architecture, and the other targets); `cargo clippy --locked --all-targets -- -D warnings` exited 0; `cargo fmt --check` exited 0. The bots vitest suite and typecheck were not run at baseline; typecheck exited 0 after the change. |
| Failing first | Done | Against the unchanged production code, `(cd .skilled/skills/system-skilled-bots/runtime/bots-tui && cargo test --locked --test chat tx_16_a_)` reported `0 passed; 5 failed`. Failing lines: `tx_16_a_phrase_split_by_a_soft_wrap_is_found_at_two_widths` at `tests/chat.rs:4421` (`"release date" at the narrow width`, left `[]`, right `[0]`); `tx_16_a_phrase_across_two_messages_or_a_hard_break_is_not_a_match` at `tests/chat.rs:4481` (control left `[]`, right `[0]`); `tx_16_a_phrase_split_inside_a_markdown_reply_is_found` at `tests/chat.rs:4506` (left `[]`, right `[0]`); `tx_16_a_word_cut_across_two_rows_is_found` at `tests/chat.rs:4533` (left `[]`, right `[0]`); `tx_16_a_split_match_reports_one_match_and_jumps_to_its_first_row` at `tests/chat.rs:4565` (`typing reports no single match: search: release date (no match) · Enter jump · Esc close`). |
| Build | Done | 2026-12-17 in worktree `/Users/michelkerkmeester/worktrees/public/774-r026-003`: `src/layout/chat.rs` matches each message's logical text and maps hits to their first display row; `tests/chat.rs` adds the five named cases. |
| Verification | Done | After the change: `(cd .skilled/skills/system-skilled-bots/runtime/bots-tui && cargo test --locked --test chat)` printed `test result: ok. 221 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out` (exit 0); `cargo test --locked --lib` printed `test result: ok. 602 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out` (exit 0); full `cargo test --locked` printed `test result: ok` on every target, 1198 passed and 0 failed total (exit 0); `cargo clippy --locked --all-targets -- -D warnings` exited 0; `cargo fmt --check` exited 0; `cargo test --locked --test architecture` printed `test result: ok. 6 passed; 0 failed` (exit 0); `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exited 0. The bots vitest suite was not run under the build instruction. |

### Deviations and findings

| Item | Note |
|------|------|
| Highlight scope | The research's smallest change matches logical text and maps a hit to its first display row. The per-row highlight pass in `screens/mod.rs` stays unchanged and is listed out of scope. |
| Static counterexample | The research records R4 was not reproduced in a running terminal (`research.md` Non-Claims line 116). The build proves it at the layout function and reducer levels at two widths. |
| Shared TypeScript gates | `npx vitest run --no-coverage` was not run under the build instruction. `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exited 0, and no TypeScript files were changed. |
<!-- /ANCHOR:log -->
