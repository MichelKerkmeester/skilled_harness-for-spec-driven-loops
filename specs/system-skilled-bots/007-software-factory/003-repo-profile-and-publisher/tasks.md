---
title: "Tasks: Phase 3: repo-profile-and-publisher"
description: "Ordered tasks for the profile reader and the publisher, each with one file and one check, from the entry gate to one live publish."
trigger_phrases:
  - "repo profile and publisher tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: repo-profile-and-publisher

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

`RT` is `.skilled/skills/system-skilled-bots/runtime`. `S` is `.skilled/skills/system-skilled-bots/scripts`. `P` is `specs/system-skilled-bots/007-software-factory`. A `vitest` command runs in `RT` as `npx vitest run <file>`, and "passes" means that it prints `Test Files  1 passed (1)` and exits 0. The tests in a suite are written with the code they prove, in the same task.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Read phase 002's answer on whether a sandboxed child can read the vault, and stop for the operator's choice of key location if it can (`P/002-factory-live-probe/implementation-summary.md`). Verify: `rg -in 'vault' P/002-factory-live-probe/implementation-summary.md` prints the measured answer, and the choice when the answer is yes.
- [ ] T002 Load `sk-code` for the code and `sk-doc` for the READMEs, and write down the suite's numbers before the first edit (`P/003-repo-profile-and-publisher/scratch/baseline.txt`). Verify: `cd RT && npm run typecheck && npm test` exits 0, and `rg 'Tests ' P/003-repo-profile-and-publisher/scratch/baseline.txt` prints the count.
- [ ] T003 Add `factory/**/*.ts` to `include` (`RT/tsconfig.json`). Verify: `rg -c 'factory/\*\*' RT/tsconfig.json` prints 1.
- [ ] T004 [P] Export `parsePrivateKey` and change nothing else (`RT/lib/github-app.ts`). Verify: `git diff --numstat RT/lib/github-app.ts` prints `1	1`, and `npx vitest run tests/github-app.vitest.ts` passes.
- [ ] T005 [P] Extend the fake with comment create and list, one pull request by number with its head, closed pull requests, a refused permission and one failing answer, all off by default (`RT/tests/support/fake-github.ts`). Verify: `npx vitest run tests/pull-request.vitest.ts tests/github-app.vitest.ts` prints `71 passed`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### State, records and profile
- [ ] T006 Build the paths under `F`, atomic writes and the repository lock with join by a child, takeover of a dead holder and refusal `locked` (`RT/factory/factory-state.ts`). Verify: `npx vitest run tests/factory-state.vitest.ts` passes, with one test each for two starts at once, a child of the holder, a dead holder with a living child and a reused pid.
- [ ] T007 [P] Build the types and parsers of the work item, bot job, publish job and result line, and the plan digest over the packet's `spec.md` and `plan.md` (`RT/factory/records.ts`). Verify: `npx vitest run tests/factory-records.vitest.ts` passes, with a missing result line read as `failed`, an unsafe id refused and an `update` job without `expectedHead` refused as `job-invalid`.
- [ ] T008 Build the profile parser with the contract's fields and defaults, `unknown-key`, `field-missing` and `field-invalid` by dotted name (`RT/factory/profile.ts`). Verify: `npx vitest run tests/factory-profile.vitest.ts -t 'fields'` passes, with one wrong value for every field.
- [ ] T009 Add the way from `--repo` to `F/profile.json` and its refusals (`RT/factory/profile.ts`). Verify: `npx vitest run tests/factory-profile.vitest.ts` passes, with a hostile `bots/config.json`, a set `SKILLED_BOTS_STATE_ROOT` and a set `GITHUB_REPOSITORY` that change nothing.
- [ ] T010 Build the program with `check`, `--repo`, `--json`, usage errors and the refusal `inside-bot-run` for every verb but `check` (`S/factory.cjs`). Verify: `node S/factory.cjs check --repo .` prints `profile-missing` with the full path and exits 4, and `node S/factory.cjs nope` exits 2.

