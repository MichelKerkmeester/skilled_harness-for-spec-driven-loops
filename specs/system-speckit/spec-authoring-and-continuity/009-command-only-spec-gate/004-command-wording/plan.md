---
title: "Implementation Plan: Phase 4: command-wording"
description: "Reword every tracked command passage that hands its spec-folder question or answer to Gate 3 so each command's own setup asks for and binds the folder in both flag modes. Regenerate the two compiled deep contracts from their reworded sources with the contract compiler and prove the result with an inventory grep gate, a negative ownership phrase grep and the contract drift check."
trigger_phrases:
  - "command wording plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: command-wording

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, YAML and text command assets plus Node.js scripts for compiled contract generation and checks |
| **Framework** | None |
| **Storage** | None |
| **Testing** | Git-tracked grep gates, `check-contract-drift.cjs` and the phase 003 doctor manifest checks |

### Overview
Prose-only edits under `.skilled/commands` change 23 ownership passages across the deep and speckit families to name each command's own setup as the asker and binder of the spec folder. The two compiled deep contracts are then rebuilt with `compile-command-contracts.cjs --write` from the reworded sources rather than hand-edited. The closing grep gate proves only keep, doctor-copy, regenerate and fixture rows remain, and `check-contract-drift.cjs` proves the compiled contracts match their sources.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `git ls-files -z .skilled/commands | xargs -0 rg -n 'Gate 3|Gate-3' | wc -l` prints 59 and `-l` prints 23, matching the inventory in `spec.md`.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` exits 0 with `[CONTRACT DRIFT] OK commands=2` before any edit.
- [ ] Phase 003 handoff passes: `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` prints the PASS line and `node .skilled/commands/doctor/scripts/agents-md-check.cjs --source` prints `STATUS=OK rows=12 findings=0 unknown=0`.

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is `Met`.
- [ ] The closing grep gate prints 36 hits across 13 allowlisted files and leaves no row at class `reword`.
- [ ] The negative ownership phrase grep prints no line across all tracked command files.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` exits 0 with `[CONTRACT DRIFT] OK commands=2`.
- [ ] `git diff --name-only -- .skilled/commands/doctor` is empty and both phase 003 manifest checks still exit 0.
- [ ] `spec.md`, `plan.md` and `tasks.md` agree on the inventory counts and target wording.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single-owner setup wording.

### Key Components
- **Inventory and class map in `spec.md`**: fixes which hits are reworded, regenerated, kept or left untouched, so the closing gate can tell an intended Gate 3 mention from a missed ownership passage.
- **Command asset edits**: router docs, presentation text, YAML setup strings, legacy bodies and the save and handoff routers. Every replacement attributes the folder question or answer to the command's own setup and never claims the hook is silent, so the sentence stays true with the flag off and on.
- **Compiled deep contracts**: generated artifacts rebuilt from their sources by `.skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs`. They are never hand-edited because their digest headers cover every source path.
- **Closing gates**: the exact inventory grep with an allowlist, a negative grep for the retired ownership phrases, `check-contract-drift.cjs` and the phase 003 doctor checks.

### Data Flow
The implementation edits the `reword` sources under `.skilled/commands`. Each edited file is listed in the deep compiler's `sourcePaths`, so both compiled contracts become stale until the compiler runs with `--write` for `deep/review` and `deep/research`. The drift check rebuilds the expected contracts in memory and compares their source digests and compiled body digest against the checked-in files. The closing grep runs over `git ls-files .skilled/commands` and must match only the allowlisted non-reword rows.

### Target Wording

Every replacement below uses plain prose with no em dash, no semicolon and no serial comma, and stays true with `SYSTEM_SPEC_GATE_COMMAND_ONLY` off and on.

| File and line(s) | Replacement wording |
|------------------|---------------------|
| `.skilled/commands/deep/loop.md:24` | `Resolve the owning spec folder in this command's setup. Treat --spec-folder as the candidate path when supplied and let the setup folder question bind the folder when none is bound.` |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt:16` | `the --spec-folder value, else the folder already bound in this session` |
| `.skilled/commands/deep/assets/deep-research-presentation.txt:31` and `.skilled/commands/deep/assets/deep-review-presentation.txt:31` | `names for your runtime, in the same call as the spec folder question this command's setup asks. The offer is one` |
| `.skilled/commands/deep/assets/deep-research-presentation.txt:58` and `.skilled/commands/deep/assets/deep-review-presentation.txt:60` | `On A, run the composed invocation with the :auto suffix and --spec-folder=<the spec folder the command's setup binds>.` |
| `.skilled/commands/deep/research.md:86` and `.skilled/commands/deep/review.md:84` | `asked in the same call as the spec folder question this command's setup asks` and `the spec folder the command's setup binds as its spec folder` in both the option A and the After A sentence |
| `.skilled/commands/deep/assets/legacy/deep-research.body.markdown:61` and `.skilled/commands/deep/assets/legacy/deep-review.body.markdown:37` | `After a yes, run it with the :auto suffix, the composed flags and the spec folder the command's setup binds.` |
| `.skilled/commands/speckit/assets/speckit-plan.yaml:362` and `.skilled/commands/speckit/assets/speckit-complete.yaml:493` | `The command's setup asks the spec folder question and still puts it to the operator when no folder is bound` |
| `.skilled/commands/speckit/assets/speckit-plan.yaml:703` | `2. Let the /speckit:implement setup ask for and bind the spec folder confirmation for the implementation phase` |
| `.skilled/commands/speckit/assets/speckit-implement.yaml:109` | `because this command's setup requires a bound spec folder` in place of `because Gate 3 is a required stop` |
| `.skilled/commands/speckit/assets/speckit-resume.yaml:89` | `A spec_folder of none means the folder question was skipped.` |
| `.skilled/commands/speckit/assets/speckit-ai-council.yaml:55` | `Bind [SPEC_FOLDER] from --spec-folder, from the pre-bound setup answers, or by asking the standard Spec Folder question this command's setup defines.` |
| `.skilled/commands/speckit/save.md:15` | `resolve the active spec folder using the folder already bound in this session first` in place of `using Gate 3 carry-over first` |
| `.skilled/commands/speckit/assets/save-presentation.txt:12` | `A folder is bound in this session` in place of `Gate 3 carry-over exists` |
| `.skilled/commands/speckit/handoff.md:36, 83, 94, 95, 116, 223` | Replace Gate 3 answer and Gate 3 was answered or never answered with `the spec folder answer from this session` and `the folder question was answered` or `no folder question was answered` |

