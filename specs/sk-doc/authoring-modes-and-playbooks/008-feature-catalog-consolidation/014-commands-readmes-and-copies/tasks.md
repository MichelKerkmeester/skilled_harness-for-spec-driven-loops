---
title: "Tasks: Phase 14: commands-readmes-and-copies"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "commands readmes and copies tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: commands-readmes-and-copies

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

- [ ] T001 Read the three command texts and their assets (`.skilled/commands/create/`). Verify: `ls .skilled/commands/create/assets/` lists the YAML and the presentation text of each of the three commands.
- [ ] T002 Confirm phases 012 and 013 have landed the entry points (`.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py` and `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` exits 0 and `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs --help` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Rewrite /create:feature-catalog to call `catalog.py` (`.skilled/commands/create/feature-catalog.md` and its assets). Verify: the text names the same options as `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` and carries no rule that a tool checks.
- [ ] T004 Rewrite /create:manual-testing-playbook to call `playbook.cjs` (`.skilled/commands/create/manual-testing-playbook.md` and its assets). Verify: the text names the same options as `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs --help` and carries no rule that a tool checks.
- [ ] T005 Rewrite /create:benchmark to call `playbook.cjs benchmark` (`.skilled/commands/create/benchmark.md` and its assets). Verify: the text names the same options as the benchmark command and every old trigger phrase still leads to /create:benchmark.
- [ ] T006 Write the options test (`.skilled/commands/create/assets/tests/`). Verify: the test exits 0 when the three texts match `--help` and exits 1 naming the command file when an option differs.
- [ ] T007 Bring the READMEs level (`.skilled/skills/sk-doc/sk-create-skill/README.md`, `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/README.md`, `.skilled/commands/README.txt`, `.skilled/commands/create/README.txt` and `README.md`). Verify: each README names the entry point its skill owns and no option that `--help` does not name.
- [ ] T008 Bring the skill and agent texts and the sk-doc catalog and playbook level (the SKILL.md files, `.skilled/agents/`, `.skilled/skills/sk-doc/references/feature-catalog/` and `.skilled/skills/sk-doc/manual-testing-playbook/`). Verify: no option in these texts differs from `--help`, checked by the same comparison the options test runs.
- [ ] T009 Write a changelog entry per changed skill (the changelog folders of the changed skills). Verify: `python3 .skilled/skills/sk-doc/sk-create-changelog/scripts/check_changelog_shape.py <entry>` exits 0 for each entry.
- [ ] T010 Keep the old script names working in the sibling repositories (HolyArrs `fork/check-skills.sh`, the Transcriber checks, Moneybird and Proton checks). Verify: each of those checks exits 0.
- [ ] T011 Sync Product Owner and Document Writer to the new vendor state (their repositories). Verify: their own gates pass.
- [ ] T012 Land the Barter copies and the Sync Loop catalog (the copy repositories). Verify: each copy equals its public repository as a tree.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T013 Run the options test over all three commands (`.skilled/commands/create/`). Verify: the test exits 0.
- [ ] T014 Run the spec validator on this phase folder (`.`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/014-commands-readmes-and-copies --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The three commands call the entry points and every copy is level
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

- [ ] CHK-001 [P0] Phases 012 and 013 have landed the entry points
- [ ] CHK-002 [P0] Phase 011 has landed the benchmark mode
- [ ] CHK-003 [P1] The three command texts and their assets are read
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] No command text carries a rule that a tool checks
- [ ] CHK-011 [P1] Every path in the command texts and their assets exists
- [ ] CHK-012 [P1] The changed texts keep plain English, short sentences and no em dash
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every acceptance criterion has a command and its expected output
- [ ] CHK-021 [P0] The options test exits 1 naming the command file when an option differs
- [ ] CHK-022 [P1] The old script names exit 0 in the sibling repositories
- [ ] CHK-023 [P1] Each changelog entry passes `check_changelog_shape.py`
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret or personal value enters a commit
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same commands
- [ ] CHK-041 [P1] The READMEs name the entry point their skill owns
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
| P0 Items | 6 | 0/6 |
| P1 Items | 9 | 0/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---