### Text and GitHub
- [ ] T011 [P] Build the commit, pull request and comment text and the secret scan over each (`RT/factory/outgoing-text.ts`). Verify: `npx vitest run tests/factory-outgoing-text.vitest.ts` passes, with `validate-message.mjs` exit 0 for all three texts, a title that holds `[skip ci]` and `@name` cleaned, a changed plan named and a planted vault value refused as `secret`.
- [ ] T012 [P] Build the three token purposes with the exact-grant check, and the calls for pull requests and comments with a page limit and time limit (`RT/factory/github-client.ts`). Verify: `npx vitest run tests/factory-github-client.vitest.ts` passes, with a wider grant refused as `github-auth`, a 422 on the mint as `github-permission-missing`, a 500 as `github-unavailable` and a marker written by another account ignored.

### Tree, guard and commit
- [ ] T013 Build the test world: clone, bare remote, linked worktree, state folder, profile, vault key and job files (`RT/tests/support/factory-support.ts`). Verify: `cd RT && npm run typecheck` exits 0.
- [ ] T014 Build the clone baseline and the checks `git-head`, `git-pointer` and `git-config` for the clone and for a linked worktree (`RT/factory/commit-build.ts`). Verify: `npx vitest run tests/factory-commit-build.vitest.ts -t 'clone state'` passes, with a moved HEAD, a redirected `.git` file, a planted `core.sshCommand` and a planted `filter.x.clean`.
- [ ] T015 Build the change list, the temporary index, the tree, the commit and the private ref (`RT/factory/commit-build.ts`). Verify: `npx vitest run tests/factory-commit-build.vitest.ts -t 'tree'` passes, with an `assume-unchanged` file included, an ignored file and a runner's link left out, a filtered path as `git-filter`, a nested repository as `submodule`, no hook run and HEAD, index and branches unchanged.
- [ ] T016 Build the guard rules of `plan.md` section 3 in their order (`RT/factory/diff-guard.ts`). Verify: `npx vitest run tests/factory-diff-guard.vitest.ts` passes, with one planted diff for each of the nine words, one clean diff and the adversarial cases of `plan.md`.
- [ ] T017 Add the push of one commit id with the expected remote head (`RT/factory/commit-build.ts`). Verify: `npx vitest run tests/factory-commit-build.vitest.ts` passes, with a moved head left as it was and reported as `head-moved`, and push arguments that hold no `+` and no `--force`.