Notes on the target wording:
- Internal YAML keys `gate_3`, `gate_3_compliance` and `gate3_classification` stay unchanged because they are identifiers and not prose.
- Child-dispatch strings, `:auto` Gate 3 satisfied lines, deep-research classifier comments, compiled contract lines, doctor workspace-root notes and the test fixture stay unchanged in their keep, regenerate, doctor-copy and fixture classes.
- `/speckit:complete` keeps its existing `Q1. Spec Folder` question and auto binding. Only the line 493 attribution is replaced.

### Compiled Contract Rebuild and Check

Generator: `.skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs`. It accepts `--command deep/review|deep/research` and writes the file only with `--write`.

```bash
node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/review --write
node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/research --write
node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs
```

Expected result: the two `--write` runs print `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` and `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` one path per line, and the drift check exits 0 printing `[CONTRACT DRIFT] OK commands=2`. A stale contract exits 2 with a `[CONTRACT DRIFT]` failure line naming `STALE_SOURCE_DIGEST` or `STALE_COMPILED_BODY`. The gitignored `manifest.jsonl` beside the contracts is not part of this phase's tracked diff.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the 23-file and 59-hit baseline and confirms the drift check and phase 003 checks are green. Implementation rewords the deep and speckit command assets, keeps the non-reword classes untouched and regenerates both compiled contracts. Verification runs the closing grep gate, the negative ownership phrase grep, the drift check and the doctor checks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Static inventory | Exact `Gate 3\|Gate-3` grep over tracked `.skilled/commands` files and class allowlist check | `git ls-files -z .skilled/commands \| xargs -0 rg -n 'Gate 3\|Gate-3'` |
| Negative copy gate | Retired ownership phrases and `gate_3.standard_question` must return no line | `git ls-files -z .skilled/commands \| xargs -0 rg -n '<retired phrase pattern>'` exits 1 with no output |
| Generated artifact | Compiled deep contracts freshness and source digest match | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` exits 0 with `[CONTRACT DRIFT] OK commands=2` |
| Regression | Phase 003 manifest pair and untouched doctor paths | `agents-md-manifest.cjs --check` and `agents-md-check.cjs --source` exit 0, `git diff --name-only -- .skilled/commands/doctor` empty |
| Manual | Read each reworded passage for flag-off and flag-on truth: setup asks and binds while the hook may also ask with the flag off | Diff review of the 16 prose files |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 003 `AGENTS.md` and manifest wording | Internal | Green | Without it command wording could contradict the root template and the manifest checks would fail |
| `compile-command-contracts.cjs` | Internal | Green | Without it the contracts cannot be rebuilt and hand edits would leave stale digests |
| `check-contract-drift.cjs` | Internal | Green | Without it the phase has no automated freshness proof for the compiled contracts |
| `agents-md-manifest.cjs` and `agents-md-check.cjs` | Internal | Green | The untouched doctor copy check and phase 003 regression proof would not run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: the closing grep gate leaves an ownership phrase, the drift check fails after regeneration, or a reworded passage contradicts how the hook behaves with the flag off.
- **Procedure**: revert the phase commit with `git revert <sha>`. The phase changes prose and regenerated contracts only, and both compiled contracts rebuild deterministically from their sources, so no runtime state needs cleanup.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation, because the 23-file and 59-hit baseline and generator commands are recorded there |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 005 start and this phase's close |
<!-- /ANCHOR:phase-deps -->

---
