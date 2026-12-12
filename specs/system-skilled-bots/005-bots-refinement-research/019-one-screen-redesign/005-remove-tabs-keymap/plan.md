---
title: "Implementation Plan: Phase 5: remove-tabs-keymap"
description: "Deletes the tabbed model and installs the one-screen keymap and palette homes, the largest diff of the packet, done last among the screen phases."
trigger_phrases:
  - "remove tabs keymap plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core + level2-verify + level3-arch | v2.4 -->
# Implementation Plan: Phase 5: remove-tabs-keymap

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, ratatui, crossterm |
| **Framework** | The crate's contexts and one key table that drives keys, footer, help and palette |
| **Storage** | None |
| **Testing** | cargo test: render_keys, panes, chat, answer_flow, pty_smoke, end_to_end, golden, gallery, architecture |

### Overview
The new view is complete after 004, so this phase deletes the tabbed screens, their state and their keys in one pass, adds the four contexts and the Tab key, moves the orphaned features into the palette and help, and rewrites the tests that pinned the old shell.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 002, 003 and 004 landed
- [ ] A map of every test to delete or rewrite is in `scratch/test-map.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0
- [ ] `rg -c 'Tab::'` prints nothing
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Context stack over one key table.

### Key Components
- **`state/context.rs`**: `stack_of` returns Panel, Page, Composer, Card, Palette, Help, Health or TooSmall; the Themes context went with the light theme in 002.
- **`keys/*`**: One table; the footer, help and palette read it.
- **`state/palette.rs`**: Commands `ask`, `answered today`, `conversations`, `health`, `settings`; no `filter` row command.
- **`event.rs`**: `KeyCode::Tab` and `BackTab` to `Key::Tab`, after the paste-burst check.

### Data Flow
crossterm events map to `Key`, `context::stack_of` picks the context, the key table yields a message, the reducer updates focus, the card or the palette, and the shell draws the panel and the page.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tests/golden/keys.txt` | Every key row | regenerate | `cargo test --locked --test golden -- golden_keys` |
| `keys/README.md` (`SHELL_SPLIT` is 11) | Documents the table order | update in 008 | `rg -n 'SHELL_SPLIT' $C/src/keys/README.md` |
| `tests/architecture.rs` import table | Names modules | update | `cargo test --locked --test architecture` |
| `tests/design_md.rs` | Holds DESIGN.md to the sheet | unchanged here, 008 edits section 5 | `cargo test --locked --test design_md` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup maps every affected test and records the baselines. Implementation deletes the tabbed model, adds the contexts and Tab key, and installs the palette homes. Verification regenerates the key table and goldens after review and runs the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Context stack, Esc ladder, palette commands | cargo test --lib |
| Integration | Every key per context; PTY smoke; end to end | tests/render_keys, tests/pty_smoke, tests/end_to_end |
| Manual | Tab, Alt+N, Ctrl+P and `/` in macOS Terminal and one other terminal | The built screen |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 004-inline-answer | Internal | Yellow until 004 lands | No way to answer once Inbox goes |
| crossterm `KeyCode::BackTab` | External | Green | Shift+Tab cannot move focus back |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A suite fails that cannot be fixed inside the phase, or answering breaks.
- **Procedure**: Revert the phase commit; 004's tree still has both the tabs and the one screen.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 004 landed | Implementation |
| Implementation | The test map | Verification |
| Verification | Implementation | 006-narrow-layout |
<!-- /ANCHOR:phase-deps -->

---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
004 card ──► delete tabs ──► contexts + Tab key ──► palette homes
                    │                                   │
                    └──► rewrite tests ◄─────────────────┘
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|-----------|------------|----------|--------|
| Test map | None | `scratch/test-map.md` | Deletion |
| Deletion | Test map | A tree with no `Tab` | Contexts |
| Contexts and Tab key | Deletion | Focus moves | Palette homes |
| Palette homes and tests | Contexts | Green suites | None |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Delete the tabbed model** - about one session - CRITICAL
2. **Contexts and the Tab key** - about half a session - CRITICAL
3. **Rewrite render_keys and panes** - about one session - CRITICAL

**Total Critical Path**: about three sessions

**Parallel Opportunities**:
- The palette homes and the help rewrite can run beside the panes test rewrite once the contexts exist.
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|-----------|-------------|------------------|--------|
| M1 | Test map written | Every affected test has a fate | Setup |
| M2 | No `Tab::` left | `rg -c 'Tab::'` prints nothing and the crate builds | Implementation |
| M3 | Green | Every suite passes | Verification |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

### ADR-001: Delete the tabs last, after the new view is complete

**Status**: Accepted

**Context**: Removing `Tab` touches 691 references; doing it first would leave no working screen while the panel and page were built.

**Decision**: Build the panel, page and card behind the existing tabs in 002 to 004, then delete the tabbed model in one pass here.

**Consequences**:
- Every earlier phase stays shippable.
- Two models coexist for three phases; mitigation: no new feature lands on the tabbed side after 002.

**Alternatives Rejected**:
- Delete first, then rebuild: no green tree for three phases.

---

### ADR-002: Ctrl+P is the only palette key and digits pick answers

**Status**: Accepted, amended 2026-12-12 by parent decision D010

**Context**: Ctrl+K deletes to the end of the line while typing, and bare digits for tabs would collide with digit answers on the card.

**Decision**: Ctrl+P opens the palette everywhere; Ctrl+K stays an editing key; `/` types; digits only pick answers.

**Consequences**:
- One key to learn, never shadowed while typing.
- Operators used to `/` must learn Ctrl+P; mitigation: help and the coach line name it.

**Alternatives Rejected**:
- Ctrl+K outside typing only: two palette keys, one of which fails where the operator types.

**Amendment (2026-12-12, parent D010)**: The operator answered "/ opens commands too". Ctrl+P still opens the palette everywhere, and `/` now opens it too while the panel or the page has focus. Inside the message box and any other field that takes text, `/` types a slash. There is still no Ctrl+K palette. The consequence "operators used to `/` must learn Ctrl+P" no longer holds outside text fields; help and the coach line name both keys.

---

<!-- ANCHOR:ai-execution -->
## L3+: AI EXECUTION FRAMEWORK

One builder works this phase serially, because every task touches the shared shell, key table or tests.

### Pre-Task Checklist
- [ ] Read spec.md, this plan and tasks.md before the first edit
- [ ] Confirm the task's files are the ones it names
- [ ] Know the task's verify command before starting it

### Execution Rules

| Rule | Requirement |
|------|-------------|
| TASK-SEQ | Execute tasks in the order tasks.md lists them |
| TASK-SCOPE | Touch only the files the task names; report anything else as a finding |
| TASK-VERIFY | Run the task's verify command and read its output before marking it done |

### Status Reporting Format

`[TASK-ID] [DONE | IN PROGRESS | BLOCKED] - one line of evidence`

### Blocked Task Protocol
1. Mark the task BLOCKED with the blocking fact
2. Record it in goal.md section 4
3. Stop after three failed fixes for the same symptom and report the evidence
<!-- /ANCHOR:ai-execution -->

---
