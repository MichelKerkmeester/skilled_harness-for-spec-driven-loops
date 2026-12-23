---
title: "Feature Specification: Phase 4: live-thoughts-and-text"
description: "Thoughts and answers grow while the runtime sends them, with stored secrets held back."
trigger_phrases:
  - "live thoughts and text"
  - "phase 4 live thoughts and text"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: live-thoughts-and-text

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/809-pi-bolt-app-design` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 5 |
| **Predecessor** | 003-pi-look |
| **Successor** | 005-live-command-output |
| **Handoff Criteria** | Every criterion is Met and one real run per runtime was recorded or its lack is written down |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: The recorder, the arguments of a run and the reader in the app, for thoughts and for the words of the bot. Command output is phase 5.

**Dependencies**:
- The operator answer of 2026-12-23: live, secrets hidden
- Section 6 of the research: the hold-back rule and its test
- Phase 3 for the drawing

**Deliverables**:
- The hold-back rule with its acceptance test
- Live pieces in the steps file and in the app
- A recorded real run per runtime, after the operator agreed to the runs
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A thought appears only when it is complete, so the first seconds of a run show `Model thinking or writing` and nothing else. The recorder drops every piece in between, because a secret split over two pieces would slip through.

### Purpose
The operator reads a thought while it grows, and never sees more of a stored secret than today.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "case 'reasoning'|isDone \? \[thinking|CLAUDE_QUIET = " .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts
391:    case 'reasoning':
392:      return isDone ? [thinking(id, 'summary', item.text)] : [];
425:const CLAUDE_QUIET = new Set(['stream_event', 'rate_limit_event', 'tool_progress', 'tool_use_summary', 'auth_status']);
547:    case 'reasoning': {

$ rg -n 'Whole steps only|Nothing raw is ever shown' specs/system-skilled-bots/008-live-run-view/shared-contract.md
34:- Whole steps only, no word-by-word text: a secret split over two pieces would slip through.
62:1. Nothing raw is ever shown. The recorder removes known secrets, then escape codes and invisible characters, then secrets again, then cuts. It does this on every string of every record, ids, names and paths included. When it fails it writes a `gap`, never the raw text.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move the tested hold-back rule into the recorder
- Write only the new letters of a growing step
- Read thought and text pieces of Claude Code, Pi and each runtime that sends them
- Let the app add letters to a step and replace them by the finished text
- Change rule 1 and the line `Whole steps only` of the shared contract first

### Out of Scope
- Raw thoughts without the hold-back rule - the operator chose hidden secrets
- More than a summary for Claude Code and Codex - their providers give no more
- Command output - phase 5

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/lib/hold-back.ts` | Create | How much of a growing text may be shown. Today no code can answer that |
| `.skilled/skills/system-skilled-bots/runtime/lib/step-text.ts` | Create | The cleaning and cutting of one string, used by the finished step and by the live text |
| `.skilled/skills/system-skilled-bots/runtime/lib/live-lines.ts` | Create | Which output lines are live events, for the log limit and for the saved log |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts` | Modify | Readers for pieces, the live record, the run arguments |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts` | Modify | A shorter wait while text arrives |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modify | Live events outside the log limit, Pi in JSON mode |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | Modify | The title of a thought without its markdown marks, a finding of the picture review |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Modify | Add letters to a step |
| `../../008-live-run-view/shared-contract.md` | Modify | The new field and the hold-back rule |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modify | Acceptance test, readers, arguments |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | For any text and any cut the live text is the beginning of the finished, cleaned text |
| REQ-002 | No piece is written before the hold-back rule passed it, and a failure of the rule writes nothing |
| REQ-003 | `live_steps: false` gives the exact command line of today |
| REQ-004 | The final answer of a run is read as before, also for Pi in JSON mode |
| REQ-005 | Live events do not count against the size limit of the log |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-006 | A live record carries only new letters and the finished record replaces them |
| REQ-007 | The app grows one step and never draws a thought twice |
| REQ-008 | An older app still shows the finished step |
| REQ-009 | One real run per runtime shows whether pieces arrive |
| REQ-010 | Pictures show a thought while it grows and an Opus high reviewer looked at them |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A thought grows on the screen in a replayed run and, where the runtime sends pieces, in a real one
- **SC-002**: The acceptance test of the hold-back rule passes in the suite
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A secret shows for a moment | High | The invariant as a random test, the finished text cleaned as today, nothing written when the rule fails |
| Risk | The command line of real runs changes | High | The switch off gives the line of today, one test per runtime |
| Risk | The steps file fills up | Med | Only new letters, and no live pieces once the file passes 2 MB |
| Dependency | Go-ahead of the operator for real runs | Med | Everything up to the real run is built and tested with replayed events |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a thought block without text writes no live record
- Maximum input: a text without blanks appears at the next line break or at its end
- Failure path: a run that dies in the middle of a thought closes the step with the letters that were shown
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None for this phase. The operator agreed to one run each of Claude Code, Codex, Pi and Vibe (Q005).
- Codex sends no pieces, in its real run. Vibe sends whole entries only, as two worker runs show. What OpenCode sends is UNKNOWN until a run of it is agreed.
<!-- /ANCHOR:questions -->
