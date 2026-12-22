---
title: "Tasks: Phase 7: recipes-and-repository-fit"
description: "The ordered build of the settings file reader and its approval, the setup command, the host job, the private recipe folder, the documents and the proof in a second repository."
trigger_phrases:
  - "recipes and repository fit tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: recipes-and-repository-fit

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

`S` is `.skilled/skills/system-skilled-bots`, `C` is `.skilled/commands/bots` and `D` is `.skilled/skills/sk-doc`. `vt <file>` is `npx vitest run --no-coverage tests/<file>.vitest.ts`, run in `S/runtime`. It prints `Tests` with a passed count and no failed count.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm that the earlier phases shipped the files this phase edits (`S/runtime/factory/`). Verify: `ls S/runtime/factory/{profile,factory-state,clone-prep,feeder}.ts S/scripts/factory.cjs S/assets/recipes/factory-{ticket,review,upkeep,fix}/bot.txt` prints nine paths and exits 0.
- [ ] T002 Load what `sk-code` resolves for TypeScript, CommonJS and YAML, and what `sk-doc` resolves for guides, catalogs, playbooks and changelogs (`.skilled/skills/sk-code/ROUTER.md`). Verify: `ls .skilled/skills/sk-code/ROUTER.md D/ROUTER.md` prints both paths, and the session names the files it loaded.
- [ ] T003 Record the starting numbers of the type check and the whole suite (`scratch/baseline.txt`). Verify: `rg -c 'Test Files|Tests ' scratch/baseline.txt` prints 2.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add `approveProfile`, `profileApproved` and the record `F/profile-approval.json`, and `approve --profile` with its refusals (`S/scripts/factory.cjs`). Verify: `vt factory-profile-source` passes, with exit 4 without a terminal and inside a bot run, and an ordinary bot whose approval still matches after an edit of the file.
- [ ] T005 Read `bots/factory.json` from the clone's HEAD commit and settle two sources as `profile-conflict` or `profile-missing`, with a changed working file and a file that sets `clone` as two cases (`S/runtime/factory/profile.ts`). Verify: `vt factory-profile-source` passes, and the measured command of spec section 2 prints the same two `PASS` lines.
- [ ] T006 Hold as `profile-unapproved` before `commands.setup` runs when the approved digest differs from the committed file (`S/runtime/factory/clone-prep.ts`). Verify: `vt factory-profile-source` passes, and its case shows that the setup command left no file.
- [ ] T007 Return a proposal from the manifests, the origin remote and the branch rules, with one fixture per row of plan section 3 (`S/runtime/factory/propose.ts`). Verify: `vt factory-propose` passes, with a case for several manifests and one for none.
- [ ] T008 Reserve the bot id `factory` (`S/runtime/lib/label.ts`). Verify: `vt bot-check` passes, with a case where a bot named `factory` fails as `reserved-id`.
- [ ] T009 Render the job file with `factory.cjs run --repo <checkout>`, `KeepAlive` and the pinned `PATH`, and add both golden files (`S/runtime/lib/plist-render.ts`). Verify: `vt installer` passes, with the cases that compare `factory.plist` and `factory.service`.
- [ ] T010 Add the job kind `factory`, run against the person's checkout, with the executor, interpreter and command folders resolved into `PATH` (`S/runtime/lib/installer.ts`). Verify: `vt installer` passes, with a stub executor and a stub setup tool found from the bare `PATH`, a missing one refused, install, plain reinstall, uninstall and a job file whose `--repo` is not the clone.
- [ ] T011 Write the steps `profile` and `bots`, with every refusal named in plan section 3, the `specTrack` folder, the matching `questionDays` and a recipe taken by name or by folder path (`S/runtime/factory/setup.ts`). Verify: `vt factory-setup` passes, with a declined yes that leaves the folder unchanged a second ticket bot refused as `factory-rule-taken` and an unknown chore with the shipped recipe refused as `chore-unknown`.
- [ ] T012 Write the steps `secrets`, `merge`, `clone` and `old-profile` (`S/runtime/factory/setup.ts`). Verify: `vt factory-setup` passes, with a kill during the clone that leaves no `clone/` and a rerun that finishes it, and a clone at an older commit that moves to the merged one without running the setup command, and a merge of `bots/` alone that still waits as `factory-not-on-base`.
- [ ] T013 Write the steps `approve` and `job` (`S/runtime/factory/setup.ts`). Verify: `vt factory-setup` passes, with a stop after each step that resumes and a last run that asks nothing.
- [ ] T014 Parse and start `setup factory [<bot-id>]` with `--check` and `--json`, refuse `--remove` and add the help lines and their golden text (`.skilled/bin/bots.cjs`). Verify: `vt cli-setup`, `vt cli-logic` and `vt command-assets` pass, with exit 2 inside a bot run and exit 4 without a terminal.
- [ ] T015 Add `--recipes-dir <path>` to the argument hint and the router text (`C/create.md`). Verify: `rg -c 'recipes-dir' C/create.md` prints at least 2.
- [ ] T016 [P] Read the recipe from the given folder, refuse a missing folder and a recipe folder that is a link, and keep every other check (`C/assets/bots-create-auto.yaml`). Verify: `rg -c 'recipes_dir' C/assets/bots-create-auto.yaml` prints at least 3.
- [ ] T017 [P] Make the same change in the confirm workflow (`C/assets/bots-create-confirm.yaml`). Verify: `rg -c 'recipes_dir' C/assets/bots-create-confirm.yaml` prints the same number as the auto workflow.
- [ ] T018 [P] Show the folder in the setup display, the usage line and the resolution table (`C/assets/bots-create-presentation.txt`). Verify: `rg -c 'recipes.dir' C/assets/bots-create-presentation.txt` prints at least 3.
- [ ] T019 [P] State the private folder in the create mode's workflow and its paths (`S/skilled-bot-creation/SKILL.md`). Verify: `rg -n 'recipes-dir' S/skilled-bot-creation/SKILL.md` prints at least one line.
- [ ] T020 Bring the argument hint in step (`S/command-metadata.json`). Verify: `node .skilled/commands/doctor/scripts/command-catalog-mirror-check.cjs` exits 0, and `npx vitest run --no-coverage tests/command-bridges-drift-guard.vitest.ts` in `.skilled/skills/system-skilled-advisor/runtime` passes.
- [ ] T021 [P] Describe the settings file, the setup steps and the job kind in the module and job tables (`S/ARCHITECTURE.md`). Verify: `rg -c 'factory' S/ARCHITECTURE.md` prints at least 4.
- [ ] T022 [P] Write the section on running a factory: the App rights, both step lists of plan section 3, changing a limit, one factory host per repository, every refusal word, that `commands.test` must leave out tests that open a local port because the Codex sandbox refuses them, and that the numbering script stops at 999 per clone (`S/USER-GUIDE.md`). Verify: `python3 D/shared/scripts/validate_document.py S/USER-GUIDE.md` reports no error, and `rg -c 'setup factory' S/USER-GUIDE.md` prints at least 4.
- [ ] T023 [P] Add a table row for the settings file that says the bots runtime ignores it (`S/INSTALL-GUIDE.md`). Verify: `rg -n '^\| .bots/factory.json. ' S/INSTALL-GUIDE.md` prints one line.
- [ ] T024 Add the leaf `factory/software-factory.md` from the leaf template and one linked section in the root (`S/feature-catalog/feature-catalog.md`). Verify: `python3 D/sk-create-feature-catalog/scripts/validate_catalog_package.py --package system-skilled-bots` prints `violations=0`.
- [ ] T025 Add three scenarios under the next free ids: a declined proposal in a Python checkout, a wrong profile field and a bot from a private folder (`S/manual-testing-playbook/manual-testing-playbook.md`). Verify: `node D/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package system-skilled-bots` exits 0.
- [ ] T026 Write the release entry for the whole factory, phases 003 to 007 (`S/changelog/v1.1.0.0.md`). Verify: `python3 D/sk-create-changelog/scripts/check_changelog_shape.py S/changelog/v1.1.0.0.md` prints `PASS`, and `python3 D/sk-create-with-human-voice/scripts/hvr_scan.py S/changelog/v1.1.0.0.md` reports no hard blocker.
- [ ] T027 Set 1.1.0.0 here, in `description.json`, `mode-registry.json` and `hub-router.json`, and add the release row to `README.md` (`S/SKILL.md`). Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs S` prints `SKILL.md version 1.1.0.0 matches the newest changelog entry`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T028 Take a Python fixture repository from setup to a pull request with the stub bot and the fake GitHub server (`S/runtime/tests/factory-setup.vitest.ts`). Verify: `vt factory-setup` passes, with the case `second repository` that finds one pull request.
- [ ] T029 Run the type check, the whole suite and the recipe gate, and compare with the baseline (`scratch/final-gate.txt`). Verify: `npm run typecheck` exits 0, `npm test` shows no failed test and `node S/scripts/recipe-instantiate.cjs --check` prints no `FAIL` line.
- [ ] T030 After the operator's yes, follow the guide in a live Python repository to a pull request and then to a fifth bot, and count the person's actions (`scratch/second-repository-run.md`). Verify: the file holds the output of `gh pr view <url> --json state,headRefName`, the diff of the bot files against the first repository and both action counts.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `scratch/second-repository-run.md` names the pull request in the second repository
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
- **Shared contract**: See `../shared-contract.md`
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

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The nine files of T001 exist
- [ ] CHK-002 [P0] No task edits `S/runtime/lib/repo-config.ts`
- [ ] CHK-003 [P1] `scratch/baseline.txt` holds the starting numbers
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` in `S/runtime` exits 0
- [ ] CHK-011 [P0] `rg -n "from '.*factory/" S/runtime/lib` prints nothing
- [ ] CHK-012 [P1] Each refusal word of spec section 4 has a test that names it
- [ ] CHK-013 [P1] No code comment holds a spec path, a phase number or a requirement id
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` or has a decision record
- [ ] CHK-021 [P0] The three new playbook scenarios were run and their verdicts are recorded
- [ ] CHK-022 [P1] A finished setup run again asks nothing and leaves `git status` clean
- [ ] CHK-023 [P1] The suite total is the baseline plus the new cases, with none failed
<!-- /ANCHOR:testing -->

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] A planted key value is found in no config, job file, setup record or output of the setup test
- [ ] CHK-031 [P0] A changed `bots/factory.json` in the clone's working files changes nothing the factory reads
- [ ] CHK-032 [P1] No profile command runs before the approval
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and the guide give the same two step lists
- [ ] CHK-041 [P1] The guide names every refusal word of spec section 4
- [ ] CHK-042 [P2] `S/README.md` lists release 1.1.0.0
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] The recorded gate output and the live run are in `scratch/`
- [ ] CHK-051 [P1] Test clones and the live job are removed, and `bots schedule uninstall factory` was run on the test host
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: Not verified yet. The phase is a draft.
<!-- /ANCHOR:summary -->

---
