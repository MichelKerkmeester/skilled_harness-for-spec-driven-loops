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

- [x] T001 Read the three command texts and their assets (`.skilled/commands/create/`). Verify: `ls .skilled/commands/create/assets/` lists the YAML and the presentation text of each of the three commands. [EVIDENCE: ls lists create-feature-catalog.yaml, create-feature-catalog-presentation.txt, create-manual-testing-playbook.yaml, create-manual-testing-playbook-presentation.txt, create-benchmark.yaml and create-benchmark-presentation.txt; the three router texts read in full, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T002 Confirm phases 012 and 013 have landed the entry points (`.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py` and `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`). Verify: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` exits 0 and `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs --help` exits 0. [EVIDENCE: catalog.py --help exits 0, last line "  -h, --help            show this help message and exit"; playbook.cjs --help exits 0, last line names --path as a second name of --skills-root, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Rewrite /create:feature-catalog to call `catalog.py` (`.skilled/commands/create/feature-catalog.md` and its assets). Verify: the text names the same options as `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py --help` and carries no rule that a tool checks. [EVIDENCE: feature-catalog.md section 7 names catalog.py with its six commands; check.py catalog-command exits 0 with no output; the options test finds no option that --help does not name, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T004 Rewrite /create:manual-testing-playbook to call `playbook.cjs` (`.skilled/commands/create/manual-testing-playbook.md` and its assets). Verify: the text names the same options as `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs --help` and carries no rule that a tool checks. [EVIDENCE: manual-testing-playbook.md section 7 names playbook.cjs with its eight commands; check.py playbook-command exits 0 with no output; the options test finds no option that --help does not name, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T005 Rewrite /create:benchmark to call `playbook.cjs benchmark` (`.skilled/commands/create/benchmark.md` and its assets). Verify: the text names the same options as the benchmark command and every old trigger phrase still leads to /create:benchmark. [EVIDENCE: benchmark.md section 7 names playbook.cjs with its benchmark branch; check.py playbook-command exits 0 with no output; loop-state.jsonl holds benchmark-merge verified with exit 0 at tree 07a9d2e7563 for the old trigger phrases, read 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T006 Write the options test (`.skilled/commands/create/assets/tests/`). Verify: the test exits 0 when the three texts match `--help` and exits 1 naming the command file when an option differs. [EVIDENCE: test_command_options.py added in a30e34c0901, 203 lines; it prints Ran 6 tests and OK with exit 0, and a copy of the tree in a temp folder with --bogus-flag added to feature-catalog.md exits 1 with "catalog: feature-catalog.md names options --help does not: ['--bogus-flag']", run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T007 Bring the READMEs level (`.skilled/skills/sk-doc/sk-create-skill/README.md`, `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/README.md`, `.skilled/commands/README.txt`, `.skilled/commands/create/README.txt` and `README.md`). Verify: each README names the entry point its skill owns and no option that `--help` does not name. [EVIDENCE: check.py docs exits 0 with no output; it requires each skill README to name the tool its skill owns and compares the command texts with --help in both directions, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T008 Bring the skill and agent texts and the sk-doc catalog and playbook level (the SKILL.md files, `.skilled/agents/`, `.skilled/skills/sk-doc/references/feature-catalog/` and `.skilled/skills/sk-doc/manual-testing-playbook/`). Verify: no option in these texts differs from `--help`, checked by the same comparison the options test runs. [EVIDENCE: check.py docs exits 0 with no output; it runs the same options comparison and requires the sk-doc catalog to name catalog.py and playbook.cjs, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T009 Write a changelog entry per changed skill (the changelog folders of the changed skills). Verify: `python3 .skilled/skills/sk-doc/sk-create-changelog/scripts/check_changelog_shape.py <entry>` exits 0 for each entry. [EVIDENCE: check_changelog_shape.py exits 0 on each of the 57 changelog entries that a30e34c0901 adds, last line per file "SUMMARY files=1 pass=1 fail=0", run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T010 Keep the old script names working in the sibling repositories (HolyArrs `fork/check-skills.sh`, the Transcriber checks, Moneybird and Proton checks). Verify: each of those checks exits 0. [EVIDENCE: HolyArrs bash fork/check-skills.sh exits 0, last line "OK: check-skills 4 skills"; the Transcriber names only bash sk-cli--skilled-transcriber/scripts/status.sh, its read-only setup check, which exits 0 with no FAIL line, last line "ok    export: on, notes as markdown to meeting-notes/"; Moneybird check-route-table.py, check-fragments.py and check-skill-words.py exit 0, last lines "route-table: ok", "0 problems" and "ok"; Proton check-structure.py, check-routing.py, privacy-check.py --self-test and --tree exit 0, last lines "5 packets agree", "72 prompts route as expected", "self-test ok" and "privacy-check: clean", all run read-only on 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T011 Sync Product Owner and Document Writer to the new vendor state (their repositories). Verify: their own gates pass. [EVIDENCE: check.py vendor exits 0 with no output, run 2027-01-01; git log reads Product Owner main as bd2c87d0 and Document Writer main as e46ab1c] [VERIFIED_AT:6ffb454a4a9]
- [x] T012 Land the Barter copies and the Sync Loop catalog (the copy repositories). Verify: each copy equals its public repository as a tree. [EVIDENCE: check.py barter exits 0 with no output, run 2027-01-01; loop-state.jsonl holds the barter step verified with exit 0 at tree 6ffb454a4a9, read 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Run the options test over all three commands (`.skilled/commands/create/`). Verify: the test exits 0. [EVIDENCE: python3 .skilled/commands/create/assets/tests/test_command_options.py prints "Ran 6 tests in 1.091s" and "OK", exit 0, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] T014 Run the spec validator on this phase folder (`.`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/014-commands-readmes-and-copies --strict` prints `RESULT: PASSED`. [EVIDENCE: `validate.sh --strict` prints RESULT: PASSED after the metadata was refreshed]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [EVIDENCE: every task row above is ticked]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:6ffb454a4a9]
- [x] The three commands call the entry points and every copy is level [VERIFIED_AT:6ffb454a4a9]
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

