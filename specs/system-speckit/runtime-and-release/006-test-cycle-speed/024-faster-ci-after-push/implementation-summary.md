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
    last_updated_at: "2026-12-24T18:34:07Z"
    last_updated_by: "generate-context"
    recent_action: "Updated four CI workflows and the docs that cite them"
    next_safe_action: "Ask before the push to main, then compare the first run on main"
    packet_purpose: "Purpose: Finish CI sooner after a push while every test still runs."
    blockers: []
    key_files:
      - ".github/workflows/opencode-plugin-tests.yml"
      - ".github/workflows/deep-loop-runtime.yml"
      - ".github/workflows/bots-git-hooks.yml"
      - ".github/workflows/bots-runtime.yml"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-024-faster-ci-after-push"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "ef5be3b0-4dcb-47da-845f-2aa7de33218d"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/828-faster-ci-after-push"
      savedAt: "2026-12-24T18:34:07Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 65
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
| **Completed** | Not yet. The edits are made and the test stage passed. The run on main is open |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Two long CI jobs are now two jobs each, and an edit to a git-hook file starts one short job instead of the bots vitest shards. Every test still has a job that runs it.

### Phase 24: faster-ci-after-push

You wait for the slowest workflow after a push. The plugin and deep-loop workflows made you wait for independent suites in a row, so those suites now run side by side. The deep-loop files that depend on timing still run one at a time, on a runner of their own.

The CLI vitest shards are unchanged. In all five measured runs the shard with `upgrade-legacy-core-b.vitest.ts` lasted exactly as long as that one file, 187 to 324 s. Balancing whole files over the shards cannot shorten it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.github/workflows/opencode-plugin-tests.yml` | Modified | Second job for the bin, skill and Code Mode suites |
| `.github/workflows/deep-loop-runtime.yml` | Modified | One matrix entry for the serial files, one for the rest |
| `.github/workflows/bots-git-hooks.yml` | Created | The two git-hook harnesses with their own path filter |
| `.github/workflows/bots-runtime.yml` | Modified | Without the harnesses and the four git-hook paths |
| `.github/workflows/README.md`, two `sk-code-ci` references, the bots `ARCHITECTURE.md` and the deep-loop `integration-points.md` | Modified | Match the new jobs |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not pushed yet. The filters, project selection, lint and document checks passed on 2026-12-24. Every step of the split jobs and the new harness job then ran once on this Mac and passed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A separate workflow for the git-hook harnesses | A path filter belongs to a workflow. Doing it inside `bots-runtime.yml` needs an extra job that every bots push waits for |
| `--project=!serial` instead of `--project=parallel` | A project added to the vitest config later still runs |
| All four git-hook paths moved, not only `hook-flags.sh` | No bots vitest suite, and no library those suites import, reads any of them |
| The CLI shards stay as they are | One file sets the time, and splitting a test file was not part of the approval |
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
| First run on main | Not run yet |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The time saved is an estimate.** It comes from step times until a run on main shows it.
2. **More jobs per push.** Three more jobs can wait in the queue when a push starts everything, because the account runs at most 20 at once.
<!-- /ANCHOR:limitations -->

---


