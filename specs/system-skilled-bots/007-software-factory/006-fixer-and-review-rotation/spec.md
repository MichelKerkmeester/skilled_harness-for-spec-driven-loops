---
title: "Feature Specification: Phase 6: fixer-and-review-rotation"
description: "Lets a queued bot run work in a tree at a pull request's head while its rules come from the base, then ships the fixer bot for failed checks and review findings with one shared attempt count."
trigger_phrases:
  - "fixer and review rotation"
  - "phase 6 fixer and review rotation"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: fixer-and-review-rotation

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

A bot run always starts from the checkout's HEAD, so no bot can work on an open pull request without the pull request's branch replacing the bot's own rules. This phase adds one optional request key, `workCommit`, that sets only the commit of the bot's own tree, and builds the `factory-fix` bot, its start rule and a shared attempt count on it. The proof is a set of runtime tests with a stub model and four live scenarios on the scratch repository, capped at 10 model runs.

**Key Decisions**: The key names a commit and never a branch. A branch that changes a file the coding CLI loads by itself is refused before a child starts.

**Critical Dependencies**: Phases 003 to 005 complete, above all the publisher, the feeder and the reviewer's findings block.

---

## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 9 |
| **Predecessor** | 005-ticket-review-upkeep-bots |
| **Successor** | 007-recipes-and-repository-fit |
| **Handoff Criteria** | `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: factory-fix`, and the scratch repository holds one pull request where a planted defect was found, fixed and cleared by a second review |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6 of 9** of the software factory loop bots specification.

**Scope Boundary**: The one change to `runtime/lib/` in this packet, the fixer bot, the rule that starts it and the move of the reviewer to the full pull request head. Merging, a second repository and the profile block in `bots/config.json` stay outside.

**Dependencies**:
- Phase 002: a go from the live probe, the scratch repository and its clone.
- Phase 003: `github-client.ts`, `diff-guard.ts`, `commit-build.ts`, `outgoing-text.ts` and `publisher.ts` with its `update` mode. Also the locked starts of contract section 9 and the paid runs that prove them.
- Phase 004: `feeder.ts`, `clone-prep.ts`, `host-check.ts` and the work item with `fixAttempts`, `headCommit` and `history`. Also `merged` on `PullRequest` and the read of a commit's check runs and statuses.
- Phase 005: `rules/review.ts` with the findings block, the `factory-review` recipe and the review records under `F/reviews/`. The `pr-<number>` items come from phase 004.
- `../shared-contract.md`, which this phase quotes and never redefines.

**Deliverables**:
- The `workCommit` request key and a bot tree at that commit.
- A way to release a bot tree after the publisher is done with it.
- `rules/fix.ts` with one count for failed checks and findings.
- The `factory-fix` recipe.
- The reviewer in a tree at the reviewed head.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot tree is always made at the checkout's HEAD, and the request has no field for another commit. The factory can open a pull request and review its diff, but it cannot repair a failed check or a finding on it. Checking the branch out in the clone is no way around this, because the runtime reads `BOT.md`, the bot's `AGENTS.md` and `bots/config.json` from the checkout root, so the branch would replace the bot's own rules.

### Purpose
A failed check or a blocking finding on a factory pull request gets at most two repair runs on that same pull request, under rules the pull request cannot change, and then goes to a person.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'workCommit' .skilled/skills/system-skilled-bots .skilled/bin/bots.cjs; echo "exit $?"
exit 1
$ sed -n '506p;535p' .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts
  const head = git(input.checkoutRoot, ['rev-parse', '--verify', 'HEAD^{commit}'], input.env);
  const expected = new RegExp(`^worktrees/\\d{3}-${worktreeSlug(input.botId)}$`);
