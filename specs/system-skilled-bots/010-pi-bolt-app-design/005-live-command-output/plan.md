---
title: "Implementation Plan: Phase 5: live-command-output"
description: "How phase 5 is built and proven."
trigger_phrases:
  - "live command output plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: live-command-output

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript for the recorder, Rust for the app |
| **Framework** | Node worker thread, ratatui |
| **Storage** | `events.jsonl` of the run |
| **Testing** | vitest, cargo test, recorded runs |

### Overview
Output uses the path of phase 4 with one stricter rule: a line is shown once it is finished. The app keeps the end of the text and the box of phase 3 draws it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npx vitest run` for the bots suite and `cargo test` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` print no failed test
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One reader per runtime feeding one cleaned stream, as today

### Key Components
- **Output pieces** in the readers of `run-steps.ts`
- **Finished lines** as a second limit in front of the hold-back rule
- **Running box** in `layout/live.rs`, the folded command of phase 3 with `Elapsed`

### Data Flow
Runtime output, reader, finished lines, hold-back rule, tool record with `add`, step in the app, result.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---|---|---|---|
| `run-steps.ts` cleaning | Owns what is hidden | update, by reuse | Hold-back test with output |
| Steps file size | 8 MB in all | update, 16 KB live per step | Size test |
| `closingRecords` | Closes open steps | unchanged | Closing tests of today |

Algorithm invariant: the live lines are a beginning of the finished, cleaned output before it is cut. Matrix axes: runtime that sends pieces, kind of secret, place of the cut, carriage return or not.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup extends the test. Implementation reads and draws the pieces. Verification replays a run and takes a picture.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Readers, finished lines, size limit | vitest, cargo test |
| Integration | A replayed run into the app | `tests/live.rs` |
| Manual | Pictures of a running command | tmux |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 4 | Internal | Yellow | No hold-back rule and no live field |
| Recorded runs | Internal | Yellow | Only Pi has a documented shape |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The hold-back test fails once, or the app slows down on a chatty command
- **Procedure**: Revert the commits of this phase. `live_steps: false` turns it off at once.
<!-- /ANCHOR:rollback -->
