---
title: "Tasks: Phase 4: feeder-and-ticket-trackers"
description: "Ordered build tasks for the feeder, the two ticket trackers and the five verbs, each with one command that proves it."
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

- [ ] T001 Load the `sk-code` route for TypeScript before the first code write and the `sk-doc` route before the README edit (`.skilled/skills/sk-code/SKILL.md`). Verify: the build log names each file its router resolved.
- [ ] T002 Confirm the phase 003 modules and list their exports (`B/runtime/factory/`). Verify: `rg -n '^export' B/runtime/factory/{profile,factory-state,records,github-client,outgoing-text,publisher}.ts` prints lines for all six files.
- [ ] T003 Copy the probe answers on web search, connector servers and the vault into the build notes (`../002-factory-live-probe/implementation-summary.md`). Verify: `rg -n -i 'web search|connector' ../002-factory-live-probe/implementation-summary.md` prints a result for both.
- [ ] T004 Record the test baseline (`B/runtime/package.json`). Verify: `npm run typecheck && npm test` in `B/runtime` exits 0 and its passed count is written down.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Trackers
- [ ] T005 Write the tracker interface, the ticket and comment types and the clipping function (`B/runtime/factory/tracker.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T006 [P] Write the ClickUp fake with tasks, pages, comments, status writes and planned failures (`B/runtime/tests/support/fake-clickup.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T007 [P] Add issue, label, comment, event, permission, check and pull request state routes to the GitHub fake (`B/runtime/tests/support/fake-github.ts`). Verify: `npx vitest run tests/github-app.vitest.ts tests/pull-request.vitest.ts` in `B/runtime` exits 0 with the baseline counts.
- [ ] T008 Write the ClickUp adapter with a paged state query, 429 waits and the creator check (`B/runtime/factory/tracker-clickup.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T009 Write the GitHub adapter with the write access check on author and labeler (`B/runtime/factory/tracker-github.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T010 Write one conformance suite over both adapters plus eleven ClickUp pages, an empty allow list, a read-only GitHub author and own comments (`B/runtime/tests/factory-tracker.vitest.ts`). Verify: `V tracker` passes and prints each shared case once per adapter.

### Clone and host
- [ ] T011 Add a stub bot, its approval and a tracker entry to the phase 003 test world (`B/runtime/tests/support/factory-support.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts` in `B/runtime` exits 0 with the baseline count.
- [ ] T012 Write `prepareClone`: refuse under a hold, which leaves out the first-run request of the item being recovered, and as `clone-missing`, save a dirty clone under `refs/factory/kept/`, fetch with the `read` token, reset to the remote base or to a commit the caller names, `git clean -ffd`, run `commands.setup` with a 15 minute limit and a bare environment, require a clean status, write the baseline (`B/runtime/factory/clone-prep.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T013 Write `parkedDigest` over changed and untracked files without following links (`B/runtime/factory/clone-prep.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T014 Test `clone-missing`, `clone-held`, the kept-work cases of `plan.md`, `fetch-failed`, `setup-failed`, `setup-timeout`, `setup-dirty`, the install environment and the digest cases of `plan.md` (`B/runtime/tests/factory-clone-prep.vitest.ts`). Verify: `V clone-prep` passes with one case per word.
- [ ] T015 [P] Write `checkHost` over the home, `CODEX_HOME` and clone Codex configs, `.mcp.json`, `.utcp_config.json`, the drain install record, the hub job files, the clone's committed `stateRoot`, the resolved identity, the question days and each profile bot's time limit against `limits.runSeconds` (`B/runtime/factory/host-check.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T016 Test each host refusal, a commented-out setting, an inline table and a clean host (`B/runtime/tests/factory-host-check.vitest.ts`). Verify: `V host-check` passes with one case per word.

### Cycle
- [ ] T017 Confirm that phase 003 parses `lastEnding` as contract section 5 has it, and repair it if not (`B/runtime/factory/records.ts`). Verify: `rg -n 'lastEnding' B/runtime/factory/records.ts` prints a type with `word`, `reason`, `runId`, `at` and `tracker`.
- [ ] T018 Write the shared rule types of contract section 2 and the ticket rule: proposals from both trackers, restart conditions, prompt text and the ending table (`B/runtime/factory/rules/ticket.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T019 Write cycle steps 1 to 14: lock, beat, hold, caps, CI, proposal, claim, second read, prep and enqueue (`B/runtime/factory/feeder.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T020 Test one run per ticket, the allow list, each hold word, both caps with a review that still starts at the pull request cap, `no-ci`, each failed query, attempt 2, `ticket-moved`, `approval-needed`, a new ticket that starts although a failed run left a failure notice, a switched-off bot that stops with `bot-disabled` and no claim, and the job file without ticket text (`B/runtime/tests/factory-feeder.vitest.ts`). Verify: `V feeder` passes with these cases named.
- [ ] T021 Write cycle steps 15 to 18: drain, outcome, publish job, publish process, plan comment, the `pr-<number>` item, endings, pull request follow-up and the settle rule (`B/runtime/factory/feeder.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T022 Add stub directives that write a named file and print a chosen last line (`B/runtime/tests/fixtures/stub-executor/codex-stub.cjs`). Verify: `npx vitest run tests/runner.vitest.ts` in `B/runtime` exits 0 with the baseline count.
- [ ] T023 Test every row of the ending table, one `pr-<number>` item after a published job and after a kill before the ending, a refused tracker write that is repeated, expiry by clock, `parked-changed`, a withheld plan, a provider outage and a failed run that leaves no request behind (`B/runtime/tests/factory-feeder.vitest.ts`). Verify: `V feeder` passes with one case per ending row.
- [ ] T024 Write the recovery table for `working` items (`B/runtime/factory/feeder.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T025 Test a restart at each checkpoint, with `after-enqueue` and `after-run` by name, after a posted plan, after a real process kill and with a remote base that moves while the request waits, where the clone stays at the `baseCommit` of the job file (`B/runtime/tests/factory-feeder-restart.vitest.ts`). Verify: `V feeder-restart` passes and each case asserts one run, one job and one comment.

### Verbs
- [ ] T026 Write `runLoop`, `approveBot`, `answerQuestion` and `readStatus`, with a wait that doubles up to 30 minutes after failing cycles and SIGINT passed on as SIGTERM (`B/runtime/factory/feeder.ts`). Verify: `npm run typecheck` in `B/runtime` exits 0.
- [ ] T027 Add the five verbs, their usage text and exit codes with no logic (`B/scripts/factory.cjs`). Verify: `node B/scripts/factory.cjs answer` exits 2 and prints the usage of `answer`.
- [ ] T028 Test the verbs as processes: `inside-bot-run`, `inside-ai-session` with no claim made, `approval-needs-terminal`, a stored answer, a wrong first word, an unknown item, `heartbeat-stale`, a beat during a sleeping stub and Ctrl-C that ends the child (`B/runtime/tests/factory-verbs.vitest.ts`). Verify: `V verbs` passes with these cases named.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T029 Add one full pass: ticket, plan, `answer`, resume, job and a pull request from the real publisher on the GitHub fake and the bare remote (`B/runtime/tests/factory-feeder.vitest.ts`). Verify: `V feeder -t "ticket to pull request"` prints 1 passed and the fake holds one pull request.
- [ ] T030 Name the new suites, fakes and stub directives (`B/runtime/tests/README.md`). Verify: `rg -c 'fake-clickup|factory-feeder|factory-tracker' B/runtime/tests/README.md` prints 3 or more.
- [ ] T031 Add the seven modules, the five verbs and the ClickUp token setup (`B/runtime/factory/README.md`). Verify: `rg -c 'feeder.ts|tracker-clickup.ts|bots secret set' B/runtime/factory/README.md` prints 3 or more.
- [ ] T032 Run the whole gate from the final state (`B/runtime/package.json`). Verify: `npm run typecheck && npm test` in `B/runtime` exits 0 with a passed count at or above T004 and no failed case.
- [ ] T033 Prove the runtime is unchanged and comments are clean (`B/runtime/lib/`). Verify: `git diff --stat <start commit> -- B/runtime/lib` prints nothing and `rg -n 'REQ-|phase 00|specs/system-skilled-bots' B/runtime/factory` exits 1.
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

- [ ] CHK-001 [P0] Phase 003 validates with `RESULT: PASSED` and its status is Complete
- [ ] CHK-002 [P0] Phase 002 recorded a go
- [ ] CHK-003 [P1] The baseline counts of T004 are written down
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` in `B/runtime` exits 0
- [ ] CHK-011 [P0] `rg -n 'clickup|github' B/runtime/factory/feeder.ts` shows no tracker call outside the adapter choice
- [ ] CHK-012 [P1] Every refusal word in `plan.md` appears in a test
- [ ] CHK-013 [P1] `factory.cjs` holds argument parsing and output only
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] `npx vitest run tests/factory-` exits 0 with no skipped case
- [ ] CHK-021 [P0] The `after-enqueue` and `after-run` restart cases pass
- [ ] CHK-022 [P1] The edge cases of `spec.md` each have a test
- [ ] CHK-023 [P1] The whole suite has no fewer passing tests than the baseline
<!-- /ANCHOR:testing -->

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No token appears in state files, output or arguments, checked by a test that searches `F` for the fake tokens
- [ ] CHK-031 [P0] A tracker id that is not a safe path segment is refused
- [ ] CHK-032 [P1] A reader without write access starts nothing on either tracker
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` use the same refusal words
- [ ] CHK-041 [P1] Code comments give reasons and carry no packet reference
- [ ] CHK-042 [P2] `B/runtime/tests/README.md` names the new suites
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Build notes stay in `scratch/`
- [ ] CHK-051 [P1] `scratch/` holds no test output at completion
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not verified yet, the phase is not built
<!-- /ANCHOR:summary -->

---