```

Two git facts were measured on 2026-12-22 with git 2.54.0 in a throwaway repository. `git worktree add` at another commit ran the main checkout's `post-checkout` hook inside the new tree when `core.hooksPath` was the relative path `.husky`, and ran no hook with `core.hooksPath=/dev/null` in the child's environment. `git branch -d` refused a branch at an unmerged commit with exit 1, while `git update-ref -d <ref> <commit>` removed it with exit 0.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `workCommit` to the request, the drain and the runner, and make the bot's tree at that commit.
- Refuse a pull request that changes a file the coding CLI loads from its working folder.
- Record the commit, show it in `bots runs show` and release a tree once its work is published or given up.
- Start the fixer from a failed check or a blocking finding, with one count per pull request.
- Recognise one finding across two reviews, and stop when it survives a fix.
- Move the reviewer to a tree at the reviewed head.
- Keep the locked starts and the clean ignored folders of the contract for every run in a bot tree.

### Out of Scope
- A `--work-commit` flag on `bots enqueue` - the feeder imports the queue, so no caller needs the flag.
- Setup commands inside a new tree - shared paths are linked from the prepared clone, as today.
- Fixing files under `.github/workflows/` - the publisher's token has no right to push them.
- Pull requests from a fork or opened by a person - the factory only repairs what it opened.
- A rerun of a flaky check - the read token cannot start one, so a person decides.
- Changes to the terminal screen - it reads the changed record without an edit.
- A locked start for `cli-opencode`, `cli-pi` or `cli-mistral-vibe` - the rotation runs on Claude Code and Codex only.

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`. Files under `B/runtime/factory/` are made by phases 003 to 005 and do not exist on 2026-12-22.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/runtime/lib/request-record.ts` | Modify | Optional `workCommit` key, builder and validation |
| `B/runtime/lib/request-drain.ts` | Modify | Pass the key to the run |
| `B/runtime/lib/isolation.ts` | Modify | Tree at a given commit, checks before it is made, branch cleanup and a release function |
| `B/runtime/lib/runner.ts` | Modify | Carry the key, refuse what cannot honor it, keep it across a resume |
| `B/runtime/lib/run-record.ts` | Modify | Optional `workCommit` in the worktree evidence |
| `B/runtime/lib/run-history.ts` | Modify | Name the commit in `bots runs show` |
| `B/runtime/factory/rules/fix.ts` | Create | When the fixer starts, the shared count and its endings. Without it no failed check starts a run |
| `B/runtime/factory/rules/review.ts` | Modify | Finding identity, earlier findings and `workCommit` for the reviewer |
| `B/runtime/factory/clone-prep.ts` | Modify | Fetch the pull request head and release trees |
| `B/runtime/factory/factory-state.ts` | Modify | The place of bot trees |
| `B/runtime/factory/feeder.ts` | Modify | Register the rule first, write its input files and sweep trees |
| `B/runtime/factory/github-client.ts` | Modify | Read check suites, the required checks of the base and a job log |
| `B/runtime/factory/publisher.ts` | Modify | Publish from a bot tree onto the same pull request |
| `B/assets/recipes/factory-fix/bot.txt` | Create | The fixer's definition. Without it there is no bot to start |
| `B/assets/recipes/factory-fix/recipe.json` | Create | Its parameters. The recipe tool refuses a folder without it |
| `B/assets/recipes/factory-review/bot.txt` | Modify | Tree of its own and the full head |
| `B/assets/recipes/README.md` | Modify | The new row and the isolation paragraph |
| `B/runtime/tests/request-record.vitest.ts` | Modify | Key, refusals and an older request |
| `B/runtime/tests/isolation.vitest.ts` | Modify | Tree, comparison, refusal, resume and release cases |
| `B/runtime/tests/queued-run.vitest.ts` | Modify | The key through a drain, a retry and a recovery |
| `B/runtime/tests/run-record.vitest.ts` | Modify | New field, bad field and an older record |
| `B/runtime/tests/run-history.vitest.ts` | Modify | The shown line with and without the field |
| `B/runtime/tests/recipe-gate.vitest.ts` | Modify | The new recipe in the shipped list, and `factory-review` moved from the shared pin to the worktree assertion |
| `B/runtime/tests/factory-fix-rule.vitest.ts` | Create | Rule, count, identity and endings. No existing suite covers a factory rule for fixes |
| `B/runtime/tests/factory-work-folder.vitest.ts` | Create | Fetch, publish from a tree, person push, release and restart. No existing suite joins these parts |
| `B/runtime/tests/README.md` | Modify | Two new rows |
| `B/ARCHITECTURE.md` | Modify | Isolation and queue path |
| `B/USER-GUIDE.md` | Modify | The `worktree-refused` details |
| `B/runtime/lib/README.md` | Modify | `isolation.ts` and `request-record.ts` rows |
| `B/feature-catalog/runs/worktree-isolation.md` | Modify | Tree at a commit and release |
| `B/feature-catalog/feature-catalog.md` | Modify | The same fact in the summary |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/request-record.ts
.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
.skilled/skills/system-skilled-bots/runtime/lib/isolation.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts
.skilled/skills/system-skilled-bots/runtime/lib/run-history.ts
.skilled/skills/system-skilled-bots/runtime/tests/isolation.vitest.ts
.skilled/skills/system-skilled-bots/runtime/tests/request-record.vitest.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A request may carry `workCommit`, a full lower-case commit id. A bad value is refused as `request-field-invalid` with detail `workCommit`, and a resume that carries one as `resume-work-commit-invalid`. A request without the key is built and read exactly as before | AC-001, AC-002 |
| REQ-002 | The drain hands the key to the run, and a retry, a deferral and a recovery keep it | AC-003 |
| REQ-003 | With the key, the bot's tree is made at that commit by the sk-git naming script, on a new numbered branch, with git hooks off. The tree's base commit is the work commit | AC-004 |
| REQ-004 | The definition, the bot's `AGENTS.md`, `bots/config.json` and the approval are read from the checkout root. A pull request branch that edits any of them changes nothing about the run | AC-005 |
| REQ-005 | A pull request branch that changes a file the coding CLI loads from its working folder, such as the root `AGENTS.md`, is refused as `worktree-refused` with detail `work-commit-instructions` and the path. No child starts and no tree is left | AC-006 |
| REQ-006 | The run is refused as `worktree-refused` and never falls back to HEAD when the commit is absent (`work-commit-missing`), shares no history with HEAD (`work-commit-unrelated`) or the bot cannot honor it (`work-commit-unsupported`: shared isolation, `deliver: pull-request` or a cloud delegate) | AC-007 |
| REQ-007 | A resume works in the parked tree at the same work commit. A killed run's record keeps the commit. A record without the field still reads | AC-008, AC-009 |
| REQ-008 | A clean tree at its work commit is removed with its branch. A changed tree is kept until the feeder releases it. A release follows no link and removes a branch only while it still points at the work commit | AC-010 |
| REQ-009 | The feeder fetches the head into the clone and compares it with the last head the publisher recorded. The runtime never fetches. A pull request from a fork never starts a run | AC-011, AC-012 |
| REQ-010 | One count per pull request covers failed checks and findings. It is stored before the request is queued, a new head never resets it and a restart never counts twice. A third attempt queues nothing and ends as `fix-attempts-spent`. The closing comment says when the last head has no review | AC-013, AC-014, AC-030 |
| REQ-011 | After a person pushes, no run starts, a running fix is not published and a parked one is not resumed | AC-015 |
| REQ-012 | The publisher commits only what the bot changed in the tree, on top of the work commit, and pushes to the same pull request without force. A skipped or deleted test is refused. A protected path passes only when a person approved a question that names it, and then needs no entry in `allowedPaths` | AC-016, AC-017, AC-018 |
| REQ-013 | The `factory-fix` recipe carries the full body from `plan.md`, passes the recipe check and names no secret | AC-019, AC-031 |
| REQ-014 | The live scenarios run only after the operator said yes to them and to the cap of 10 model runs, and their records are kept | AC-020, AC-021 |
| REQ-021 | The reviewer runs on `cli-claude-code` and the fixer on `cli-codex`, each with its locked start of contract section 9. No bot of the rotation runs on a CLI without one | AC-028 |
| REQ-022 | A first fix or review run gets its tree only after phase 004's reset rebuilt the clone's ignored folders, because the tree links some of them. The factory's programs run from the runtime tree of contract section 3 and never from the clone or a bot tree | AC-029 |
| REQ-023 | The fix rule waits for the checks of a head as long as the review rule of phase 005 does. After that wait a check that has not ended counts as neither passed nor failed, and a head without a check is judged by its review alone | AC-032 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-015 | One finding is recognised across two reviews by path, rule and normalised title. A blocking finding that survives a fix ends the rotation as `finding-survived` | AC-022 |
| REQ-016 | The reviewer runs in a read-only tree at the reviewed head and can open every changed file there | AC-023 |
| REQ-017 | A flaky check, a failing workflow file, a run with no change and every refused publish end with their reason, one comment and no further run. A publish refused as `pull-request-closed` ends as merged or closed | AC-024 |
| REQ-018 | `bots runs show` names the work commit of a kept tree. `bots list`, delivery notices and the terminal screen read the new record without a change | AC-025 |
| REQ-019 | The feeder releases a tree right after a publish or an empty result, and every other tree when its pull request closes. A crash between the steps is finished on the next cycle | AC-026 |
| REQ-020 | The documents in the scope table state the new behavior | AC-027 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npm test` in `runtime/` reports no failed test and no fewer passed tests than the baseline taken in T001.
- **SC-002**: A run on a branch that edits `bots/` has the same definition digest, approval key, posture and prompt as a run on a branch that does not.
- **SC-003**: On the scratch repository one planted defect is found, fixed and cleared on one pull request, and a third repair attempt starts no run.
- **SC-004**: After the live scenarios, `git worktree list` in the factory clone names the clone and only trees of open pull requests.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 003 to 005 | The rule and the publisher have nothing to join | Build the runtime part first. It needs none of them |
| Dependency | The locked starts of phase 003 are planned and not proven live | A reviewer or fixer could reach a connector or a hook | No live run of this phase before the proof runs of contract section 9 hold |
| Dependency | `../shared-contract.md` sections 3 and 9 name `trees/` and move the reviewer to `worktree` in this phase | The reviewer cannot move | T002 confirms both rows before T023 |
| Risk | A linked `node_modules` is outside the Codex write area, so a test tool that writes a cache there fails in a tree | High | T027 measures it before the first live fix. If it fails, stop and take it to the operator |
| Risk | The numbering script stops at 999 per clone, and each tree uses one number | Med | A new clone starts from the highest branch number it can see. Phase 007 documents it |
| Risk | A reviewer words the same finding differently twice | Low | The fixed count still ends the rotation after two attempts |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A run without the key starts no extra git process. The git call list of a tree without it stays the same.
- **NFR-P02**: A log tail is cut to 16,384 bytes and a finding list to the reviewer's own output, so no input file grows without a bound.