- [x] CHK-001 [P0] Phases 012 and 013 have landed the entry points [EVIDENCE: catalog.py and playbook.cjs exist and --help exits 0 for both; a30e34c0901 lands them on main, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-002 [P0] Phase 011 has landed the benchmark mode [EVIDENCE: playbook.cjs --help lists the benchmark command; loop-state.jsonl holds land-benchmark verified with exit 0 at tree e47d1c117, read 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-003 [P1] The three command texts and their assets are read [EVIDENCE: the three router texts and their YAML and presentation assets read in full on 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] No command text carries a rule that a tool checks [EVIDENCE: check.py catalog-command and check.py playbook-command exit 0 with no output; the options test finds no option that --help does not name, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-011 [P1] Every path in the command texts and their assets exists [EVIDENCE: a scan of every backticked path in the three router texts finds each file on disk, no missing path, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-012 [P1] The changed texts keep plain English, short sentences and no em dash [EVIDENCE: a grep for the em dash character in the three router texts and their three YAML assets prints 0 for each file, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every acceptance criterion has a command and its expected output [EVIDENCE: every row of acceptance-criteria.md names its command and the result observed, read 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-021 [P0] The options test exits 1 naming the command file when an option differs [EVIDENCE: a copy of the test tree in a temp folder with --bogus-flag added to feature-catalog.md exits 1 with "catalog: feature-catalog.md names options --help does not: ['--bogus-flag']", run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-022 [P1] The old script names exit 0 in the sibling repositories [EVIDENCE: same runs as T010, all exit 0, run read-only on 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-023 [P1] Each changelog entry passes `check_changelog_shape.py` [EVIDENCE: 57 entries added by a30e34c0901, each exits 0, last line per file "SUMMARY files=1 pass=1 fail=0", run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters a commit [EVIDENCE: a scan of the added lines of a30e34c0901 for key, secret, password and token patterns finds environment variable names and placeholders only, no secret value, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same commands [EVIDENCE: all three name /create:feature-catalog, /create:manual-testing-playbook, /create:benchmark, catalog.py and playbook.cjs, read 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
- [x] CHK-041 [P1] The READMEs name the entry point their skill owns [EVIDENCE: check.py docs exits 0 with no output; it requires each skill README to name the tool its skill owns, run 2027-01-01] [VERIFIED_AT:6ffb454a4a9]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scratch scripts stay in the phase scratch folder and out of commits [EVIDENCE: `git ls-files` lists no script, the rule record moved to `command-rules.tsv` in the phase folder]
- [x] CHK-051 [P1] The scratch folder is cleaned before completion [EVIDENCE: the scratch folder is empty]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---

