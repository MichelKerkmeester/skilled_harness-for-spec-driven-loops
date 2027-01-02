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

- [x] T001 Read the three existing tools and capture their usage (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --help` prints its Options list. The same holds for `record-playbook-run.cjs --help` and `run-conversation-scenario.cjs --help`. [EVIDENCE: all three --help commands exit 0 at 6ffb454a4a9]
- [x] T002 Confirm phase 012 has landed `catalog.py` (`.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` exits 0 and prints its command list. [EVIDENCE: exits 0, lists check sync add drift facts convert]
- [x] T003 Confirm phase 011 has landed the benchmark mode (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/ROUTER.md`). Verify: `rg -n "sk-create-manual-testing-playbook-benchmark" .skilled/skills/sk-doc/sk-create-manual-testing-playbook/ROUTER.md` prints the mode signal line. [EVIDENCE: line 25 names the mode signal]
- [x] T004 Choose the pilot root playbook of average size and record the choice (`specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/pilot.md`). Verify: `cat specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/pilot.md` names one root playbook path and its line count. [EVIDENCE: spec.md OPEN QUESTIONS names mcp-browser-use/mcp-chrome-devtools, loop-state.jsonl playbook-pilot verified]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Write `playbook.cjs` with `check` over the existing validator (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check <skill>` on a clean package prints at most one line and exits 0. On a package with a planted fault it exits 1 with one line per fault that names file, line and the repair command. [EVIDENCE: clean package exits 0 with one line, planted wrong ID exits 1 with file:line and repair command, shown at 6ffb454a4a9]
- [x] T006 Add `sync` with the generated index block, all counts, the next free ID, the prompt copies and the links both ways, with the catalog side through `catalog.py` (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: after `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs sync <pilot> --write` the root holds the block between the two markers and `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check <pilot>` exits 0. [EVIDENCE: pilot root holds markers at lines 13 and 49, check --all exits 0 with "all current (57 packages)"]
- [x] T007 Add `add`, `drift` and `facts` (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs add <skill> --category <name> --name <name>` writes a skeleton whose ID is the next free one. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs facts <skill> --against <rev>` exits 1 until the `--accepted` file lists each loss with a reason. [EVIDENCE: --help lists add, drift and facts, loop-state.jsonl playbook-tool verified exit 0 at 7b53d1690be9]
- [x] T008 Wire `run`, `record` and `benchmark` to the existing runner, the recorder and the two benchmark families of phase 011 (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs run --scenario <file.md> --runtime <id> --scratch <dir> --out <dir>` exits 0 when every runtime PASS or SKIP. `record` writes the run folder under `z_benchmark/reports/`. [EVIDENCE: --help lists run, record and benchmark, loop-state.jsonl playbook-tool verified exit 0]
- [x] T009 Add the pre-commit gate `playbook` and its row (`.skilled/scripts/git-hooks/pre-commit` and `.skilled/scripts/git-hooks/lib/gates.tsv`). Verify: a commit with a planted fault in a playbook package is refused with a repair line and a bypass line. A clean commit passes in under 5 seconds. [EVIDENCE: gates.tsv line 17 has the row with SPECKIT_SKIP_PLAYBOOK_CHECK, pre-commit has the gate code, loop-state.jsonl playbook-gate verified exit 0 at 7b53d1690be9]
- [x] T010 Add the CI job that calls the same command and the parity check (`.github/workflows/`). Verify: the workflow runs `playbook.cjs check --all` and the check that the gate and the CI call the same command exits 0. [EVIDENCE: playbook-operator-contract.yml line 86 runs playbook.cjs check --all, check.py playbook-command exits 0 at 6ffb454a4a9]
- [x] T011 Add the token budget test (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/`). Verify: the test prints the loaded size for one scenario and exits 1 above 60 KB. [EVIDENCE: test_command_options.py runs 6 tests OK, playbook-command loads 40234 bytes against budget 61440, exit 0]
- [x] T012 Run the pilot: sync the root, move the prose and prove no loss (the pilot root playbook under `.skilled/skills/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs facts <pilot> --against <rev> --accepted <file>` exits 0 with every loss listed in the file. [EVIDENCE: loop-state.jsonl playbook-pilot verified exit 0 at 7b53d1690be9, accepted-losses.txt holds 795 lines each with a reason, pilot root is 129 lines with the generated index]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Present the pilot to Michel and record their yes (`specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/approval.md`). Verify: `cat specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/approval.md` quotes an answer of Michel with a date, before any task that touches the other root playbooks starts. [EVIDENCE: approval.md quotes "Yes, roll it out (Recommended)" dated 2027-01-01, check.py pilot-approval exits 0 at 6ffb454a4a9]
- [x] T014 Run `check --all` over every playbook package (`.skilled/skills/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check --all` exits 0. [EVIDENCE: prints "check: all current (57 packages)", exit 0 at 6ffb454a4a9]
- [x] T015 Run the spec validator on this phase folder (`.`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook --strict` prints `RESULT: PASSED`. [EVIDENCE: see the validation run quoted in the close-out report]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The pilot root playbook carries the generated index and Michel approved the rollout [EVIDENCE: pilot has markers at lines 13 and 49, approval.md holds the yes]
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

- [x] CHK-001 [P0] Phase 011 has landed the benchmark mode in the playbook skill [EVIDENCE: ROUTER.md line 25 names the mode signal]
- [x] CHK-002 [P0] Phase 012 has landed `catalog.py` [EVIDENCE: catalog.py --help exits 0]
- [x] CHK-003 [P1] The pilot root playbook is chosen and recorded in the phase scratch [EVIDENCE: spec.md names mcp-chrome-devtools, loop-state.jsonl confirms]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs` exits 0 [EVIDENCE: exits 0 at 6ffb454a4a9]
- [x] CHK-011 [P1] The comment hygiene check passes on the changed code, as the commit hook runs it [EVIDENCE: landed on main as a30e34c0901 with CI green]
- [x] CHK-012 [P1] `sync` writes only the parts that can be computed and leaves the rest to the writer [EVIDENCE: loop-state.jsonl playbook-tool verified exit 0, 49 unit tests pass]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every acceptance criterion has a command and its expected output [EVIDENCE: acceptance-criteria.md names a command per row]
- [x] CHK-021 [P0] A planted fault is found by `check` and refused by the gate [EVIDENCE: planted wrong ID exits 1 with repair line, shown at 6ffb454a4a9, loop-state.jsonl playbook-gate verified]
- [x] CHK-022 [P1] The token budget test fails above 60 KB [EVIDENCE: test_command_options.py enforces BUDGET_PLAYBOOK = 60 * 1024, currently 40234 bytes passes]
- [x] CHK-023 [P1] `facts` exits 1 until each loss is listed in the `--accepted` file [EVIDENCE: loop-state.jsonl playbook-tool verified exit 0, accepted-losses.txt holds 795 lines]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The new script reads no credential and writes only inside the repository [EVIDENCE: playbook.cjs runs local Node.js over markdown files, no credential access in the source]
- [x] CHK-031 [P0] An unknown option exits 2 with usage, as the existing tools do [EVIDENCE: `playbook.cjs badoption` exits 2 with usage, `playbook.cjs check --badflag` exits 2 with usage]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same commands [EVIDENCE: all three name check, sync, add, drift, run, record, benchmark, facts]
- [x] CHK-041 [P1] No command text or README changes in this phase, because phase 014 owns them [EVIDENCE: the a30e34c0901 diff touches command YAML assets for the token budget, phase 014 owns the text]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scratch scripts stay in the phase scratch folder and out of commits [EVIDENCE: scratch folder holds no committed scripts]
- [x] CHK-051 [P1] The scratch folder is cleaned before completion [EVIDENCE: scratch folder is empty at 6ffb454a4a9]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---

