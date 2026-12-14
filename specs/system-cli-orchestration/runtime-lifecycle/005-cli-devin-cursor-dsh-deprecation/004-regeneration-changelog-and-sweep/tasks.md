---
title: "Tasks: Phase 4: regeneration-changelog-and-sweep"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "regeneration changelog and sweep tasks"
  - "regenerate and record the devin cursor dsh removal"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: regeneration-changelog-and-sweep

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

- [ ] T001 Confirm phases 001-003 are Done in the parent phase map (`../spec.md`). Verify: `rg -n '\| (1|2|3) \| .*\| Done \|' specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/spec.md` prints three lines.
- [ ] T002 Confirm the nine suite baselines exist (`../scratch/baseline/*.json`). Verify: `ls specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/baseline/*.json | wc -l` prints 9.
- [ ] T003 Record the pre-phase derived and test state (`../scratch/`). Verify: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area all` prints `residue area=all hits=9757`, `node .skilled/bin/compiled-route-sync.cjs --check` prints `SYNC FAILED: 2 served file(s) out of sync`, and `node --test .skilled/bin/tests/compiled-route-*.test.cjs > specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/compiled-tests-before.txt 2>&1` writes the failing test names.
- [ ] T004 [P] Confirm the authored closure root (`.skilled/bin/lib/compiled-route-layout.cjs`). Verify: `node -e "process.stdout.write(require('./.skilled/bin/lib/compiled-route-layout.cjs').AUTHORED_PROGRAM_DIR + '\n')"` prints `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program`.
- [ ] T005 [P] Confirm cli-codex authentication (`cli-codex`). Verify: `codex login status` exits 0.
- [ ] T006 [P] Read the changelog house style and version scheme (`.skilled/changelog/skilled/README.md`, `.skilled/skills/sk-doc/sk-create-changelog/SKILL.md`). Verify: `rg -n 'MAJOR.MINOR.SERIES.PATCH' .skilled/changelog/skilled/README.md` prints one line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T007 Reconcile the two out-of-sync served copies with the authored closure (`specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/**`). Verify: `node .skilled/bin/compiled-route-sync.cjs --check` prints no `differs from its authored file` line.
- [ ] T008 Rebuild the promoted compiled-routing mirror and re-mint every hub manifest (`.skilled/bin/lib/compiled-routing/**`). Verify: `node .skilled/bin/compiled-route-sync.cjs --verify` prints `move-simulation OK: all 8 hubs resolve; 0 reads under .opencode/specs`.
- [ ] T009 [P] Regenerate both deep command contracts with `compile-command-contracts.cjs --command deep/review --write` and `--command deep/research --write` (`.skilled/commands/deep/assets/compiled/*.contract.markdown`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`.
- [ ] T010 [P] Regenerate the trigger index and its sidecars (`trigger-index.json`, `retrieval/fixtures/{corpus-manifest,generation-diagnostics,phrase-variants}.json`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs --check --quiet` exits 0.
- [ ] T011 [P] Regenerate the advisor skill graph export (`.skilled/skills/system-skilled-advisor/runtime/scripts/skill-graph.json`). Verify: `python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_graph_compiler.py --validate-only` prints `VALIDATION PASSED: all metadata files are valid`, then `rg -c '"cli-devin"' .skilled/skills/system-skilled-advisor/runtime/scripts/skill-graph.json` prints 0.
- [ ] T012 Write the framework changelog entry (`.skilled/changelog/skilled/v4.2.3.0.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/changelog/skilled/v4.2.3.0.md` exits 0.
- [ ] T013 [P] Write the system-cli-orchestration entry (`.skilled/skills/system-cli-orchestration/changelog/v2.1.4.0.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-cli-orchestration/changelog/v2.1.4.0.md` exits 0.
- [ ] T014 [P] Write the system-deep-loop entry (`.skilled/skills/system-deep-loop/changelog/v2.3.0.4.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-deep-loop/changelog/v2.3.0.4.md` exits 0.
- [ ] T015 [P] Write the system-spec-kit entry (`.skilled/skills/system-spec-kit/changelog/v2.18.1.0.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-spec-kit/changelog/v2.18.1.0.md` exits 0.
- [ ] T016 [P] Write the system-skilled-advisor entry (`.skilled/skills/system-skilled-advisor/changelog/v2.1.4.0.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-skilled-advisor/changelog/v2.1.4.0.md` exits 0.
- [ ] T017 [P] Write the system-skilled-bots entry (`.skilled/skills/system-skilled-bots/changelog/v1.0.1.0.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-skilled-bots/changelog/v1.0.1.0.md` exits 0.
- [ ] T018 Confirm the touched-skill roster and add an entry for any skill outside the five named (`00[123]-*/implementation-summary.md`, `<skill>/changelog/<next>.md`). Verify: `rg -o '\.skilled/skills/[a-z-]+' specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/00[123]-*/implementation-summary.md | cut -d/ -f3 | sort -u` prints only `system-cli-orchestration`, `system-deep-loop`, `system-spec-kit`, `system-skilled-advisor` and `system-skilled-bots`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T019 Rerun the compiled-routing tests and compare the failing test names with the pre-phase capture (`../scratch/compiled-tests-after.txt`). Verify: `comm -13 <(rg '^✖ ' specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/compiled-tests-before.txt | sort -u) <(rg '^✖ ' specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/compiled-tests-after.txt | sort -u)` prints nothing.
- [ ] T020 Rerun the deep contract sync and trigger-index freshness checks (`check-contract-drift.cjs`, `generate-trigger-index.mjs`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs && node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs --check --quiet` exits 0.
- [ ] T021 Run all nine suite gates from phases 001-003 (`../scripts/suite-gate.cjs`). Verify: `for s in deep-loop bots advisor cli-dispatch hooks speckit doctor git-hooks sk-git-hooks; do node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/suite-gate.cjs "$s" || exit 1; done` prints nine lines ending `new_failures=0`.
- [ ] T022 Run the repository-wide residue sweep (`../scripts/residue-check.cjs`). Verify: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area all` prints `residue area=all hits=0` and exits 0.
- [ ] T023 Dispatch round 1 of the independent review to GPT-6 Luna xhigh through cli-codex (`../scratch/review-round-1.md`). Verify: `codex exec review "Review the complete working-tree diff for the Devin, Cursor and DeepSeek Harness removal. Start every finding line with [P0], [P1] or [P2] and name the file and line." --uncommitted --model gpt-6-luna -c model_reasoning_effort="xhigh" > specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/review-round-1.md` exits 0 and the file is non-empty.
- [ ] T024 Fix every P0 and P1 finding and rerun the review, at most 3 rounds (`../scratch/review-round-<n>.md`). Verify: `rg -n '^\[P[01]\]' specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scratch/review-round-<n>.md` prints nothing by round 3, or `goal.md` records the remaining findings as follow-ups.
- [ ] T025 Validate the parent packet recursively and strictly (`../spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation --recursive --strict --quiet | head -1` prints `RESULT: PASSED`.
- [ ] T026 Validate this phase folder strictly and quietly (`../004-regeneration-changelog-and-sweep`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/004-regeneration-changelog-and-sweep --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `residue area=all hits=0`, nine `new_failures=0` lines, and the parent `RESULT: PASSED` line are recorded in `goal.md`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Evidence: spec.md section 4.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Evidence: plan.md section 3.
- [ ] CHK-003 [P1] Dependencies identified and available. Evidence: plan.md section 6.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Every generated artifact was rebuilt by its owning generator. Evidence: the commands in tasks T008-T011.
- [ ] CHK-011 [P0] No freshness check reports drift. Evidence: `compiled-route-sync.cjs --check`, `check-contract-drift.cjs` and `generate-trigger-index.mjs --check --quiet`.
- [ ] CHK-012 [P1] No generated file was hand-edited after regeneration. Evidence: the diff shows generator output only.
- [ ] CHK-013 [P1] The work follows the repository's regeneration order. Evidence: authored closure first, then the served mirror and manifests.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Evidence: acceptance-criteria.md, every row Met.
- [ ] CHK-021 [P0] Manual residue sweep complete. Evidence: `residue area=all hits=0`.
- [ ] CHK-022 [P1] Compiled-routing tests have no failure the pre-phase run lacked. Evidence: the `comm -13` in T019 prints nothing.
- [ ] CHK-023 [P1] All nine suite gates match their baseline. Evidence: T021 prints nine `new_failures=0` lines.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each review finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`. Evidence: the review report and the fix notes.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed. Evidence: `rg -n -i 'cli-devin|cli-cursor|cli-deepseek-harness' <area>` over the changed files.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for changed generated artifacts. Evidence: every generator named in plan.md section 3 was rerun.
- [ ] CHK-FIX-004 [P0] Adversarial table tests. Evidence: N/A, no security, path, parser or redaction fix.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count listed. Evidence: plan.md affected surfaces, one mode-roster axis.
- [ ] CHK-FIX-006 [P1] Hostile env variant executed. Evidence: N/A, no process-wide state is read.
- [ ] CHK-FIX-007 [P1] Evidence pinned to a diff range. Evidence: the review prompt names the working-tree diff on `worktrees/747-deprecate-devin-cursor-dsh`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Evidence: changelog and generated files contain no credential.
- [ ] CHK-031 [P0] Input validation implemented. Evidence: N/A, no input path is added.
- [ ] CHK-032 [P1] Auth/authz working correctly. Evidence: N/A, no auth surface is touched.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized. Evidence: all three state the same six changelog versions and the same gates.
- [ ] CHK-041 [P1] Code comments adequate. Evidence: generated files keep their generated headers; no new comment names a spec path.
- [ ] CHK-042 [P2] README updated (if applicable). Evidence: the global changelog entry is the operator-facing record.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Evidence: the compiled-test captures and review reports live under `../scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Evidence: only `.gitkeep` and the review reports named in `implementation-summary.md` remain.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | 0/13 |
| P1 Items | 13 | 0/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
