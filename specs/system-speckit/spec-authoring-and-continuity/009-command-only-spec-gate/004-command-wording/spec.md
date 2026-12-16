---
title: "Feature Specification: Phase 4: command-wording"
description: "The spec-gate core and AGENTS.md honor SYSTEM_SPEC_GATE_COMMAND_ONLY, but 23 tracked files under .skilled/commands still name Gate 3 in 59 places, and the passages that own a command's spec-folder question hand it to Gate 3. This phase rewords those command passages so each command's own setup asks for and binds the folder in both flag modes, and regenerates the two compiled deep contracts from their reworded sources."
trigger_phrases:
  - "command wording"
  - "phase 4 command wording"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: command-wording

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 6 |
| **Predecessor** | 003-agents-md-wording |
| **Successor** | 005-runtime-tests |
| **Handoff Criteria** | `git ls-files -z .skilled/commands \| xargs -0 rg -n 'Gate 3\|Gate-3'` leaves no row at class `reword`, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` exits 0 with `[CONTRACT DRIFT] OK commands=2` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Command-only spec gate flag specification.

**Scope Boundary**: Only tracked files under `.skilled/commands` that hand a command's spec-folder question or answer to Gate 3 change, plus the two compiled deep contracts regenerated from their reworded sources. `AGENTS.md` and its manifest belong to phase 003, hook docs to phase 002, runtime tests to phase 005 and Barter overlays to phase 006. `/speckit:complete` receives no new folder-binding step.

**Dependencies**:
- Phase 003 is complete: `AGENTS.md` carries the flag-conditional Gate 3 wording and the regenerated manifest passes its checks, so command passages can use the same "the command's setup asks and binds the folder" language.
- Phase 001 makes the spec-gate core silent under `SYSTEM_SPEC_GATE_COMMAND_ONLY` and keeps the binders accepting an answer, so commands must own their folder question in wording.
- The deep contract compiler `.skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs` and its freshness check `.skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs`.

**Deliverables**:
- A complete inventory of the tracked command Gate 3 hits with file, line(s), wording gist and class.
- Reworded command passages in the deep and speckit families, including the supplementary `gate_3.standard_question` ask at `.skilled/commands/speckit/assets/speckit-ai-council.yaml:55`.
- Two compiled deep contracts rebuilt with the compiler rather than hand-edited.
- A closing grep gate that leaves no passage at class `reword` and a green contract drift check.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
With `SYSTEM_SPEC_GATE_COMMAND_ONLY` on, the spec-gate hook stays silent on ordinary turns and each spec-integrated command asks for and binds its folder in its own setup. The tracked command assets still mention Gate 3 in 23 files and 59 places, and the passages that own a folder question or folder answer name Gate 3 as the owner. With the flag on those instructions point at a question the hook will not ask. With the flag off the wording still hides that the command's own setup binds the folder.

### Purpose
Reword every tracked command passage that hands its spec-folder question or answer to Gate 3 so the command's own setup asks for and binds the folder in both flag modes, regenerate the two compiled deep contracts from their reworded sources and leave only accurate Gate 3 mentions that stay true with the flag off and on.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git ls-files -z .skilled/commands | xargs -0 rg -n 'Gate 3|Gate-3' | wc -l
      59
$ git ls-files -z .skilled/commands | xargs -0 rg -l 'Gate 3|Gate-3' | wc -l
      23
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs
[CONTRACT DRIFT] OK commands=2
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Inventory every tracked `.skilled/commands` hit of the exact grep `Gate 3|Gate-3` with file, line(s), wording gist and class.
- Inventory the supplementary case-insensitive `gate_3` identifier mentions that the exact grep does not match, including the `gate_3.standard_question` wording at `.skilled/commands/speckit/assets/speckit-ai-council.yaml:55`.
- Reword every passage at class `reword` so the command's own setup asks for and binds the folder, using wording true when the flag is off too.
- Update the advisor-brief offer sentence in the deep routers, presentations and legacy bodies together so all copies agree.
- Regenerate `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` and `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` with the contract compiler after the source edits.
- Prove the result with a closing grep gate that leaves no row at class `reword` and with the contract drift check.

### Out of Scope
- Adding a new folder-binding step to `/speckit:complete` - research drops R6 because its assets already define `Q1. Spec Folder` at `.skilled/commands/speckit/assets/speckit-complete-presentation.txt:72` and its auto binding at `.skilled/commands/speckit/assets/speckit-complete.yaml:147`.
- Hand-editing `.skilled/commands/deep/assets/compiled/*.contract.markdown` - both files are generated artifacts rebuilt from their sources.
- Hand-editing `.skilled/commands/doctor/assets/agents-md-manifest.json` - phase 003 regenerates it from `AGENTS.md` and this phase only records it as class `doctor-copy`.
- Updating the doctor test fixture at `.skilled/commands/doctor/scripts/tests/fixtures/sk-skill-convert/source/sk-git/SKILL.md:415` - no test asserts its old Gate 3 line.
- Command detection in the hook and per-runtime tests - those belong to research's later option and phase 005.
- Hook session-handover protocol docs outside `.skilled/commands` such as `.skilled/hooks/session-handover/handoff-protocol.md:63` - outside this phase's path scope.
- Barter overlay copies - phase 006 owns the re-base through `barter/ai-speckit/overlays/`.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/commands/deep/assets/legacy/deep-review.body.markdown` | Modify | Advisor-brief folder answer at line 37 |
| `.skilled/commands/deep/assets/legacy/deep-research.body.markdown` | Modify | Advisor-brief folder answer at line 61 |
| `.skilled/commands/deep/assets/deep-review-presentation.txt` | Modify | Offer folder question and answer at lines 31 and 60 |
| `.skilled/commands/deep/assets/deep-research-presentation.txt` | Modify | Offer folder question and answer at lines 31 and 58 |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Modify | Auto resolution folder default at line 16 |
| `.skilled/commands/deep/loop.md` | Modify | Owning folder resolution at line 24 |
| `.skilled/commands/deep/research.md` | Modify | Mode-routing advisor offer at line 86 |
| `.skilled/commands/deep/review.md` | Modify | Mode-routing advisor offer at line 84 |
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` | Regenerate | Rebuilt from reworded deep research sources |
| `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` | Regenerate | Rebuilt from reworded deep review sources |
| `.skilled/commands/speckit/assets/save-presentation.txt` | Modify | Carry-over row label at line 12 |
| `.skilled/commands/speckit/assets/speckit-plan.yaml` | Modify | Auto setup wording at line 362 and termination confirmation at line 703 |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | Modify | Auto setup wording at line 493 only |
| `.skilled/commands/speckit/assets/speckit-implement.yaml` | Modify | Auto wording at line 109 only |
| `.skilled/commands/speckit/assets/speckit-resume.yaml` | Modify | None value meaning at line 89 |
| `.skilled/commands/speckit/assets/speckit-ai-council.yaml` | Modify | Supplementary setup question wording at line 55 only |
| `.skilled/commands/speckit/handoff.md` | Modify | `spec_folder` semantics at lines 36, 83, 94, 95, 116 and 223 |
| `.skilled/commands/speckit/save.md` | Modify | Carry-over resolution at line 15 |

### Command Audit Inventory

The exact tracked grep `git ls-files -z .skilled/commands | xargs -0 rg -n 'Gate 3|Gate-3'` returns 23 files and 59 hits on the current tree. Phase 003 regenerated the manifest after the earlier 58-hit research count, and the current manifest adds one of those hits. Class totals across the 59 hits are 23 `reword`, 4 `regenerate`, 20 `doctor-copy`, 1 `fixture` and 11 `keep`.

| File | Line(s) | Current wording gist | Class |
|------|---------|----------------------|-------|
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` | 103, 147 | Generated contract repeats the `:auto` Gate 3 satisfied lines and the `gate3Precedence` rule | `regenerate` |
| `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` | 98, 141 | Generated contract repeats the same lines for review | `regenerate` |
| `.skilled/commands/deep/assets/legacy/deep-review.body.markdown` | 37 | Advisor-brief run uses the Gate 3 answer as its spec folder | `reword` |
| `.skilled/commands/deep/assets/legacy/deep-research.body.markdown` | 61 | Advisor-brief run uses the Gate 3 answer as its spec folder | `reword` |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | 16 | Auto resolution default for `spec_folder` falls back to the Gate 3 answer | `reword` |
| `.skilled/commands/deep/assets/deep-research-presentation.txt` | 31, 58 | Offer is asked in the same call as the Gate 3 spec folder question and passes the Gate 3 answer as `--spec-folder` | `reword` |
| `.skilled/commands/deep/assets/deep-review-presentation.txt` | 31, 60 | Same offer and `--spec-folder` wording for review | `reword` |
| `.skilled/commands/deep/assets/deep-research.yaml` | 17, 606 | Comments describe the `gate3_classification` trigger metadata and say Gate 3 lists resume as a trigger | `keep` |
| `.skilled/commands/deep/loop.md` | 24 | Router says resolve the owning spec folder through Gate 3 | `reword` |
| `.skilled/commands/deep/research.md` | 66 | `:auto` directive says Gate 3 is already satisfied by the validated prebound folder | `keep` |
| `.skilled/commands/deep/research.md` | 86 | Mode-routing advisor offer asks in the same call as the Gate 3 spec folder question and uses the Gate 3 answer | `reword` |
| `.skilled/commands/deep/review.md` | 64 | `:auto` directive says Gate 3 is already satisfied by the validated prebound folder | `keep` |
| `.skilled/commands/deep/review.md` | 84 | Mode-routing advisor offer asks in the same call as the Gate 3 spec folder question and uses the Gate 3 answer | `reword` |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | 749, 767, 773, 791, 797, 833, 869, 1007, 1012, 1022, 1032, 1037, 1047, 1062, 1122, 1127, 1137, 1147, 1157, 1162 | 20 quoted `AGENTS.md` bodies that mention Gate 3, including the current hook-asks block, older asked-first blocks and execution behavior | `doctor-copy` |
| `.skilled/commands/doctor/assets/doctor-agents-md-presentation.txt` | 166 | Quotes the engine note that without `AGENTS.md` Gate 3 no longer detects that directory as a workspace root | `keep` |
| `.skilled/commands/doctor/scripts/agents-md-embed.cjs` | 1304 | Emits the same workspace-root note when a restore deletes an `AGENTS.md` the embed created | `keep` |
| `.skilled/commands/doctor/scripts/tests/fixtures/sk-skill-convert/source/sk-git/SKILL.md` | 415 | Fixture skill doc says Gate 3 makes file modifications require the spec folder question | `fixture` |
| `.skilled/commands/speckit/assets/save-presentation.txt` | 12 | Startup table row for an existing Gate 3 carry-over | `reword` |
| `.skilled/commands/speckit/assets/speckit-ai-council.yaml` | 44 | Child-dispatch string says Gate 3 is pre-resolved for a child worker | `keep` |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | 34 | Child-dispatch string says Gate 3 is pre-resolved for a child worker | `keep` |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | 493 | Auto intake says the spec folder question is Gate 3 and is still put when no folder is bound | `reword` |
| `.skilled/commands/speckit/assets/speckit-implement.yaml` | 109 | Auto mode asks `standard_question` because Gate 3 is a required stop | `reword` |
| `.skilled/commands/speckit/assets/speckit-implement.yaml` | 115 | Child-dispatch string says Gate 3 is pre-resolved for a child worker | `keep` |
| `.skilled/commands/speckit/assets/speckit-plan.yaml` | 34, 706 | Child-dispatch strings say Gate 3 is pre-resolved for a child worker | `keep` |
| `.skilled/commands/speckit/assets/speckit-plan.yaml` | 362 | Auto intake says the spec folder question is Gate 3 and is still put when no folder is bound | `reword` |
| `.skilled/commands/speckit/assets/speckit-plan.yaml` | 703 | Termination says re-evaluate Gate 3 for spec folder confirmation in the implementation phase | `reword` |
| `.skilled/commands/speckit/assets/speckit-resume.yaml` | 89 | A `spec_folder` of `none` means Gate 3 was skipped | `reword` |
| `.skilled/commands/speckit/handoff.md` | 36, 83, 94, 95, 116, 223 | `spec_folder` records the Gate 3 answer, `none` after D) Skip and empty when Gate 3 was never answered | `reword` |
| `.skilled/commands/speckit/save.md` | 15 | Empty arguments resolve the active spec folder using Gate 3 carry-over first | `reword` |

### Supplementary Identifier and Case Variants

The exact grep is case-sensitive and does not match snake_case `gate_3`, the `gate-3-classifier.ts` path or uppercase `GATE 3` headings. These lines were checked separately so the inventory covers research step 5's `speckit-ai-council.yaml:55` ask and records the identifiers left unchanged.

| File | Line(s) | Current wording gist | Class |
|------|---------|----------------------|-------|
| `.skilled/commands/speckit/assets/speckit-ai-council.yaml` | 55 | Setup activity binds `[SPEC_FOLDER]` by asking `gate_3.standard_question` | `reword` |
| `.skilled/commands/speckit/assets/speckit-ai-council.yaml` | 40, 41 | `gate_3:` block key and `machine_contract` classifier path | `keep` |
| `.skilled/commands/deep/assets/deep-research.yaml` | 14 | Comment heading `# GATE 3 CLASSIFICATION:` | `keep` |
| `.skilled/commands/speckit/assets/speckit-implement.yaml` | 106, 107, 111 | Comment heading `# GATE 3 COMPLIANCE:`, key `gate_3_compliance:` and `machine_contract` classifier path | `keep` |
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` | 133 | `classifierPath` names `gate-3-classifier.ts` | `regenerate` |
| `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` | 127 | `classifierPath` names `gate-3-classifier.ts` | `regenerate` |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | 83, 84, 339, 342, 344, 348, 616, 618, 621, 630, 669, 769 | Section id, heading match and consumer metadata use `gate-3` | `doctor-copy` |
| `.skilled/commands/doctor/scripts/tests/agents-md-check.test.cjs` | 329, 338, 343, 349 | Test assertions reference the manifest `gate-3` section id | `keep` |

### Class Rules Used

- `reword`: the passage hands a command's folder question or folder answer to Gate 3 or treats Gate 3 as the binder. The replacement names the command's own setup and stays true with the flag off and on.
- `regenerate`: a generated compiled artifact rebuilt from its sources with the compiler rather than hand-edited.
- `fixture`: a test fixture updated only if a test asserts its old text. No test does, so the file stays unchanged.
- `doctor-copy`: doctor machinery quoting `AGENTS.md`, refreshed by phase 003's manifest regeneration and not hand-edited in phase 004.
- `keep`: the Gate 3 mention stays accurate in both flag modes and has a stated justification.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `spec.md` inventories all 23 tracked files and 59 hits of the exact `Gate 3\|Gate-3` grep with file, line(s), wording gist and one class per row, plus the supplementary `gate_3` identifier rows. |
| REQ-002 | Every passage at class `reword` names the command's own setup as the asker or binder of the folder, and no old Gate 3 ownership phrase from the inventory remains. |
| REQ-003 | Both compiled deep contracts are regenerated with `compile-command-contracts.cjs --write` from their reworded sources and are never hand-edited, and `check-contract-drift.cjs` exits 0 with `[CONTRACT DRIFT] OK commands=2`. |
| REQ-004 | The closing grep gate leaves no row at class `reword`: the exact grep returns only the 36 hits across the 13 allowlisted keep, doctor-copy, regenerate and fixture files, and the negative ownership phrase grep prints no line. |
| REQ-005 | `/speckit:complete` receives no new folder-binding step, its existing `Q1. Spec Folder` path at `.skilled/commands/speckit/assets/speckit-complete-presentation.txt:72` and `.skilled/commands/speckit/assets/speckit-complete.yaml:147` stay intact, and only its attribution line at `speckit-complete.yaml:493` changes. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | Every row at class `keep` keeps its Gate 3 mention, and its justification says why the mention stays true with the flag off and on (child-dispatch exemption, classifier metadata, already satisfied `:auto` folder or workspace-root detection). |
| REQ-007 | No path under `.skilled/commands/doctor` changes in phase 004, the manifest rows stay class `doctor-copy`, and the phase 003 manifest check and instruction check still exit 0. |
| REQ-008 | The test fixture `.skilled/commands/doctor/scripts/tests/fixtures/sk-skill-convert/source/sk-git/SKILL.md:415` stays unchanged because no test asserts its old Gate 3 line. |
| REQ-009 | The supplementary ask at `.skilled/commands/speckit/assets/speckit-ai-council.yaml:55` names the setup question that asset defines instead of `gate_3.standard_question`, while internal identifiers `gate_3`, `gate_3_compliance` and `gate3_classification` stay intact. |
| REQ-010 | New prose in reworded passages uses no em dash, no semicolon and no serial comma, and keeps each command's existing question count and options. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: After the rewords, `git ls-files -z .skilled/commands | xargs -0 rg -n 'Gate 3|Gate-3'` prints 36 hits across 13 allowlisted files and none from a `reword` row, and the negative ownership phrase grep prints no line.
- **SC-002**: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` exits 0 and prints `[CONTRACT DRIFT] OK commands=2`.
- **SC-003**: `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` prints the PASS line and `node .skilled/commands/doctor/scripts/agents-md-check.cjs --source` prints `STATUS=OK rows=12 findings=0 unknown=0`, with `git diff --name-only -- .skilled/commands/doctor` empty.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 003 flag-conditional `AGENTS.md` and manifest wording | Without it the command wording could contradict the root template | Phase 003 is complete and its PASS and `STATUS=OK` checks stay green in the Definition of Done |
| Dependency | `compile-command-contracts.cjs` and `check-contract-drift.cjs` | Without them the compiled contracts cannot be refreshed or proven fresh | Name the exact `--write` commands and the drift check in tasks, and never hand-edit the contracts |
| Risk | A hand edit to a compiled contract leaves its source digest stale | High | Regenerate both `deep/review` and `deep/research` after all source edits, and require the drift check to exit 0 |
| Risk | The reworded wording is only true with the flag on and contradicts the hook that still asks with the flag off | Med | Use "the command's setup asks for and binds the folder" language that is true in both modes, and never claim the hook is silent |
| Risk | The exact grep misses `gate_3.standard_question` and leaves the ai-council ask on Gate 3 | Med | Record the supplementary inventory and add `gate_3\.standard_question` to the negative closing grep |
| Risk | Duplicate advisor-brief offer text drifts between deep routers, presentations and legacy bodies | Med | Reword all copies with the same target wording and let the closing grep cover every copy |
| Risk | `/speckit:complete` over-edited with a second binding step | Med | Keep its presentation and auto binding untouched and change only the attribution line at `speckit-complete.yaml:493` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: No runtime code changes, so no execution cost is added and each reworded passage replaces one line or substring in place.

### Security
- **NFR-S01**: Wording never says command-only mode disables `SYSTEM_SPEC_GATE_ENFORCE`, and no auth or credential surface changes.

### Reliability
- **NFR-R01**: Compiled contracts rebuild deterministically from their sources, and the drift check exits 2 on a stale source digest or stale compiled body.
- **NFR-R02**: Internal identifier keys stay unchanged, so asset references and tests that read them keep resolving.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `handoff.md` and `speckit-resume.yaml` keep the meaning of an empty `spec_folder` as no folder question answered while replacing Gate 3 with the neutral "folder question" wording.
- Maximum input: the advisor-brief offer sentence appears in two routers, two presentations and two legacy bodies, and all six copies are reworded to the same phrase.
- Failure path: a stale compiled contract after a source edit fails `check-contract-drift.cjs` with exit 2 and a `STALE_SOURCE_DIGEST` or `STALE_COMPILED_BODY` line until the compiler runs again.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | 18 files, 16 prose edits and 2 generated contracts, no runtime code |
| Risk | 8/25 | Wording must hold with the flag off and on and duplicate offer text must stay in sync |
| Research | 4/20 | Inventory and seams are located by research step 5 and the exact grep |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should internal YAML keys `gate_3`, `gate_3_compliance` and `gate3_classification` be renamed? Decision: no. They are identifiers rather than user-facing prose, the exact grep does not match them and renaming them risks breaking asset references.
- Do the doctor workspace-root notes at `doctor-agents-md-presentation.txt:166` and `agents-md-embed.cjs:1304` need rewording? Decision: no. They describe directory detection when `AGENTS.md` is deleted and stay true with the flag off and on.
- Does `/speckit:complete` need a new folder-binding step? Decision: no. Its assets already define `Q1. Spec Folder` and the auto binding, so only the line 493 attribution changes.
<!-- /ANCHOR:questions -->

---
