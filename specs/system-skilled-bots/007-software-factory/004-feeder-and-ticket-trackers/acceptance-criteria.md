---
title: "Acceptance Criteria: Phase 4: feeder-and-ticket-trackers"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "feeder and ticket trackers acceptance"
  - "factory feeder closure"
  - "phase 4 feeder criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/004-feeder-and-ticket-trackers"
    last_updated_at: "2026-12-23T02:30:00Z"
    last_updated_by: "phase-close"
    recent_action: "Recorded the evidence of the built phase"
    next_safe_action: "Run the paid lock-config row, then close AC-033"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-feeder-and-ticket-trackers"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
# Acceptance Criteria: Phase 4: feeder-and-ticket-trackers

<!-- SPECKIT_LEVEL: 2 -->

<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/004-feeder-and-ticket-trackers
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given both fakes hold the same ticket, When the shared suite runs for `clickup` and `github`, Then every shared case passes for both | `npx vitest run tests/factory-tracker.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-002 | REQ-002 | Given one triggered ticket, When two cycles run, Then the stub run count is 1 | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-003 | REQ-003 | Given a ClickUp creator outside the list, a GitHub author with read access and a labeler with read access, When a cycle runs for each, Then no run starts and the reason is `author-not-allowed` | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-004 | REQ-004 | Given an open question, an answer not resumed, a queued request or a job without a result, When a cycle runs with a second ticket waiting, Then nothing starts and the matching hold word is printed | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-005 | REQ-005 | Given a cycle killed at `after-enqueue`, When a new process runs a cycle, Then the stub run count is 1 and the item left `working` | `npx vitest run tests/factory-feeder-restart.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-006 | REQ-006 | Given a cycle killed at `after-run`, When a new process runs a cycle, Then `F/jobs/<run id>.json` exists once and the stub run count is 1 | `npx vitest run tests/factory-feeder-restart.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-007 | REQ-007 | Given each row of the ending table and one refused tracker write, When the cycle ends and a second cycle runs, Then item state, tracker state and reason match the row and the refused write has landed | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-008 | REQ-008 | Given the tracker, the pull request list or the check read answers 500, When a cycle runs, Then no run starts and the word ends in `-unknown` | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-009 | REQ-009 | Given five base commits with no check run and no status, When a cycle runs, Then it exits 4 with `no-ci` | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-010 | REQ-010 | Given an open question, then a failing install command, When `prepareClone` runs, Then it refuses `clone-held` with the edits intact, then `setup-failed` with no request queued. A config key added since the baseline gives `git-config` and an untouched clone | `npx vitest run tests/factory-clone-prep.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `clone-prep-review.md` (four suites, 203 of 203) and in `lead-person-verbs.md` (`factory-clone-prep` 29 of 29). Not run at close. | Met | - | - |
| AC-011 | REQ-011 | Given an approved question and one changed byte in a parked file, When a cycle runs, Then the item is `failed` with `parked-changed` and no resume ran | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-012 | REQ-012 | Given a built start command with one locked part left out at a time, then a bot on a CLI without a locked start and one with each refused key, then one other unsafe host setting at a time, When `checkHost` runs, Then each gives its own word from `plan.md`, and the full locked command on a clean host gives none | `npx vitest run tests/factory-host-check.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-013 | REQ-013 | Given a full day file, then three open bot pull requests, When a cycle runs, Then it prints `day-cap` and starts nothing, then prints `pull-request-cap`, starts no ticket and still asks the fix and review rules | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. The pull request cap case uses a cap of 1 and not 3. The code compares with the number in the profile. | Met | - | - |
| AC-014 | REQ-014 | Given a failed ticket that a person put back in the trigger state, When a cycle runs, Then the item has attempt 2 and a new request id | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-015 | REQ-015 | Given a stub that fails, then a stub that reports a usage limit, When a cycle runs for each, Then the first leaves an empty inbox and a `failed` item, the second keeps item and request. A line `claim-recovered` ends like the first and `executor-unavailable` like the second. An outage over six hours leaves the item `working` and one live copy of the request | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-016 | REQ-016 | Given `SKILLED_BOT_RUN_ID` set or `AI_SESSION_CHILD=1`, When `approve`, `cycle`, `run` and `answer` run, Then each exits 4 with `inside-bot-run` and writes nothing | `npx vitest run tests/factory-verbs.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `verbs-review.md` (23 of 23) and in the later `lead-last-look-review.md` (`factory-verbs` 40 of 40). Not run at close. | Met | - | - |
| AC-017 | REQ-017 | Given a kill after the plan comment, and a plan with a planted secret, When the next cycle runs, Then one comment holds the full answer command, and the other says the plan was withheld | `npx vitest run tests/factory-feeder-restart.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-018 | REQ-018 | Given a parked question, When `answer <item> approve` runs, Then the stored answer has `by`, surface `terminal` and no `grantId` | `npx vitest run tests/factory-verbs.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `verbs-review.md` (23 of 23) and in the later `lead-last-look-review.md` (`factory-verbs` 40 of 40). Not run at close. | Met | - | - |
| AC-019 | REQ-019 | Given a changed definition, When `approve` runs without a terminal, then with a typed yes, Then the first writes nothing and exits 4, the second lists the changed files and records the approval | `npx vitest run tests/factory-verbs.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `verbs-review.md` (23 of 23) and in the later `lead-last-look-review.md` (`factory-verbs` 40 of 40). Not run at close. | Met | - | - |
| AC-020 | REQ-020 | Given a very long ticket with own comments and comments from strangers, When a run starts, Then the prompt has at most 12,000 characters of ticket text, holds neither kind of comment and `job/current.json` holds no ticket text. A second attempt after `blocked` holds the line `Last attempt` with word and reason | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-021 | REQ-021 | Given a question past its days and a second ticket, When two cycles run, Then the first item is `failed` with `question-expired` and the second ticket starts | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-022 | REQ-022 | Given a stub that sleeps, When `run` works and then gets Ctrl-C, Then the heartbeat time moved during the run and no stub process is left | `npx vitest run tests/factory-verbs.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `verbs-review.md` (23 of 23) and in the later `lead-last-look-review.md` (`factory-verbs` 40 of 40). Not run at close. | Met | - | - |
| AC-023 | REQ-023 | Given a heartbeat older than three intervals and one waiting item, When `status` runs, Then it prints the item and the hold and exits 1 with `heartbeat-stale` | `npx vitest run tests/factory-verbs.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `verbs-review.md` (23 of 23) and in the later `lead-last-look-review.md` (`factory-verbs` 40 of 40). Not run at close. | Met | - | - |
| AC-024 | REQ-024 | Given eleven full pages of triggered ClickUp tasks, When `listTriggered` runs twice, Then both calls return tickets | `npx vitest run tests/factory-tracker.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-025 | REQ-025 | Given two items in `review`, one merged and one closed, When a cycle runs, Then the first is `done` and the second `failed` with `pull-request-closed` | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-026 | REQ-026 | Given a failed run that left edits in the clone, once with a commit of its own, When `prepareClone` runs for the next item, Then the clone is clean, `refs/factory/kept/<item-id>-<attempt>` holds the edits, and a tree that cannot be built gives `work-not-kept` in the history | `npx vitest run tests/factory-clone-prep.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `clone-prep-review.md` (four suites, 203 of 203) and in `lead-person-verbs.md` (`factory-clone-prep` 29 of 29). Not run at close. | Met | - | - |
| AC-027 | REQ-027 | Given an `open` job that ended `published`, once with a kill before the ending, When the cycle ends, Then one `pr-<number>` item exists in state `review` with branch, head commit and `fixAttempts` 0 | `npx vitest run tests/factory-feeder-restart.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-028 | REQ-016 | Given a coding CLI among the parent processes, When `cycle` or `run` starts with a ticket waiting, Then it exits 4 with `inside-ai-session` and the ticket is not claimed | `npx vitest run tests/factory-verbs.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `verbs-review.md` (23 of 23) and in the later `lead-last-look-review.md` (`factory-verbs` 40 of 40). Not run at close. The case asserts the word. The exit 4 is by reading `FAILURES` in `factory.cjs`. | Met | - | - |
| AC-029 | REQ-028 | Given a runtime tree outside the clone, When a cycle runs the stub, Then the drain gets that tree as `skilledTree` and `stdout.log` lies under it and not in the clone | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-030 | REQ-029 | Given a changed file in an ignored folder, once with a `.skilled` link in the clone, When `prepareClone` runs, Then the changed file is gone, the file that setup builds is back, and the link and its target are unchanged | `npx vitest run tests/factory-clone-prep.vitest.ts` in `runtime/` exits 0 with this case passed. Passed in `clone-prep-review.md` (four suites, 203 of 203) and in `lead-person-verbs.md` (`factory-clone-prep` 29 of 29). Not run at close. | Met | - | - |
| AC-031 | REQ-030 | Given the token file of a dead process before a first run and before a resume, then a file that cannot be removed, When a cycle runs, Then the first two are gone before the stub starts and the third gives `push-token-left`, exit 4 and no run | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with this case passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-032 | REQ-031 | Given a read-only Claude stub bot, When a cycle runs it, and once its built command lacks `--add-dir`, Then the first gets `--add-dir` with `F/job` in its arguments and the second gives `launch-unlocked` and no run | `npx vitest run tests/factory-feeder.vitest.ts tests/factory-host-check.vitest.ts` in `runtime/` exits 0 with these cases passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-033 | REQ-032 | Given the row `lock-config` that phase 003 recorded and a clone whose `.codex/config.toml` names a server, When `checkHost` runs, Then it refuses nothing after `not-reached`, and after `reached` or `no-verdict` it gives `connector-configured` with file and server | `npx vitest run tests/factory-host-check.vitest.ts` in `runtime/` exits 0 with the case for the recorded row passed, and the README names the row. Waits for the operator: the row `lock-config` needs the paid run of phase 003. The refusal that holds until then is built and its cases passed at close. The README names the row as not measured. | Unmet | - | - |
| AC-034 | REQ-033 | Given a factory with its state root, clone and runtime tree, When `ui` runs, Then the app's command gets those three paths, no bot starts and nothing under `F` changes. With one of the three absent, Then it exits 4 with that target's word and path and the app does not start. A `stateRoot` in the clone's `bots/config.json` or a hub job on the clone ends it as `clone-state-root-set` or `clone-job-installed` | `npx vitest run tests/factory-verbs.vitest.ts` in `runtime/` exits 0 with these cases passed. Passed in `verbs-review.md` (23 of 23) and in the later `lead-last-look-review.md` (`factory-verbs` 40 of 40). Not run at close. | Met | - | - |
| AC-035 | REQ-034 | Given a bot that is switched off or paused, When a cycle finds work for it and for another bot, Then the other bot starts. With no other work, Then the cycle exits 1 with `bot-disabled` or `bot-paused` and claims nothing, and an answered question of that bot stays `waiting` | `npx vitest run tests/factory-feeder.vitest.ts` in `runtime/` exits 0 with these cases passed. Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. | Met | - | - |
| AC-036 | REQ-035 | Given a live run in `F/bots-state` that the feeder did not start, When a cycle runs or `prepareClone` is called, Then the word is `run-outside-feeder`, no bot starts and the clone is unchanged | `npx vitest run tests/factory-feeder.vitest.ts tests/factory-clone-prep.vitest.ts` in `runtime/` exits 0 with these cases passed. Feeder part: Passed at close: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` together, exit 0, 321 of 321. `prepareClone` part: Passed in `clone-prep-review.md` (four suites, 203 of 203) and in `lead-person-verbs.md` (`factory-clone-prep` 29 of 29). Not run at close. | Met | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

No. AC-033 is unmet and waits for the paid run of phase 003. No row carries a commit in `Verified-At`, because the runs were made on a working tree with uncommitted changes.
<!-- /ANCHOR:closure -->
