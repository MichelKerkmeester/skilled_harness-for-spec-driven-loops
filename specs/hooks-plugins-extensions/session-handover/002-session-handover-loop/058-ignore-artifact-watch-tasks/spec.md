---
title: "Feature Specification: Stop the Claude handover Stop hook from waiting on artifact comment watches"
description: "A Claude session that published an artifact page never handed over again, because the Stop hook counted the page's comment watch as running work and the watch never ends. The Stop hook now skips artifact subscriptions and names the task types that hold a hop."
trigger_phrases:
  - "ignore artifact watch tasks"
  - "handover waiting on background task"
  - "artifact comment watch blocks handover"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Stop the Claude handover Stop hook from waiting on artifact comment watches

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/725-handover-artifact-watch` |
| **Parent Spec** | ../spec.md |
| **Phase** | 58 of 58 |
| **Predecessor** | 057-ignore-harness-git-daemon |
| **Successor** | None |
| **Handoff Criteria** | The two new Stop-arm tests fail on the old hook and pass on the new one, the session-handover Node suite has no new failure against its baseline, and a live hand-over in a session that holds a comment watch arms and relaunches |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 58** of the session hand-over loop specification.

**Scope Boundary**: the Claude Stop arm's background-task check, its log line and notice, and the two hand-over docs that describe them.

**Dependencies**:
- Claude Code's Stop payload `background_tasks` array and its `type` label

**Deliverables**:
- A Stop arm that skips artifact subscription tasks and names the task types that hold a hop
- Tests that fail on the old hook, and the protocol and troubleshooting docs updated
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
A Claude session that publishes an artifact page gets a comment watch on that page. The Stop payload lists the watch among the session's background tasks as a `monitor` with no `command`, `server` or `tool`, whose description starts with `live updates for artifact `. Its task notifications call it `artifact-auto-react`. The Stop arm defers the hop while any background task runs. The watch never finishes and unwatching it returned HTTP 403, so every hand-over in such a session was deferred and then withdrawn by the operator's next prompt.

### Purpose
The Stop arm skips artifact subscription tasks, still waits for every other background task, and names the task types in its deferral notice and log line.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
$ rg "deferred-background-tasks|relaunch loopId" "$TMPDIR/skilled-relaunch-501/relaunch.log"
2026-12-12T14:17:01.131Z relaunch loopId=49046 reason=ready
2026-12-12T16:34:25.878Z deferred-background-tasks loopId=49046 sessionId=4b281574-... tasks=1
... (nine deferrals of that session, the last at 2026-12-12T21:29:37.715Z, each tasks=1)
2026-12-12T18:08:... deferred-background-tasks loopId=1407 sessionId=acb40f40-... tasks=3
$ (session 4b281574 transcript) <task-type>artifact-auto-react</task-type> 1 artifact comment watch paused by the interrupt
$ (session acb40f40 transcript) <task-type>artifact-auto-react</task-type> 3 artifact comment watches paused by the interrupt
$ mcp__claude-artifacts__unwatch {"slug": "da609276-..."}
unwatch failed (HTTP 403): subscribing requires a session credential
$ (after the first fix skipped the artifact-auto-react type) rg "49046" relaunch.log
2026-12-13T07:11:07.678Z deferred-background-tasks loopId=49046 sessionId=4b281574-... tasks=1 types=monitor
$ (session 4b281574, Claude 2.1.346, Stop payload captured by a temporary local Stop hook) background_tasks
{"id":"sexzcn8v5","type":"monitor","status":"running","description":"live updates for artifact https://claude.ai/artifact/Ty38qhdZVoPBWfFKaSXFnR (auto-armed on publish)"}
{"id":"b56delmpf","type":"shell","status":"running","description":"Wait 30 seconds ...","command":"sleep 30; echo \"wake after Stop capture\""}
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Skip a `monitor` task with no `command`, `server` or `tool` whose description starts with `live updates for artifact ` when the Stop arm decides whether to defer.
- Name the task types in the deferral notice and the `deferred-background-tasks` log line, and log `subscription-tasks` when an armed hop goes ahead past artifact watches.
- Keep a payload type label to plain characters and 64 characters before it reaches the log or the notice.
- Add Stop-arm tests that fail on the old hook, and update `handoff-protocol.md` and `troubleshooting.md`.

### Out of Scope
- Ending the watch from the hook - the unwatch call needs a session credential the hook does not hold.
- Other never-ending tasks such as a `tail -f` shell - those are the operator's own work, and the notice now names them.
- Other runtimes - only Claude's Stop payload carries a background task list.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/claude/handover-stop-arm.mjs` | Modify | Skip artifact watches, name task types, log the watches after arming |
| `.skilled/hooks/session-handover/tests/claude-adapters.test.cjs` | Modify | Five new Stop-arm tests, the watch cases built on the captured entry, and an `unknown` label assertion |
| `.skilled/hooks/session-handover/handoff-protocol.md` | Modify | State the subscription rule and the typed notice |
| `.skilled/hooks/session-handover/troubleshooting.md` | Modify | Add the waiting-on-background-tasks entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A Stop whose only background task is an artifact comment watch arms the pending record | The test `stop-arm arms past an artifact comment watch and logs it` passes and fails on the old hook |
| REQ-002 | Any other background task still defers the hop: an untyped one, a monitor that runs a command or an MCP tool, a monitor with another description and another type with the watch description | The tests `stop-arm still defers running work beside an artifact watch and names its type`, `stop-arm still defers a monitor that runs a command or an MCP tool`, `stop-arm still defers a bare monitor with another description and another type with the watch description` and `stop-arm defers pending state when background tasks exist and logs the reason` pass, and removing any one check of the matcher fails one of them |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The deferral notice and log line name the task types, with control characters removed | The test `stop-arm strips control characters from a task type before it prints or logs it` passes |
| REQ-004 | No regression in the session-handover Node suite | `node --test .skilled/hooks/session-handover/tests/*.test.cjs` shows no failure beyond the baseline's |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: A real hand-over in a Claude session that holds a comment watch logs `subscription-tasks` and `relaunch` instead of `deferred-background-tasks`.
- **SC-002**: `node --test .skilled/hooks/session-handover/tests/claude-adapters.test.cjs` reports 0 failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Claude's exact wording for the watch: a `monitor` with no command, server or tool and the description prefix `live updates for artifact ` | A release that rewords it stops the match and the hop defers again | The deferral log line and notice name the type, so a stalled hop logs `types=monitor` with no `subscription-tasks` line |
| Risk | A monitor that does run work would be skipped | Low | A monitor the session starts carries the command or the MCP tool it runs, so only a monitor with neither and the artifact description is skipped |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- Did Claude versions before 2.1.345 list artifact watches among background tasks? A 2.1.337 session handed over 2.5 days after getting a watch, but its watch may have lapsed first. The fix holds either way.
<!-- /ANCHOR:questions -->

---
