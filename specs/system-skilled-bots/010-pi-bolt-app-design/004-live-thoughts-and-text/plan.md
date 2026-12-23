---
title: "Implementation Plan: Phase 4: live-thoughts-and-text"
description: "How phase 4 is built and proven."
trigger_phrases:
  - "live thoughts and text plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: live-thoughts-and-text

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript for the recorder, Rust for the app |
| **Framework** | Node worker thread, ratatui |
| **Storage** | `events.jsonl` of the run, version 1 with one new field |
| **Testing** | vitest, cargo test, recorded runs |

### Overview
The recorder keeps the raw text of each open block in memory, asks the hold-back rule how much of it may be shown and writes the letters that are new. The finished block replaces them. The app joins the letters to the step of the same id.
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
- **Hold-back rule** in `hold-back.ts`: from the raw text so far to the cleaned beginning that is safe
- **Live field** `add` on `thinking` and `say` records: letters to put at the end. An old reader ignores it
- **Piece readers**: the partial events of Claude Code and Pi, and of the others once a real run shows them
- **Pairing** for Claude Code: message id and block number, because pieces and the finished block carry different ids today

### Data Flow
Runtime output, reader, raw text of the open block, hold-back rule, record with `add`, follow command, step in the app, finished record.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---|---|---|---|
| `run-steps.ts` cleaning | Owns what is hidden | update, by reuse of the same cleaner | Hold-back test against the real cleaner |
| `run-steps-recorder.ts` | Writes the file every 250 ms | update | Recorder tests |
| `bots show --follow` | Prints whole lines | unchanged | Follow tests of today |
| `progress.step` in the poll | Reads the newest step | update when it counts a live record | Status tests |
| Channel messages and prompts | Never carry steps | not a consumer | Rule 3 of the contract and its test |
| `runner.ts` log limit | Stops a run at its limit | update | Runner test with a small limit |

Algorithm invariant: for any text and any cut, the live text is a beginning of the finished, cleaned text. Matrix axes: runtime (5), switch on or off (2), kind of secret (12), place of the cut (random).
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup changes the contract and moves the test. Implementation goes from the rule over the readers to the app. Verification replays runs, asks for the real ones and takes the pictures.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Hold-back rule, readers, pairing | vitest, cargo test |
| Integration | A replayed run through the follow command into the app | `run-steps-runner.vitest.ts`, `tests/live.rs` |
| Manual | One real run per runtime, pictures of a growing thought | The runtimes, tmux |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Go-ahead for real runs | Internal | Yellow | The last proof per runtime stays open |
| `--include-partial-messages` of Claude Code | External | Yellow | Claude thoughts stay whole blocks, as today |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The acceptance test fails once, or a run ends without its answer
- **Procedure**: Revert the commits of this phase. Files with the new field stay readable, since readers ignore unknown fields. `live_steps: false` turns it off at once.
<!-- /ANCHOR:rollback -->
