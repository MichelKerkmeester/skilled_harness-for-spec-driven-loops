---
title: "Feature Specification: Bind on the same turn only to a spec folder the prompt names alone and that exists"
description: "The spec gate bound a session with no binding to the first spec path quoted anywhere in a gate-triggering prompt, even a folder that does not exist, so a pasted report or an agent notification could pick the session's packet."
trigger_phrases:
  - "quoted path self binding"
  - "bind on the same turn only"
  - "agent notification binds spec folder"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Bind on the same turn only to a spec folder the prompt names alone and that exists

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
When a turn opens the gate, `classifyIntent()` binds the session on that same turn to the first spec path the prompt contains, and the binding check accepts a well-formed path to a folder that does not exist yet as a planned packet. A pasted report or an agent notification that quotes a path in passing therefore binds a session that has no binding yet, even to a folder that is not there. It happened on 12 December: the round 3 reviewer report for `spec-gate/002-spec-gate-ask-reduction` arrived as a task notification quoting the test fixture `specs/001-worktree-packet`, and the session's gate state was rewritten to that folder in the same second, after which the gate treated every write as covered.

### Purpose
The turn that opens the gate binds itself only to a folder it names alone and that already exists. Any other case keeps the question, and a new folder is still chosen by answering it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
$ node -e "classifyIntent({ prompt: <the round 3 reviewer notification>, sessionID: 'fresh-1', ... })"   # temp repo, current main
fresh: satisfied
$ cat <state dir>/<hex fresh-1>.json
{"status":"satisfied","boundSpecFolder":{"path":"specs/001-worktree-packet","source":"prior_answer"}, ...}

$ node --test --test-name-pattern='^self-bind: ' spec-gate-core.test.mjs   # new tests, code before the fix
✖ self-bind: a quoted path to a folder that does not exist yet opens the gate instead of binding
✖ self-bind: a prompt naming two existing spec folders opens the gate instead of binding the first
    actual: 'satisfied',
    expected: 'open',
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Skip the same-turn self-binding when the prompt names more than one distinct spec folder. A bare `NNN-name` token counts as a folder when it names an existing spec folder, and a path, the same path under `.opencode/` and a file or subfolder inside that folder count as one.
- Skip it when the candidate resolves to a folder that does not exist on disk.
- Add one test per case to `spec-gate-core.test.mjs` and describe the rule in the spec-gate README.

### Out of Scope
- The planned-folder acceptance in `acceptPriorAnswerBinding` - a typed or question-tool answer still has to bind a new folder, so the existence check sits only at the self-binding call site.
- A prompt that names one existing folder in passing - it still binds, because the prompt text alone cannot tell a mention from a choice.
- Which text the runtime hands the prompt hook - a task notification reaching `UserPromptSubmit` is the host's behavior.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Self-binding needs one distinct spec folder and an existing folder |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Six cases that fail on the old code, and one that pins the folder normalization |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modify | Describe the same-turn binding rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A gate-triggering prompt that quotes a path to a folder that does not exist leaves the gate open | The test `self-bind: a quoted path to a folder that does not exist yet opens the gate instead of binding` passes, and replaying the round 3 notification on a fresh session prints `open` |
| REQ-002 | A gate-triggering prompt that names two spec folders leaves the gate open | The test `self-bind: a prompt naming two existing spec folders opens the gate instead of binding the first` passes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | A prompt naming one existing folder alone still binds on the same turn | The existing `WS2 self-bind` tests pass, and the replay with `fix the login bug, use specs/track/001-bound` prints `satisfied` |
| REQ-004 | Two folders named by bare name leave the gate open, and a folder named with a file inside it still binds | The tests `self-bind: a prompt naming two existing folders by bare name opens the gate instead of binding the first` and `self-bind: a folder and a file inside it name one folder, so the turn binds` pass, and both fail on the code that counted only spec paths |
| REQ-005 | A file in a subfolder of the named folder, or a bare token that names no spec folder, does not block the bind | The tests `self-bind: a file in a subfolder of the named folder still names that folder` and `self-bind: a bare token that names no spec folder does not block the bind` pass, and both fail on the code that counted every bare token and folded only a direct file |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `node --test spec-gate-core.test.mjs` reports 156 tests, 153 pass, 0 fail and 3 skipped, against a baseline of 154, 151, 0 and 3.
- **SC-002**: The round 3 reviewer notification, replayed on a fresh session against the fixed core, leaves the gate `open`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `acceptPriorAnswerBinding` and its planned-folder acceptance | A change there would move both binding paths at once | The new check sits at the call site and leaves the shared validator untouched |
| Risk | An operator who types a new folder path in the opening prompt is now asked once | Low | One question, answered with that path, binds it as before |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

None
<!-- /ANCHOR:questions -->

---