### Security
- **NFR-S01**: No fetch URL, git argument, record or log holds a token.
- **NFR-S02**: No code from the pull request runs outside the child's sandbox while the runtime makes, checks or releases a tree.

### Reliability
- **NFR-R01**: Every step from the count to the release can be repeated after a kill without a second attempt, a second commit or a lost tree.
- **NFR-R02**: A read from GitHub that fails starts no run, and the cycle skips as `pull-query-failed`, `checks-read-failed` or `diff-read-failed`. It is never read as "no failure" or "no pull request".

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: a pull request with no check at all starts no fixer for a check. It is reviewed after the wait of phase 005, and a blocking finding of that review may start one. The profile refuses a repository without CI, a default the operator confirmed (D8).
- Maximum input: at the limit of 2 attempts the rule queues nothing and the item ends as `fix-attempts-spent`. The operator confirmed the number (D7).
- Checks still running: the rule waits until every check of the head has finished, for at most the wait of phase 005, and skips the cycle as `checks-pending` while it waits. A check that never ends then holds up neither the review nor a fix of its findings.
- Failure path, person pushes: the item ends as `person-pushed` before a run, or the publish job ends as `head-moved` after one.
- Failure path, skipped test: the job ends as `refused:<rule>` with the rule name of the diff guard, `refused:test-skipped` or `refused:test-deleted`, and the pull request goes to a person. A changed path outside the profile's `allowedPaths` ends as `refused:path-not-allowed`, and a protected path as `not-approved` when the bot stops there and no person approved the question, else `refused:protected-path`.
- Failure path, flaky check: the bot ends with `flaky`, nothing is pushed and the attempt stays counted.
- Failure path, workflow file: a run that GitHub marks `startup_failure` starts no fixer, and the item ends as `blocked` with the reason `workflow-file`. A fix that would need a workflow file ends as `blocked`.
- Failure path, fork: the head repository differs from the profile's repository, so the reason is `fork-head` and nothing is fetched.
- Failure path, protected name in the branch: a name changed between the merge base and the head that the profile's `protectedPaths` covers ends the item as `protected-path-in-branch` before any run starts.
- Failure path, a run without a usable answer: a bot that ends with `no-change`, `gave-up` or `rejected` publishes nothing and that word is the reason. A run whose answer has no result line ends as `no-result-line`, one with an unknown word as `unknown-result-word` and one with a word its rule does not take as `result-word-not-allowed`. A question nobody answered in time ends as `question-expired`. A start that is not locked is refused as `launch-unlocked`.
- Failure path, tree gone before publish: the job ends as `refused:git-pointer` and nothing is pushed. A tree whose HEAD is not the work commit ends as `refused:git-head`, and a recorded link that was replaced ends as `refused:link-replaced`.
<!-- /ANCHOR:edge-cases -->

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 21/25 | 6 runtime files, 7 factory files, 2 recipes, tests and 7 documents |
| Risk | 22/25 | Changes the shared runner, runs on untrusted branches and removes trees |
| Research | 12/20 | The surfaces are known. Two live questions stay open |
| Multi-Agent | 3/15 | One builder. The tasks are serial |
| Coordination | 11/15 | Rests on phases 003 to 005 and one contract row |
| **Total** | **69/100** | **Level 3** |
<!-- /ANCHOR:complexity -->

