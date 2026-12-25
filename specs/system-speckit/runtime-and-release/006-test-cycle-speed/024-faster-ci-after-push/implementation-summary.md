---
title: "Implementation Summary"
description: "The plugin and deep-loop CI jobs run as two jobs each, and a git-hook edit starts one short harness job instead of the bots vitest shards."
trigger_phrases:
  - "faster ci after push implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/runtime-and-release/006-test-cycle-speed/024-faster-ci-after-push"
    last_updated_at: "2026-12-24T19:43:11Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase after both CI changes passed on main"
    next_safe_action: "Review the job times over the next pushes"
    packet_purpose: "Purpose: Finish CI sooner after a push while every test still runs."
    blockers: []
    key_files:
      - ".github/workflows/opencode-plugin-tests.yml"
      - ".github/workflows/deep-loop-runtime.yml"
      - ".github/workflows/bots-git-hooks.yml"
      - ".github/workflows/spec-kit-check.yml"
      - ".skilled/skills/system-spec-kit/runtime/cli/tests/helpers/weighted-shard-sequencer.ts"
    session_dedup:
      fingerprint: "sha256:56cd5a14b1a1d8b80568ec6d8aefcf09a55b42c20d84a39d84f94e29697bc643"
      session_id: "scaffold-024-faster-ci-after-push"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "331169bd-b824-4db8-97b1-3dfac3fbaa43"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/828-faster-ci-after-push"
      savedAt: "2026-12-24T19:43:11Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 024-faster-ci-after-push |
| **Completed** | 2026-12-24 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Two long CI jobs are now two jobs each, and an edit to a git-hook file starts one short job instead of the bots vitest shards. Every test still has a job that runs it.

### Phase 24: faster-ci-after-push

You wait for the slowest workflow after a push. The plugin and deep-loop workflows made you wait for independent suites in a row, so those suites now run side by side. The deep-loop files that depend on timing still run one at a time, on a runner of their own.

In all five measured runs the CLI shard with `upgrade-legacy-core-b.vitest.ts` lasted exactly as long as that one file, 187 to 324 s, so balancing whole files could not shorten it. That file is now two files, with every test unchanged, and the three shards divide the files by recorded time instead of by count. A shard starts its longest files first.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.github/workflows/opencode-plugin-tests.yml` | Modified | Second job for the bin, skill and Code Mode suites |
| `.github/workflows/deep-loop-runtime.yml` | Modified | One matrix entry for the serial files, one for the rest |
| `.github/workflows/bots-git-hooks.yml` | Created | The two git-hook harnesses with their own path filter |
| `.github/workflows/bots-runtime.yml` | Modified | Without the harnesses and the four git-hook paths |
| `upgrade-legacy-core-b.vitest.ts`, `upgrade-legacy-core-c.vitest.ts` | Split | 17 and 4 of the 21 tests, about 163 s and 158 s by their CI times |
| `helpers/weighted-shard-sequencer.ts` and its test | Created | Divide the CLI shards by time and prove no file is left out |
| `.skilled/skills/system-spec-kit/vitest.config.ts`, `.github/workflows/spec-kit-check.yml` | Modified | Use the sequencer and describe it |
| `.github/workflows/README.md`, two `sk-code-ci` references, the bots `ARCHITECTURE.md` and the deep-loop `integration-points.md` | Modified | Match the new jobs |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The job splits went to main as `22899391c3a` after the operator approved the push. The CLI shard change followed as `92eb8b1959a` after a second approval. The filters, project selection, lint and document checks passed on 2026-12-24. Every step of the split jobs and the new harness job then ran once on this Mac and passed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A separate workflow for the git-hook harnesses | A path filter belongs to a workflow. Doing it inside `bots-runtime.yml` needs an extra job that every bots push waits for |
| `--project=!serial` instead of `--project=parallel` | A project added to the vitest config later still runs |
| All four git-hook paths moved, not only `hook-flags.sh` | No bots vitest suite, and no library those suites import, reads any of them |
| Split one test file and balance the shards | The operator approved both on 2026-12-24. One file set the time of the slowest shard |
| Recorded seconds in the sequencer, no list of files per shard | A new or unlisted file still gets a shard, and an old number only makes the shards less even |
| Only a run with `--shard` uses the new order | A local run keeps vitest's own cache of local timings |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `actionlint` on the four workflows | One finding, SC2155 in `bots-systemd`, which was there before |
| `check-gate-inputs.sh` | `RESULT: PASSED`, 0 failures |
| Old against new filters over 31,646 tracked paths | 0 paths lost their suites, 4 start the harness job alone |
| `ci-profile`, `ci-scaffold` and `ci-toggle` tests | 39 passed, 0 failed |
| Deep-loop job steps, both parts | vitest 456 + 3,858 passed and 7 skipped, 4,321 in 241 files as on `501c9c4380a`. node:test 318 passed |
| Plugin job steps, first job | Hook suites 1,916 passed in 84 files, plugin suites 621, vitest 178 + 3 + 105, headless browser 36, CLI exit smoke exit 0 |
| Plugin job steps, second job | `.skilled/bin` and skill suites 482 passed and 4 skipped, Code Mode 12, launcher 10 |
| Hook suites against CI, 1,916 to 1,895 | The same 84 files. The 21 extra tests are the zsh cases of the shell shim suite, which the Ubuntu run does not have |
| Git-hook harness steps | 34 and 38 passed, 0 failed |
| Bots vitest shards | Not run. Their commands did not change, only the path filters and the harness steps |
| Three CLI shards with the CI command | 213 files, none twice and none missing. 2,738 passed, 5 skipped, 0 failed: the 2,739 tests of CI plus the 4 new ones |
| Plugin run 51650510048 on main | Every total equal to run 51627928339. Slowest job 317 s, was 464 s |
| Git-hook harness run 51650510376 on main | 34 and 38 passed in a job of 140 s |
| Deep-loop run 51650510941 on main | Every total equal to run 51627928264: vitest 4,321 in 241 files, node:test 318. Slowest job 410 s, was 729 s |
| Spec-Kit Check run 51653900645 on main | 213 CLI files and 2,743 tests with 9 skipped: the 2,739 of run 51631109244 plus 4 new ones. Slowest shard 154 s of vitest, was 324 s. Slowest job 253 s, was 423 s |
| Bots run 51650510204 on main | 6,116 tests with 11 skipped in 199 files, as before |
| All workflows on main | 20 of 20 passed on `22899391c3a` and 16 of 16 on `92eb8b1959a` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The times are one run against one run.** Runner speed varies, so the next pushes can be slower or faster.
2. **More jobs per push.** Three more jobs can wait in the queue when a push starts everything, because the account runs at most 20 at once. The deep-loop jobs of the first run started about three minutes after the push.
3. **The recorded seconds age.** A file that becomes much slower makes the shards uneven until its number in `weighted-shard-sequencer.ts` changes.
<!-- /ANCHOR:limitations -->

---


