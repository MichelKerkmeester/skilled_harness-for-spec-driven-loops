---
title: "Feature Specification: Phase 3: chat-search-wrapped-rows"
description: "The bots terminal chat search tests each drawn display row on its own, so a phrase that a soft wrap splits across two rows is not found. This phase matches each message's logical text, joins soft-wrapped rows the way the copy path does, keeps hard breaks and message boundaries, and maps every hit to the first display row it starts on."
trigger_phrases:
  - "chat search wrapped rows"
  - "phase 3 chat search wrapped rows"
  - "transcript search soft wrap"
  - "hapimatic r4 chat search"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: chat-search-wrapped-rows

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-provider-reset-delay |
| **Successor** | 004-cost-pricing-model |
| **Handoff Criteria** | A phrase that a soft wrap splits across two display rows is found at both a narrow and a wide width with its hit mapped to the first row it starts on, a phrase across two messages or a hard break yields no hit, the whole bots vitest suite and typecheck pass, and the bots-tui `cargo test --locked` and clippy pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the build of the four verified hapimatic-core recommendations for Skilled bots. It builds recommendation R4 from `../025-hapimatic-core-research/research/research.md` section 2 (lines 45-51): match terminal chat search on a message's logical text rather than on display rows already wrapped to the pane width. The research rates it effort S to M and risk low, and marks it as a static counterexample never reproduced in a running terminal (research section 2 line 50 and Non-Claims line 116).

**Scope Boundary**: One production function, `transcript_matches` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:718-734`, plus new cases in `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs`. The per-drawn-row highlight pass (`src/screens/mod.rs:81-129`), the search keys and jump math (`src/update/chat.rs:100-113`, `:183-251`), every layout geometry rule and every stored file stay unchanged.

**Dependencies**:
- None. The parent phase map says the four phases share no behavior and each can be built on its own (`../spec.md:123`), with 003 independent of 004 (`../spec.md:129`), and this phase edits no file the others touch.
- The existing search cases and helpers in `tests/chat.rs` (`:2028`, `:2038`, `:3086`, `:3360`) are the base the new cases extend.

**Deliverables**:
- `transcript_matches` matches each message's logical text, joins soft-wrapped rows as the copy path does, and maps each hit to the first display row holding its first character
- New cases in `bots-tui/tests/chat.rs`: one split phrase at two widths, zero hits across two messages and a hard break, one wrapped markdown reply, one word cut, and search count plus jump on a split match
- Whole bots vitest suite, typecheck, bots-tui `cargo test --locked` and clippy stay green, with no new dependency and no public signature change
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`transcript_matches` tests each drawn `ChatLine::Text` row in isolation at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:718-734`, checking `text.line.to_lowercase().contains(&needle)` at `:730`. The text was already wrapped to the text column: human turns pass through `chat_text_rows` and `wrap_joined` (`:410-421`, `:418`) and bot replies pass through `markdown::render` (`:433-461`, `:450`). A phrase that a soft wrap splits, such as `release date`, therefore sits partly on two display rows, and neither row holds the whole phrase. The CLI search on the same conversation reads the stored message text at `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1058-1068`, with the match at `:1066`, and finds it, so the terminal search and the CLI disagree for the same message.

