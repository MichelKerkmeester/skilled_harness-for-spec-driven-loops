---
title: "Feature Specification: Phase 5: live-command-output"
description: "The last five lines of a command appear while it runs, where the runtime sends them."
trigger_phrases:
  - "live command output"
  - "phase 5 live command output"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: live-command-output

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
| **Phase** | 5 of 5 |
| **Predecessor** | 004-live-thoughts-and-text |
| **Successor** | None |
| **Handoff Criteria** | Every criterion is Met and the whole packet passes the recursive strict validation |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Output of a running command. The hold-back rule and the live field come from phase 4.

**Dependencies**:
- Phase 4 for the hold-back rule and the field `add`
- Phase 3 for the box with five lines and a clock

**Deliverables**:
- Live output for Pi and for each runtime that sends it
- A clock alone where nothing is sent
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A running command shows its name and its seconds, so a long build looks the same as a stuck one. The recorder ignores the updates a runtime sends in between.

### Purpose
The operator sees the end of the output of a running command and how long it runs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "case 'command_execution'|state: 'running' " .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts | cut -c1-190
395:    case 'command_execution': {
397:      return [isDone ? { ...start, state: codexCommandState(item), exit: item.exit_code, output: item.aggregated_output } : { ...start, state: 'running' }];
406:      if (!isDone) return [{ ...start, state: 'running' }];
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read the output pieces of Pi and of each runtime whose real run shows them
- Show only finished lines, so a progress bar never leaves half a line
- Draw the last five lines and `Elapsed 4s` in the running box

### Out of Scope
- Live output for Claude Code - it sends none
- Input to a running command - the app only reads

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts` | Modify | Output pieces as `add` on a tool record |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs` | Modify | Add output to a running step, keep its end |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs` | Modify | The clock under the output of a running command |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Modify | The mark that more output came |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs` | Modify | Five lines and the clock while it runs |
| `../../008-live-run-view/shared-contract.md` | Modify | `add` on a tool record |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modify | Reader and secret tests |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | Live output obeys the hold-back rule and shows finished lines only |
| REQ-002 | A progress bar and colour codes never reach the screen raw |
| REQ-003 | Long output cannot fill the steps file |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | A running command shows its last five lines and its clock |
| REQ-005 | A runtime that sends nothing shows the clock alone |
| REQ-006 | The finished result replaces the live lines |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A replayed Pi run shows growing output in a picture
- **SC-002**: The hold-back test covers output
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Output holds a secret more often than a thought does | High | Finished lines only, the same rule and the same test |
| Risk | A chatty command slows the app | Med | At most 16 KB live per step and the tick of phase 4 |
| Dependency | What Codex, OpenCode and Vibe send is UNKNOWN | Med | The real runs of phase 4 decide, the clock stays for the rest |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a command without output shows the clock alone
- Maximum input: above 16 KB the live lines stop and the result still comes
- Failure path: a run that dies closes the step with the lines that were shown
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None for this phase. Codex and Vibe send no output pieces, as the runs of phase 4 show, so they show the clock alone. What OpenCode sends is UNKNOWN until a run of it is agreed.
<!-- /ANCHOR:questions -->
