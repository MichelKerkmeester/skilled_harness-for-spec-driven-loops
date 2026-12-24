---
title: "Implementation Summary"
description: "The fix bot, the work commit and the review rotation are built and unit tested. The full suite is green and no live run has happened."
trigger_phrases:
  - "fixer and review rotation implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/006-fixer-and-review-rotation"
    last_updated_at: "2026-12-23T02:00:00Z"
    last_updated_by: "close-006"
    recent_action: "Closed the records after the build"
    next_safe_action: "Ask the operator for the live runs"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-fixer-and-review-rotation"
      parent_session_id: null
    completion_pct: 70
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 3 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-fixer-and-review-rotation |
| **Completed** | Not complete. The code was built by 2026-12-23 |
| **Level** | 3 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A pull request with a failed check or a blocking finding can now get a repair from a `factory-fix` bot that works at the head of that pull request. The reviewer reads the same head in a read-only tree of its own, and one count per pull request limits the repairs to two. Nothing of this has run live and nothing is committed.

### Phase 6: fixer-and-review-rotation

A queued request may name a work commit. The bot's tree is then made at that commit, while its definition, rules and approval are still read from the checkout. A branch that changes an instruction file is refused. The feeder asks the fix rule first, stores the repair count before it queues, fetches the head, publishes from the tree and releases the tree.

### Files Changed

Paths are under `.skilled/skills/system-skilled-bots/`. Several of these files also carry work of phases 005, 008 and 009.

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/request-record.ts`, `request-drain.ts` | Modified | Carry `workCommit` through the queue |
| `runtime/lib/isolation.ts` | Modified | Tree at a commit, refusals and `releaseBotWorktree` |
| `runtime/lib/runner.ts`, `run-record.ts`, `run-history.ts` | Modified | Refusal, evidence, resume, continuation and `bots runs show` |
| `runtime/factory/rules/fix.ts` | Created or filled | When the fix bot starts and how an item ends |
| `runtime/factory/rules/review.ts` | Modified | Review rule, wait for the checks and `findingKey` |
| `runtime/factory/feeder.ts` | Modified | Rule order, repair count, inputs, tree sweep and job fields |
| `runtime/factory/github-client.ts` | Modified | Check suites, required checks and job log |
| `runtime/factory/clone-prep.ts` | Modified | Fetch of a pull request head and release of trees |
| `runtime/factory/publisher.ts` | Modified | Publish from a bot tree with branch and link checks |
| `assets/recipes/factory-fix/`, `factory-review/bot.txt` | Created, modified | The fix bot and the reviewer in its own tree |
| `runtime/tests/` | Modified and created | Cases for all of the above, among them `factory-fix-rule` and `factory-work-folder` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each part was built by one agent and read by a second one. The reviews repaired these P0 and P1 faults. No P0 was found.

| Part | P1 found and fixed |
|------|--------------------|
| Tree at a commit | A changed target behind a linked instruction file passed. `GIT_CONFIG_PARAMETERS` let a git hook run. The finish of a run could unlink files in the main checkout |
| Runner | A routine that continues queued its next run without the work commit, so it started at HEAD |
| Recipes | The gate did not pin the posture of the new recipes. The reviewer body did not call the files of the pull request data |
| Review rule | A head could be told twice on the pull request |
| Publisher | A fixer that changed nothing ended as `refused:git-pointer` and not as `nothing-to-publish` |
| Clone preparation | An old publish job could remove a new tree that was parked for a question |
| Feeder | A run without an edit ended as `refused:git-head`. A request that waited for its provider ran on a head a person had replaced |

The reviews of the fix rule found no P0 or P1. The rollout has not started.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

The four decisions of `plan.md` hold. These choices differ from the plan or add to it.

| Decision | Why |
|----------|-----|
| A continued routine run carries the work commit | Without it the next run starts at HEAD without a word |
| The tree check also compares what a linked instruction file leads to | The diff names the target and not the link |
| `diff-read-failed` and `fork-head` are extra words of the review rule | The plan names no word for these cases |
| `checks-pending` gives the claim back and costs no repair | Keeping it would hold every ticket until the checks end |
| A parked tree is compared by git's own id of its content | The older digest can only look at the clone |
| The reviewer body also names `earlier-findings.json` and calls the pull request's files data | The rule sends that file and the folder holds the pull request |
| The tree of a run that changed nothing ends as `nothing-to-publish` | The runtime removes such a tree at the end of the run |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

These are the last results in the build and review reports. The tests were not run again while the records were closed. Another unit still edits `feeder.ts`, `github-client.ts` and the trackers, so these results are older than that work.

| Check | Result |
|-------|--------|
| `factory-feeder` and `factory-fix-rule` | 250 of 250 passed |
| `factory-clone-prep`, `factory-work-folder`, `factory-profile-source`, `factory-parity-rule` | 203 of 203 passed |
| `factory-publisher` and `factory-work-folder` | 169 of 169 passed |
| `factory-review` and `factory-fix-rule` | 126 of 126 passed |
| `recipe-gate` and `recipe-smoke`, then `recipe-instantiate.cjs --check` | 58 passed, 14 PASS lines |
| `queued-run`, `until-continue`, `run-record`, `run-history` | 72 passed |
| `isolation` | 44 passed. It was not run again after the runner repair |
| `npm run typecheck` | Exit 0 in the last reports, before the last unit's edits |
| Whole suite, `cargo test`, baseline | Final gate of 2026-12-23 on the merged tree: 5471 passed, 9 skipped, 0 failed, type check exit 0. `cargo test` 1,258 passed. Start: 3,559 |
| Mutation of the branch-edit comparison | Not run |
| Live scenarios L1 to L4, Codex sandbox measurement | Not run |
| Real GitHub, real model run | Not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not proven live.** The required-check reads, the job log and the fetch ran against fakes and local repositories only. The live runs wait for the operator.
2. **The baseline is shared.** The starting numbers are those of the whole worktree, not of this phase alone.
3. **Documents.** Written. The searches of T024 to T026 print every file, so AC-027 is met.
4. **Fork case.** No cycle case shows that nothing is fetched for a fork (AC-012).
5. **Resume of a parked run.** No longer a limit. A person who adds delivery or a cloud delegate to a parked bot changes its approval, and the resume is refused as `item-withdrawn` with the detail `approval-changed`. A case in `isolation.vitest.ts` of 2026-12-24 proves both.
6. **Linked folders.** A change behind a linked folder below a listed one, such as `.claude/skills`, is let through.
7. **Check status `error`.** A commit status `error` starts no fix, because the plan names `failure` and `timed_out` only.
8. **Finding keys.** A reworded punctuation mark can give a second key. The repair count still ends the loop.
9. **Large diff.** Git output above the buffer gives `diff-read-failed` each cycle, so nobody is told on the pull request.
10. **Refusal words.** `spec.md` does not name every word the code uses (CHK-040).
11. **Earlier phases.** Strict validation of phases 003 to 005 printed `RESULT: FAILED` while their records were still being closed (CHK-003).
<!-- /ANCHOR:limitations -->

---
