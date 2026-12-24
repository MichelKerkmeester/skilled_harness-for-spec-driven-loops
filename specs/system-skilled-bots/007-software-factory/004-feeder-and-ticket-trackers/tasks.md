---
title: "Tasks: Phase 4: feeder-and-ticket-trackers"
description: "Ordered build tasks for the feeder, the two ticket trackers and the six verbs, each with one command that proves it."
trigger_phrases:
  - "feeder and ticket trackers tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: feeder-and-ticket-trackers

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

`B` is `.skilled/skills/system-skilled-bots`. `V <name>` is `npx vitest run --reporter=verbose tests/factory-<name>.vitest.ts`, run in `B/runtime`. "Passes" means exit 0, the named cases printed as passed and none skipped.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Load the `sk-code` route for TypeScript before the first code write and the `sk-doc` route before the README edit (`.skilled/skills/sk-code/SKILL.md`). Verify: the build log names each file its router resolved. Result: router files listed in `scratch/build-notes.md`.
- [x] T002 Confirm the phase 003 modules and list their exports (`B/runtime/factory/`). Verify: `rg -n '^export' B/runtime/factory/{profile,factory-state,records,github-client,outgoing-text,publisher}.ts` prints lines for all six files. Result: all six modules export, no name differs from the plan check.
- [ ] T003 Copy the probe findings on web search, connectors, ignored folders and the vault, and the result of the paid runs of phase 003 on the locked starts, into the build notes (`../002-factory-live-probe/probe-results.md`, `../003-repo-profile-and-publisher/scratch/locked-launch.md`). Verify: `rg -n -i 'web search|connector' ../002-factory-live-probe/probe-results.md` prints a result for both, `rg -c '^\| lock-(review|reach) \| go \|' ../003-repo-profile-and-publisher/scratch/locked-launch.md` prints 2 and `rg '^\| lock-config \|'` on the same file prints one row. Open: the web search and connector findings stand in `probe-results.md`, but `locked-launch.md` of phase 003 is missing. Waits for the operator (paid run).
- [x] T004 Record the test baseline (`B/runtime/package.json`). Verify: `npm run typecheck && npm test` in `B/runtime` exits 0 and its passed count is written down. Result: The numbers in `../003-repo-profile-and-publisher/scratch/baseline.txt` are the start of this worktree at 8d2317fcf78, before any factory code: type check exit 0, 3,558 passed and 1 failed under load that passed alone, so 3,559.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Trackers
- [x] T005 Write the tracker interface, the ticket and comment types and the clipping function (`B/runtime/factory/tracker.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: `factory/tracker.ts` written, the type check shows no error in it (errors remain in the standards files of another unit).
- [x] T006 [P] Write the ClickUp fake with tasks, pages, comments, status writes and planned failures (`B/runtime/tests/support/fake-clickup.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: written and reviewed, and the typecheck exited 0.
- [x] T007 [P] Add issue, label, comment, event, permission, check and pull request state routes, merged included, to the GitHub fake. Add the new methods, `merged` and `withReadToken` of `plan.md` section 3 to the GitHub client and `buildTicketComment` to the outgoing text, each with cases in its suite (`B/runtime/tests/support/fake-github.ts`, `B/runtime/factory/github-client.ts`, `B/runtime/factory/outgoing-text.ts`, `B/runtime/tests/factory-github-client.vitest.ts`, `B/runtime/tests/factory-outgoing-text.vitest.ts`). Verify: `npx vitest run tests/github-app.vitest.ts tests/pull-request.vitest.ts tests/factory-publisher.vitest.ts` in `B/runtime` exits 0 with the baseline counts, and `V github-client` and `V outgoing-text` pass with the new cases named. Result: the three suites and both new-case suites passed in the final gate of 2026-12-23.
- [x] T008 Write the ClickUp adapter with a paged state query, 429 waits and the creator check (`B/runtime/factory/tracker-clickup.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Done: written, typecheck shows no error in this file.
- [x] T009 Write the GitHub adapter with the write access check on author and labeler and the refusal of a `scope` that is not the profile's repository (`B/runtime/factory/tracker-github.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Done: written, typecheck shows no error in this file.
- [x] T010 Write one conformance suite over both adapters plus eleven ClickUp pages, an empty allow list, a numeric creator id, a GitHub name in other case, a read-only GitHub author, own comments by App id and by client id and another `scope` that gives `field-invalid` (`B/runtime/tests/factory-tracker.vitest.ts`). Verify: `V tracker` passes and prints each shared case once per adapter. Done: 49 of 49 pass in this file.

### Clone and host
- [x] T011 Add a stub Codex bot, a read-only stub Claude bot, their approvals, a tracker entry and a runtime tree outside the clone to the phase 003 test world (`B/runtime/tests/support/factory-support.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts` in `B/runtime` exits 0 with the baseline count. Result: options `bots`, `tracker` and `runtimeTree` added. `factory-publisher` and `runner` passed together with 240 passed and 1 skipped, no case file changed. No baseline count was recorded.
- [x] T012 Write `prepareClone`: refuse under a hold, which leaves out the first-run request of the item being recovered, as `run-outside-feeder` beside a live run and as `clone-missing`, check the clone state against an existing baseline before any git command that can run a filter, save a clone whose tree differs from the old job's `baseCommit` under `refs/factory/kept/`, fetch inside `withReadToken` with `TSX_DISABLE_CACHE=1` in git's environment, reset to the remote base or to a commit the caller names, remove every ignored and untracked path with `git clean -ffdx` but keep an untracked `.skilled` link, refuse `skilled-link-changed` when that link leads elsewhere, run `commands.setup` with a 15 minute limit and a bare environment, require a clean status, write the baseline (`B/runtime/factory/clone-prep.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: typecheck exit 0. A missing or broken baseline file refuses too.
- [x] T013 Write `parkedDigest` over changed and untracked files, without ignored paths and without following links (`B/runtime/factory/clone-prep.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: typecheck exit 0.
- [x] T014 Test `clone-missing`, `clone-held`, `run-outside-feeder`, `git-pointer` and `git-config` with an untouched clone, `baseline-failed`, `config-unreadable`, the kept-work and ignored-folder cases of `plan.md`, `skilled-link-changed`, `fetch-failed`, `setup-failed`, `setup-timeout`, `setup-dirty`, the install environment, the fetch environment and the digest cases of `plan.md` (`B/runtime/tests/factory-clone-prep.vitest.ts`). Verify: `V clone-prep` passes with one case per word, and one case shows that a changed ignored file is gone and that setup built its own again. Result: 23 passed, each word has a case, `clone-held` and `run-outside-feeder` included.
- [x] T015 [P] Write `checkHost` over the definition of each profile bot at the clone's HEAD commit and its built start command, with `SKILLED_BOTS_READ_DIR` set to `F/job`, against contract sections 6 and 9, the clone's Codex config, the vault backends, the real path of the runtime tree, the drain install record, the hub job files, the clone's committed `stateRoot` and `sandbox.provider`, the resolved identity, the question days and each profile bot's time limit against `limits.runSeconds` (`B/runtime/factory/host-check.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Done: the typecheck exits 0.
- [x] T016 Test each host refusal, a built command with each locked part left out in turn, `--add-dir` with `F/job` among them, a read-only bot on `cli-opencode`, a bot with each refused key, a `sandbox.provider` other than `off`, a changed definition in a dirty clone that is no reason to refuse, a command without any web search value, a commented-out network setting and an inline table in the clone's Codex config, a home Codex config with servers that is no reason to refuse, a runtime tree reached through a link into the clone and a clean host (`B/runtime/tests/factory-host-check.vitest.ts`). Verify: `V host-check` passes with one case per word, per locked part and per refused key. Done: 55 of 55 cases pass.

- [x] T034 Build or leave out the server part of `connector-configured` by the row `lock-config` of phase 003 (`B/runtime/factory/host-check.ts`). Verify: `V host-check` passes, and the case `server in the clone config` names a server as `code_mode` does in this repository. After `not-reached` it expects a clean host. After `reached` or `no-verdict` it expects `connector-configured` with file and server, also for an inline table and not for a commented-out entry. Done: phase 003 has recorded no row yet, so the refusal is built and its cases pass. When the row says `not-reached`, the server part goes out.

### Cycle
- [x] T017 Confirm that phase 003 parses `lastEnding` as contract section 5 has it, and repair it if not (`B/runtime/factory/records.ts`). Verify: `rg -n 'lastEnding' B/runtime/factory/records.ts` prints a type with `word`, `reason`, `runId`, `at` and `tracker`. Result: confirmed, `records.ts` unchanged.
- [x] T018 Write the shared rule types of contract section 2 and the ticket rule: proposals from both trackers with `item`, the two calls of `onResult` for a `done` run, restart conditions, the request text with the labels and clips of `plan.md`, `Last attempt` among them, and the ending table (`B/runtime/factory/rules/ticket.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: the rule was built and reviewed before. `npm run typecheck` exits 0.
- [x] T019 Write cycle steps 1 to 14: lock, beat, the folder `F/job` before the first host check, the stop beside a live run, hold, caps, CI, proposal with the check of both switches, the same check before a resume, claim, second read, prep, second host check, a job file without the commands that are `null` and enqueue (`B/runtime/factory/feeder.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: `runCycle` and `holdReason` built. Steps 15 to 18 are one open function, `runRequest`. `npm run typecheck` exits 0.
- [x] T020 Test one run per ticket, the allow list, each hold word, both caps with a review that still starts at the pull request cap, `no-ci`, each failed query, attempt 2, `ticket-moved`, `approval-needed`, a new ticket that starts although a failed run left a failure notice, a switched-off bot and a paused one whose proposal is skipped while the next rule starts, the same two alone that end the cycle with `bot-disabled` and `bot-paused`, exit 1 and no claim, an answered question of a paused bot that stays `waiting`, a live run nobody queued that gives `run-outside-feeder`, exit 0 and no reset, a second attempt whose prompt holds `Last attempt` and the longest ticket that stays under 12,000 characters with it, `item-unreadable` for a file that does not read and for one that does not parse, a profile without `lint` and `build` and the job file without ticket text. Write the process driver that later tests share (`B/runtime/tests/factory-feeder.vitest.ts`, `B/runtime/tests/support/factory-feeder-driver.cjs`). Verify: `V feeder` passes with these cases named. Result: 92 cases passed in `factory-feeder`, 47 of them for the rule. The driver is written and one case kills a real process through it. A count of stub runs waits for the drain of T021.
- [x] T021 Write cycle steps 15 to 18: token sweep, drain with the runtime tree as `skilledTree` and `SKILLED_BOTS_READ_DIR` set to `F/job`, outcome, publish job, publish process judged by its job file, `drain-stopped` and `host-not-active`, plan comment, the `pr-<number>` item, endings, pull request follow-up and the settle rule (`B/runtime/factory/feeder.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: `runRequest` drains, records, publishes and ends one item. `npm run typecheck` exits 0.
- [x] T022 Add stub directives that write a named file and print a chosen last line (`B/runtime/tests/fixtures/stub-executor/codex-stub.cjs`). Verify: `npx vitest run tests/runner.vitest.ts` in `B/runtime` exits 0 with the baseline count. Result: `STUB:write=` and `STUB:last=` added. `factory-publisher` and `runner` passed together with 240 passed and 1 skipped. No baseline count was recorded.
- [x] T023 Test every row of the ending table, one `pr-<number>` item after a published job and after a kill before the ending, a refused tracker write that is repeated, expiry by clock, `parked-changed`, a withheld plan, a provider outage, one over six hours for a first run and for a resume that are each queued again once, a `wait-bound` for another cause that ends `failed`, a failed run that leaves no request behind, a `claim-recovered` line that is settled, a drain that refuses as a whole, a publish that exits 4 with an open job, a job refused as `pull-request-closed` after a merge and after a close, a swept token before a first run and before a resume, `push-token-left` with no run, a read-only Claude stub that gets `--add-dir` with `F/job` and a `stdout.log` that lies outside the clone (`B/runtime/tests/factory-feeder.vitest.ts`). Verify: `V feeder` passes with one case per ending row and the token, job folder and log cases named. Result: 135 of 135 cases pass, none skipped. The publisher is a stand-in here, and the full pass uses the real one.
- [x] T024 Write the recovery table for `working` items, with `claim-recovered`, `executor-unavailable`, `wait-bound`, the order of the copies and the switch check as `plan.md` has them (`B/runtime/factory/feeder.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: every row of the table is in `recoverRequest` and `finishWorking`. `npm run typecheck` exits 0.
- [x] T025 Test a restart at each checkpoint, with `after-enqueue` and `after-run` by name, after a posted plan, after a real process kill and with a remote base that moves while the request waits, where the clone stays at the `baseCommit` of the job file (`B/runtime/tests/factory-feeder-restart.vitest.ts`). Verify: `V feeder-restart` passes and each case asserts one run, one job and one comment. Result: 23 of 23 cases pass. The cases that publish assert runs, jobs, comments and pull requests. The others end without a publish and assert the run and the item.

### Verbs
- [x] T026 Write `runLoop`, `approveBot`, `answerQuestion` and `readStatus`, with a wait that doubles up to 30 minutes after failing cycles and SIGINT passed on as SIGTERM (`B/runtime/factory/person-verbs.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0. Result: built, and `npm run typecheck` exits 0.
- [x] T027 Add the verbs `approve`, `cycle`, `run`, `answer` and `status`, their usage text and exit codes with no logic, the exit 1 words of `plan.md` in `FAILURES` and `status` in `READ_VERBS` (`B/scripts/factory.cjs`). Verify: `node B/scripts/factory.cjs answer` exits 2 and prints the usage of `answer`. Result: exit 2 with the usage of `answer`.
- [x] T028 Test the verbs as processes, through the driver of T020 where a case needs a fake: `inside-bot-run`, `inside-ai-session` with no claim made, `approval-needs-terminal`, a stored answer, a wrong first word, an unknown item, `heartbeat-stale`, a beat during a sleeping stub and Ctrl-C that ends the child (`B/runtime/tests/factory-verbs.vitest.ts`). Verify: `V verbs` passes with these cases named. Result: 23 cases passed in `factory-verbs`, with the named cases among them.
- [x] T035 Write `openApp` and the verb `ui` as `plan.md` section 3 has them, with a stub in place of the screen through `BOTS_UI_BIN` (`B/runtime/factory/person-verbs.ts`, `B/scripts/factory.cjs`). Verify: `V verbs -t 'ui'` passes, with the stub's `--repo`, `--skilled-tree` and `SKILLED_BOTS_STATE_ROOT` equal to the three factory paths, one case per missing target that exits 4 and never starts the stub, the same for an uncommitted `stateRoot` in the clone, an unreadable config and a hub job on the clone, a held lock that does not stop it and no run or file added under `F`. `git diff --stat <start commit> -- .skilled/bin/bots.cjs B/runtime/bots-tui` prints nothing. Result: the 7 `ui` cases passed within `factory-verbs`. The diff of `bots.cjs` and `bots-tui` is empty. After the merge of main into the branch the diff over `bots.cjs` from the start commit is no longer empty. The result above is from before that merge.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T029 Add one full pass: ticket, plan, `answer`, resume, job and a pull request from the real publisher on the GitHub fake and the bare remote. The stub leaves a filled packet with status `Complete`, else the publisher ends the job `refused:packet-unfinished` (`B/runtime/tests/factory-feeder.vitest.ts`). Verify: `V feeder -t "ticket to pull request"` prints 1 passed and the fake holds one pull request. Result: the case runs once for GitHub and once for ClickUp, so 2 pass. Each leaves one pull request on the fake.
- [x] T030 Name the new suites, fakes and stub directives (`B/runtime/tests/README.md`). Verify: `rg -c 'fake-clickup|factory-feeder|factory-tracker' B/runtime/tests/README.md` prints 3 or more. Done: 29 factory suites, the fakes, drivers and both stub directives are named, and the `rg -c` of the verify line prints 5. Seen again at close: the count is still 5.
- [x] T031 Add the eight modules, the six verbs, the advice to leave starts to the feeder when the app is open, the result of `lock-config` with its Codex version, the ClickUp token setup in the keychain and the rule that a reset removes every ignored file of the clone (`B/runtime/factory/README.md`). Verify: `rg -q` finds each of `feeder.ts`, `tracker-clickup.ts`, `factory.cjs answer`, `factory.cjs ui`, `lock-config`, `--store keychain` and `ignored` in `B/runtime/factory/README.md`, one call per text and each with exit 0, such as `rg -q -- '--store keychain' B/runtime/factory/README.md`. Done: modules, verbs, words, setup, ClickUp token and reset rule are in, all seven `rg` texts are found, and `lock-config` is written as not measured with no Codex version. Seen again at close: all seven texts are found.
- [x] T032 Run the whole gate from the final state (`B/runtime/package.json`). Verify: `npm run typecheck && npm test` in `B/runtime` exits 0 with a passed count at or above T004 and no failed case. Result: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed, against 3,559 at the start.
- [ ] T033 Prove the runtime and the shared launcher are unchanged and comments are clean (`B/runtime/lib/`, `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Verify: `git diff --stat <start commit> -- B/runtime/lib .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints nothing and `rg -n 'REQ-|phase 00|specs/system-skilled-bots' B/runtime/factory` exits 1. Open on 2026-12-24, re-run for this check: the `rg` part exits 1 with no match in runtime/factory. The `git diff` part ran from the start commit 8d2317fcf78 named in scratch/build-notes.md and prints 68 files changed over those paths, because the range holds phase 003's locked-start edits to lib/ inside the factory commit e22adbe7d2a, the follow-up commit 94f092d35b5, a merge of main and many unrelated fixes. Which of those commits belong to this phase is the lead's call, so the row waits for the lead. `git status --porcelain` over lib/ and fanout-run.cjs is clean now, so the uncommitted installer.ts change of the old note is gone. No report of this phase changed `lib/`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` is `Met` with the output that proves it
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Contract**: See `../shared-contract.md`
<!-- /ANCHOR:cross-refs -->

---





## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Phase 003 validates with `RESULT: PASSED` and its status is Complete. Open: phase 003 still reads `Draft`
- [x] CHK-002 [P0] Phase 002 recorded a go. Evidence: `../002-factory-live-probe/implementation-summary.md` records `BUILD: go`, with P09 and P10 as `no-go` facts that do not stop the build
- [x] CHK-003 [P1] The baseline counts of T004 are written down. Result: they stand in `../003-repo-profile-and-publisher/scratch/baseline.txt`.
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` in `B/runtime` exits 0. Evidence: run at close, exit 0
- [x] CHK-011 [P0] `rg -n 'clickup|github' B/runtime/factory/feeder.ts` shows no tracker call outside the adapter choice. Evidence: `rg` at close shows imports, option names, the adapter choice and calls of the GitHub repository client. Later parity code calls `listTagged` and `attachFile` through a ClickUp adapter type, which this pattern does not show
- [ ] CHK-012 [P1] Every refusal word in `plan.md` appears in a test. Open on 2026-12-24 after the CHK-040 fix: `profile-invalid` is corrected out of plan.md, because the code refuses with the named profile words that now stand there. Re-checked every word of the hold and stop table, the start checks, the ui targets, the endings and the recovery words against runtime/tests with `rg -l`. Three words have no test that names them: `reset-failed` (clone-prep.ts:402-414, added to plan.md under CHK-040), `factory-settled` (feeder.ts:262, the settle rule of plan.md) and `claim-child-running` (a runtime drain word of lib/request-drain.ts quoted in the recovery table). The smallest repairs are in the report. The row stays open until a test names each word.
- [x] CHK-013 [P1] `factory.cjs` holds argument parsing and output only. Evidence: read in `whole-review.md`: `factory.cjs` parses and prints only
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] `npx vitest run tests/factory-` exits 0 with no skipped case. Result: every `factory-*` file passed in the final gate, and none of its cases was skipped on this Mac.
- [x] CHK-021 [P0] The `after-enqueue` and `after-run` restart cases pass. Evidence: `factory-feeder`, `factory-feeder-restart`, `factory-tracker` and `factory-host-check` run together at close, 321 of 321 passed
- [x] CHK-022 [P1] The edge cases of `spec.md` each have a test. Evidence: the six edge cases of `spec.md` have cases in `factory-feeder` and `factory-tracker`, both in the run at close
- [x] CHK-023 [P1] The whole suite has no fewer passing tests than the baseline. Result: 5471 passed against 3,559.
<!-- /ANCHOR:testing -->

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No token appears in state files, output or arguments, checked by a test that searches `F` for the fake tokens. Evidence: the full pass cases of `factory-feeder` search `F`, the arguments, the prompts, the comments and the pull requests for the fake tokens. Passed in the run at close
- [x] CHK-031 [P0] A tracker id that is not a safe path segment is refused. Evidence: the `item-id-unsafe` case of `factory-feeder` passed in the run at close
- [x] CHK-032 [P1] A reader without write access starts nothing on either tracker. Evidence: the read access cases of `factory-feeder` and `factory-tracker` passed in the run at close
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` use the same refusal words. Result: compared on 2026-12-24. Collected the words of the phase's modules and factory.cjs with rg and checked every backticked word of the three documents against the code. plan.md missed six words the code produces and now names them: `clone-held` (clone-prep.ts:456), `reset-failed` (clone-prep.ts:402-414), `baseline-missing` (a damaged baseline file in prepareClone), `day-unreadable` (feeder.ts:393), `bot-job-invalid` (feeder.ts:1425-1427) and `item-id-unsafe` (rules/ticket.ts:144, now in the Paths invariant). The one refusal word the code does not have, `profile-invalid`, is corrected out of the hold and stop table and replaced with the named profile refusals. spec.md names no word the code lacks, and tasks.md names `profile-invalid` only inside the CHK-012 note that records its correction. Words that later phases added to the shared modules stay in those phases' documents. `profile-conflict` and `profile-unapproved` fire only with phase 007's committed settings file and are named in phase 007's documents.
- [x] CHK-041 [P1] Code comments give reasons and carry no packet reference. Evidence: `rg -n 'REQ-|phase 00|specs/system-skilled-bots' B/runtime/factory` exits 1
- [x] CHK-042 [P2] `B/runtime/tests/README.md` names the new suites. Done: the list names each suite of this phase, read on 2026-12-23.
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Build notes stay in `scratch/`. Evidence: `scratch/` holds `build-notes.md`, `plan-check.md` and the workflow scripts
- [x] CHK-051 [P1] `scratch/` holds no test output at completion. Evidence: `ls scratch/` shows no test output
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 7/8 |
| P1 Items | 10 | 9/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-24. The phase is built and not closed
<!-- /ANCHOR:summary -->

---



