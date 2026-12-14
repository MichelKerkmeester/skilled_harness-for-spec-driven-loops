---
title: "Feature Specification: Keep agent reports delivered as prompts out of the spec gate"
description: "Claude delivers a background agent's or command's report to the prompt hooks as a <task-notification> user turn, and the spec gate classified that report as the operator's words, so a quoted path could answer an open gate or bind a fresh session."
trigger_phrases:
  - "agent report prompt filter"
  - "task notification spec gate"
  - "agent report binds spec folder"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Keep agent reports delivered as prompts out of the spec gate

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/696-answer-binding-provenance` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
Claude hands every background agent's or command's completion to the `UserPromptSubmit` hooks as a user turn wrapped in `<task-notification>`, and `classifyIntent()` read that report as if the operator had typed it. On 12 December the round 3 reviewer report for `../002-spec-gate-ask-reduction/` quoted the test fixture `specs/001-worktree-packet`: the session's gate state was rewritten to that folder in the second the report arrived, and the advisor's `UserPromptSubmit` output 0.7 seconds later shows the prompt hooks ran on it. The session then treated every write as covered by a folder that does not exist. On current main a report can still answer an open gate by quoting a folder, and a report that asks for a write opens the gate and binds a fresh session.

### Purpose
Only text the operator typed reaches the gate. An agent's report never opens, answers, binds or skips it, and a turn that holds nothing else leaves the gate state untouched.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
session gate state mtime:            2026-12-12T17:04:12 UTC  -> {"path":"specs/001-worktree-packet","source":"prior_answer"}
transcript, reviewer notification:   2026-12-12T17:04:12.117Z
transcript, UserPromptSubmit output: 2026-12-12T17:04:12.781Z

$ node --test --test-name-pattern='^agent report: ' spec-gate-core.test.mjs   # new tests, code before the fix
✖ agent report: a notification asking for a write never opens or binds a fresh session
    actual: 'satisfied',  expected: 'closed'
✖ agent report: a notification quoting a folder never answers an open gate
    actual: 'satisfied',  expected: 'open'
✖ agent report: the operator text typed beside a notification still answers the gate
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Add `operatorTextOf()` to the spec-gate core, which drops every `<task-notification>` block whose tag opens a line, up to a closing tag on a line of its own.
- Classify only that operator text in `classifyIntent()`, and return the current status untouched when nothing else is left.
- Add three tests and describe the rule in the spec-gate README.
- Reset this session's gate state, which still pointed at the fixture folder.

### Out of Scope
- Other runtimes' report formats - none is confirmed to deliver an agent's output as a prompt, and a guessed wrapper would only add dead patterns.
- The skill advisor and the session-handover prompt hooks - the advisor only advises, and the handover nudge already skips a turn that starts with `<task-notification>`.
- Decision capture - the Claude transcript sweep already skips user turns that start with a tag.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | `operatorTextOf()` and its use in `classifyIntent()` |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Five cases that fail on the old code |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modify | Describe what the classifier reads |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A report quoting a folder never answers an open gate | The test `agent report: a notification quoting a folder never answers an open gate` passes and the state stays `open` |
| REQ-002 | A report asking for a write never opens the gate or binds a fresh session | The test `agent report: a notification asking for a write never opens or binds a fresh session` passes and no state file is written |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Operator text typed beside a report is still classified | The test `agent report: the operator text typed beside a notification still answers the gate` binds the typed folder, not the quoted one |
| REQ-004 | Operator prose that names the tag inline keeps every word | The test `agent report: operator prose that names the notification tag keeps the folder it names` binds the folder, and fails on the code that matched the tag anywhere |
| REQ-005 | A report that quotes the closing tag mid-sentence is dropped whole | The test `agent report: a report that quotes the closing tag mid-sentence is still dropped whole` leaves the gate `closed` with no state, and fails on the code that ended a block at any closing tag |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `node --test spec-gate-core.test.mjs` reports 159 tests, 156 pass, 0 fail and 3 skipped, three more passing than before.
- **SC-002**: The real round 3 notification, replayed against the fixed core, leaves a fresh session with no state, an open gate open and a bound session on its own folder.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Claude's `<task-notification>` wrapper | A renamed wrapper lets reports through again | The tests pin the wrapper, and the same-turn binding rule in `../003-quoted-path-self-binding/` still limits what a report can bind |
| Risk | Operator text that literally contains a `<task-notification>` block is dropped | Low | Only the block is removed; the rest of the turn is still classified |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

None
<!-- /ANCHOR:questions -->

---