### Publisher
- [ ] T018 Build `publishJob` for the mode `open`: lock, intents, approval check, branch name, commit, push, pull request, item and result (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts -t 'open'` passes, with one commit and one pull request for a clean diff, `nothing-to-publish` for none, `refused:branch` for a branch outside the template and a closed pull request not opened again.
- [ ] T019 Add the approval cases for the stops `plan` and `protected-path` (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts -t 'approval'` passes, with `approve` by a person as the only one of the eight cases that publishes.
- [ ] T020 Add the mode `update` from a linked worktree (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts -t 'update'` passes, with the clone's HEAD and `git status` the same before and after, a moved head as `head-moved` and a pull request from another repository as `refused:pull-request-foreign`.
- [ ] T021 Add the mode `comment` with its marker (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts -t 'comment'` passes, with one comment after two starts, an empty text as `refused:job-invalid`, a missing item as `refused:item-missing`, a planted secret refused before any write and no remote ref changed.
- [ ] T022 Add the `publish <job-id>` verb with the exit codes of `plan.md` section 3 (`S/factory.cjs`). Verify: `AI_SESSION_CHILD=1 node S/factory.cjs publish x --repo .` prints `inside-bot-run` and exits 4, and a unit test holds one job result per exit code.
- [ ] T023 Build the driver that kills its own process at a named point, and the 25 rows of the kill table (`RT/tests/support/factory-publish-driver.cjs`). Verify: `npx vitest run tests/factory-publisher.vitest.ts -t 'kill'` prints `25 passed`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T024 Run the type check and the whole suite from the final state, and compare with the baseline (`P/003-repo-profile-and-publisher/scratch/baseline.txt`). Verify: `cd RT && npm run typecheck && npm test` exits 0, and the count of passed tests is the baseline plus the new ones.
- [ ] T025 Write the code folder README with module table, first-time setup, the commands that make the clone at `F/clone`, example profile, App permissions, the command that stores the key and the known limits of the guard (`RT/factory/README.md`). Verify: `npx vitest run tests/factory-profile.vitest.ts -t 'README example'` passes, reading the example out of the README.
- [ ] T026 [P] Add one row each for the folder, the suites and the program (`RT/README.md`, `RT/tests/README.md`, `S/README.md`). Verify: `rg -l 'factory' RT/README.md RT/tests/README.md S/README.md | wc -l` prints 3.
- [ ] T027 Operator: create the GitHub App with Contents write, Pull requests write, Issues write, Checks read, Commit statuses read and Actions read, no webhook, install it on the scratch repository only, and store the key where T001 decided (`RT/factory/README.md`). Verify: `SKILLED_BOTS_STATE_ROOT=<F>/bots-state node .skilled/bin/bots.cjs secret list` in the scratch clone prints the name in `identity.keySecret`.
- [ ] T028 Ask the operator for the push, then publish a hand-made diff in the scratch repository as an `open` job and a `comment` job, start each twice, and record commands, outputs and links (`P/003-repo-profile-and-publisher/scratch/live-publish.md`). Verify: `gh api 'repos/<scratch>/pulls?state=all&head=<owner>:<branch>' --jq length` prints 1, and `gh api repos/<scratch>/issues/<n>/comments --jq length` prints 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `scratch/live-publish.md` holds the pull request link and both outputs of the second starts
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Closure gate**: See `acceptance-criteria.md`
- **Shared names and records**: See `../shared-contract.md`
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

T001 and T027 wait for the operator. T001 blocks all code. T027 blocks only T028.
<!-- /ANCHOR:protocol -->

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The vault answer of phase 002 is written down (T001)
- [ ] CHK-002 [P0] The baseline count exists in `scratch/baseline.txt` (T002)
- [ ] CHK-003 [P1] `../shared-contract.md` was read again, and each change since this plan is worked in
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cd RT && npm run typecheck` exits 0
- [ ] CHK-011 [P0] `rg -n 'REQ-|phase 0|specs/system-skilled-bots' RT/factory S/factory.cjs` prints nothing outside the README. The default `specTrack` is a value and may stand in the code
- [ ] CHK-012 [P1] `rg -n 'factory/' RT/lib` prints no import
- [ ] CHK-013 [P1] The `sk-code` quality gate passes on the changed files
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of `acceptance-criteria.md` is met
- [ ] CHK-021 [P0] The live publish is recorded (T028)
- [ ] CHK-022 [P1] The edge cases of `spec.md` each have a test
- [ ] CHK-023 [P1] Every failure word of `plan.md` section 3 has a test that leaves `result` null
<!-- /ANCHOR:testing -->

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase builds new code and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No test key, token or App id is a real one, and no key is in the repository
- [ ] CHK-031 [P0] Each guard word has a planted test that also shows an unchanged remote
- [ ] CHK-032 [P1] A test searches the job, the item, the output and the error text for the token and finds none
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same reason words
- [ ] CHK-041 [P1] Code comments say why and hold no packet name
- [ ] CHK-042 [P2] The three README rows exist (T026)
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temporary files are in `scratch/` or a test's own temp folder
- [ ] CHK-051 [P1] `scratch/` holds only `baseline.txt` and `live-publish.md` at the end
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->

---
