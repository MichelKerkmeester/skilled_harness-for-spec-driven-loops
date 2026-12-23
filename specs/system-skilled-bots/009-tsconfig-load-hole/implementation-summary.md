---
title: "Implementation Summary"
description: "Skilled tools load their own tsconfig, a refused run keeps its reason and a kill by pattern is denied."
trigger_phrases:
  - "tsconfig load hole implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/009-tsconfig-load-hole"
    last_updated_at: "2026-12-23T00:20:00Z"
    last_updated_by: "claude"
    recent_action: "Closed the packet after the whole gate"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-tsconfig-load-hole"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 009-tsconfig-load-hole |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Running a Skilled tool inside a foreign repository no longer lets that repository choose what the tool imports. A refused run now says why. An agent can no longer kill processes by pattern through its shell tool.

### Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record

The operator approved a separate fix for the tsconfig hole ("Also donfix yes") and the push ("Yes commit push as needed no need tonask").

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs`, `bot-check.cjs` | Modified | Name the bots tsconfig |
| 18 deep-loop scripts and `runtime-bootstrap.cjs` | Modified | Load tsx with the own tsconfig |
| `tsx-loader.mjs` | Created | Loader for tsx re-exec |
| 7 spec-kit tools | Modified | Set the tsconfig for the child |
| `runner.ts`, `runner.vitest.ts` | Modified | Keep the reason of a refused start |
| `process-kill-pattern.mjs` and its test | Created | Kill rule |
| `dispatch-rule-checks.mjs`, Pi adapter and its test, hook `README.md` | Modified | Wire and describe the rule |
| `runtime-bootstrap.test.cjs` | Modified | Cover the loaders |
| `integration-points.md`, `script-interface-contract.md` | Modified | Describe the new loader |
| `subtrack-tree.mjs`, `test-phase-system.sh` | Modified | Copy the spec-kit tsconfig into temporary trees |
| Two `tsx-own-tsconfig.vitest.ts` | Created | Planted repository tests |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A study found the exposed entry points and wrote a patch. The patch is applied in this worktree and `git apply --check --reverse` confirms it. The other two repairs were built beside it and a review agent finished the loaders and two test helpers. The whole gate then ran on the finished code, and the lead merged it to main.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Name the tsconfig instead of changing the current folder | The tools must still work on the repository they are run in |
| Restore `TSX_TSCONFIG_PATH` after a load | A started executor has to read the settings of its own project |
| Drop the parser quote from the builder text | It can hold part of a provider key that no scan knows |
| Put the kill rule in the shared preflight core | All five runtimes get it from one place |
| Refuse `pkill` without `-x` | A part of a process name can match terminals and sessions |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Bots `tsx-own-tsconfig.vitest.ts` | 2 passed |
| Spec-kit `tsx-own-tsconfig.vitest.ts` | 2 passed |
| `runtime-bootstrap.test.cjs` | 11 passed |
| `process-kill-pattern.test.mjs` | 9 passed |
| `runner.vitest.ts` | 123 passed and 1 skipped, and passed again in the bots shards |
| Pi `dispatch-preflight-lint.test.ts` | Passed in the hook run, 4 files and 451 tests |
| `test-phase-system.sh` | 15 passed |
| Build and type checks of the three skills | Exit 0 |
| Bots suite, 4 shards | Exit 0. Shard 1 on the second try |
| Deep-loop suite, 3 shards and the `node --test` files | Exit 0. Shard 1 on the second try, shard 3 as two halves |
| Spec-kit suites | Exit 0. Both command line shards on the second try, core shard 3 as two halves, the one with the sentinel test with `SPECKIT_COMPLETION_SENTINEL_CHECK_TIMEOUT_MS=30000` |
| Tests on a machine without a build | Not run |

The parts that were repeated had failed on time limits while about 70 processes waited for the disk, each time on other tests. `completion-evidence-sentinel.vitest.ts` failed most often, because the check it tests gives up after 1.2 seconds. Alone it passed 32 of 32 on this branch and on main.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Hand-typed `npx tsx`.** A command such as `spec-folder/generate-description.ts`, `ops/process-sweep.ts` or a `smart-router` script still reads the tsconfig of the current folder. Start it from the runtime folder or set `TSX_TSCONFIG_PATH`.
2. **Not studied.** `sk-design-md-generator` uses `ts-node`.
3. **CI step.** `strict-pass-freshness-report.yml` was left as it is because a pull request there can change the code anyway.
4. **Kill rule reach.** It reads command text only. It misses a kill in a script file and pids that pass through a file, a function, `find -exec` or `xargs sh -c`.
5. **Guides.** The hook `README.md` holds the limits of the kill rule. No bots guide speaks of the run record detail or of the tsconfig, so none was changed.
<!-- /ANCHOR:limitations -->