### Purpose
Terminal chat search finds every case-insensitive literal phrase in a message's logical text, including a phrase split across display rows by a soft wrap, and lands on the first display row the phrase starts on, while hard line breaks and message boundaries remain barriers.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'text\.line\.to_lowercase\(\)\.contains' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs
730:            matches!(line, ChatLine::Text(text) if text.line.to_lowercase().contains(&needle))
$ rg -n 'lines\.extend\(wrap_joined|markdown::render\(' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs
418:        lines.extend(wrap_joined(&crate::text::printable(piece), budget));
450:    crate::text::markdown::render(&message.text, chat_text_budget(width))
$ rg -n 'message\.text\.toLowerCase\(\)\.includes' .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts
1066:      if (message.text.toLowerCase().includes(wanted)) hits.push({ conversationId: summary.conversationId, title: summary.title, message });
$ git rev-parse --short HEAD
e783375b738
```
Read on the integration checkout `worktrees/679-bots-claude-code-dark-match` at HEAD `e783375b738`. No test was run for this plan.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Replace the row-by-row `contains` test in `transcript_matches` with a match over each message's logical text. Consecutive `ChatLine::Text` rows of one message use `TextLine.join` (`chat.rs:42`, `text/markdown.rs:62-72`): a `Join::Space` row joins with one space, a `Join::Cut` row joins with nothing, and a `Join::Line` row starts a new logical line.
- Drop the wrap-added leading indent on continuation rows the way the copy path does (`selection.rs:126-135`), so a phrase split inside a wrapped markdown reply matches the text the reader sees.
- Map each match to the index in `chat_lines` of the display row holding its first character. Return one index per starting row, oldest first, with a row that starts two hits listed once.
- Keep matching case-insensitive and literal, keep an empty query returning an empty list, and keep the `Vec<usize>` signature.
- Add the new cases to `bots-tui/tests/chat.rs`, each one failing on the unchanged code before the production edit.

### Out of Scope
- Highlighting a match that spans two drawn rows in `screens/mod.rs:81-129` - the research's smallest change covers matching and the row a hit maps to, so the per-row highlight pass stays unchanged.
- Searching stored conversation files, adding a full-text index or changing the CLI search (`.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1058-1068`) - bots-tui already receives the transcript and the CLI search already finds the phrase.
- Changing the search keys, the search line text, the scroll formula, `TextLine` or `ChatLine` shapes, the renderers or any layout geometry - `update/chat.rs:183-251` and `src/screens/mod.rs` read the same `Vec<usize>` contract.
- A new public symbol, a new dependency, a config key or a doc line change - no existing user guide line states a row-only limit, and the function signature does not change.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs | Modify | `transcript_matches` matches per-message logical text and maps each hit to its first display row, with the doc comment updated |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs | Modify | New cases for a split phrase at two widths, message and hard-break boundaries, a wrapped markdown reply, a word cut, and search count plus jump |

### Test files that import the changed module

Every test file under `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests` that imports `bots_tui::layout::chat` is listed below. The build runs the whole crate suite, so every one of them is compiled and must stay green.

- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` (modified here, imports at `:23-24` and calls `transcript_matches` at `:2042`)
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/card.rs` (imports at `:390`)
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/prompt_list.rs` (imports at `:280`)
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat/flow.rs` (imports at `:549`)
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery/chat.rs` (imports at `:27`)
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery/timeline.rs` (imports at `:19`)
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/budget.rs` (imports at `:30`)
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs` (imports at `:3296`)

`.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/architecture.rs` does not import the module but reads every source file under `src/` (`:185`), so it also verifies the changed file against the crate import and look tables.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | For one message whose text soft-wraps a query across consecutive display rows, `transcript_matches` returns the index in `chat_lines` of the first row the match starts on. For `release date` split across two rows at a narrow width it returns the row holding `release`, and for the same message at a wide width that holds the phrase on one row it returns that row, one index in each case. Matching ignores case and an empty query returns no index. |
| REQ-002 | Matching operates on each message's logical text: `Join::Space` joins continuation rows with one space, `Join::Cut` joins them with nothing, `Join::Line` starts a new logical line, and each message is separate. A phrase that runs from one message into the next, or across a hard line break inside one message, returns no index. A continuation row drops its wrap-added leading hang indent, as the copy path at `selection.rs:126-135` does, so a wrapped markdown reply matches too. |
| REQ-003 | `transcript_matches` keeps its return contract: indexes into `chat_lines` for the state, oldest first, each starting row listed once. For a split phrase the search line reports one match, `Enter` jumps the window to the first row the phrase starts on, and `n` and `N` step through the matches with the existing keys. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A word that a narrow wrap cuts with `Join::Cut` across two display rows matches the whole word as typed, with its hit mapped to the first row holding its first character. |
| REQ-005 | Every other transcript search behavior and consumer is unchanged: single-row matches for human turns and markdown replies still return their row, the per-row highlight pass in `screens/mod.rs:81-129`, the search line text, the keys and the scroll formula are untouched, and the existing search cases in `tests/chat.rs` (`:2049`, `:3360`, `:4175`, `:4245`, `:4342`) pass unchanged. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd .skilled/skills/system-skilled-bots/runtime/bots-tui && cargo test --locked --test chat)` reports no FAILED line, the new cases failed against the unchanged code first, and every existing search case still passes.
- **SC-002**: `(cd .skilled/skills/system-skilled-bots/runtime/bots-tui && cargo test --locked)` reports no FAILED line across every target, and `cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --all-targets -- -D warnings` exits 0.
- **SC-003**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` reports 0 failed, and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | None to start. Parent phase map says 003 is independent of 004 (`../spec.md:129`) and the phases share no behavior (`../spec.md:123`), while 001, 002 and 004 touch only TypeScript runtime files | None | Start at once in its own worktree off the integration branch |
| Risk | A hit maps to the wrong row when a markdown continuation row carries a hang indent or when one row starts two matches | Med | Mirror the copy join rules at `selection.rs:126-135`, drop the hang indent on continuation rows, and pin a markdown case and one-listing-per-row behavior in tests |
| Risk | Joining rows makes a phrase match across a boundary the reader sees as separate | Low | Split logical text at every `Join::Line` hard break and every message boundary, and pin zero hits across two messages and a hard break |
| Risk | Per-keystroke matching grows slower with a long transcript | Low | Keep one pass over `ChatLine::Text` rows with no file read, no stored index and no new allocation beyond the logical rows being compared, the same order as the current scan |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: Matching stays linear in the transcript text at the current chat width. It adds no file read, no persistent index and no cache, and it runs on the same `transcript_matches` call path as today.
- **NFR-S01**: The query and message text stay in memory. The change adds no log line, no output field, no persisted field and no new file write.
- **NFR-S02**: Matching remains a literal case-insensitive substring search. It adds no regular expression engine, no dynamic evaluation and no new dependency.
- **NFR-R01**: `transcript_matches` stays a pure function with the same signature and return type. An empty query, no open search and a transcript with no text rows still return an empty list.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty query returns no matches as today (`chat.rs:722-724`), and a transcript with no `ChatLine::Text` rows returns no matches. A query with only whitespace is matched literally.
- Maximum input: a long message of many wrapped rows is scanned once. A phrase repeated on one row yields that row once, a phrase repeated in separate messages yields one starting row per message in transcript order, and a query that starts at a soft-wrap space maps to the continuation row.
- Failure path: a hard break (`Join::Line`) inside a message and the boundary between two messages both stop a match, a `Join::Cut` row joins with no inserted space so a cut word matches, and a query with no hit returns an empty list so `Enter` moves nothing.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | Files: 2, LOC: about 50 in `chat.rs` and about 150 in tests, Systems: the bots-tui chat layout |
| Risk | 4/25 | Auth: N, API: N, Breaking: N. One pure function's matching rule changes, no public signature |
| Research | 2/20 | Done in the hapimatic-core research, rank R4 |
| **Total** | **12/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- No blocking question. Assumption: the logical text is the rendered text the screen draws, joined by the copy path's rules at `selection.rs:126-135`, not markdown source syntax. A split match is found and jumped to at its first row while the per-row highlight pass in `screens/mod.rs:81-129` stays unchanged, which follows the research's smallest change. A reviewer who wants cross-row highlighting or markdown source matching would amend the scope first.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Research**: See `../025-hapimatic-core-research/research/research.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
