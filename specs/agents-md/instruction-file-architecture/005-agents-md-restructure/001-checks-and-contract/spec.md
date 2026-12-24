---
title: "Feature Specification: Phase 1: checks-and-contract"
description: "The checks that guard AGENTS.md skip half their tests, enforce a byte limit nobody needs and cannot describe a repository that edits the shipped text on purpose."
trigger_phrases:
  - "checks and contract"
  - "phase 1 checks and contract"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: checks-and-contract

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/821-agents-md-restructure` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-agents-md-rewrite |
| **Handoff Criteria** | The three doctor suites pass with 0 skipped, `AGENTS.md` is unchanged and the canary exits 0 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the AGENTS.md restructure. It changes the tools that check the file and leaves the file alone, so any test that turns red later is caused by the new text.

**Scope Boundary**: Scripts, manifest, tests and the command text of `/doctor:agents-md`, plus the rule canary. `AGENTS.md` itself does not change.

**Dependencies**:
- None. The baseline was measured at commit `b3690e5e316`

**Deliverables**:
- A manifest that names the real repository and whose tests all run
- A `retired` state for a section Skilled shipped before and no longer ships
- An `adapted` state for a repository that edits the shipped sections on purpose
- A canary that checks presence of each required clause, with no byte position
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The manifest names a repository that does not exist under that name, so 21 of its 112 tests skip themselves and nobody sees that its release history is out of date. The canary also fails any text whose required clauses end after byte 16,384, a limit kept for one runtime the operator no longer wants to optimize for. Two states are missing. A project that updates would keep retired sections as if it had written them. A repository that edits the shipped sections on purpose is reported as broken.

### Purpose
The checks tell the truth about the current file and can describe the next one before the text changes.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node --test .skilled/commands/doctor/scripts/tests/agents-md-check.test.cjs
tests 44, pass 41, fail 0, skipped 3
$ node --test .skilled/commands/doctor/scripts/tests/agents-md-embed.test.cjs
tests 38, pass 37, fail 0, skipped 1
$ node --test .skilled/commands/doctor/scripts/tests/agents-md-manifest.test.cjs
tests 30, pass 13, fail 0, skipped 17
$ node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check
[agents-md-manifest] FAIL: the manifest's derived key does not match AGENTS.md
(14 lines "history: the recorded body <hash> is no longer released", exit 1)
$ node .skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js
OK: all rule invariants present (8 exact-string file(s) + 2 Iron Law file(s) + 20 delivery-prefix anchor(s) + 6 extension floor(s) + 2 example output(s)).

In a throwaway clone, with the repository name corrected and then --write:
name only:       check 40/44, embed 38/38, manifest 28/30, 0 skipped
name and --write: check 44/44, embed 38/38, manifest 30/30, 0 skipped
In a throwaway project holding today's file, embed planned with the 38-section manifest
writes six retired sections (21 kept lines) into the project's own block.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Correct `source_repository` in the manifest and refresh its recorded history with `--write`
- Add a `retired` state: an unlisted section whose exact body hash is in the recorded history
- Add an `adapted` state, declared by one marker line, the first non-blank line after the title
- Remove the 16,384-byte rule from the canary, the manifest, the check and the embed plan
- Update the command text and the tests that describe those rows

### Out of Scope
- The other files that carry the old repository name - reported in the parent `goal.md`, a separate change
- A merge tool for adapted files - `git merge-file` already does it
- A longer release history - the window of six tags is a separate choice
- The text of `AGENTS.md` - phase 002

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | Repository name, `markers.adapted`, budget fields, 20 delivery-anchor pins, derived history |
| `.skilled/commands/doctor/scripts/agents-md-manifest.cjs` | Modify | Drop the prefix fields and their canary comparison |
| `.skilled/commands/doctor/scripts/agents-md-check.cjs` | Modify | `retired` and `adapted` states, A5 to A8 without the prefix |
| `.skilled/commands/doctor/scripts/agents-md-embed.cjs` | Modify | Replace retired sections, refuse an adapted file, drop the prefix lines of the plan |
| `.skilled/commands/doctor/scripts/lib/agents-md-sections.cjs` | Modify | Only if both scripts need one shared test for a retired body |
| `.skilled/commands/doctor/scripts/tests/` | Modify | The three suites, the contract suite and the fixtures that mention the prefix |
| `.skilled/commands/doctor/agents-md.md` and `assets/doctor-agents-md-*` | Modify | Describe A6 as the size ceiling and name the two new states |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js` | Modify | `DELIVERY_PREFIX` becomes a list of required clauses plus the 32,768-byte ceiling |
| `.skilled/skills/sk-code/sk-code-review/scripts/tests/check-rule-copies.test.sh` | Modify | Prefix cases become presence cases |
| `.skilled/skills/sk-code/sk-code-review/scripts/README.md` | Modify | The canary description and its expected line |
| `.skilled/skills/sk-code/sk-code-review/README.md`, `manual-testing-playbook/efficiency-and-restraint/rule-invariant-canary.md` | Modify | The line the canary prints |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-agents-md-check.md`, `doctor-agents-md-embed-restore.md` | Modify | The row name and the preservation line |
| `.skilled/skills/system-spec-kit/feature-catalog/doctor-commands/category-overview.md` | Modify | The row name |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | `source_repository` equals the `origin` address without `.git`, and the three doctor suites report 0 skipped and 0 failed. |
| REQ-002 | An unlisted section whose exact body hash is in the recorded history is reported as `retired` by the check, counts as stale and not as local, and is absent from the text embed writes. The embed ledger names it. |
| REQ-003 | A retired section that somebody edited is still carried into the repository block word for word. |
| REQ-004 | A file whose first non-blank line after the title is exactly `<!-- skilled:adapted -->` reports A1 `adapted` as PASS. A2, A3, A4, A8 and A9 list their differences as information. A failed pin and a file over 32,768 bytes still fail. |
| REQ-005 | Embed refuses an adapted file with a non-zero exit, writes nothing and names the three-way merge. |
| REQ-006 | No check reads a byte position any more. The canary still fails when one of its 20 required clauses is missing, and still fails above 32,768 bytes. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-007 | The command document, its workflow files and its presentation text describe the rows as the scripts print them. |
| REQ-008 | `AGENTS.md` is byte for byte the same before and after this phase. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The three doctor suites run every test and all pass.
- **SC-002**: `node $D/agents-md-check.cjs --source` prints `STATUS=OK` and exits 0.
- **SC-003**: `rg -n "16384|prefix_bytes|prefix_end_bytes|delivery-anchor"` over the doctor command folder and `sk-code-review/scripts` prints nothing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Tests that never ran start to run and fail | Med | Measured in a clone: the stale history caused all six failures and `--write` fixed them |
| Risk | A project edited a retired section and loses its edit | High | Only an exact hash match is retired. REQ-003 tests the edited case |
| Risk | The adapted marker hides a real defect | Med | Pins and the size ceiling still fail. The marker must be the first non-blank line after the title, so a quoted marker elsewhere does nothing |
| Dependency | The release tags in the local clone | A clone without tags rebuilds a wrong history | Run `git fetch --tags` first and compare the tag list |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- A project copy older than the six recorded tags: its sections are not recognized and are carried as local text. This limit exists today and stays.
- Two copies of the marker line, or one inside a sentence: the check reports the file as not adapted and says why.
- An adapted file that also holds the repository block: allowed. A7 reports the block as it does today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The choice between a longer history window and this limit is left as it is
<!-- /ANCHOR:questions -->

---
