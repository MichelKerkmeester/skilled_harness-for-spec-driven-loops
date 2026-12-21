---
title: "Feature Specification: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps"
description: "A report-only /local-alignment run over the system-skilled-bots skill found 154 places where its docs no longer match its code. This packet fixes them through Vibe lanes and fixes the three alignment tooling gaps the run exposed."
trigger_phrases:
  - "docs alignment remediation"
  - "bots doc alignment findings"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-20 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The system-skilled-bots docs have drifted from the code they describe. The playbook still tells an operator to stub the screen binary at contract 1 while the CLI speaks contract 2, so three playbook scenarios cannot run as written, and the user guide, feature catalog and runtime READMEs undercount keys, channels, exit codes and modules.

### Purpose
Every finding from the alignment run is either fixed in its doc or recorded as skipped with the code evidence that contradicts it, and the alignment tooling no longer needs run-folder workarounds for Vibe lanes.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/commands/assets/local-skilled-alignment/aggregate-findings.cjs --run-dir <run> --map .skilled/commands/assets/local-doc-alignment/doc-map.yaml
STATUS=OK aggregate-findings: findings=154 P0=3 P1=74 P2=77 open=154 handed_off=0 rebutted=0 inferred=0 outside_scope=0 overturned=0 problems=4
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Apply the 52 literal fixes from the run with `apply-fixes.cjs`.
- Fix the 102 judgment findings through one Vibe DeepSeek brief per doc file, each checked against the code it cites.
- Set `keychainKey` to false in the shared `vibe-deepseek` preset, so lanes use the Vibe sign-in instead of a keychain key that does not exist.
- Make `prune-runs.cjs` clear read-only folders before deleting, so a Vibe scratch tree no longer stops the prune with `ENOTEMPTY`.
- Add the bots-tui crate to the topic's code roots, so the screen docs are checked against their Rust code.
- Fix every finding the confirming rerun reports, on touched and untouched docs alike, by the same two paths. The operator asked for all of them to be fixed.

### Out of Scope
- Stripping an inherited `MISTRAL_API_KEY` from Vibe lanes in `run-lanes.cjs` - not part of the approved three tooling fixes. It is reported as a follow-up.
- Code changes in the bots runtime - the code is the source of truth for this packet and only docs move.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/**/*.md` and its playbook, catalog and runtime docs | Modify | Doc fixes from the alignment findings |
| `.skilled/commands/bots/*`, `.skilled/commands/doctor/*`, `.skilled/commands/README.txt` | Modify | Command doc fixes from the alignment findings |
| `.skilled/commands/assets/local-skilled-alignment/executors.json` | Modify | `vibe-deepseek.keychainKey` set to false |
| `.skilled/commands/assets/local-skilled-alignment/prune-runs.cjs` | Modify | Restore the owner write bit before deleting a tree |
| `.skilled/commands/assets/local-skilled-alignment/tests/prune-runs.test.cjs` | Modify | Regression test for a read-only scratch tree |
| `.skilled/commands/assets/local-doc-alignment/topics.json` | Modify | Add `runtime/bots-tui` to the topic's code roots |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The three P0 playbook findings are fixed: the stubs answer contract 2 and the `transcript_pad` step names a function that exists. |
| REQ-002 | `apply-fixes.cjs --run-dir <run>` prints `applied=52 skipped=0`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | Every judgment brief ends with `export.json` at `exit_code` 0 and `outcome` `finished`, and its diff touches only its target doc. |
| REQ-004 | `node --test tests/prune-runs.test.cjs` passes, and the read-only scratch test fails when the fix is removed. |
| REQ-005 | The bots runtime vitest suite fails no test that passed at HEAD. |
| REQ-006 | A rerun of `/local-alignment system-skilled-bots` reports fewer open findings than 154. |
| REQ-007 | Every finding of the confirming rerun is applied by `apply-fixes.cjs` or reported `fixed` by a Vibe brief that ended `0/finished`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `git diff --stat` shows doc changes only under the scoped bots and command paths, and no runtime code file.
- **SC-002**: The confirming alignment rerun reports fewer open findings than the 154 measured above.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Vibe sign-in and plan budget | Briefs stop with a usage limit | Each brief is independent, so a failed brief is rerun alone |
| Risk | A Vibe brief edits a file outside its target or writes a wrong claim | Med | Diff every file against its brief and confirm by the rerun and the doc-guard tests |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

N/A: the packet changes docs and local tooling and runs no service.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a finding the code contradicts leaves the doc unchanged and is recorded as skipped.
- Maximum input: one brief carries every finding for its file, up to the largest group in the run.
- Failure path: a brief whose `export.json` is missing or not `0/finished` is rerun once, then recorded as not done.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 18/25 | About 90 doc files and four tooling files |
| Risk | 8/25 | Docs and local tooling only, no runtime code |
| Research | 6/20 | The findings carry their evidence |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
