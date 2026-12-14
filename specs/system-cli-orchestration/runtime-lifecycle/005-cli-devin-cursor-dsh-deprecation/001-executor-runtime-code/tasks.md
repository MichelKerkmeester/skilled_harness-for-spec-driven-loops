---
title: "Tasks: Phase 1: executor-runtime-code"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "executor runtime code tasks"
  - "phase 1 executor runtime code task list"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: executor-runtime-code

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

Every command below uses two variables:

| Variable | Value |
|----------|-------|
| `S` | `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/suite-gate.cjs` |
| `C` | `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs` |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the one missing suite baseline before any edit (`specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/suite-gate.cjs`). Verify: `S bots --record` prints one `baseline suite=bots passed=... failed=...` line and exits 0, and `ls specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/baseline` lists `bots.json` beside the recorded `deep-loop.json`, `cli-dispatch.json` and `advisor.json`.
- [ ] T002 Capture the two residue counts (`specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs`). Verify: `C --area deep-loop` prints `residue area=deep-loop hits=851` and `C --area bots-advisor-dispatch` prints `residue area=bots-advisor-dispatch hits=831`.
- [ ] T003 [P] Split every line the checker matches that does not name an executor kind or belongs to a file phase 004 rebuilds (`specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code/scratch/residue-split.md`). Verify: the file names 17 lines under `.skilled/commands/deep/assets/compiled/`, 1 line in `command-bridges.generated.json` and 20 cursor or editor lines.
- [ ] T004 [P] Capture the pre-edit preview of one lineage per remaining kind (`scratch/preview-<kind>.json`). Verify: `ls specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code/scratch/preview-*.json | wc -l` prints 6.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Remove the three kinds from `EXECUTOR_KINDS`, the per-kind config table, the supported-field table and the model allowlists (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts`). Verify: `rg -n 'cli-devin|cli-cursor|cli-deepseek-harness' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` prints no line and `sed -n 11,18p .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` lists six kinds.
- [ ] T006 Remove the three kinds from the binary, state-directory, transcript, session-environment and state-variable tables (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`). Verify: `rg -n 'cli-devin|cli-cursor|cli-deepseek-harness' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` prints no line.
- [ ] T007 Remove the three command builders, binary probes and `.dsh` patch wiring from the lineage builder (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Verify: `rg -n 'cli-devin|cli-cursor|cli-deepseek-harness' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints no line and `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` exits 0.
- [ ] T008 Remove the three entries from the literal roster and the dispatch switch (`.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs`). Verify: `rg -n 'cli-devin|cli-cursor|cli-deepseek-harness' .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` prints no line and `node --check .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` exits 0.
- [ ] T009 Cut the removed kinds from the unit tests, fixtures and golden defaults that enumerate the roster (`.skilled/skills/system-deep-loop/runtime/tests/unit/**`, `.skilled/skills/system-deep-loop/runtime/tests/{fixtures,integration}/**`). Verify: `S deep-loop` prints `new_failures=0`.
- [ ] T010 Record the known-stale contract pair until phase 004 rebuilds the two copies (`.skilled/skills/system-deep-loop/runtime/tests/unit/check-contract-drift.vitest.ts`). Verify: `cd .skilled/skills/system-deep-loop/runtime && node_modules/.bin/vitest run tests/unit/check-contract-drift.vitest.ts --no-coverage` prints `failed 0`, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` still names both commands as stale.
- [ ] T011 Delete the three stress shims and suites and shrink the matrix to six subjects and 84 cells (`.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/**`). Verify: `ls .skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter | wc -l` prints 12 and `rg -n 'cli-devin|cli-cursor|cli-deepseek-harness' .skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter` prints no line.
- [ ] T012 Cut the removed kinds from both deep-loop skills, their protocol docs, their feature catalogs and the scripts README (`.skilled/skills/system-deep-loop/deep-research/SKILL.md`, `deep-review/SKILL.md`, both `references/protocol/loop-protocol.md`, `runtime/feature-catalog/**`, `deep-review/feature-catalog/**`, `runtime/scripts/README.md`). Verify: `rg -n -i 'cli-devin|cli-cursor|cli-deepseek-harness|deepseek[ _-]harness|\bdevin\b|\bdsh\b' .skilled/skills/system-deep-loop/deep-research .skilled/skills/system-deep-loop/deep-review .skilled/skills/system-deep-loop/runtime/feature-catalog .skilled/skills/system-deep-loop/runtime/scripts/README.md` prints no line.
- [ ] T013 Cut the three single-executor branches and the dry-run prose from the deep command assets and docs (`.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml`, `deep-research-presentation.txt`, `deep-review-presentation.txt`, `.skilled/commands/deep/research.md`, `review.md`). Verify: `rg -n -i 'cli-devin|cli-cursor|cli-deepseek-harness|if_cli_devin|if_cli_cursor|if_cli_deepseek_harness|\bdevin\b|\bdsh\b' .skilled/commands/deep/assets/*.yaml .skilled/commands/deep/assets/*.txt .skilled/commands/deep/research.md .skilled/commands/deep/review.md` prints no line.
- [ ] T014 Remove the three kinds from the bot sandbox, stall, cost and log-format tables (`.skilled/skills/system-skilled-bots/runtime/lib/definition.ts`, `run-cost.ts`, `dispatch.ts`). Verify: `rg -n 'cli-devin|cli-cursor|cli-deepseek-harness|\bdsh\b' .skilled/skills/system-skilled-bots/runtime/lib/definition.ts .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` prints no line.
- [ ] T015 Cut the removed kinds from the four bots suites (`.skilled/skills/system-skilled-bots/runtime/tests/posture.vitest.ts`, `run-cost.vitest.ts`, `dispatch.vitest.ts`, `secrets.vitest.ts`). Verify: `S bots` prints `new_failures=0`.
- [ ] T016 Cut the removed kinds from the bots guide, install guide, feature catalog, playbook, bot references and bot template (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `INSTALL-GUIDE.md`, `feature-catalog/definition/bot-definition-contract.md`, `feature-catalog/runs/run-control-and-recovery.md`, `manual-testing-playbook/run-control/stall-watchdog-and-progress.md`, `skilled-bot-creation/references/bot-definition.md`, `assets/bot-template.txt`). Verify: `rg -n -i 'cli-devin|cli-cursor|cli-deepseek-harness|deepseek[ _-]harness' .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md .skilled/skills/system-skilled-bots/feature-catalog/definition/bot-definition-contract.md .skilled/skills/system-skilled-bots/feature-catalog/runs/run-control-and-recovery.md .skilled/skills/system-skilled-bots/manual-testing-playbook/run-control/stall-watchdog-and-progress.md .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md .skilled/skills/system-skilled-bots/assets/bot-template.txt` prints no line, and `rg -n 'SKILLED_BOT_CURSOR|cursor: true' .skilled/skills/system-skilled-bots/assets/bot-template.txt` still prints its two lines.
- [ ] T017 Delete the advisor's dsh hook adapter and its suite, and remove the three from the delegation scorer, its fixture, the routing scripts, the manifests and every advisor document (`.skilled/skills/system-skilled-advisor/hooks/dsh/`, `hooks/tests/dsh-prompt-advisor.test.mjs`, `runtime/tests/scorer/executor-delegation.vitest.ts`, `runtime/tests/parity/fixtures/executor-delegation-cases.json`, `runtime/scripts/check-prompt-quality-card-sync.sh`, `runtime/scripts/routing-accuracy/**`, `runtime/lib/scorer/projection.ts`, `runtime/lib/advisor-runtime-values.ts`, `runtime/tests/**`, `hooks/skill-advisor-hook.md`, `references/decisions/deferred-decisions.md`, `feature-catalog/**`, `leaf-*.json`, `SKILL.md`, `ARCHITECTURE.md`, `INSTALL-GUIDE.md`). Verify: `cd .skilled/skills/system-skilled-advisor/runtime && node_modules/.bin/vitest run tests/scorer/executor-delegation.vitest.ts --no-coverage` prints `Tests 41 passed (41)`, `bash .skilled/skills/system-skilled-advisor/runtime/scripts/check-prompt-quality-card-sync.sh` prints `GUARD PASS`, and `rg -n -i 'cli-devin|cli-cursor|cli-deepseek-harness|\bdsh\b' .skilled/skills/system-skilled-advisor --glob '!**/skill-graph.json' --glob '!**/command-bridges.generated.json'` prints no line.
- [ ] T018 Delete the three dispatch adapter folders and remove the three from the audit table, the rule checks, the pi preflight lint, their suites and the four READMEs (`.skilled/hooks/cli-dispatch/cursor/`, `devin/`, `dsh/`, `lib/dispatch-rule-checks.mjs`, `lib/dispatch-audit.mjs`, both test files, `pi/dispatch-preflight-lint.ts`, `pi/dispatch-preflight-lint.test.ts`, `tests/dsh-dispatch.test.mjs`, `lib/README.md`, `tests/README.md`, `README.md`). Verify: `S cli-dispatch` prints `new_failures=0`, `ls .skilled/hooks/cli-dispatch` prints no `cursor`, `devin` or `dsh` folder, and `cd .skilled/hooks && npx --no-install vitest run cli-dispatch/pi/dispatch-preflight-lint.test.ts --no-coverage` prints `failed 0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T019 Sweep the deep-loop area and confirm only the two generated contracts keep a line (`specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs`). Verify: `C --area deep-loop` prints `residue area=deep-loop hits=17`, and `C --area deep-loop | cut -d: -f1 | sort -u` lists only the two files under `.skilled/commands/deep/assets/compiled/`.
- [ ] T020 Sweep the bots-advisor-dispatch area and confirm only the cursor lines and the one generated keyword remain (`specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs`). Verify: `C --area bots-advisor-dispatch` prints `residue area=bots-advisor-dispatch hits=21`, and every kept line is named in `scratch/residue-split.md`.
- [ ] T021 Rerun every baseline command against its recorded file (`scratch/baseline/`). Verify: `S deep-loop`, `S bots`, `S advisor` and `S cli-dispatch` each print `new_failures=0` and exit 0.
- [ ] T022 Run the typechecks (`system-deep-loop/runtime/package.json`, `system-skilled-bots/runtime/package.json`). Verify: `npm run typecheck` in each runtime exits 0.
- [ ] T023 Reconcile the packet docs and validate them (`spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `goal.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `C --area deep-loop` prints `hits=17` and `C --area bots-advisor-dispatch` prints `hits=21`, the four gates print `new_failures=0`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: spec.md section 4 lists REQ-001 to REQ-004.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: plan.md section 3 names the one registry, the dispatch paths and their consumers.
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: vitest, `rg` and `node --test` run in the three runtimes.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Code passes lint/format checks. Planned: `npm run typecheck` in both runtimes exits 0.
- [ ] CHK-011 [P0] No console errors or warnings. Planned: the four gates report no new failure against their baselines.
- [ ] CHK-012 [P1] Error handling implemented. Planned: a removed kind fails the schema enum and the literal roster, and neither path falls back to `native`.
- [ ] CHK-013 [P1] Code follows project patterns. Planned: the two compiled contracts and the command-bridge JSON are left to their generators.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Planned: acceptance-criteria.md, every row Met.
- [ ] CHK-021 [P0] Manual testing complete. Planned: a `--preview` dispatch names no removed kind and each remaining kind still previews.
- [ ] CHK-022 [P1] Edge cases tested. Planned: spec.md edge cases, each checked by a residue sweep or a test.
- [ ] CHK-023 [P1] Error scenarios validated. Planned: a lineage that names a removed kind fails validation before any process starts.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each actionable finding has a finding class. Planned: one class, `class-of-bug`, every roster and table that names a removed kind.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed. Planned: `C --area deep-loop --summary` and `--area bots-advisor-dispatch --summary`, with the kept lines in `scratch/residue-split.md`.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed. Planned: the four gates, the drift case and the preview capture, see plan.md affected surfaces.
- [ ] CHK-FIX-004 [P0] Adversarial table tests. Planned: N/A, no security, path, parser or redaction fix.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count listed. Planned: one kind axis, nine subjects and 126 cells shrinking to six and 84.
- [ ] CHK-FIX-006 [P1] Hostile env variant executed. Planned: N/A, no new process-wide state is read.
- [ ] CHK-FIX-007 [P1] Evidence pinned to a fix SHA or diff range. Planned: the uncommitted diff on `worktrees/747-deprecate-devin-cursor-dsh` against its base commit.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Planned: N/A, the phase removes code and adds none.
- [ ] CHK-031 [P0] Input validation implemented. Planned: the remaining model allowlists and kind validation still reject an unknown kind.
- [ ] CHK-032 [P1] Auth/authz working correctly. Planned: N/A, no auth surface changes.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized. Planned: all three name six kinds, two residue targets and the same four gates.
- [ ] CHK-041 [P1] Code comments adequate. Planned: each removal leaves the durable why beside the six remaining kinds.
- [ ] CHK-042 [P2] README updated (if applicable). Planned: `runtime/scripts/README.md` names no removed kind.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Planned: `residue-split.md`, the preview capture and the baseline records live under `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Planned: `residue-split.md` and the baseline files stay, being the recorded gate inputs.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | [ ]/12 |
| P1 Items | 12 | [ ]/12 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
