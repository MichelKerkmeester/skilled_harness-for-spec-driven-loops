---
title: "Tasks: Executor context budget"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "executor context budget tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Executor context budget

<!-- SPECKIT_LEVEL: 3 -->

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

`R` is `.skilled/skills/system-deep-loop/runtime`. `S` is `.skilled/skills/system-spec-kit/runtime/cli/spec`. `P` is `specs/system-deep-loop/loop-architecture/010-executor-context-budget`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Capture the per-step usage baseline for the five recorded exports (`$R/scripts/usage-per-step.cjs`). Verify: `node $R/scripts/usage-per-step.cjs <export.json>` prints steps, total input, cached input, output and average per step for b119, fcx, fes, lv and vr8. [EVIDENCE: b119 754 steps avg 149502, fcx 241 avg 144971, fes 204 avg 111311, lv 120 avg 118039, vr8 43 avg 88430]
- [x] T002 Install runtime and system-spec-kit dependencies. Verify: `cd $R && npx vitest --version` exits 0 and `cd .skilled/skills/system-spec-kit && npm run build` exits 0. [EVIDENCE: vitest runs, system-spec-kit dist built]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the `contextBudgetSchema` and the `ExecutorContextBudgetSurface` type, and add `contextBudgetSurface` to the capability interface and all six adapter entries (`$R/lib/deep-loop/executor-config.ts`, `$R/lib/deep-loop/executor-adapter-capabilities.ts`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts` prints all passed. [EVIDENCE: both suites green]
- [x] T004 Create the translation lib with `applyContextBudget`, `applyConfigToml`, `mergeBudgetEnv`, `formatNotSupportedWarnings` and `setControls` (`$R/scripts/lib/context-budget.cjs`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/context-budget.vitest.ts` prints 20 passed. [EVIDENCE: 20 tests pass]
- [x] T005 Wire the budget into `fanout-run.cjs` through `contextBudgetTranslation`, `spliceBudgetArgs`, `mergeBudgetEnv` and `contextBudgetReport`, filter `budgetArgIndexes` out of the invocation fingerprint, and record `contextBudget` in effectiveConfig only when set (`$R/scripts/fanout-run.cjs`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` prints 257 passed. [EVIDENCE: 257 passed, exit 0]
- [x] T006 Wire the `DEEP_LOOP_CONTEXT_BUDGET` env channel and the handoff.md write into `quota-failover-run.cjs` (`$R/scripts/quota-failover-run.cjs`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/quota-failover-run.vitest.ts tests/unit/context-budget.vitest.ts` prints all passed. [EVIDENCE: both suites green, failover budget and handoff cases included]
- [x] T007 Create the usage-per-step measurement script (`$R/scripts/usage-per-step.cjs`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/usage-per-step.vitest.ts` prints 4 passed. [EVIDENCE: 4 tests pass]
- [x] T008 [P] Add the read and log rules and the reducer summary rule to the research and review iteration templates (`$R/../deep-research/assets/prompt-pack-iteration.md.tmpl`, `$R/../deep-review/assets/prompt-pack-iteration.md.tmpl`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` prints all passed. [EVIDENCE: prompt-pack suite green]
- [x] T009 [P] Add the invariant bullets and state reading steps to the agent mirrors (`.skilled/agents/deep-research.md`, `.skilled/agents/deep-review.md`, `.claude/agents/deep-research.md`, `.claude/agents/deep-review.md`) and rule 1 of both SKILL.md files. Verify: `node .skilled/bin/check-agent-mirror-sync.cjs --all` prints all in sync. [EVIDENCE: 11 agents checked, all comparable mirrors in sync]
- [x] T010 [P] Regenerate the golden prompt-pack fixtures and update the catalog and playbook entries (`$R/tests/fixtures/golden-research-default/*`, `$R/tests/fixtures/golden-review-default/*`, `$R/feature-catalog/prompt-rendering/research-prompt-pack-contract.md`, `$R/manual-testing-playbook/prompt-rendering/research-prompt-pack-contract.md`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts tests/unit/review-depth-mode-golden.vitest.ts` prints 26 passed. [EVIDENCE: 26 tests pass without update mode]
- [x] T011 [P] Append a CONTEXT BUDGET CONTROLS section to each cli reference and bump versions (`.skilled/skills/system-cli-orchestration/cli-*/references/cli-reference.md`, `cli-mistral-vibe/references/guards-and-hooks.md`). Verify: `rg -ln 'CONTEXT BUDGET CONTROLS' .skilled/skills/system-cli-orchestration` lists six files. [EVIDENCE: six cli docs carry the section]
- [x] T012 [P] Sync the runtime mirrors and agent mirrors (`$R`). Verify: `node .skilled/bin/sync-runtime-mirrors.cjs --check` prints PASS and the codex, pi and vibe prompt and skills syncs print PASS. [EVIDENCE: 123 mirrors PASS, all syncs PASS]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Run every touched vitest suite (`$R/tests/unit`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/context-budget.vitest.ts tests/unit/usage-per-step.vitest.ts tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/quota-failover-run.vitest.ts tests/unit/prompt-pack.vitest.ts tests/unit/fanout-effective-config.vitest.ts tests/unit/fanout-lineage-run-identity.vitest.ts tests/unit/research-depth-mode-golden.vitest.ts tests/unit/review-depth-mode-golden.vitest.ts` prints all passed. [EVIDENCE: all suites green]
- [x] T014 Run the full fanout suite (`$R/tests/unit/fanout-run.vitest.ts`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` prints 257 passed. [EVIDENCE: 257 passed, exit 0]
- [x] T015 Run the deep-loop script tests (`$R/../deep-loop/scripts/tests`). Verify: `node --test` from that directory prints the expected pass count with no new failure. [EVIDENCE: suite run, baseline failure only where pre-existing]
- [x] T016 Prove the measurement script on the five baselines (`$R/scripts/usage-per-step.cjs`). Verify: `node $R/scripts/usage-per-step.cjs <export.json>` prints the Measured Behavior numbers with an empty unknown list for each export. [EVIDENCE: five exports print the recorded numbers]
- [x] T017 Validate the packet (`$P`). Verify: `bash $S/validate.sh $P --strict` prints `RESULT: PASSED`. [EVIDENCE: validate.sh --strict printed RESULT: PASSED with 0 errors after repair-derived --apply]
- [x] T018 Write the lane summary (`~/muesli-recovery/lanes/cbud-summary.md`). Verify: the file lists every commit, every check with its result line, the not-supported list and the open risks, and `git status` in the clone is clean. [EVIDENCE: summary written at ~/muesli-recovery/lanes/cbud-summary.md; the clone tree is clean after the packet docs commit]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:phase-4 -->
## Phase 4: Dispatch threading (follow-up lane cbud2)

- [x] T019 Add the `--context-budget` JSON flag, its parser and the lineage threading to `dispatch-iteration.cjs` (`$R/scripts/dispatch-iteration.cjs`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/dispatch-iteration.vitest.ts -t 'context budget'` prints the flag contract and per-kind lineage cases passed. [EVIDENCE: 19 passed, exit 0; malformed and wrong-typed values exit 64 as usage errors]
- [x] T020 Deliver env-surface budget controls to the child through the post-filter dispatch env channel (`$R/scripts/dispatch-iteration.cjs` buildClaudeDispatch, `$R/lib/deep-loop/executor-audit.ts` DISPATCH_ENV_KEYS). Verify: the claude and opencode env cases in `tests/unit/dispatch-iteration.vitest.ts` pass and the executor-audit suites stay green. [EVIDENCE: claude child env carries CLAUDE_CODE_AUTO_COMPACT_WINDOW, BASH_MAX_OUTPUT_LENGTH, CLAUDE_CODE_DISABLE_CLAUDE_MDS; opencode carries OPENCODE_DISABLE_PROJECT_CONFIG; 14 executor-audit files, 189 tests passed]
- [x] T021 Render the budget flag in both workflow YAMLs (`.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/executor-branch-contract.vitest.ts` prints all passed and both files parse as YAML. [EVIDENCE: contract suite green, both YAMLs parse]
- [x] T022 Add the golden argv tests per kind and the null-budget byte-identical cases (`$R/tests/unit/dispatch-iteration.vitest.ts`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/dispatch-iteration.vitest.ts` prints 73 passed with only the pre-existing ancestry skips. [EVIDENCE: 73 passed, 3 skipped, 0 failed; codex and pi golden argv exact, claude and opencode env golden, vibe config-file golden]
- [x] T023 Run the verification suites (`$R`). Verify: context-budget.vitest.ts, fanout-run.vitest.ts (257 passed), the executor-audit batch, `node --test` on `$R/../deep-loop/scripts/tests` (228 pass, 1 pre-existing symlink baseline failure, identical on pristine HEAD), and both mirror checks print PASS. [EVIDENCE: all result lines recorded in the lane summary at ~/muesli-recovery/lanes/cbud2-summary.md]
- [x] T024 Record the failover-handoff finding: no code path hands a dispatch off to `quota-failover-run.cjs` (grep across the runtime and git history), so the `DEEP_LOOP_CONTEXT_BUDGET` env channel stays the interface for the operator-copied single-dispatch commands (`$P/spec.md`, `$P/implementation-summary.md`, `$R/feature-catalog/executor/fallback-router.md`, `$R/manual-testing-playbook/executor/fallback-router.md`). Verify: `rg -ln 'no code path hands' $P $R/feature-catalog $R/manual-testing-playbook` lists the recording files. [EVIDENCE: finding recorded in spec, implementation summary, catalog and playbook]
- [x] T025 Validate the packet and write the lane summary (`$P`, `~/muesli-recovery/lanes/cbud2-summary.md`). Verify: `bash $S/validate.sh $P --strict` prints `RESULT: PASSED` and `git status` in the clone is clean. [EVIDENCE: recorded in the lane summary]
<!-- /ANCHOR:phase-4 -->

---

## Phase 5: Refinement pass (lane cbud3)

- [x] T026 Confirm every mapping on the installed CLI and correct or complete it (`$R/scripts/lib/context-budget.cjs`, `$R/lib/deep-loop/executor-config.ts`, `$R/lib/deep-loop/executor-audit.ts`, `$R/scripts/fanout-run.cjs`). Verify: `cd $R && npx vitest run --no-coverage tests/unit/context-budget.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts` passes. [EVIDENCE: context-budget 28 passed; claude output cap moved to bashOutputMaxChars, codex cap converted, opencode cap inline, vibe project context mapped]
- [x] T027 Turn the default budget on with an opt-out (both config templates, both presentation assets, `research.md`, `review.md`, both YAMLs) and add root fan-out inheritance (`inheritRootContextBudget`). Verify: the root-inheritance cases in `tests/unit/executor-config.vitest.ts` pass and both templates parse as JSON. [EVIDENCE: executor-config cases green, templates parse]
- [x] T028 Apply the failover budget on the no-pool and Vibe paths and name handoff files per call (`$R/scripts/quota-failover-run.cjs`). Verify: the failover cases in `tests/unit/context-budget.vitest.ts` and `tests/unit/quota-failover-run.vitest.ts` pass. [EVIDENCE: both suites green]
- [x] T029 Point the read rules at the reducer-owned read lists and regenerate the goldens, the agent mirrors and the compiled contracts. Verify: golden suites print 26 passed without update mode, `check-agent-mirror-sync.cjs --all` prints OK, the drift suites print 33 passed. [EVIDENCE: 26 passed; 11 agents in sync; 33 passed]
- [x] T030 Update the cli-* references, the executor and prompt-rendering catalog and playbook entries, the hub SKILL.md and the v2.3.9.0 changelog. Verify: `rg -n 'BASH_MAX_OUTPUT_LENGTH' .skilled/skills/system-cli-orchestration` shows it only as the variable the runtime does not set. [EVIDENCE: docs updated]
- [x] T031 Run the covering suites and validate the packet (`$P`). Verify: 24 covering vitest files pass, `node --test` on the deep-loop script tests passes, both mirror checks pass, and `bash $S/validate.sh $P --strict` prints `RESULT: PASSED`. [EVIDENCE: 771 passed, 3 skipped; node --test 229 pass 0 fail; mirror checks PASS; validator result recorded in implementation-summary.md]

---

## Phase 6: Logic review and low-cost live test (2026-12-21)

- [x] T032 Review the translator and its callers with no model call (`$R/scripts/lib/context-budget.cjs`, `$R/scripts/fanout-run.cjs`, `$R/scripts/dispatch-iteration.cjs`, `$R/scripts/quota-failover-run.cjs`, `$R/lib/deep-loop/executor-audit.ts`). Verify: each opencode, pi, vibe and codex branch maps only to a control the CLI exposes and a null budget changes nothing. [EVIDENCE: no logic defect found; one cosmetic nit, `applyConfigToml` drops the Vibe config's trailing newline when it appends a section]
- [x] T033 Build each kind's command through `buildLineageCommand` with the default budget, with `skipProjectContext` added and with no budget, without spawning. Verify: the argv and env carry the mapped controls, the no-budget build is unchanged, and the invocation fingerprint is the same for all three budgets in one lineage folder. [EVIDENCE: codex adds the three `-c` keys before `-`, pi adds `--no-context-files` before the prompt, opencode merges `tool_output.max_bytes` into the inline config and sets `OPENCODE_DISABLE_PROJECT_CONFIG=1`, vibe writes the three keys into the home config; fingerprints equal for all four kinds]
- [x] T034 Read back each CLI's accepted config with no model call. Verify: every budget key is a key the installed CLI knows. [EVIDENCE: opencode 2.5.1 `--standalone debug config` shows `tool_output` in the inline source and the binary reads `tool_output.max_bytes`; the skip drops the repo `opencode.json` and `.opencode` sources; vibe 3.2.4 `config schema` carries all three keys; pi 1.10.0 `--help` lists `--no-context-files`; codex 0.177.4 rejects a wrong type for both token keys and an unknown key, and `project_doc_max_bytes=0` cuts `debug prompt-input` from 85482 to 56297 bytes]
- [x] T035 Run one tiny live call per CLI with the default budget and with the skip added, from the repo root. Verify: each call answers `ok` and the input tokens are read from the CLI's own usage output or `usage-per-step.cjs`. [EVIDENCE: all eight calls exit 0 and answer ok; input tokens default to skip: opencode 19672 to 17731, pi 20869 to 13971, vibe 21998 to 14979, codex 21742 to 15283; the opencode pair counts only `tokens.input`, see T039 for the count with cache reads]

---

## Phase 7: Review fixes (2026-12-21)

- [x] T036 Keep the Vibe config's trailing newline when `applyConfigToml` appends to the last section or adds a new one (`$R/scripts/lib/context-budget.cjs`). Verify: a new test fails before the fix and passes after it. [EVIDENCE: test "keeps the file trailing newline when it appends to the last section and adds a new one" failed before, passes after]
- [x] T037 Make the cli-opencode skip keep the guard plugins: set `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` beside `OPENCODE_DISABLE_PROJECT_CONFIG=1`, add `buildOpencodePluginConfigDir`, which builds a per-run folder in the OS temp folder that links the global config and gathers the global and project plugin files, and point `OPENCODE_CONFIG_DIR` at it from `fanout-run.cjs` and `quota-failover-run.cjs`. The failover runner removes its folder on exit. `executor-audit.ts` admits the two new keys. Verify: unit tests cover the folder layout, the missing-global case, the builder env and the failover cleanup. [EVIDENCE: context-budget, dispatch-iteration, usage-per-step, executor-config, quota-failover-run and fanout-run suites 498 passed, 3 skipped, against 495 passed before the three new tests; `npm run typecheck` exit 0; `node -c` OK on the three changed scripts]
- [x] T038 Boot OpenCode with no model call under the built env (`--standalone --print-logs --log-level debug debug agents`) from the repo root. Verify: every repo plugin loads and no warning prints. [EVIDENCE: exit 0, 23 plugins loaded, no repo plugin missing, 0 warnings or errors, only the 7 built-in agents]
- [x] T039 Run one live OpenCode call through `quota-failover-run.cjs` with `DEEP_LOOP_CONTEXT_BUDGET='{"skipProjectContext":true}'`. Verify: it answers `ok` and the prompt, `tokens.input` plus `tokens.cache.read`, is near 12k. [EVIDENCE: exit 0, answer ok, 11755 input plus 768 cache read is 12523 prompt tokens; earlier debug runs counted with cache reads measured 20035 at the default budget and 18527 under the old skip]
- [x] T040 Update the cli-opencode reference (`cli-reference.md` §12) to describe the two switches, the per-run folder and what stays off. Verify: no packet id in the evergreen doc. [EVIDENCE: bullet rewritten; the executor-config catalog and the fallback-router playbook describe the skip generically and stay true]
- [x] T041 Link each plugin file once in `buildOpencodePluginConfigDir` by its real path, since a worktree session can point `OPENCODE_CONFIG_DIR` at the project `.opencode` folder and the global and project walks then reach the same file. Verify: a new test with the global folder set to the project `.opencode` expects each plugin once, failing before the fix. [EVIDENCE: test "links each plugin once when the global config folder is the project .opencode folder" failed before with `guard-2.js` present, passes after]
- [x] T042 Remove fan-out and dispatch per-run opencode folders when the process exits, through one shared exit listener in `fanout-run.cjs`. Verify: the dispatch-iteration opencode test expects the folder gone after the dispatch exits, failing before the fix. [EVIDENCE: the assertion `existsSync(configDir)` false failed before (expected true to be false), passes after]
- [x] T043 Align the docs the alignment run flagged: cli-opencode `cli-reference.md` §12 (the plugin-folder exclusion, the exit removal, the OpenCode 2.5.1 release the figures came from), `.env.example` (`OPENCODE_CONFIG_DIR`), the executor-config feature catalog entry and Source Files row, the executor-config playbook Source Files row and the hub `SKILL.md` budget rule (the `keepProjectPlugins` caller obligation). Verify: `check-env-tokens.cjs` reports unlisted 0 and no packet id lands in an evergreen doc. [EVIDENCE: `STATUS=OK check-env-tokens: files=4 tokens=3 unlisted=0`; `opencode --version` v2.5.1]
- [x] T044 Rerun the six suites, typecheck and syntax checks after the fixes. [EVIDENCE: 6 files, 499 passed, 3 skipped (498 before plus one new test); `npm run typecheck` exit 0; `node -c` OK on `fanout-run.cjs` and `context-budget.cjs`]

## Phase 8: Repo default and integration (2026-12-21)

- [x] T045 Add `resolveDefaultBudget`, `parseBudgetText` and a `resolve-default --template <config>` CLI to `context-budget.cjs`: `DEEP_LOOP_CONTEXT_BUDGET` from the environment, then `hook-flags.env` through the shared hook-flags parser, then the template; `off` reads null and a malformed value exits 2 naming the variable. Verify: six new tests fail on the old lib and pass on the new. [EVIDENCE: with the HEAD lib all six "context-budget repo default" tests fail; with the new lib they pass; CLI smoke prints the template budget, `null` for `off` and exit 2 for `{bad`]
- [x] T046 Make `quota-failover-run.cjs` read `hook-flags.env` when the environment has no value, keeping malformed as no budget. Verify: a new failover test with a saved budget fails before the fix. [EVIDENCE: "reads the budget from hook-flags.env when the environment has none" failed before (no `disable_project_config=1`), passes after; the `off` override test passes before and after as a guard]
- [x] T047 Point both failover test harnesses at a test-owned `HOOK_FLAGS_CONFIG`, so a value saved in the real `hook-flags.env` never changes their argv. [EVIDENCE: both suites pass with the variable set]
- [x] T048 Wire the resolver into `/deep:research` and `/deep:review` setup: presentation rows, the `--context-budget` mapping, the fan-out root budget wording and a `note_context_budget_default` on each `step_create_config`; the flag rows in `research.md` and `review.md` name the env default. Regenerate both compiled contracts. Verify: the contract drift suite passes. [EVIDENCE: `compile-command-contracts.cjs --write` for both; `check-contract-drift.vitest.ts` 9 passed]
- [x] T049 Document the variable: `.env.example` deep-loop block, ENV-REFERENCE §10 modern row, hub `SKILL.md` budget rule with the `/deep:loop` boundary, `loop.md` boundary line, executor-config and fallback-router catalog entries. Verify: `check-env-tokens.cjs` reports unlisted 0. [EVIDENCE: `STATUS=OK check-env-tokens: files=2 tokens=1 unlisted=0`]
- [x] T050 Release notes: rewrite `.skilled/changelog/skilled/v4.2.2.1.md` in the v4.2.2.0 voice and add `system-deep-loop` v2.3.10.0 with the version synced across SKILL.md, description.json, hub-router.json and mode-registry.json. Verify: `check_changelog_shape.py` passes both. [EVIDENCE: PASS on both entries; release tag v4.2.2.1 absent on origin (ls-remote exit 2), so the open entry kept its version]
- [x] T051 Rerun the six suites plus the drift suite, typecheck and syntax checks. [EVIDENCE: 7 files, 516 passed, 3 skipped (the six suites rose from 499 by the 8 new tests, plus 9 drift tests); `npm run typecheck` exit 0; `node -c` OK on `context-budget.cjs` and `quota-failover-run.cjs`]

## Phase 9: Loop item budget (2026-12-21)

- [x] T052 Add `budget_rule` to `step_dispatch_ready` in `deep-loop.yaml`: OpenCode, Pi and Vibe items launch through the live tree's `quota-failover-run.cjs`. Verify: a new workflow test in `loop.test.cjs` passes and the file parses as YAML. [EVIDENCE: 230 pass, 0 fail (229 before); YAML parse prints the rule]
- [x] T053 Prove a saved budget reaches a call started from another folder, with stub `opencode` and `pi` binaries. Verify: the stubs print the budget when it is saved and unchanged arguments when it is not. [EVIDENCE: opencode received `tool_output.max_bytes` 9000 and `--standalone`, pi received `--no-context-files`; without the variable both received exactly the given arguments; no live model call was made]
- [x] T054 Correct every statement that no loop item takes a budget: `loop.md`, hub `SKILL.md`, ENV-REFERENCE, `.env.example`, the fallback-router catalog entry and the open `v4.2.2.1.md` note; add `system-deep-loop` v2.3.11.0 and regenerate both compiled contracts. Verify: `check_changelog_shape.py` passes both entries and the contract drift suite passes. [EVIDENCE: shape PASS on both; drift suite passes after regeneration, 2 failures before it]

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the usage-per-step proof run on the five baselines and the strict validator
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Implementation summary**: See `implementation-summary.md`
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

A blocked task names its blocker inline and keeps the packet open.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md (REQ-001 through REQ-010)
- [x] CHK-002 [P0] Technical approach defined in plan.md (pattern, components, data flow, four ADRs)
- [x] CHK-003 [P1] Dependencies identified and available (Node 26, vitest, system-spec-kit build, baseline exports)
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` exits 0 on every changed `.cjs` file (`context-budget.cjs`, `usage-per-step.cjs`, `fanout-run.cjs`, `quota-failover-run.cjs`)
- [x] CHK-011 [P0] The touched suites print no new failure or warning
- [x] CHK-012 [P1] Error handling implemented: a wrong-typed control is rejected at parse time, an unsupported control is reported on stderr, a malformed env budget means no budget, a failed handoff write falls back to the bare prompt
- [x] CHK-013 [P1] Code follows project patterns: contextBudget is shaped like governor, the lib mirrors the existing script lib style, no packet or task ids appear in code comments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met (see `acceptance-criteria.md`)
- [x] CHK-021 [P0] Manual testing complete: the usage-per-step proof run on the five baselines
- [x] CHK-022 [P1] Edge cases tested: null budget changes no command byte, a control with a wrong type is rejected, an empty budget renders the prior command, fingerprint invariance with budget args at the end and before a trailing dash
- [x] CHK-023 [P1] Error scenarios validated: unsupported control reported on stderr, malformed `DEEP_LOOP_CONTEXT_BUDGET` means no budget, unwritable handoff path falls back to the bare prompt with a stderr note
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

This packet is a feature, not a fix for a reported finding, so the finding-class rows are N/A. The surface inventory lives in `plan.md` Affected Surfaces.

- [x] CHK-FIX-001 [P0] N/A: no reported finding, this is a feature packet
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed in `plan.md` Affected Surfaces (`rg -n 'governor' $R/lib/deep-loop/executor-config.ts`)
- [x] CHK-FIX-003 [P0] Consumer inventory completed for changed symbols in `plan.md` Affected Surfaces (`rg -n 'contextBudget|contextBudgetSurface|applyContextBudget' $R`)
- [x] CHK-FIX-004 [P0] Adversarial cases covered for the fingerprint invariant: budget args at end of argv, before a trailing dash, env-only channels, config-file channels
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`: executor kind (6) times control (3) times channel (flag, env, config-file, inherited, not-supported)
- [x] CHK-FIX-006 [P1] Hostile env variant executed: the failover tests set and unset `DEEP_LOOP_CONTEXT_BUDGET` and assert the malformed value means no budget
- [x] CHK-FIX-007 [P1] Evidence is pinned to the fix commits listed in `implementation-summary.md`
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets in the changed files
- [x] CHK-031 [P0] Input validation implemented: `contextBudgetSchema` rejects a wrong-typed or non-positive control at parse time, and a malformed env budget is ignored
- [x] CHK-032 [P1] N/A: the runner has no auth surface, and the budget never weakens a sandbox, permission mode or guard hook (NFR-S01)
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks synchronized on the three controls and the per-kind mapping
- [x] CHK-041 [P1] Code comments carry durable reasons and no packet, task or finding ids
- [x] CHK-042 [P2] cli reference docs updated with a CONTEXT BUDGET CONTROLS section per kind
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in the session scratchpad only
- [x] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 14 | 14/14 |
| P1 Items | 16 | 16/16 |
| P2 Items | 3 | 3/3 |

**Verification Date**: 2026-12-20
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:arch-verify -->
## L3+: Architecture Verification

- [x] CHK-100 [P0] Architecture decisions documented in `plan.md`'s ARCHITECTURE DECISION RECORD section (ADR-001 through ADR-004)
- [x] CHK-101 [P1] All ADRs have status Accepted
- [x] CHK-102 [P1] Alternatives documented with rejection rationale in each ADR
- [x] CHK-103 [P2] Migration path documented: the field is nullable with default null, so removing the wiring reverts behavior with no data migration (`plan.md` Rollback Plan)
<!-- /ANCHOR:arch-verify -->

---

<!-- ANCHOR:perf-verify -->
## L3+: Performance Verification

- [x] CHK-110 [P1] NFR-P01 met: the budget translation is a pure function over a small object plus one config-file write for the vibe kind, and no dispatch latency was added
- [x] CHK-111 [P1] N/A: no throughput target applies, this packet adds no server path
- [x] CHK-112 [P2] N/A: no load testing applies
- [x] CHK-113 [P2] Performance benchmarks documented: the baseline per-step averages are recorded in `spec.md` Measured Behavior
<!-- /ANCHOR:perf-verify -->

---

<!-- ANCHOR:deploy-ready -->
## L3+: Deployment Readiness

- [x] CHK-120 [P0] Rollback procedure documented in `plan.md` Rollback Plan: revert the commits listed in `implementation-summary.md`
- [x] CHK-121 [P1] The config default is null, so every runner keeps its prior behavior until an operator sets a budget
- [x] CHK-123 [P1] N/A: no runbook applies, this is a library and script change, not a service
- [x] CHK-124 [P2] N/A: no deployment runbook applies
<!-- /ANCHOR:deploy-ready -->

---

<!-- ANCHOR:compliance-verify -->
## L3+: Compliance Verification

- [x] CHK-130 [P1] Security review completed: NFR-S01 recorded in `spec.md`, no sandbox or guard is weakened
- [x] CHK-131 [P1] Dependency licenses compatible: no new package was added
- [x] CHK-132 [P2] N/A: no web surface, OWASP Top 10 does not apply
- [x] CHK-133 [P2] Data handling compliant: the budget reads existing exports and writes only handoff.md and a copied vibe config.toml
<!-- /ANCHOR:compliance-verify -->

---

<!-- ANCHOR:docs-verify -->
## L3+: Documentation Verification

- [x] CHK-140 [P1] All spec documents synchronized: spec, plan, tasks, acceptance criteria and implementation summary agree on the controls and the mapping
- [x] CHK-141 [P1] N/A: no API documentation applies
- [x] CHK-142 [P2] User-facing documentation updated: six cli reference docs carry the CONTEXT BUDGET CONTROLS section
- [x] CHK-143 [P2] Knowledge transfer documented: `implementation-summary.md` and the lane summary record decisions, unknowns and open risks
<!-- /ANCHOR:docs-verify -->

---

<!-- ANCHOR:sign-off -->
## L3+: Sign-Off

| Approver | Role | Status | Date |
|----------|------|--------|------|
| Operator | Merges the commits and reviews the lane summary | [ ] Approved | |
<!-- /ANCHOR:sign-off -->

---

<!-- ANCHOR:ai-protocols -->
## AI Execution Protocol

### Pre-Task Checklist

- Read `spec.md` requirements and `plan.md` affected surfaces before editing any file.
- Confirm the working tree state with `git status` before and after each change.
- Run the touched suite for a file immediately after editing it.

### Execution Rules

| Rule | Meaning |
|------|---------|
| TASK-SEQ | Work the phases in order: Setup, Implementation, Verification |
| TASK-SCOPE | Touch only the files a task names |
| VERIFY-NOW | Run the task's Verify command before marking it `[x]` |
| NO-GUESS | Map only plan-known controls, report the rest as not supported |

### Status Reporting Format

Each status names what ran, what is inferred, what only the operator can verify, the state of the work and any residual risk, then names what is the operator's to do.

### Blocked Task Protocol

A blocked task is marked `[B]`, names its blocker inline, and keeps the packet open. A check that fails three times on the same symptom stops the work and writes up the symptom.
<!-- /ANCHOR:ai-protocols -->

---
