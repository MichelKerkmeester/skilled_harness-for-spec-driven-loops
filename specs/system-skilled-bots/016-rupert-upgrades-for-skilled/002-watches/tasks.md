---
title: "Tasks: Phase 2: watches"
description: "The ordered tasks of phase 002-watches. Each task names its file and the command that proves it."
trigger_phrases:
  - "watches tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches"
    last_updated_at: "2026-12-30T09:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-watches"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: watches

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. Paths are relative to the repository root unless they start with `backend/` or `specs/`, which lie under `.skilled/skills/system-skilled-bots/` and `specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/` in this list's short form.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the precheck env, the child guard and the state write helper (`backend/lib/runner.ts`, `backend/lib/dispatch.ts`, `.skilled/bin/bots.cjs`, `backend/lib/state-root.ts`). Verify: `rg -n "const precheckEnv = commonEnv|function isBotChild|const CHILD_REFUSED_VERBS|export function writeStateFile" .skilled/skills/system-skilled-bots/backend/lib/runner.ts .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints four lines.
- [x] T002 Read the settled lead decisions in `spec.md` section 10 before the build (`specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md`). Verify: `rg -n "None for the operator|Settled by the lead on 2026-12-30" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md` prints the line and the three decisions.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the `watches` folder to the identity state paths (`backend/lib/state-root.ts`). Verify: `rg -n "watches" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints the folder line.
- [x] T004 Create the watch module with rule validation, the reading run, the four states and the cooling restart into a new lasting period (`backend/lib/watch.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck` exits 0.
- [x] T005 Add the `watch check` verb, its usage line, its dispatch and its child write refusal (`.skilled/bin/bots.cjs`). Verify: `node .skilled/bin/bots.cjs help watch` prints a line naming `watch check`.
- [x] T006 Pass the resolved state root and identity into the precheck env under `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, these two names only, with no secret and no other variable added (`backend/lib/runner.ts`). Verify: `rg -n "SKILLED_BOTS_STATE_ROOT|SKILLED_BOTS_IDENTITY" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints both names in the precheck env.
- [x] T007 Add unit tests for rule validation, states, thresholds, cooling restart into a new lasting period, missing readings, record mode and file mode (`backend/tests/watch.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts` exits 0.
- [x] T008 Add CLI, precheck skip and dispatch, pinned state root and child refusal tests (`backend/tests/cli-watch.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cli-watch.vitest.ts` exits 0.
- [x] T009 Assert the `watches` folder name in the state layout test (`backend/tests/state-root.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/state-root.vitest.ts` exits 0 and `rg -n "watches" .skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` prints a line.
- [x] T010 Add the record-only watch recipe definition and metadata that take the command as a required `watch_command` value the operator fills in (`assets/recipes/watch-check/bot.txt`, `assets/recipes/watch-check/recipe.json`). Verify: `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: watch-check` and exits 0.
- [x] T011 Add `watch-check` to the shipped recipe list and count (`backend/tests/recipe-gate.vitest.ts`). Verify: `rg -n "watch-check" .skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` prints the list line.
- [x] T012 Seed a record-only rule and reading command for the watch recipe smoke run (`backend/tests/recipe-smoke.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/recipe-smoke.vitest.ts` exits 0.
- [x] T013 List the watch recipe and its record-only start in the recipe README (`assets/recipes/README.md`). Verify: `rg -n "watch-check" .skilled/skills/system-skilled-bots/assets/recipes/README.md` prints the table row and the record-only note.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Run the new watch tests, the recipe gate and the recipe smoke test on macOS (`backend/tests`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/watch.vitest.ts tests/cli-watch.vitest.ts tests/state-root.vitest.ts tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0.
- [x] T015 Run the same tests on Linux (`backend/tests`). Verify: the same command in a Linux checkout exits 0 and prints no failed test.
- [x] T016 Document the watch check, the rule keys, the record-only start, the state folder and the child refusal in the user guide (`USER-GUIDE.md`). Verify: `rg -n "bots watch check|watches/|child-write-refused.*watch|watch check" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints the new section lines.
- [x] T017 Add the watch feature entry and update the catalog and state layout (`feature-catalog/feature-catalog.md`, `skilled-bot-execution/feature-catalog/runs/watch-check.md`, `feature-catalog/foundations/state-layout.md`). Verify: `rg -n "watch-check|watches" .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/runs/watch-check.md .skilled/skills/system-skilled-bots/feature-catalog/foundations/state-layout.md` prints lines from all three.
- [x] T018 Add the manual scenario under the next free BOT number for the record-only and firing precheck (`skilled-bot-execution/manual-testing-playbook/manual-run/watch-check-gates-a-run.md`, `manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n "watch" .skilled/skills/system-skilled-bots/manual-testing-playbook` prints the scenario row and heading.
- [x] T019 Add the changelog file of the next version under `changelog/` and bump the hub version to match it (`changelog/`, `SKILL.md`, `description.json`, `hub-router.json`, `mode-registry.json`). Verify: `rg -n "watch" .skilled/skills/system-skilled-bots/changelog` prints the changelog file of the next version and its watch line.
- [x] T020 Validate this packet in strict mode (`specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches --strict` prints `RESULT: PASSED`.
- [x] T021 Prove no scheduler file changed (`backend/lib/installer.ts`, `backend/lib/plist-render.ts`, `backend/lib/cron-translator.ts`). Verify: `git diff --name-only -- .skilled/skills/system-skilled-bots/backend/lib/installer.ts .skilled/skills/system-skilled-bots/backend/lib/plist-render.ts .skilled/skills/system-skilled-bots/backend/lib/cron-translator.ts` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The new watch tests and recipe gate pass on macOS and Linux and strict validation prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Parent Spec**: See `../spec.md`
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

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in `spec.md`. Verify: `rg -n "REQ-00" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md` prints every requirement row.
- [x] CHK-002 [P0] Technical approach defined in `plan.md`. Verify: `rg -n "watch.ts|writeStateFile|precheck" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/plan.md` prints the module, the reused writer and the precheck path.
- [x] CHK-003 [P1] Dependencies identified and available. Verify: `cd .skilled/skills/system-skilled-bots/backend && node --version && npm ls vitest --depth=0` exits 0.
- [x] CHK-004 [P0] Lead decisions are recorded in `spec.md` section 10 before `runner.ts` changes. Verify: `rg -n "None for the operator|Settled by the lead on 2026-12-30" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md` prints the line and the three decisions.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Typecheck passes. Verify: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck` exits 0.
- [x] CHK-011 [P0] No console errors or warnings in a quiet check. Verify: a `bots watch check` run prints only `[SILENT]` on stdout and writes nothing to stderr.
- [x] CHK-012 [P1] Rule errors use the named refusals `watch-rule-missing` and `watch-rule-invalid`. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts tests/cli-watch.vitest.ts` exits 0 and names both reasons.
- [x] CHK-013 [P1] Code follows the module comment and header pattern of `backend/lib`. Verify: `head -20 .skilled/skills/system-skilled-bots/backend/lib/watch.ts` prints the module header comment.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] Manual scenario under the next free BOT number passes. Verify: the recorded transcript in the manual playbook report folder shows every expected signal and `exit=0`.
- [x] CHK-022 [P1] Edge cases tested: missing reading, timeout, invalid JSON, exact fire threshold, exact clear threshold and between thresholds. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts` exits 0 and names the cases.
- [x] CHK-023 [P1] Error scenarios validated: missing rule, unknown key, unsafe id, wrong clear side and child write refusal. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cli-watch.vitest.ts tests/watch.vitest.ts` exits 0.
- [x] CHK-024 [P0] The new tests and recipe tests pass on macOS and Linux. Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/watch.vitest.ts tests/cli-watch.vitest.ts tests/state-root.vitest.ts tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 on both systems.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet adds a feature and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets in the watch module or its tests. Verify: `rg -n "secret|token|password" .skilled/skills/system-skilled-bots/backend/lib/watch.ts` prints no credential value.
- [x] CHK-031 [P0] Rule input validation covers unsafe id, unknown keys, non-numeric thresholds and wrong threshold side. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts` exits 0.
- [x] CHK-032 [P1] State file mode is 0600 and the raw reading is never printed or stored. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts tests/cli-watch.vitest.ts` exits 0 and the mode case asserts 0o600.
- [x] CHK-033 [P1] A bot child cannot write watch state with `bots watch check`. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cli-watch.vitest.ts` exits 0 and asserts `bots: child-write-refused`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan, tasks and acceptance criteria agree on the rule keys and states. Verify: `rg -n "fire_at|clear_at|lasting_seconds|cooling_seconds|armed|lasting|fired|cooling" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/plan.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/tasks.md` prints the same keys and states.
- [x] CHK-041 [P1] Code comments describe why the state changes and name no phase or requirement id. Verify: `rg -n "phase|REQ-|T0[0-9][0-9]" .skilled/skills/system-skilled-bots/backend/lib/watch.ts` prints nothing.
- [x] CHK-042 [P1] User guide, feature catalog, manual playbook and changelog are updated. Verify: `rg -n "watch" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/runs/watch-check.md .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/changelog` prints lines from all four.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files stay in `scratch/` only. Verify: `git status --short` shows no untracked test output outside `scratch/`.
- [x] CHK-051 [P1] `scratch/` is cleaned before completion. Verify: `ls -A specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/scratch` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 10/10 |
| P1 Items | 12 | 12/12 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-31
<!-- /ANCHOR:summary -->

---