<!-- ANCHOR:questions -->
## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | A pull request steers the bot through a file the CLI loads by itself | H | M | Refused before the tree is made, with a test per path |
| R-002 | A forced release deletes work nobody published | H | L | Only the feeder calls it, only after a final result or a closed pull request |
| R-003 | The loop repairs its own repairs without end | H | L | One stored count, written before the run |
| R-004 | The publisher overwrites a person's commit | H | L | Expected head checked before the push, and a push that is never forced |
| R-005 | An older runtime meets a request with the new key | M | L | It quarantines the request as `malformed-request`, so nothing runs at the wrong commit |

## 11. USER STORIES

### US-001: A broken check repairs itself (Priority: P0)

**As a** maintainer, **I want** a failed check on a factory pull request to be repaired on that same pull request, **so that** I only look at work that passes or that has been handed to me with a reason.

**Acceptance criteria:** see `acceptance-criteria.md` (AC-013, AC-016 and AC-021).

---

### US-002: A pull request cannot rewrite its bot (Priority: P0)

**As a** repository owner, **I want** the fixer's rules to come from the base branch, **so that** a pull request cannot change what the bot is allowed to do.

**Acceptance criteria:** see `acceptance-criteria.md` (AC-005 and AC-006).

---

### US-003: Review and fix take turns (Priority: P1)

**As a** reviewer, **I want** blocking findings fixed and read again, **so that** my first look starts from a pull request with no known blocker.

**Acceptance criteria:** see `acceptance-criteria.md` (AC-022 and AC-023).

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`

---

## 12. OPEN QUESTIONS

- The live tasks of this phase wait for phases 013 and 014, where its work goes on under the name `code-review` and `fix`.
- Do the scratch repository's tests pass in a tree whose `node_modules` is a link to the clone? UNKNOWN. T027 settles it with no model run.
- Can the App's read token list the required checks of a branch? UNKNOWN. T027 settles it with one API read. Without that list every failed check counts.
- Does `--ignore-user-config` also stop the hooks in `~/.codex/hooks.json`? UNKNOWN. The help names only `config.toml`.
- Confirmed by the operator on 2026-12-22: one serial clone (D4), no repository secrets for agent code in CI (D5), Codex full access never as a fallback (D6), the limits (D7), no factory without CI (D8) and a standing permission to push template branches (D11).
<!-- /ANCHOR:questions -->

---
