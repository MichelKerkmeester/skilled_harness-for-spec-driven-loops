---
title: "Tasks: Phase 13: automate-the-playbook"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "automate the playbook tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: automate-the-playbook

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Read the three existing tools and capture their usage (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --help` prints its Options list. The same holds for `record-playbook-run.cjs --help` and `run-conversation-scenario.cjs --help`.
- [ ] T002 Confirm phase 012 has landed `catalog.py` (`.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` exits 0 and prints its command list.
- [ ] T003 Confirm phase 011 has landed the benchmark mode (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/ROUTER.md`). Verify: `rg -n "sk-create-manual-testing-playbook-benchmark" .skilled/skills/sk-doc/sk-create-manual-testing-playbook/ROUTER.md` prints the mode signal line.
- [ ] T004 Choose the pilot root playbook of average size and record the choice (`specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/pilot.md`). Verify: `cat specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/pilot.md` names one root playbook path and its line count.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Write `playbook.cjs` with `check` over the existing validator (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check <skill>` on a clean package prints at most one line and exits 0. On a package with a planted fault it exits 1 with one line per fault that names file, line and the repair command.
- [ ] T006 Add `sync` with the generated index block, all counts, the next free ID, the prompt copies and the links both ways, with the catalog side through `catalog.py` (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: after `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs sync <pilot> --write` the root holds the block between the two markers and `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check <pilot>` exits 0.
- [ ] T007 Add `add`, `drift` and `facts` (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs add <skill> --category <name> --name <name>` writes a skeleton whose ID is the next free one. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs facts <skill> --against <rev>` exits 1 until the `--accepted` file lists each loss with a reason.
- [ ] T008 Wire `run`, `record` and `benchmark` to the existing runner, the recorder and the two benchmark families of phase 011 (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs run --scenario <file.md> --runtime <id> --scratch <dir> --out <dir>` exits 0 when every runtime PASS or SKIP. `record` writes the run folder under `z_benchmark/reports/`.
- [ ] T009 Add the pre-commit gate `playbook` and its row (`.skilled/scripts/git-hooks/pre-commit` and `.skilled/scripts/git-hooks/lib/gates.tsv`). Verify: a commit with a planted fault in a playbook package is refused with a repair line and a bypass line. A clean commit passes in under 5 seconds.
- [ ] T010 Add the CI job that calls the same command and the parity check (`.github/workflows/`). Verify: the workflow runs `playbook.cjs check --all` and the check that the gate and the CI call the same command exits 0.
- [ ] T011 Add the token budget test (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/`). Verify: the test prints the loaded size for one scenario and exits 1 above 60 KB.
- [ ] T012 Run the pilot: sync the root, move the prose and prove no loss (the pilot root playbook under `.skilled/skills/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs facts <pilot> --against <rev> --accepted <file>` exits 0 with every loss listed in the file.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T013 Present the pilot to Michel and record their yes (`specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/approval.md`). Verify: `cat specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/approval.md` quotes an answer of Michel with a date, before any task that touches the other root playbooks starts.
- [ ] T014 Run `check --all` over every playbook package (`.skilled/skills/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check --all` exits 0.
- [ ] T015 Run the spec validator on this phase folder (`.`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The pilot root playbook carries the generated index and Michel approved the rollout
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

- [ ] CHK-001 [P0] Phase 011 has landed the benchmark mode in the playbook skill
- [ ] CHK-002 [P0] Phase 012 has landed `catalog.py`
- [ ] CHK-003 [P1] The pilot root playbook is chosen and recorded in the phase scratch
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `node --check .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs` exits 0
- [ ] CHK-011 [P1] The comment hygiene check passes on the changed code, as the commit hook runs it
- [ ] CHK-012 [P1] `sync` writes only the parts that can be computed and leaves the rest to the writer
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every acceptance criterion has a command and its expected output
- [ ] CHK-021 [P0] A planted fault is found by `check` and refused by the gate
- [ ] CHK-022 [P1] The token budget test fails above 60 KB
- [ ] CHK-023 [P1] `facts` exits 1 until each loss is listed in the `--accepted` file
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The new script reads no credential and writes only inside the repository
- [ ] CHK-031 [P0] An unknown option exits 2 with usage, as the existing tools do
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same commands
- [ ] CHK-041 [P1] No command text or README changes in this phase, because phase 014 owns them
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Scratch scripts stay in the phase scratch folder and out of commits
- [ ] CHK-051 [P1] The scratch folder is cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 0/7 |
| P1 Items | 9 | 0/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---

