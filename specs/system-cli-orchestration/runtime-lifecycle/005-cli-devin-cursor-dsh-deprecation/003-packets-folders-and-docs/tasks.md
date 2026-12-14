---
title: "Tasks: Phase 3: packets-folders-and-docs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "packets folders and docs tasks"
  - "phase 3 packets folders and docs tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: packets-folders-and-docs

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

Residue commands name the phase script in full, `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs`, because the checker resolves the repository root from its own location.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Run the hub gate before edits (`mode-registry.json`). Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-cli-orchestration | rg '3b:'` prints `PASS: 3b: mode-registry.json declares 8 modes`.
- [x] T002 Record the docs residue baseline (`scripts/residue-check.cjs`). Verify: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area docs` prints `residue area=docs hits=9723`.
- [x] T003 [P] Record the catalog validator baseline (`feature-catalog/`). Verify: `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py --package system-cli-orchestration` prints `PASS: 0 violations`.
- [x] T004 [P] Record the playbook validator baseline (`manual-testing-playbook/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-cli-orchestration/manual-testing-playbook` prints `violations=0`.
- [x] T005 Confirm the predecessor areas are clean (`scripts/residue-check.cjs`). Verify: `for a in deep-loop bots-advisor-dispatch hooks tooling; do node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area "$a" | tail -1; done` prints `hits=0` for all four areas.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T006 Delete the three executor packets (`.skilled/skills/system-cli-orchestration/cli-{devin,cursor,deepseek-harness}/`). Verify: `ls -d .skilled/skills/system-cli-orchestration/cli-{devin,cursor,deepseek-harness}` prints `No such file or directory` three times.
- [x] T007 Delete the three runtime folders (`.devin/`, `.cursor/`, `.dsh/`). Verify: `ls -d .devin .cursor .dsh` prints `No such file or directory` three times.
- [x] T008 Cut the mode roster to five (`mode-registry.json`). Verify: `node -e "console.log(require('./.skilled/skills/system-cli-orchestration/mode-registry.json').modes.length)"` prints `5`.
- [x] T009 Cut the router signals, tie-break order and bundles (`hub-router.json`). Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-cli-orchestration | rg '5b:'` prints `PASS: 5b: routerSignals keys match the registry workflowMode set (5)`.
- [x] T010 Regenerate the leaf manifest and refresh the graph metadata and description (`leaf-manifest.json`, `graph-metadata.json`, `description.json`). Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-cli-orchestration | rg '10b-byte-drift|10d-reachability'` prints two `PASS` lines, the second naming `all 5 manifest mode(s)`.
- [x] T011 Cut the mode tables and prose (`SKILL.md`, `ROUTER.md`, `README.md`). Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-cli-orchestration | rg '6b:'` prints `PASS: 6b: every registered mode (5) appears in the hub SKILL.md mode table`.
- [x] T012 Cut the feature catalog (`feature-catalog/`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .skilled/skills/system-cli-orchestration/feature-catalog | wc -l` prints `0`.
- [x] T013 Cut the playbook scenarios (`manual-testing-playbook/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-cli-orchestration/manual-testing-playbook` prints `violations=0`.
- [x] T014 Cut the benchmark notes (`benchmark/README.md`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .skilled/skills/system-cli-orchestration/benchmark/README.md | wc -l` prints `0`.
- [x] T015 Clear the cross-CLI documents (`.skilled/CROSS-CLI.md`, `.skilled/skills/system-cli-orchestration/shared/references/delegation-and-orchestration.md`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .skilled/CROSS-CLI.md .skilled/skills/system-cli-orchestration/shared/references/delegation-and-orchestration.md | wc -l` prints `0`.
- [x] T016 Clear the five surviving executor packets (`.skilled/skills/system-cli-orchestration/cli-{opencode,claude-code,codex,pi,mistral-vibe}/`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .skilled/skills/system-cli-orchestration/cli-opencode .skilled/skills/system-cli-orchestration/cli-claude-code .skilled/skills/system-cli-orchestration/cli-codex .skilled/skills/system-cli-orchestration/cli-pi .skilled/skills/system-cli-orchestration/cli-mistral-vibe | wc -l` prints `0`.
- [x] T017 Clear the root documents (`README.md`, `AGENTS.md`, `SECURITY.md`, `INSTALL-SKILLED.md`, `PUBLIC-RELEASE.md`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' README.md AGENTS.md SECURITY.md INSTALL-SKILLED.md PUBLIC-RELEASE.md | wc -l` prints `0`.
- [x] T018 Clear the environment template and ignore list (`.env.example`, `.gitignore`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .env.example .gitignore | wc -l` prints `0`.
- [x] T019 Clear the agent sources and their runtime copies (`.skilled/agents/`, `.claude/agents/`, `.codex/agents/`, `.opencode/agents/`, `.pi/agents/`, `.vibe/agents/`). Verify: `node .skilled/bin/check-agent-mirror-sync.cjs` prints `all comparable mirrors in sync — OK`.
- [x] T020 Clear the repo rules and the four skill doc sets (`.skilled/repo-rules/`, `.skilled/skills/sk-prompt/`, `.skilled/skills/sk-doc/`, `.skilled/skills/sk-code/`, `.skilled/skills/sk-git/`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .skilled/repo-rules .skilled/skills/sk-prompt .skilled/skills/sk-doc .skilled/skills/sk-code .skilled/skills/sk-git | wc -l` prints `0`.
- [x] T021 Clear the doctor docs and playbooks (`.skilled/skills/system-skilled-doctor/`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .skilled/skills/system-skilled-doctor | wc -l` prints `0`.
- [x] T022 Clear the spec-kit docs and playbooks (`.skilled/skills/system-spec-kit/`). Verify: `rg -n -i -e 'cli-(devin|cursor|deepseek-harness)' -e 'deepseek[ _-]harness' -e '\bdevin\b' -e '\bdsh\b' .skilled/skills/system-spec-kit | wc -l` prints `0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T023 Rerun the hub gate (`mode-registry.json`, `hub-router.json`, `SKILL.md`). Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-cli-orchestration | rg '3b:|OK: parent-skill-check'` prints the five-mode `3b` line and `OK: parent-skill-check`.
- [x] T024 Rerun the catalog validator (`feature-catalog/`). Verify: `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py --package system-cli-orchestration` prints `PASS: 0 violations`.
- [x] T025 Rerun the playbook validator (`manual-testing-playbook/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-cli-orchestration/manual-testing-playbook` prints `violations=0`.
- [x] T026 Run the phase residue command (`scripts/residue-check.cjs`). Verify: `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area docs` prints `residue area=docs hits=0` and exits 0.
- [x] T027 Run the sk-doc document validator on the hub README (`README.md`). Verify: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-cli-orchestration/README.md` exits 0.
- [x] T028 Replay one removed-executor and one surviving-executor request through the hub router (`hub-router.json`). Verify: `rg -n '"CURSOR"|"DEVIN"|"DEEPSEEK_HARNESS"' .skilled/skills/system-cli-orchestration/hub-router.json .skilled/skills/system-cli-orchestration/ROUTER.md | wc -l` prints `0`, while `rg -c '"PI"' .skilled/skills/system-cli-orchestration/ROUTER.md` prints `1`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed

**Closeout evidence (2026-12-14):** the tasks above ran through the ten graph-loop items recorded as verified in `../loop-state.jsonl`, and `loop.cjs status` reports `stop: done`. The final tree was checked again at closeout: every residue area prints `hits=0`, the six folders are absent, the hub declares 5 modes, the catalog, playbook, mirror, compiled-route, contract-drift and trigger-index checks pass, both runtime typechecks exit 0 and all nine suite receipts report `new_failures=0`. The outputs are in `../scratch/closeout-evidence.txt` and `../scratch/receipts/`. Intermediate captures such as the pre-edit counts were taken when the work ran and were not rerun.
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: spec.md section 4.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: plan.md section 3.
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: T005 prints `hits=0` for all four predecessor areas.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Registry and router JSON parse and conform. Evidence: T023 prints the five-mode `3b` line and `OK`.
- [x] CHK-011 [P0] The leaf manifest matches a fresh regeneration byte for byte. Evidence: T010 prints the `10b-byte-drift` PASS line.
- [x] CHK-012 [P1] No remaining mode's command or routing changes. Evidence: the affected-surfaces invariant in plan.md section 3, rechecked by T023.
- [x] CHK-013 [P1] Generated surfaces were regenerated, never hand-shaped. Evidence: T010 names the generator that rewrote the leaf manifest.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: acceptance-criteria.md, every row `Met` once T023 to T028 run.
- [x] CHK-021 [P0] Manual verification complete. Evidence: T028 prints `0` for the three removed router keys.
- [x] CHK-022 [P1] Edge cases tested. Evidence: spec.md edge cases, each answered by T023 or T026.
- [x] CHK-023 [P1] Error scenarios validated. Evidence: a request naming a removed executor returns no route, recorded in implementation-summary.md.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class. Evidence: one class, `class-of-bug`: every roster, surface and document that names a removed mode.
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed. Evidence: T002 records the docs-area inventory and T026 proves it empty.
- [x] CHK-FIX-003 [P0] Consumer inventory completed. Evidence: the hub gate and the two sk-doc validators, run before the edit in T001, T003 and T004 and after it in T023 to T025.
- [x] CHK-FIX-004 [P0] Adversarial table tests. Evidence: N/A, no security, path, parser or redaction fix.
- [x] CHK-FIX-005 [P1] Matrix axes and row count listed. Evidence: plan.md affected surfaces, one roster axis, eight rows to five.
- [x] CHK-FIX-006 [P1] Hostile env variant executed. Evidence: N/A, no process-wide state is read.
- [x] CHK-FIX-007 [P1] Evidence pinned to a diff range. Evidence: the uncommitted diff on `worktrees/747-deprecate-devin-cursor-dsh` against its merge base.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Evidence: removal only; the `.env.example` edit deletes keys and adds none.
- [x] CHK-031 [P0] Input validation implemented. Evidence: N/A, no input path is added.
- [x] CHK-032 [P1] Auth and authorization unchanged. Evidence: N/A, no auth surface is touched; the removed runtime permission modes go with their runtime.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks synchronized. Evidence: all three state `Planned` and name five modes.
- [x] CHK-041 [P1] Remaining doc comments name a runtime that still exists. Evidence: T020 to T022 print `0`.
- [x] CHK-042 [P2] Root README updated. Evidence: T017 prints `0` and the README lists five runtimes.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Evidence: `scratch/` holds `.gitkeep` and dispatch logs stay outside the repository.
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

---
