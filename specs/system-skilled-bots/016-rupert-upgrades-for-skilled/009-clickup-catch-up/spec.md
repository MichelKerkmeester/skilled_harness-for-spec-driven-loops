---
title: "Feature Specification: Phase 9: clickup-catch-up"
description: "The ClickUp poll refuses a backlog of 5,000 or more changed tasks and stops on every later pass. This phase adds age and count limits for each pass, newest first within the pass, a readable skip list, a summary row for a pass that stops at the page cap and a preview that writes nothing. Each capped pass moves its cursor so the next pass reads the newer changes, so no task is lost to the page cap."
trigger_phrases:
  - "clickup catch up"
  - "phase 9 clickup catch up"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "009-clickup-catch-up-spec"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: clickup-catch-up

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 13 |
| **Predecessor** | 008-one-command-demo |
| **Successor** | 010-self-undoing-update |
| **Handoff Criteria** | This spec, plan and tasks validate with RESULT: PASSED and the phase waits for its build turn. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the Rupert upgrades for Skilled Bots specification. The ClickUp poll goes on by itself after a very large backlog.

**Scope Boundary**: Only the ClickUp status poll, its opt-in limits, its skip list, its preview and its status note. The webhook leg and the installer job arguments stay unchanged.

**Dependencies**:
- No build dependency on another phase. The parent build order places this phase after 008 and before 010.

**Deliverables**:
- An optional `poll_catch_up` bot key with age and count limits from 1 to 365 days and 1 to 5000 tasks. Both limits count for each pass.
- A poll pass that keeps the 50 page cap, applies limits to the entries of that pass newest first and moves its cursor to just before the newest change it read so the next pass goes on from there. No task is dropped because of the cap.
- A skip list file under the state root with one summary row when a pass stops at the page cap, plus a read-only preview command.
- Refusals for a capped read whose tasks all carry the same change time and for a list whose change times fall from page to page. A list in another order refuses `intake-poll-backlog` and moves no cursor.
- A status note plus user guide, feature catalog, manual testing playbook and changelog updates.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The ClickUp poll refuses a pass when 5,000 or more tasks changed since the last good poll. It queues nothing, leaves its cursor in place and stops the same way on every later pass until the operator deletes the cursor file by hand, so the missed status moves are lost. The gap is rare but it blocks the poll until a person acts.

### Purpose
Let the poll keep going after a very large backlog with age and count limits for each pass, newest first within the pass, a reason for each skipped task, a summary row for a pass that stops at the page cap and a preview that changes nothing. Each capped pass moves its cursor so the next pass reads the newer changes and no task is lost.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Read on 2026-12-30 from the files in this tree.

```text
rg -n -o "order_by=updated&reverse=true|if \(updated > cursor\) cursor = updated|POLL_PAGE_LIMIT = 50|throw new PollFailure\(PAGE_LIMIT_WORD\)|reason: 'intake-poll-backlog'" .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts
36:POLL_PAGE_LIMIT = 50
348:order_by=updated&reverse=true
359:if (updated > cursor) cursor = updated
375:throw new PollFailure(PAGE_LIMIT_WORD)
484:reason: 'intake-poll-backlog'
rg -n -o "5,000 or more tasks changed since the last good poll" .skilled/skills/system-skilled-bots/USER-GUIDE.md
3216:5,000 or more tasks changed since the last good poll
rg -n -o "One pass reads at most 4,999" .skilled/skills/system-skilled-bots/USER-GUIDE.md
3216:One pass reads at most 4,999
```

The list is asked with `order_by=updated&reverse=true` and the fetcher tracks the largest change time it read. This code treats the list as oldest change first. A read that stops at page 50 holds the oldest changes and the unread ones are newer. The order is inferred from the code and not confirmed by ClickUp documents.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an optional `poll_catch_up` key in `BOT.md` with `max_age_days` from 1 to 365 days and `max_tasks` from 1 to 5000 for a bot with a ClickUp poll start. Both limits count for each pass.
- Stop the poll from refusing a capped pass when at least one poll bot names `poll_catch_up`. Move the cursor only to just before the newest change that was read (that change minus 1 ms), so the next pass goes on from there. Tasks with the same time are read again and the seen marker keeps them from being queued twice. No task is dropped because of the cap.
- Keep the 50 page cap. Sort the entries of that pass newest first, skip the rest by age and count with one fixed reason per skipped task and write the list under the state root. Write one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there.
- Refuse `intake-poll-backlog` and move no cursor when all tasks of a capped read carry the same change time. Refuse `intake-poll-backlog` and move no cursor when a list in another order has change times that fall from page to page.
- Add `bots intake preview clickup --team <id>` to print the same kept and skipped decisions and write nothing.
- Show a status note for the last catch-up pass and document the key, command, list file, summary row, several-pass catch-up and recovery in the guide, catalog, playbook and changelog.

