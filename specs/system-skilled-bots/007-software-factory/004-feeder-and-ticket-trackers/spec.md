---
title: "Feature Specification: Phase 4: feeder-and-ticket-trackers"
description: "Nothing decides when a factory bot starts or what happens after it stops. This phase builds the feeder, the ClickUp and GitHub issue adapters and the verbs a person uses, all tested without a model."
trigger_phrases:
  - "feeder and ticket trackers"
  - "phase 4 feeder and ticket trackers"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: feeder-and-ticket-trackers

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 7 |
| **Predecessor** | 003-repo-profile-and-publisher |
| **Successor** | 005-ticket-review-upkeep-bots |
| **Handoff Criteria** | With a stub bot, one `factory.cjs cycle` takes a ticket to `waiting`, `factory.cjs answer` approves it and the next `cycle` writes a file under `F/jobs/` with a result |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4 of 7** of the software factory packet. It builds the part without a model that decides when work starts. `../shared-contract.md` is binding and is called the contract here. `F` is the factory state folder of contract section 3. `lib/` is `.skilled/skills/system-skilled-bots/runtime/lib/`.

**Scope Boundary**: The modules the contract gives to phase 004, the five verbs `approve`, `cycle`, `run`, `answer` and `status`, and their tests. No bot definition, no model call, no change in `lib/`.

**Dependencies**:
- Phase 003: `profile.ts`, `factory-state.ts`, `records.ts`, `github-client.ts`, `outgoing-text.ts`, `publisher.ts` and `scripts/factory.cjs`.
- Phase 002: a go. Its probe also records how Codex web search and connector servers behave, which `host-check.ts` turns into rules.

**Deliverables**:
- A feeder cycle that is safe to kill at every step.
- ClickUp and GitHub issue adapters behind one interface.
- `rules/ticket.ts` with the `FactoryRule` shape that phases 005 and 006 fill.
- Tests against fakes and the stub executor.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots runtime cannot start a bot from a GitHub issue, gives a ClickUp bot only a task id and keeps no attempt count, daily cap or hold over a shared clone. A parked question leaves uncommitted edits in the clone that any other run or reset can destroy. An operator would have to start, watch and clean up every run by hand.

### Purpose
One program without a model turns an allowed ticket into exactly one run at a time, holds the clone while a person decides and writes an ending to the ticket whatever happens.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls -d .skilled/skills/system-skilled-bots/runtime/factory
ls: .skilled/skills/system-skilled-bots/runtime/factory: No such file or directory

$ rg -ln '/issues/|FactoryRule|TrackerAdapter' .skilled/skills/system-skilled-bots/runtime .skilled/bin/bots.cjs; echo "exit $?"
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Build the tracker interface with a ClickUp and a GitHub issue adapter.
- Build clone preparation: fetch, reset, dependency install, baseline and the parked digest.
- Build the host check: Codex network and web search, connector servers and an installed drain job.
- Build the cycle with the hold, claims, attempt counts, caps, plan posting, expiry and endings.
- Add the verbs `approve`, `cycle`, `run`, `answer` and `status`.

### Out of Scope
- Bot definitions and the ticket bot body - phase 005 writes them, so the tests use a stub bot.
- Webhooks - the feeder polls, because a wrong secret suspends a ClickUp webhook on its first event.
- Answering by a reply on the ticket - contract section 7 leaves it out.
- An automatic second attempt after a failure - a person moves the ticket back to the trigger state.
- Prerequisite tickets - neither adapter reads a dependency, so a person sets the trigger state when the ticket can start.
- Installing the feeder as a service - it runs in a terminal or under the operator's own supervisor.

### Files to Change

