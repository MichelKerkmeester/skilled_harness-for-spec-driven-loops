---
title: "Implementation Plan: Phase 9: clickup-catch-up"
description: "Add an opt-in ClickUp catch-up limit with age and count bounds for each pass, a readable skip list, one summary row for a pass that stops at the page cap, a read-only preview and cursor recovery that lets the next pass read the newer changes."
trigger_phrases:
  - "clickup catch up plan"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: clickup-catch-up

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or newer, with the `.skilled/bin/bots.cjs` CLI wrapper |
| **Framework** | None, flat backend library |
| **Storage** | JSON files under the user state root in `intake-poll/` |
| **Testing** | Vitest focused files plus the manual playbook scenario with the next free BOT number |

### Overview
Change the ClickUp poll and one optional bot key. The fetch keeps its 50 page cap and stops cleanly there instead of refusing a backlog. A capped read holds the oldest changes. The cursor moves only to just before the newest change that was read (that change minus 1 ms), so the next pass goes on from there and no task is dropped because of the cap. Tasks with the same time are read again and the seen marker keeps them from being queued twice. Opted-in poll bots keep the newest matching entries of that pass under age and count limits from 1 to 365 days and 1 to 5000 tasks. Both limits count for each pass, so a backlog of several passes can queue up to `max_tasks` for each pass. The pass writes one readable skip list with one summary row when the read stops at the page cap that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. If all tasks of a capped read carry the same change time, or the change times fall from page to page, the pass refuses `intake-poll-backlog` and moves no cursor. The CLI prints a read-only preview with the same decisions and status reads one note. Prove it with focused Vitest files on macOS and Linux and the manual scenario with the next free BOT number.

Read: the poll flow in `event-poll-clickup.ts` and `event-intake.ts`, the CLI parser in `.skilled/bin/bots.cjs` and the status note in `status.ts`. Inferred: the code treats `order_by=updated&reverse=true` as oldest change first. ClickUp documents do not confirm this order. The builder adds a check that the change times of a capped read do not fall from page to page.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] Focused Vitest files pass on macOS and Linux with exit 0
- [x] Docs updated (spec, plan, tasks, user guide, feature catalog, manual testing playbook and changelog)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Flat file-state poll pass

### Key Components
- **`definition.ts`**: Parses the optional `poll_catch_up` key with bounds of 1 to 365 days and 1 to 5000 tasks and keeps catch-up off when the key is absent. Without it no bot can opt in.
- **`event-poll-clickup.ts`**: Owns the cursor file, the refusal file and the new catch-up report file. It keeps the 50 page cap, truncates the fetch there, moves the cursor to just before the newest change read (that change minus 1 ms), checks that change times of a capped read do not fall from page to page, refuses a same-time or wrong-order capped read with `intake-poll-backlog` and no cursor move, writes the summary row and exposes the read-only preview. Without it the pass cannot recover, could drop tasks or leave no readable list.
- **`event-intake.ts`**: Applies each bot's limits to the entries of that pass newest first inside `reconcileStatusEntries` and reuses `enqueueRequest` for dedupe. Without it limits could not differ per bot.
- **`status.ts`**: Reads the last catch-up report for the status note. When the report is truncated the note says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. Without it the operator sees no summary outside the log.
- **`.skilled/bin/bots.cjs`**: Parses and runs `bots intake preview clickup --team <id>`. Without it the operator has no preview command.

No new module and no new package are added.