### Out of Scope
- Webhook ingestion changes - the webhook leg stays the same and shares the existing seen markers.
- A database or a new service - state stays in files under the state root.
- A new executor, model or provider - shared docs recommend none.
- Installer job arguments and the 15-minute poll floor - the change needs neither.
- Re-queuing a task after it was skipped - a skip is final and carries its reason.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Modify | Parse the optional `poll_catch_up` key with its bounds and add it to the closed key list |
| `.skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts` | Modify | Keep the 50 page cap, truncate at it, move the cursor to just before the newest change read, check change times do not fall from page to page, refuse a same-time or wrong-order capped read with `intake-poll-backlog` and no cursor move, own the catch-up report file, add the summary row, add the read-only preview and skip the backlog refusal when a poll bot opts in |
| `.skilled/skills/system-skilled-bots/backend/lib/event-intake.ts` | Modify | Apply each bot's age and count limits to the entries of that pass newest first and report one fixed skip reason per decision |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Modify | Read the last catch-up report and print its note with the page cap stop, the date it read up to and the next pass |
| `.skilled/bin/bots.cjs` | Modify | Parse and run `bots intake preview clickup --team <id>` and update help text |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Modify | Cover the new key and its refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/event-intake.vitest.ts` | Modify | Cover age and count limits, reasons and no double queue |
| `.skilled/skills/system-skilled-bots/backend/tests/event-poll-clickup.vitest.ts` | Modify | Cover truncation recovery, two passes over more than 5,000 tasks that read every task once, the same-time case, the wrong-order case, the summary row, opt-in off behavior and the report file |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-intake.vitest.ts` | Modify | Cover preview parsing, output and no writes |
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | Modify | Cover the catch-up note |
| `.skilled/skills/system-skilled-bots/backend/lib/README.md` | Modify | Update the module rows for the poll and the intake |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document the key, preview, list file, summary row, page cap, several-pass catch-up, same-time case, order risk and backlog row |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Update the current reality for the poll and the key list |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog/definition/bot-definition-contract.md` | Modify | Add `poll_catch_up` to the key contract |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/feature-catalog/status/status-and-inbox-report.md` | Modify | Document the catch-up note |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/clickup-catch-up.md` | Create | Add the manual scenario with the next free BOT number for preview, limits, summary row and recovery |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the index row with the next free BOT number |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | Create the changelog file of the next version and record the phase change |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Modify | Bump the version to the next version |
| `.skilled/skills/system-skilled-bots/description.json` | Modify | Bump the version to the next version |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | Modify | Bump the version to the next version |
| `.skilled/skills/system-skilled-bots/hub-router.json` | Modify | Bump the version to the next version |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modify | Update the intake CLI form table |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A `BOT.md` with a ClickUp poll start parses `poll_catch_up: {max_age_days: <n>, max_tasks: <n>}` when both values are whole numbers in range. `max_age_days` accepts 1 to 365 and `max_tasks` accepts 1 to 5000. A bot without the key has catch-up off. |
| REQ-002 | With 5,000 or more changed tasks and at least one poll bot naming `poll_catch_up`, `pollClickUp` returns ok when a pass stops at the 50 page cap. The cursor moves only to just before the newest change that was read (that change minus 1 ms), so the next pass goes on from there and no task is dropped because of the cap. Tasks with the same time are read again and the seen marker keeps them from being queued twice. Two passes over more than 5,000 tasks read every task once. The cursor file also keeps the cursor from before the first capped pass as the entry floor, until a pass ends below the cap. A status entry counts when it is later than that floor, because `fetchStatusEntries` drops every entry that is not later than the cursor (`backend/lib/event-poll-clickup.ts`) and a task that moved early and was edited later comes up only in a later pass. |
| REQ-003 | With the same backlog and no poll bot naming `poll_catch_up`, the pass still returns `intake-poll-backlog`, queues nothing and leaves the cursor unchanged. |
| REQ-004 | For each opted-in poll bot, the entries of that pass sort newest first by `enteredAt` descending with `taskId` ascending as tie-break. Entries older than `now - max_age_days` are skipped as `older-than-max-age`. The first `max_tasks` remaining entries are kept and the rest are skipped as `over-max-tasks`. Both limits count for each pass. A backlog of several passes can queue up to `max_tasks` for each pass. |
| REQ-005 | The fetch keeps the 50 page cap. When a pass stops at the cap, the catch-up report marks `truncated: true` and holds one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. Tasks behind the cap get no per-task row in that pass. |
| REQ-006 | Each skipped task-bot decision is written to `intake-poll/clickup-<team>-catch-up.json` with `taskId`, `enteredAt`, `status`, `botId` and one reason from `older-than-max-age`, `over-max-tasks`, `catch-up-not-enabled`, `already-queued`, `bot-paused` or `bot-disabled`. |
| REQ-007 | `bots intake preview clickup --team <id>` reads the vault token and provider, prints one line per kept or skipped decision plus a summary, exits 0 and writes no file, no cursor and no queued request. |
| REQ-008 | A repeated pass over the same entries queues no event twice. The existing seen marker from `enqueueRequest` and the id from `statusEntryEventId` stay the only dedupe path. Tasks with the same time read again after a capped pass are not queued twice. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-009 | A `poll_catch_up` block with a missing, out of range or invalid value, an unknown key or a bot without a ClickUp poll start is refused with a fixed reason. |
| REQ-010 | A `bots status` read for an installed `intake:clickup` job with a catch-up report adds one note with kept count, skipped count and instant. When the report is truncated the note says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. A report that does not read adds no note. |
| REQ-011 | The catch-up report, the preview output and the intake log carry no token or secret value and only fixed reason words. |
| REQ-012 | The user guide, feature catalog, manual testing playbook and changelog describe the key, preview command, list file, summary row, page cap, status note and recovery. The guide says a very large backlog takes several passes, the page cap stays, each capped pass moves its cursor to just before the newest change read and the summary row says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. The guide names the same-time refusal and the wrong-order refusal. |
| REQ-013 | If all tasks of a capped read carry the same change time, the cursor cannot move. The pass refuses `intake-poll-backlog`, queues nothing and moves no cursor. |
| REQ-014 | The builder adds a check that the change times of a capped read do not fall from page to page. A list in another order refuses `intake-poll-backlog` and moves no cursor. The order is inferred from the code and not confirmed by ClickUp documents. |
| REQ-015 | The focused tests pass on macOS and Linux. They include two passes over more than 5,000 tasks that read every task once, the same-time case and the wrong-order case. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Two passes over more than 5,000 changed tasks with one opted-in poll bot read every task once. The first pass returns ok and moves the cursor to just before the newest change read (that change minus 1 ms), and the second pass goes on from there.
- **SC-002**: `bots intake preview clickup --team <id>` writes no inbox request, no cursor file and no catch-up file.
- **SC-003**: A pass with 3 matching entries and `max_tasks: 1` keeps 1 entry and writes 2 rows with reason `over-max-tasks`. Both limits count for each pass, so a backlog of several passes can queue up to `max_tasks` for each pass.
- **SC-004**: A second pass over the same entries leaves the inbox count unchanged.
- **SC-005**: The guide and catalog name `poll_catch_up` and `bots intake preview clickup` and the focused tests exit 0 on macOS and Linux.
- **SC-006**: A pass that reaches the page cap writes one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. The status note says the same.
- **SC-007**: A capped read whose tasks all carry the same change time and a wrong-order capped read each refuse `intake-poll-backlog` and move no cursor.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | ClickUp task list and bulk time-in-status response shapes | If the shape changes the poll refuses `intake-poll-failed` | Keep the existing strict shape checks and add no new endpoint |
| Risk | The 50 page cap stops a pass at page 50 | A very large backlog takes several passes | Keep the 50 page cap. Move the cursor to just before the newest change read (that change minus 1 ms) so the next pass reads the newer changes. Write one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. Show it in the status note and document it in the guide |
| Risk | The list order is inferred from the code and not confirmed by ClickUp documents | If the list comes in another order the cursor rule could drop tasks | The builder adds a check that the change times of a capped read do not fall from page to page. A list in another order refuses `intake-poll-backlog` and moves no cursor |
| Risk | A capped read where all tasks carry the same change time cannot move its cursor | The next pass would read the same capped set again | Refuse `intake-poll-backlog` and move no cursor. The guide names this case |
| Risk | A new `BOT.md` key changes definition approval pins | An edited bot needs a fresh approval | Default is off, so bots of today need no edit |
| Risk | A large skip list makes the report file large | Slow read or large state file | Overwrite one report per team per pass and cap rows at the tasks read in that pass |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A catch-up pass makes no ClickUp request beyond the page reads and bulk batches the fetcher makes today.
- **NFR-P02**: The skip list holds at most one row per read task-bot decision in one pass plus one summary row when the read stopped at the page cap and the preview starts no listener.

### Security
- **NFR-S01**: No token or secret value appears in the catch-up report, the preview output or an intake log line.
- **NFR-S02**: The catch-up report and cursor files are owner-only under the state root like `clickup-refusal.json`.

### Reliability
- **NFR-R01**: A truncated pass with an opted-in bot writes the cursor atomically to just before the newest change read (that change minus 1 ms) so the next pass starts from it. A same-time or wrong-order capped read writes no cursor.
- **NFR-R02**: A failed provider request still queues nothing and leaves the cursor unchanged.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: 0 changed tasks makes the pass succeed, queue nothing and write no catch-up file.
- Maximum input: 5,000 or more changed tasks stops the fetch at page 50 with `truncated: true`. The pass keeps the newest within each bot's limits for that pass, lists the skipped tasks from the pages read, writes one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there and moves the cursor to just before the newest change read (that change minus 1 ms). A backlog of several passes can queue up to `max_tasks` for each pass.
- Same-time capped read: all tasks of a capped read carry the same change time. The cursor cannot move, so the pass refuses `intake-poll-backlog`, queues nothing and leaves the cursor unchanged.
- Early move, late edit: a task changed its status in the span of the first pass and was edited in the span of the second. The second pass finds it and still queues its status entry, as the entry floor did not move.
- Wrong-order capped read: the change times of a capped read fall from page to page. The pass refuses `intake-poll-backlog` and moves no cursor.
- Failure path: A provider error returns `intake-poll-failed`, queues nothing and keeps the cursor. A bad `--team` value returns `intake-poll-team-invalid` with exit 2.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 16/25 | Four library files, the CLI intake verb and five test files |
| Risk | 14/25 | Poll cursor and dedupe touch ClickUp intake state, with opt-in off by default |
| Research | 16/20 | The poll fetch and reconcile flow was read whole, Rupert was not run |
| **Total** | **46/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- Keep the 50 page cap. A capped read holds the oldest changes. The cursor moves only to just before the newest change that was read (that change minus 1 ms) so the next pass goes on from there. Tasks with the same time are read again and the seen marker keeps them from being queued twice. No task is dropped because of the cap.
- A capped pass summary row says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. The status note says the same. The guide says a very large backlog takes several passes.
- If all tasks of a capped read carry the same change time, the pass refuses `intake-poll-backlog` as today and moves no cursor. The guide names this case.
- `max_age_days` and `max_tasks` count for each pass. Newest first sorts the entries of that pass. A backlog of several passes can queue up to `max_tasks` for each pass.
- The list order is inferred from the code and not confirmed by ClickUp documents. The builder adds a check that the change times of a capped read do not fall from page to page. A list in another order refuses `intake-poll-backlog` and moves no cursor.
- Add tests for two passes over more than 5,000 tasks that read every task once, the same-time case and the wrong-order case.
- Keep the opt-in as a key of the bot, `poll_catch_up`.
- Accept bounds of 1 to 365 days for `max_age_days` and 1 to 5000 tasks for `max_tasks`.
- Keep the preview read-only. A skip by age or count is final.
<!-- /ANCHOR:questions -->

---
