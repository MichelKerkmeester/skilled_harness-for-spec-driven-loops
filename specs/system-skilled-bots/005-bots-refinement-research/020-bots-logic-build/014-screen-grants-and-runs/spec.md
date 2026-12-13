---
title: "Feature Specification: Phase 14: screen-grants-and-runs"
description: "Undoing an always answer needs a second terminal, because the screen has no grant revoke and no run-detail view, and it lists expired questions in full. This phase adds a grant revoke and a run-detail view to the one-screen layout's palette and folds expired questions into one collapsed group."
trigger_phrases:
  - "screen grants and runs"
  - "phase 14 screen grants and runs"
  - "screen grant revoke"
  - "screen run detail view"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: screen-grants-and-runs

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 14 of 14 |
| **Predecessor** | 013-spec-kit-and-git-integration |
| **Successor** | None |
| **Handoff Criteria** | The palette revokes a grant and opens a run's detail, and expired questions draw as one folded group, with the crate suite and clippy green |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research rank 28, in build wave 4; effort M, risk low.

**Scope Boundary**: The bots-tui crate on top of the one-screen redesign: two palette commands, one detail view and the expired group. Dark only; pictures are headless frames.

**Dependencies**:
- Wave 4: builds after the wave 3 merges; rank 28 needs 010's --json and exit contract (rank 15).
- The one-screen redesign's screen phases (019: 002, 004, 005 and 006) must be Complete first, because this phase adds to that layout; the loop gates it on them.

**Deliverables**:
- A palette command that revokes a standing grant through `bots grants revoke`, with a confirm
- A run-detail view opened from a run event, reading `bots show` or `runs show` JSON
- Expired questions drawn as one collapsed group with a count
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The crate source holds no `revoke` and no `runs show` call (both counts 0), so undoing an `always` answer means leaving the screen for a second terminal. The inbox screen keeps an `Expired` group whose items it lists one by one.

### Purpose
An operator can undo a standing grant and read a run's detail without leaving the screen.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'Group::Expired' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/inbox.rs
112:            Group::Expired => "Expired",
131:                Group::Expired => listing.expired.push(item),
143:            (Group::Expired, self.expired.as_slice()),
171:        return Group::Expired;
$ rg -c -i 'revoke' .skilled/skills/system-skilled-bots/runtime/bots-tui/src
(no output, exit 1)
$ rg -c 'runs show' .skilled/skills/system-skilled-bots/runtime/bots-tui/src
(no output, exit 1)
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The counts are measured before the one-screen redesign's remaining phases land; the build re-measures on its base.

Re-measured on the build base `6113862f93b`, 2026-12-13: `src/screens/inbox.rs` no longer exists, because the redesign removed the Inbox screen, and both `rg -c -i 'revoke'` and `rg -c 'runs show'` over the crate's `src` still print nothing (exit 1). On the redesigned page a question that can no longer be answered drew as a card of its own, one per question, and the parked `needs you:` turn that asked it drew as a plain turn.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a palette command that lists live grants and revokes the chosen one after a confirm, calling the CLI verb.
- Add a run-detail view from a run event on the bot page, reading the CLI's JSON.
- Fold expired questions into one collapsed group with a count, opened on demand.
- Re-record the changed golden frames after an eye review; pictures are taken headless from frames, never by photographing a real screen.

### Out of Scope
- A light theme - the screen is dark only
- New CLI verbs - 010 and the existing grants verbs supply the data

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/src/components/palette_panel.rs`, `$C/src/update/` | Modify | The revoke and run-detail palette commands |
| `$C/src/screens/`, `$C/src/components/` | Modify, Create | The run-detail view; the folded expired group |
| `$C/src/model.rs` | Modify | Grant list and run detail payloads |
| `$C/tests/`, `$C/tests/golden/` | Modify | Key, pane and golden cases |
| `$K/USER-GUIDE.md`, `$C/design/DESIGN.md` | Modify | The two commands and the folded group |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The command menu revokes a live standing grant through `bots grants revoke`, and only after a confirm line | AC-001, AC-002 |
| REQ-004 | The crate's tests and clippy stay green | AC-005 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | A run of the bot page opens a detail view read from `bots runs show --json`, with the reason, times and steps | AC-003 |
| REQ-003 | Questions that can no longer be answered draw as one folded group with a count, opened on demand | AC-004 |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --locked` in `$C` prints no FAILED line and clippy exits 0.
- **SC-002**: The revoke and run-detail commands are listed in the palette and the user guide.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The one-screen redesign's screen phases | This phase would build on a layout about to change | The loop gates the build on 019's screen phases being Complete. |
| Risk | A stray Enter revokes a grant | Low | Revoke needs a confirm, as the redesign's answer flow does. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None blocking once the redesign's screen phases are Complete.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, rank 28
