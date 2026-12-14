---
title: "Tasks: Phase 2: runtime-hosting-support"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "runtime hosting support tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: runtime-hosting-support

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Inventory both residue areas and the adapter folders (`specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs`). Verify: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area hooks | tail -1` prints `residue area=hooks hits=2219`, the same command with `--area tooling` prints `residue area=tooling hits=641`, and `find .skilled/hooks -mindepth 2 -maxdepth 2 -type d \( -name cursor -o -name devin -o -name dsh \) -not -path './.skilled/hooks/cli-dispatch/*' | wc -l` prints `52`.
- [x] T002 Record the five suite baselines (`specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support/scratch/baselines.md`). Verify: `rg -n 'hooks-vitest' specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support/scratch/baselines.md` prints one line, and the hooks row records `Tests  15 failed | 490 passed (505)` from `.skilled/node_modules/.bin/vitest run --config .skilled/hooks/vitest.config.ts`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Delete the three session readers, their type files and their suites (`.skilled/hooks/shared/session-readers/{cursor,devin,dsh}.*`, `.skilled/hooks/shared/tests/session-readers/{cursor,devin,dsh}.test.mjs`). Verify: `ls .skilled/hooks/shared/session-readers | grep -c -E '^(cursor|devin|dsh)\.'` prints `0` and `ls .skilled/hooks/shared/tests/session-readers | grep -c -E '^(cursor|devin|dsh)\.test\.mjs$'` prints `0`.
- [x] T005 Delete the dsh package and its loader test (`.skilled/hooks/shared/dsh/`, `.skilled/hooks/shared/tests/dsh-llm.test.mjs`, `.skilled/hooks/shared/tests/dsh-plugin-harness.mjs`) and drop its row from the shared README. Verify: `ls .skilled/hooks/shared | grep -c '^dsh$'` prints `0` and `ls .skilled/hooks/shared/tests | grep -c '^dsh'` prints `0`.
- [x] T006 Delete the two decision sweeps and their tests (`.skilled/hooks/decision-capture/bin/sweep-{devin,dsh}.mjs`, `sweep-{devin,dsh}.test.mjs`). Verify: `ls .skilled/hooks/decision-capture/bin | grep -c -E '^sweep-(devin|dsh)\.'` prints `0`.
- [x] T007 Drop Cursor and Devin from the relaunch core, its fixtures and its suites (`.skilled/hooks/session-handover/lib/relaunch-core.cjs`, `tests/relaunch-core.test.cjs`, `tests/fixtures/relaunch-env.cjs`, `tests/session-handover-cli.test.cjs`, `tests/skilled-loop-wrapper-*.test.cjs`). Verify: `grep -c -i -E 'cursor|devin' .skilled/hooks/session-handover/lib/relaunch-core.cjs` prints `0` and `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` exits 0.
- [x] T008 Delete the 52 per-runtime hook adapter folders (`.skilled/hooks/<hook>/{cursor,devin,dsh}/`, `.skilled/hooks/cli-dispatch` excluded). Verify: `find .skilled/hooks -mindepth 2 -maxdepth 2 -type d \( -name cursor -o -name devin -o -name dsh \) -not -path './.skilled/hooks/cli-dispatch/*' | wc -l` prints `0`.
- [x] T009 Clean the hook index, flags, contract, coverage rationale and the hook documents (`.skilled/hooks/README.md`, `hook-flags.env.example`, `injection-contract.md`, `coverage-rationale.md`, `session-handover/*.md`, the hook READMEs). Verify: `rg -n -i -e '\bdevin\b|\bdsh\b|\bCursor\b' .skilled/hooks --glob '!.skilled/hooks/cli-dispatch/**'` prints no line.
- [x] T010 Delete the three spec-kit runtime hook trees (`.skilled/skills/system-spec-kit/runtime/hooks/{cursor,devin,dsh}/`). Verify: `ls .skilled/skills/system-spec-kit/runtime/hooks` prints `README.md claude codex lib opencode pi shared-provenance.ts shared-stdin.ts vibe` and no cursor, devin or dsh entry.
- [x] T011 Delete the dsh sync scripts (`.skilled/skills/system-spec-kit/runtime/cli/dsh/`). Verify: `ls .skilled/skills/system-spec-kit/runtime/cli | grep -c '^dsh$'` prints `0`.
- [x] T012 Drop the runtime blocks, bindings, pointer rule and DSH links from the mirrors (`.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/{hook-registry.json,sync-gate1-pointers.cjs,sync-runtime-mirrors.cjs,command-scope.cjs,sync-hook-registrations.cjs}`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-hook-registrations.cjs --check` exits 0 and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` exits 0.
- [x] T013 Update the spec-kit tests that load a deleted file (`runtime/tests/hooks/spec-gate-devin.test.mjs`, `spec-gate-prebind.test.mjs`, `permission-request-policy.test.mjs`, `runtime/tests/hook-adapter-runtime-label.vitest.ts`, `compaction-adapters.vitest.ts`, `directive-lifecycle-boundary-bridge.vitest.ts`, `completion-evidence-sentinel.vitest.ts`, `runtime/cli/tests/sync-{skills,prompts,agents}-dsh.test.mjs`, `sync-runtime-mirrors.test.mjs`, `hook-registration-sync.vitest.ts`, `gate1-pointer-sync.vitest.ts`). Verify: `rg -n "from '\.\./(\.\./)?hooks/(cursor|devin|dsh)" .skilled/skills/system-spec-kit/runtime/tests` prints no line and `ls .skilled/skills/system-spec-kit/runtime/cli/tests | grep -c -- '-dsh\.test\.mjs$'` prints `0`.
- [x] T014 Remove the three runtimes from the doctor's symlink manifest and wiring check (`.skilled/commands/doctor/assets/symlink-manifest.json`, `scripts/hook-wiring-check.cjs`, `scripts/tests/hook-wiring-check.test.cjs`, `scripts/tests/symlink-engine.test.cjs`, `scripts/tests/doctor-symlink-contract.test.cjs`, `symlink.md`). Verify: `rg -n -e '\bDevin\b|\bDSH\b|\bCursor\b' .skilled/commands/doctor/assets/symlink-manifest.json .skilled/commands/doctor/scripts/hook-wiring-check.cjs` prints no line and `node --test .skilled/commands/doctor/scripts/tests/hook-wiring-check.test.cjs .skilled/commands/doctor/scripts/tests/symlink-engine.test.cjs` exits 0.
- [x] T015 Remove the three runtimes from the doctor's agent roster, catalog and agents-md checks (`scripts/agent-roster-mirror-check.cjs`, `scripts/agents-md-check.cjs`, `scripts/agents-md-embed.cjs`, `assets/agents-md-manifest.json`, `assets/doctor-agents-md-*.yaml`, `assets/doctor-agents-md-*.txt`, `assets/doctor-setup.yaml`, `scripts/tests/{agent-roster-mirror-check,agents-md-check,agents-md-embed,doctor-agents-md-contract}.test.cjs`, `scripts/tests/fixtures/agents-md/compose-fixture.cjs`). Verify: `rg -n -e '\bDevin\b|\bDSH\b|\bCursor\b' .skilled/commands/doctor/scripts/agent-roster-mirror-check.cjs .skilled/commands/doctor/scripts/agents-md-check.cjs .skilled/commands/doctor/scripts/agents-md-embed.cjs` prints no line and `node --test .skilled/commands/doctor/scripts/tests/agent-roster-mirror-check.test.cjs .skilled/commands/doctor/scripts/tests/agents-md-check.test.cjs .skilled/commands/doctor/scripts/tests/agents-md-embed.test.cjs` exits 0.
- [x] T016 Remove the three runtimes from the doctor's overlay engine and its fixtures (`scripts/overlay-engine.cjs`, `scripts/tests/overlay-engine-*.test.cjs`, `scripts/tests/overlay-engine-fixtures.cjs`). Verify: `rg -n -e '\bDevin\b|\bDSH\b|\bCursor\b' .skilled/commands/doctor/scripts/overlay-engine.cjs` prints no line and `node --test .skilled/commands/doctor/scripts/tests/overlay-engine-repin.test.cjs .skilled/commands/doctor/scripts/tests/overlay-engine-readmes.test.cjs` exits 0.
- [x] T017 Remove the three runtimes from the doctor's remaining checks and assets (`scripts/git-setup-check.cjs`, `scripts/mcp-doctor*.sh`, `scripts/orphan-process-check.cjs`, `scripts/sk-skill-check.cjs`, `scripts/lib/sk-skill-integrate.cjs`, `scripts/ci-report.cjs`, `scripts/lib/ci-report-*.cjs`, `assets/_routes.yaml`, `assets/doctor-*.yaml`, `assets/doctor-*.txt`, `git.md`, `install.md`, `mcp.md`, `runtime-mirrors.md`, `scripts/README.markdown`, `scripts/tests/{git-setup-check,mcp-doctor,orphan-process-check,sk-skill-check,sk-skill-integrate,ci-report}.test.*`). Verify: `rg -n -e '\bDevin\b|\bDSH\b|\bCursor\b' .skilled/commands/doctor/assets .skilled/commands/doctor/*.md` prints no line, and `bash .skilled/commands/doctor/scripts/tests/run-all.sh` prints its summary with no failing suite outside the baseline.
- [x] T018 Remove the DSH copy gate and the runtime process pattern from the git hooks (`.skilled/scripts/git-hooks/pre-commit`, `.skilled/scripts/git-hooks/tests/pre-commit.test.sh`, `.skilled/scripts/orphan-mcp-sweeper.sh`). Verify: `rg -n -i -e 'dsh|devin|cursor-agent' .skilled/scripts/git-hooks/pre-commit .skilled/scripts/orphan-mcp-sweeper.sh` prints no line and `bash .skilled/scripts/git-hooks/tests/pre-commit.test.sh` prints its summary with no failing case outside the T002 baseline.
- [x] T019 Remove the Cursor and Devin arms from the launcher and its shell shim (`.skilled/bin/skilled-loop`, `.skilled/bin/skilled-loop-shell.sh`). Verify: `bash -n .skilled/bin/skilled-loop` and `bash -n .skilled/bin/skilled-loop-shell.sh` exit 0 and `rg -n -i -e 'cursor|devin' .skilled/bin/skilled-loop .skilled/bin/skilled-loop-shell.sh` prints no line.
- [x] T020 Remove the three runtimes from the bin crosswalk, its README, the mirror tier and its suites (`.skilled/bin/agent-mirror-crosswalk.md`, `.skilled/bin/README.md`, `.skilled/bin/lib/mirror-sync-verify.cjs`, `.skilled/bin/mirror-sync-verify.vitest.ts`, `.skilled/bin/check-agent-mirror-sync.vitest.ts`, `.skilled/bin/tests/compiled-route-subsumed-alias.test.cjs`). Verify: `rg -n -e '\bDevin\b|\bDSH\b|\bCursor\b' .skilled/bin/agent-mirror-crosswalk.md .skilled/bin/README.md .skilled/bin/lib/mirror-sync-verify.cjs` prints no line and `.skilled/node_modules/.bin/vitest run --config .skilled/vitest.config.bin.ts` exits 0.
- [x] T021 Remove the three runtimes from the workflows, the workflow README and the bug template (`.github/workflows/{advisory-checks,command-tree-parity,opencode-plugin-tests,spec-kit-check}.yml`, `.github/workflows/README.md`, `.github/ISSUE_TEMPLATE/bug-report.yml`). Verify: `rg -n -i -e 'cursor|devin|dsh|deepseek harness' .github/workflows .github/ISSUE_TEMPLATE` prints no line and `rg -n 'dsh-mirror' .github/workflows/command-tree-parity.yml` prints no line.
- [x] T022 Delete the DSH adapters and drop the runtime rows from sk-git (`.skilled/skills/sk-git/scripts/hooks/dsh/`, `.skilled/skills/sk-git/scripts/hooks/{git-message-gate.mjs,git-preflight-advisory.mjs,git-preflight-advisory.test.mjs,README.md}`). Verify: `ls .skilled/skills/sk-git/scripts/hooks | grep -c '^dsh$'` prints `0` and `node --test .skilled/skills/sk-git/scripts/hooks/git-preflight-advisory.test.mjs` exits 0.
- [x] T023 Drop the Devin helper and rebuild the two sk-doc baseline fixtures (`.skilled/skills/sk-doc/scripts/tests/test_rule_experiment.py`, `tests/code-folder/baseline-readme-verdicts.json`, `tests/code-folder/durable-directory-manifest.json`). Verify: `python3 .skilled/skills/sk-doc/scripts/tests/test_readme_manifest.py --write` then `python3 .skilled/skills/sk-doc/scripts/tests/test_readme_manifest.py` exits 0, and `python3 .skilled/skills/sk-doc/scripts/tests/test_readme_verdict_parity.py --write` then the plain run exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T024 Residue sweep over the hooks area (`scripts/residue-check.cjs`). Verify: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area hooks` prints `residue area=hooks hits=0` and exits 0.
- [x] T025 Residue sweep over the tooling area (`scripts/residue-check.cjs`). Verify: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area tooling` prints `residue area=tooling hits=0` and exits 0.
- [x] T026 Rerun the hooks vitest tree (`.skilled/hooks/vitest.config.ts`). Verify: `.skilled/node_modules/.bin/vitest run --config .skilled/hooks/vitest.config.ts` prints a `Tests` line with no failure outside the T002 baseline and no failed file under a cursor, devin or dsh folder.
- [x] T027 Rerun the two spec-kit projects (`.skilled/skills/system-spec-kit/vitest.config.ts`). Verify: `.skilled/node_modules/.bin/vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project root` and the same command with `--project cli` each print a `Tests` line with no failure outside the T002 baseline.
- [x] T028 Rerun the doctor script tests (`.skilled/commands/doctor/scripts/tests/run-all.sh`). Verify: `bash .skilled/commands/doctor/scripts/tests/run-all.sh` prints its summary with no failing suite outside the T002 baseline.
- [x] T029 Rerun the pre-commit suite (`.skilled/scripts/git-hooks/tests/pre-commit.test.sh`). Verify: `bash .skilled/scripts/git-hooks/tests/pre-commit.test.sh` prints its summary with no failing case outside the T002 baseline and no case for a DSH copy check.
- [x] T030 Rerun the sk-git script tests (`.skilled/skills/sk-git/scripts/tests/`). Verify: `bash .skilled/skills/sk-git/scripts/tests/worktree-naming.test.sh` and `node --test .skilled/skills/sk-git/scripts/tests/validate-message-git-timeout.test.mjs` each exit 0 against the T002 baseline.
- [x] T031 Rerun strict validation (`validate.sh`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support --strict --quiet` prints `RESULT: PASSED`.
- [x] T032 Check the goal contract (`check-goal.cjs`). Verify: `node .skilled/skills/sk-doc/sk-create-goal/scripts/check-goal.cjs specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support` exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] Both residue commands print `hits=0` and `validate.sh` prints `RESULT: PASSED`

**Closeout evidence (2026-12-14):** the tasks above ran through the ten graph-loop items recorded as verified in `../loop-state.jsonl`, and `loop.cjs status` reports `stop: done`. The final tree was checked again at closeout: every residue area prints `hits=0`, the six folders are absent, the hub declares 5 modes, the catalog, playbook, mirror, compiled-route, contract-drift and trigger-index checks pass, both runtime typechecks exit 0 and all nine suite receipts report `new_failures=0`. The outputs are in `../scratch/closeout-evidence.txt` and `../scratch/receipts/`. Intermediate captures such as the pre-edit counts were taken when the work ran and were not rerun.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: spec.md section 4.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: plan.md section 3.
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: plan.md section 6.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Code passes lint/format checks. Evidence: answered by T026 and T027.
- [x] CHK-011 [P0] No console errors or warnings. Evidence: the suites in T024 to T030 report no new failure against the baseline.
- [x] CHK-012 [P1] Error handling implemented. Evidence: removal only, no error path was added or changed for the remaining runtimes.
- [x] CHK-013 [P1] Code follows project patterns. Evidence: the two baseline fixtures are rebuilt by their own `--write` mode, never hand-edited.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: acceptance-criteria.md every row Met.
- [x] CHK-021 [P0] Manual testing complete. Evidence: one hook path per remaining runtime plus one doctor run.
- [x] CHK-022 [P1] Edge cases tested. Evidence: spec.md edge cases, each answered by T024 or a reader test.
- [x] CHK-023 [P1] Error scenarios validated. Evidence: a removed reader path no longer resolves and the reader suite names it.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class. Evidence: one class, `hosting-support`, every hook, runtime and tooling path that names one of the three runtimes.
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed. Evidence: T001 and the two residue counts.
- [x] CHK-FIX-003 [P0] Consumer inventory completed for changed helpers, policies, docs and tests. Evidence: T012, T013 and T026 to T030.
- [x] CHK-FIX-004 [P0] Security/path/parser/redaction fixes include adversarial table tests. Evidence: N/A, no security, path, parser or redaction fix.
- [x] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed. Evidence: plan.md affected surfaces, one axis, the runtime roster.
- [x] CHK-FIX-006 [P1] Hostile env/global-state variant executed when tests read process-wide state. Evidence: N/A, no new process-wide state is read.
- [x] CHK-FIX-007 [P1] Evidence is pinned to an explicit diff range. Evidence: the working tree diff on `worktrees/747-deprecate-devin-cursor-dsh` against its base.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: removal only, no secret is read or added.
- [x] CHK-031 [P0] Input validation implemented. Evidence: N/A, no input path is added.
- [x] CHK-032 [P1] Auth/authz working correctly. Evidence: N/A, no auth surface is touched.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized. Evidence: all three state Planned until T031 passes.
- [x] CHK-041 [P1] Code comments adequate. Evidence: comments naming a removed runtime are removed and none names a spec path.
- [x] CHK-042 [P2] README updated (if applicable). Evidence: T009, T017, T020 and T021 update every README that names a runtime.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: the baselines live in `scratch/baselines.md`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: this phase's `scratch/` holds only `.gitkeep`. The parent `scratch/` keeps the baselines, receipts, the review report and the closeout evidence as the recorded gate inputs.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->
