---
title: "Implementation Summary"
description: "All four Skilled vitest suites now pass on main. Most failures were clone setup gaps, five were stale slice rows and the rest were timing checks a loaded host broke."
trigger_phrases:
  - "vitest suites green on main implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-advisor/codebase-conformance/002-advisor-test-drift/004-vitest-suites-green-on-main"
    last_updated_at: "2026-12-17T08:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Cleared the 111 deep-loop test typecheck errors and reran the deep-loop suite green"
    next_safe_action: "Commit the typecheck fixes and push to Skilled main once the operator says so"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl"
      - ".skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/fixtures/adapter-suite.ts"
      - ".skilled/skills/system-spec-kit/runtime/cli/tests/helpers/upgrade-legacy-harness.ts"
      - ".skilled/skills/system-deep-loop/runtime/tsconfig.tests.json"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8e252071-48d5-4d41-8a58-e5cb3b0c20da"
      parent_session_id: "48805883-1837-40ce-b876-1c836a398acc"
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
| **Spec Folder** | 004-vitest-suites-green-on-main |
| **Completed** | 2026-12-17 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The Skilled vitest suites now pass on main, so a red run means a real regression again. The advisor went from 71 failures to 0, spec-kit from 6 to 0 and deep-loop from 2 to 0.

### Phase 4: vitest-suites-green-on-main

Most advisor failures were never code failures. The clone had no `dist/`, no `.skilled/node_modules` and no skill graph database, and the tests read all three. Building, linking and scanning cleared 66 of the 71.

Five doctor slice rows still expected the doctor command first. The eighth alignment pass (b818b6137e2) chose the doctor skill first for a doctor-command question and for a Skilled setting change, and its body says so. The rows now match that choice. The remaining fixes take host speed out of three tests.

### Deep-loop test typecheck

`npm run typecheck:tests` in the deep-loop runtime reported 111 errors, and none of them came from runtime code. The tests had fallen behind the source types. Three causes covered 37 errors:

1. **Missing declaration.** The test config did not include the local better-sqlite3 declaration that `lib/` relies on.
2. **Untyped CommonJS.** The `cli-guards.cjs` imports had no types. `allowJs` with `checkJs` off now reads them from the script.
3. **Stale executor fixtures.** 28 fixtures lacked `governor`, `agentPersona` and `liveTools`, which the schema now fills by default.

The other 74 errors were one-off drift: renamed reason codes, a required `fence_token`, indexed payload maps that replaced generic ones and helper facades that no longer matched their scripts. Where `lib/` already casts across the same type gap, the test now uses the same cast.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl` | Modified | Five rows expect the doctor skill first and the command second |
| `system-deep-loop/runtime/tests/stress/cli-adapter/fixtures/adapter-suite.ts` | Modified | The timeout case proves the lineage timeout through `timedOut`, not a 5 s stopwatch |
| `system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts` | Modified | An empty-stdout run fails with its status and stderr |
| `system-spec-kit/runtime/cli/tests/helpers/upgrade-legacy-harness.ts` | Modified | Sandbox removal retries a folder a late writer still holds |
| `system-spec-kit/runtime/cli/tests/upgrade-legacy-{containment,core-a,core-b}.vitest.ts` | Modified | The sandbox reset hook gets 60 s instead of the 10 s default |
| `system-deep-loop/runtime/tsconfig.tests.json` | Modified | Includes `lib/**/*.d.ts` and reads CommonJS types through `allowJs` |
| `system-deep-loop/runtime/tests/**` (42 files) | Modified | Fixtures and typed facades match the current source types |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each suite ran in full from the final state, one after another, in the Skilled full clone. The clone setup steps are: `npm run build` in the advisor runtime and in system-spec-kit, a `.skilled/node_modules` install (here a link to the main checkout, whose lockfile is identical) and `node .skilled/bin/skill-advisor.cjs skill_graph_scan --trusted`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Change the slice rows, not the scorer | The routing commit describes the new order as intended, and the scorer gives the command its 0.70 score in second place |
| Drop the stopwatch instead of raising it | The timeout shim never exits, so a false `timedOut` already proves the lineage timeout fired |
| Retire no test | Every failing test still covers live behavior |
| Fix the tests, not the source types | Every typecheck error was a stale fixture or facade, and `npm run typecheck` on `lib/` already passed |
| Re-pin one gauge ledger-head hash | The stream-fold-gauges fixture frames now carry the required `fence_token`, so the head hash of those synthetic frames changed. The hash pins the fixture bytes, not fold output |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Advisor `npm test` | PASS: 197 files, 3622 passed, 0 failed |
| Spec-kit `npm test` | PASS: cli 2768 passed, core 1302 passed, legacy and validation 0 failed |
| Deep-loop `npm test` | PASS: 246 files, 4470 passed, 0 failed |
| Design backend `npm test` | PASS: 178 passed |
| `node --test .skilled/bin/tests/*.test.cjs` | PASS: 218 pass, 0 fail |
| Upgrade-legacy files beside a full deep-loop run | PASS: 67 of 67 |
| Deep-loop `npm run typecheck:tests` | PASS: exit 0, 0 `error TS` lines (was 111) |
| Deep-loop `npm run typecheck` | PASS: exit 0 |
| Deep-loop `npm test` after the typecheck fixes | PASS: 246 files, 4470 passed, 0 failed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Drift test flake not reproduced.** The check-documentation-drift case failed once on an empty stdout. It did not recur in 200 runs under load, so the test now prints the script's stderr when it does.
<!-- /ANCHOR:limitations -->

---