Paths under `runtime/` are in `.skilled/skills/system-skilled-bots/`. The last column names what fails without the file.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `runtime/factory/tracker.ts` | Create | Interface and shared types. Without it the feeder holds two sets of tracker calls |
| `runtime/factory/tracker-clickup.ts` | Create | ClickUp reads and writes. The runtime has a status poll and no task read or write |
| `runtime/factory/tracker-github.ts` | Create | GitHub issue reads and writes. The runtime has none |
| `runtime/factory/clone-prep.ts` | Create | Fetch, reset, install, baseline and digest. Without it a run starts on stale or dirty files |
| `runtime/factory/host-check.ts` | Create | Host refusals. Without it a changed Codex config opens the network unseen |
| `runtime/factory/feeder.ts` | Create | The cycle and the functions behind the five verbs |
| `runtime/factory/rules/ticket.ts` | Create | The first `FactoryRule`. Without it nothing proposes work |
| `scripts/factory.cjs` | Modify | Five verbs, argument parsing only |
| `runtime/factory/records.ts` | Modify | The shape of `lastEnding`, only if phase 003 left it open |
| `runtime/tests/support/fake-clickup.ts` | Create | Used by the adapter test and the feeder tests |
| `runtime/tests/support/fake-github.ts` | Modify | Issue, label, comment, event, permission and check routes |
| `runtime/tests/support/factory-support.ts` | Modify | The phase 003 test world gets a stub bot, an approval and a tracker entry |
| `runtime/tests/fixtures/stub-executor/codex-stub.cjs` | Modify | Directives to write a file and to print a chosen last line |
| `runtime/tests/factory-tracker.vitest.ts` | Create | One conformance suite over both adapters, plus their own cases |
| `runtime/tests/factory-clone-prep.vitest.ts` | Create | Reset, install and digest |
| `runtime/tests/factory-host-check.vitest.ts` | Create | Each host refusal |
| `runtime/tests/factory-feeder.vitest.ts` | Create | Hold, claims, caps, endings |
| `runtime/tests/factory-feeder-restart.vitest.ts` | Create | Kill points |
| `runtime/tests/factory-verbs.vitest.ts` | Create | The five verbs as processes |
| `runtime/tests/README.md`, `runtime/factory/README.md` | Modify | Name the new suites, the new modules and the ClickUp token setup |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts
.skilled/skills/system-skilled-bots/runtime/lib/answer.ts
.skilled/skills/system-skilled-bots/runtime/lib/approval.ts
.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Both adapters implement one interface and the feeder names no tracker | One conformance suite passes for `clickup` and `github` |
| REQ-002 | One ticket gives one run, however often it is seen | Two cycles over the same triggered ticket start the stub once |
| REQ-003 | Only an allowed person starts work. ClickUp: the creator id is in `allowedAuthors`. GitHub: the author and the person who set the trigger label have write or admin access, and are in `allowedAuthors` when that list is not empty | A ticket from anyone else starts no run and is reported `author-not-allowed` |
| REQ-004 | The whole clone is held while a question is open, an answer has not been resumed, a request is queued or claimed or a publish job has no result | With any one of these, the cycle starts nothing and names the hold word |
| REQ-005 | A crash between enqueue and drain loses nothing and doubles nothing | After the restart the stub has run once for that request |
| REQ-006 | A crash between a finished run and its publish job loses nothing | After the restart the job exists with the run id as its id and the stub has still run once |
| REQ-007 | Every ending writes an item state and a tracker state, and a failed tracker write is repeated until it lands | Each row of the ending table in `plan.md` has a passing test |
| REQ-008 | A failed query skips and never counts as zero | A 500 from the pull request list gives `pull-requests-unknown` and no run |
| REQ-009 | A repository without CI is refused (default D8, confirmed by the operator) | No check run and no status on the five newest base commits gives `no-ci`. A failed read gives `ci-unknown` |
| REQ-010 | The clone is reset only while nothing holds it, and dependencies come from the base commit only | Prep under a hold is refused `clone-held`. A failed install gives `setup-failed` and no run |
| REQ-011 | A resume runs only on the exact parked files | One changed byte in a parked file ends the item `failed` with `parked-changed` and starts no run |
| REQ-012 | An unsafe host starts nothing | Open Codex network, live web search, a connector server, an installed drain job, a `stateRoot` in the clone's committed config and a hub job that runs on the clone each refuse with their own word |
| REQ-013 | At most `runsPerDay` runs start per day and at most `openPullRequests` bot pull requests are open (default D7, confirmed by the operator) | At the day cap the cycle reports `day-cap` and starts nothing. At the pull request cap it reports `pull-request-cap` and asks only the fix and review rules, because they work on pull requests that are already open |
| REQ-014 | The attempt number lives in the item, only grows and is part of the request key | A ticket put back in the trigger state gets attempt 2 and a new request id |
| REQ-015 | The runtime never repeats a failed run on a dirty clone. A provider outage waits and spends no attempt | After a failed run the inbox is empty and the item is `failed`. After an outage the item stays `working` with the same request |
| REQ-016 | `approve`, `cycle`, `run` and `answer` refuse inside a bot run | With `SKILLED_BOT_RUN_ID` set or `AI_SESSION_CHILD=1` each exits 4 with `inside-bot-run`. Under a coding CLI, `cycle` and `run` exit 4 with `inside-ai-session` before a claim |
| REQ-017 | The plan is posted once per question, passes the secret scan and carries the full answer command | A crash after the post leaves one comment. A planted secret gives a comment that says the plan was withheld |
| REQ-018 | `answer` stores a person's answer by the terminal surface with a name | The stored answer has `by` set, `surface` `terminal` and no `grantId` |
| REQ-019 | `approve` shows the definition and the changed files and records nothing without a typed yes | With no terminal it exits 4 with `approval-needs-terminal` and writes no approval |
| REQ-020 | Ticket text reaches the bot only through the request prompt, clipped, without the factory's own comments and without comments from people who are not allowed | `job/current.json` holds no ticket text and the prompt holds at most 12,000 characters |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-021 | An expired or withdrawn question ends its item and frees the clone | Past `questionDays` the item is `failed` with `question-expired` and the next cycle starts new work |
| REQ-022 | `run` repeats the cycle, beats during a long run and waits longer after a failing cycle | The heartbeat time moves while a stub run sleeps. Ctrl-C ends the run's child too |
| REQ-023 | `status` shows the heartbeat age, the hold and every open item | A heartbeat older than three intervals exits 1 with `heartbeat-stale` |
| REQ-024 | The ClickUp poll cannot get stuck behind a long list | A list of eleven full pages still yields a ticket |
| REQ-025 | `done` follows a seen merge only, except for a chore that found nothing to do | A merged pull request moves the item and ticket to `done`. A closed one ends `failed` with `pull-request-closed` |
| REQ-026 | A reset never loses work nobody published. A dirty clone is saved under `refs/factory/kept/` first | After a failed run the next prepare leaves a clean clone and a ref whose tree holds the edits. A tree that cannot be built gives `work-not-kept` in the item's history |
| REQ-027 | A published pull request has its own `pr-<number>` item before the first item leaves `working` | A kill between the publish and the ending still leaves exactly one `pr-<number>` item, in state `review` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/factory-` in `runtime/` exits 0 with no skipped case and no model call.
- **SC-002**: Every kill point in the cycle table of `plan.md` has a restart test that ends with one run and one job.
- **SC-003**: `git diff --stat` from this phase's start commit over `runtime/lib/` is empty.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 003 modules | Nothing here compiles without them | Setup confirms their exports before the first edit |
| Dependency | Phase 002 result on connectors and web search | `host-check.ts` rules could be wrong | The rules refuse by default. The probe can loosen them |
| Risk | A reset destroys parked work | High | Prep refuses under a hold and there is one reset place |
| Risk | The operator's own Codex config names connector servers, so the check refuses this host | Med | The refusal names file and server. The way out is an open question below |
| Risk | Ignored files a bot changed survive the reset, because `git clean -x` could remove a linked Skilled tree | Med | The install step rebuilds dependencies before every start and the publisher leaves ignored files out of the commit |
| Risk | ClickUp does not say who last changed a status | Med | Only people who can edit the list can trigger it, so list access is part of the setup |
| Risk | The feeder stops and nobody sees it | Med | `status` exits 1 on a stale heartbeat, so any monitor can watch it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: An idle cycle makes at most one list call per tracker and no reset.
- **NFR-P02**: Every tracker and GitHub call has a 10 second limit, the value the ClickUp poll uses today.

### Security
- **NFR-S01**: No token appears in an argument list, a log line, a state file or a job file.
- **NFR-S02**: The install command gets `PATH`, `HOME`, `LANG` and `TMPDIR` and nothing else.

### Reliability
- **NFR-R01**: A kill at any step leaves a state the next cycle finishes with no hand edit.
- **NFR-R02**: State files are written by temp file and rename, so a reader never sees half a file.

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no triggered ticket gives a cycle that exits 0 with `nothing-to-do`.
- Maximum input: a ticket body of any size is clipped to 8,000 characters with a line that says how much was left out.
- Failure path: an unreadable item file gives exit 1 with `item-unreadable` and holds the clone, since it may own parked work.
- A ticket leaves the trigger state between the claim and the second read: the item goes back to `queued` with `ticket-moved`. No run starts and the attempt number stays used.
- The base commit brings a changed bot definition: the cycle stops with `approval-needed` before the enqueue.
<!-- /ANCHOR:edge-cases -->

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 19/25 | Seven new modules, five verbs, six test files |
| Risk | 18/25 | Restart safety, untrusted text, tokens. No change to shared runtime code |
| Research | 8/20 | The runtime was read. Two tracker facts stay open |
| **Total** | **45/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- How does the factory run Codex without the operator's connector servers? The home Codex config on this machine and the project config of this repository both name some. Phase 002 probe point 8 settles it.
- Does ClickUp accept a comment of 12,000 characters? UNKNOWN, its page names no limit. One post on the scratch list settles it.
- Does adding a label that does not exist create it on GitHub? UNKNOWN. One call on the scratch repository settles it. Until then a missing label is `tracker-state-refused`.
- Defaults used here, confirmed by the operator: D4 one serial clone, D5 no repository secrets in CI for agent code, D7 the limits and D8 no CI means refused.
<!-- /ANCHOR:questions -->

---