### Data Flow
A scheduled pass runs `startPollSchedule`, then `pollClickUp`, then `fetchStatusEntries`. The fetcher keeps the 50 page cap and returns entries plus a `truncated` flag instead of throwing. A capped read holds the oldest changes. The fetcher checks that the change times of a capped read do not fall from page to page. When all tasks of a capped read carry the same change time or the change times fall from page to page, `pollClickUp` refuses `intake-poll-backlog` and moves no cursor. Otherwise a capped pass moves its cursor to just before the newest change read (that change minus 1 ms) so the next pass reads the newer changes. Tasks with the same time are read again and the seen marker keeps them from being queued twice. The report gets one summary row when `truncated` is true that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. `pollIntake` calls `reconcileStatusEntries`, which sorts the entries of that pass for each bot by `enteredAt` newest first, applies `poll_catch_up` age and count limits and queues kept entries through `enqueueRequest`. Both limits count for each pass, so a backlog of several passes can queue up to `max_tasks` for each pass. `pollClickUp` writes the report, writes the cursor and clears the old refusal. The preview command calls the same fetch and decision code, prints the lines and writes nothing.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/lib/event-poll-clickup.ts` | Poll fetch, cursor, refusal and schedule | update | `rg -n "pollClickUp\|fetchStatusEntries\|pollRefusalFile"` plus `event-poll-clickup.vitest.ts` |
| `backend/lib/event-intake.ts` | Poll reconcile and bot filtering | update | `event-intake.vitest.ts` limit, reason and dedupe cases |
| `backend/lib/definition.ts` | BOT.md parser and closed key set | update | `definition.vitest.ts` key cases |
| `backend/lib/status.ts` | Status notes and intake refusal note | update | `status.vitest.ts` catch-up note case |
| `.skilled/bin/bots.cjs` | Intake CLI parser and handler | update | `cli-intake.vitest.ts` preview cases |
| `backend/lib/request-queue.ts` | Seen-key markers and enqueue dedupe | not a consumer, reused unchanged | `rg -n "enqueueRequest" backend/lib/request-queue.ts` and existing dedupe tests |
| `USER-GUIDE.md` | Operator instructions for the poll | update | `rg -n "poll_catch_up\|intake preview" USER-GUIDE.md` |
| `feature-catalog/` | Current feature inventory | update | `rg -n "poll_catch_up\|catch-up" feature-catalog` |
| `manual-testing-playbook/` | Manual scenario contracts | update | `rg -n "catch-up" manual-testing-playbook` |
| `changelog/` and version metadata | Release notes and hub version | update | `rg -n "catch-up" SKILL.md description.json mode-registry.json hub-router.json changelog` |

Required inventories:
- Same-class producers: `rg -n "intake-poll-backlog\|pollCursorFile\|pollRefusalFile\|readPollRefusal" .skilled/skills/system-skilled-bots/backend --glob '*.ts'` lists `event-poll-clickup.ts`, `status.ts`, `tests/event-poll-clickup.vitest.ts` and `tests/status.vitest.ts`.
- Consumers of changed symbols: `rg -n "pollClickUp\|reconcileStatusEntries\|pollIntake\|readPollRefusal\|PollOptions" .skilled/skills/system-skilled-bots/backend --glob '*.ts'` lists `event-poll-clickup.ts`, `event-intake.ts` and the intake and poll tests.
- Matrix axes: platform (macOS, Linux), opt-in (on, off), backlog (under 5,000, 5,000 or more), limit hit (age, count, none), page cap (reached, not reached), pass (first, second, repeat) and list order (oldest first, same time, wrong order) plus preview. Required rows: macOS off backlog refusal, macOS on capped recovery with cursor advance, macOS on two passes over more than 5,000 tasks read every task once, macOS on truncated summary row, macOS on count skip, macOS on age skip, macOS on repeat pass queues nothing new, macOS on same-time capped read refusal, macOS on wrong-order capped read refusal, macOS preview writes nothing, Linux on capped recovery, Linux on same-time capped read refusal, Linux on wrong-order capped read refusal, Linux preview writes nothing.
- Algorithm invariant: the entry floor stays at the cursor from before the first capped pass until a pass ends below the cap, a cursor is written only after a successful pass, a seen marker is claimed before a request rename, limits apply per bot to the entries of that pass newest first, every skip carries one fixed reason word, a capped pass moves the cursor to the newest change read minus 1 ms or refuses `intake-poll-backlog` with no cursor move when all change times are same or fall from page to page and a truncated pass writes one summary row naming the page cap, the date it read up to and the next pass. Adversarial cases: duplicate task from the second page read, equal `enteredAt` tie, all tasks of a capped read same change time, change times falling from page to page, zero entries, full page 50, cursor write failure after enqueue and a report that does not read.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reads the existing poll tests and code. Implementation adds the key, fetch truncation, capped cursor move, same-time and wrong-order refusals, reconcile limits per pass, report, preview, status note and tests. Verification runs the focused tests on macOS and Linux plus the docs checks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `poll_catch_up` parsing, sort and limit decisions per pass, skip reasons, report read and write | Vitest |
| Integration | `pollClickUp` capped recovery and cursor advance, two passes over more than 5,000 tasks read every task once, same-time and wrong-order refusals, opt-in off refusal, repeat pass dedupe, preview no writes and status note | Vitest with fake fetch and in-process CLI |
| Manual | The manual scenario with the next free BOT number for preview, limit skip list, summary row and recovery on macOS and Linux | Vitest and manual testing playbook |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js 22.23.4 or newer in the backend range | External | Green | Tests and CLI cannot run |
| Vitest 4.1.12 in the backend dependency root | Internal | Green | Focused tests cannot run |
| ClickUp API token under vault name `clickup-api` | External | Yellow | Live preview and poll need it, tests use a fake fetch |
| macOS and Linux runners | Internal | Green | Cross platform tests wait |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A catch-up pass queues a wrong task, refuses a normal pass or writes a report that breaks status.
- **Procedure**: Revert the one phase commit with `git revert <commit>`. Remove `poll_catch_up` from any bot that named it, because the old parser refuses the key. The report file and cursor are ordinary state files and no migration is needed.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet closure |
<!-- /ANCHOR:phase-deps -->

---
