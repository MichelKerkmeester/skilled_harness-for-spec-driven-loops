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

- [x] T001 Confirm that the earlier phases shipped the files this phase edits (`S/runtime/factory/`). Verify: `ls S/runtime/factory/{profile,factory-state,clone-prep,feeder}.ts S/scripts/factory.cjs S/assets/recipes/factory-{ticket,review,upkeep,fix}/bot.txt` prints nine paths and exits 0. Done: the `ls` printed the nine paths and exited 0.
- [x] T002 Load what `sk-code` resolves for TypeScript, CommonJS and YAML, and what `sk-doc` resolves for guides, catalogs, playbooks and changelogs (`.skilled/skills/sk-code/ROUTER.md`). Verify: `ls .skilled/skills/sk-code/ROUTER.md D/ROUTER.md` prints both paths, and the session names the files it loaded. Done on 2026-12-24 by the closing session f009: `ls .skilled/skills/sk-code/ROUTER.md .skilled/skills/sk-doc/ROUTER.md` printed both paths and exited 0, and this session loaded both routers and names what they resolve here and in `.skilled/skills/.state/pi-chat-build/report-f009.md`, as `scratch/baseline.txt` already records. sk-code maps TypeScript to `sk-code-skilled/references/typescript/{style-guide,quality-standards,quick-reference}/`, CommonJS to `sk-code-skilled/references/javascript/{style-guide,quick-reference}.md` with its `quality-standards/` parts, and YAML to `sk-code-skilled/references/config/{style-guide,quality-standards,quick-reference}.md` with `assets/checklists/config-checklist.md`. sk-doc maps guides to its root-guide and readme leaves, catalogs to the feature-catalog leaves of `sk-create-feature-catalog`, playbooks to the playbook leaves of `sk-create-manual-testing-playbook` and changelogs to the changelog leaves of `sk-create-changelog`. No builder report of the original build named the files it loaded, this row and the report name them now.
- [x] T003 Record the starting numbers of the type check and the whole suite (`scratch/baseline.txt`). Verify: `rg -c 'Test Files|Tests ' scratch/baseline.txt` prints 2. Result: The numbers in `../003-repo-profile-and-publisher/scratch/baseline.txt` are the start of this worktree at 8d2317fcf78, before any factory code: type check exit 0, 3,558 passed and 1 failed under load that passed alone, so 3,559. `scratch/baseline.txt` holds them.
- [ ] T031 After the operator's yes, store a harmless marker under the keychain service `skilled-bots` and the account `factory-launchd-marker`. Load a one-shot LaunchAgent that waits 60 seconds, reads it with `security find-generic-password -w`, throws the value away and appends only the exit status. Run it with the screen unlocked, with the screen locked and after a restart and login, then remove the agent and the marker (`scratch/launchd-keychain.txt`). Verify: the file holds three lines, one per case and each ending in `0`, and `security find-generic-password -s skilled-bots -a factory-launchd-marker` then exits 44. Another status or a missing line blocks T009 and T010 and goes to the operator. Waits for the operator: not run. T009 and T010 were built from stubs before it, so it has to pass before any real install.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `approveProfile`, `profileApproved` and the record `F/profile-approval.json`, and `approve --profile` with its refusals (`S/scripts/factory.cjs`). Verify: `vt factory-profile-source` passes, with exit 4 without a terminal and inside a bot run, and an ordinary bot whose approval still matches after an edit of the file. Done: `factory-profile-source` passed with the exit 4 cases, a yes typed in a fake terminal and the ordinary bot whose approval still matches. The functions stand in `runtime/factory/person-verbs.ts`.
- [x] T005 Read `bots/factory.json` from the clone's HEAD commit and settle two sources as `profile-conflict` or `profile-missing`, with a changed working file and a file that sets `clone` as two cases. When a git baseline exists, run the pointer check first, exported from `commit-build.ts`, and run git with `gitPins` and `gitEnv` (`S/runtime/factory/profile.ts`). Verify: `vt factory-profile-source` passes, with a redirected git pointer refused as `git-pointer`, and the measured command of spec section 2 prints the same two `PASS` lines. Result: both sources, the conflict by first field and the pointer check work, and a case shows that `bot-check` prints the same with and without the file.
- [x] T006 Hold as `profile-unapproved` before `commands.setup` runs when the approved digest differs from the committed file (`S/runtime/factory/clone-prep.ts`). Verify: `vt factory-profile-source` passes, and its case shows that the setup command left no file. Result: without the approval the setup command leaves no file, and it runs after the yes.
- [x] T007 Return a proposal from the manifests, the origin remote and the branch rules, with one fixture per row of plan section 3. Leave out each field without a value, and take the values of an old `profile.json` from the raw file (`S/runtime/factory/propose.ts`). Verify: `vt factory-propose` passes, with a case for several manifests, one for none and every proposal accepted by `parseProfile`. Result: `factory-propose` passed with 46 tests, one repository per manifest row, several manifests, none and an old profile among them. Every complete proposal passed `parseProfile`.
- [x] T033 Propose `allowedPaths` as `plan.md` section 3 says, with `isProtectedPath` and a new export `isTestPath` from `diff-guard.ts` (`S/runtime/factory/propose.ts`). Verify: `vt factory-propose -t 'allowed paths'` passes, with a repository that holds `src/`, `tests/`, `docs/`, `assets/`, `specs/`, `.github/` and `.skilled/` and gets exactly the first three, a Python package folder of another name that is proposed, code in the root that is named and not proposed and a repository with only `.skilled/` that gets an empty list. `vt factory-setup` passes, with a list the person changed that is written as changed and an empty list that writes no file. Done: the seven cases named `allowed paths` passed in `factory-propose`, and `factory-setup` passed with the changed list written as typed and the empty list that writes no file.
- [x] T008 Reserve the bot id `factory` (`S/runtime/lib/label.ts`). Verify: `vt bot-check` passes, with a case where a bot named `factory` fails as `reserved-id`. Done: `factory` is a reserved id, and the added case in `bot-check` passed.
- [x] T009 Render the job file with `factory.cjs run --repo <checkout>`, `KeepAlive` and the pinned `PATH`, and add both golden files (`S/runtime/lib/plist-render.ts`). Verify: `vt installer` passes, with the cases that compare `factory.plist` and `factory.service`. Done: both golden files stand, and `installer.vitest.ts` passed with 141 tests. The keychain test of T031 has not run.
- [x] T010 Add the job kind `factory`, run with `factory.cjs` from the runtime tree against the person's checkout, with the executor, interpreter and command folders resolved into `PATH` (`S/runtime/lib/installer.ts`). Verify: `vt installer` passes, with a stub executor and a stub setup tool found from the bare `PATH`, a missing one refused, install, plain reinstall, uninstall and a job file whose `--repo` is not the clone and whose `factory.cjs` lies outside it. Done: the install, reinstall, uninstall and refusal cases passed against stubs only. No real job was loaded. The keychain test of T031 has not run and still has to pass before a job is installed on a host.
- [x] T011 Write the steps `profile` and `bots`, with every refusal named in plan section 3, the `specTrack` folder, the matching `questionDays` and a recipe taken by name or by folder path. The written file leaves out empty fields, and two profiles are compared as parsed without `clone` (`S/runtime/factory/setup.ts`). Verify: `vt factory-setup` passes, with a declined yes that leaves the folder unchanged, a second ticket bot refused as `factory-rule-taken` and an unknown chore with the shipped recipe refused as `chore-unknown`. The printed proposal holds the line about tests that open a local port and the one about unsigned commits. Done: `factory-setup` passed with 49 tests, with the declined yes, both refusals and the two printed lines.
- [x] T032 Check each filled bot against plan section 3, what a recipe may not set, before it is written (`S/runtime/factory/setup.ts`). Verify: `vt factory-setup` passes, with one private recipe per refused runtime, sandbox and key, `locked_start: false` among them, that ends as `launch-unlocked` with exit 4 and no bot file, and the four shipped recipes accepted. Done: twelve private recipes each end as `launch-unlocked` with exit 4 and no bot file, and the four shipped recipes are accepted.
- [x] T012 Write the steps `secrets`, `merge`, `clone` and `old-profile` (`S/runtime/factory/setup.ts`). Verify: `vt factory-setup` passes, with a kill during the clone that leaves no `clone/` and a rerun that finishes it, and a clone at an older commit that moves to the merged one without running the setup command, and a merge of `bots/` alone that still waits as `factory-not-on-base`, and a seeded vault row with the backend `file` that ends as `secret-in-file` with exit 4. The step stores with `store: 'keychain'`, and no test file holds the planted value. Done: `factory-setup` passed with 51 tests, with the kill, the rerun, the moved clone, the merge of `bots/` alone and the vault row in a file. The vault was a stand-in, so no real keychain was used.
- [x] T013 Write the steps `approve` and `job` (`S/runtime/factory/setup.ts`). Verify: `vt factory-setup` passes, with a stop after each step that resumes and a last run that asks nothing. Done: `factory-setup` passed with 57 tests, with a stop in each of the eight steps that resumes and a last run that asks nothing. The scheduler was a stand-in, so no real job was loaded.
- [x] T014 Parse and start `setup factory [<bot-id>]` with `--check` and `--json`, refuse `--remove` and add the help lines and their golden text. In `registerLoader` here and in `loadRuntime` of `S/scripts/bot-check.cjs`, give `tsx` the runtime's `tsconfig.json` and set `TSX_DISABLE_CACHE=1` before it loads (`.skilled/bin/bots.cjs`). Verify: `vt cli-setup`, `vt cli-logic` and `vt command-assets` pass, with exit 2 inside a bot run, exit 4 without a terminal and a planted `tsconfig.json` in the current folder that runs no code through `bots` or the checker. Done: both forms start the steps, a check needs no terminal, and `cli-setup`, `cli-logic` and `command-assets` passed with the bot run, the missing terminal and the planted file as cases.
- [x] T015 Add `--recipes-dir <path>` to the argument hint and the router text (`C/create.md`). Verify: `rg -c 'recipes-dir' C/create.md` prints at least 2. Done: the hint and the router text name the flag, 2 matches.
- [x] T016 [P] Read the recipe from the given folder, refuse a missing folder and a recipe folder that is a link, and keep every other check (`C/assets/bots-create-auto.yaml`). Verify: `rg -c 'recipes_dir' C/assets/bots-create-auto.yaml` prints at least 3. Done: 3 matches, with the missing-folder and linked-folder refusals.
- [x] T017 [P] Make the same change in the confirm workflow (`C/assets/bots-create-confirm.yaml`). Verify: `rg -c 'recipes_dir' C/assets/bots-create-confirm.yaml` prints the same number as the auto workflow. Done: 3 matches, the same as the auto workflow.
- [x] T018 [P] Show the folder in the setup display, the usage line and the resolution table (`C/assets/bots-create-presentation.txt`). Verify: `rg -c 'recipes.dir' C/assets/bots-create-presentation.txt` prints at least 3. Done: 3 matches in the input table, the setup display and the usage line.
- [x] T019 [P] State the private folder in the create mode's workflow and its paths (`S/skilled-bot-creation/SKILL.md`). Verify: `rg -n 'recipes-dir' S/skilled-bot-creation/SKILL.md` prints at least one line. Done: workflow step 3 and the ALWAYS rule name the folder.
- [x] T020 Bring the argument hint in step (`S/command-metadata.json`). Verify: `node .skilled/commands/doctor/scripts/command-catalog-mirror-check.cjs` exits 0, and `npx vitest run --no-coverage tests/command-bridges-drift-guard.vitest.ts` in `.skilled/skills/system-skilled-advisor/runtime` passes. Done: the mirror check exits 0 and the drift guard shows 8 passed.
- [x] T021 [P] Describe the settings file, the setup steps and the job kind in the module and job tables (`S/ARCHITECTURE.md`). Verify: `rg -c 'factory' S/ARCHITECTURE.md` prints at least 4. Done: the search prints 14 on 2026-12-23 at 03:51.
- [x] T022 [P] Write the section on running a factory: the App rights, both step lists of plan section 3, changing a limit, one factory host per repository, every refusal word, that `commands.test` must leave out tests that open a local port because the Codex sandbox refuses them, that each reset removes every git-ignored path so `commands.setup` has to build all that a bot needs from them, a link to the paragraph of `S/runtime/factory/README.md` section 7 with the command that turns the App key into base64 of DER, that the downloaded key file is deleted once the key is stored, and that the numbering script stops at 999 per clone (`S/USER-GUIDE.md`). Verify: `python3 D/shared/scripts/validate_document.py S/USER-GUIDE.md` reports no error, and `rg -c 'setup factory' S/USER-GUIDE.md` prints at least 4. Done: the document check says VALID and the search prints 8 on 2026-12-23 at 03:51.
- [x] T023 [P] Add a table row for the settings file that says the bots runtime ignores it (`S/INSTALL-GUIDE.md`). Verify: `rg -n '^\| .bots/factory.json. ' S/INSTALL-GUIDE.md` prints one line. Done: the search prints one line, 747, on 2026-12-23 at 03:51.
- [x] T024 Add the leaf `factory/software-factory.md` from the leaf template and one linked section in the root (`S/feature-catalog/feature-catalog.md`). Verify: `python3 D/sk-create-feature-catalog/scripts/validate_catalog_package.py --package system-skilled-bots` prints `violations=0`. Done: `PASS tier=fail violations=0` on 2026-12-23 at 03:51.
- [x] T025 Add three scenarios under the next free ids: a declined proposal in a Python checkout, a wrong profile field and a bot from a private folder (`S/manual-testing-playbook/manual-testing-playbook.md`). Verify: `node D/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package system-skilled-bots` exits 0. Done: `PASS`, 180 scenarios, `violations=0` on 2026-12-23 at 03:51.
- [x] T026 Write the release entry for the whole factory, phases 003 to 007 (`S/changelog/v1.1.0.0.md`). Verify: `python3 D/sk-create-changelog/scripts/check_changelog_shape.py S/changelog/v1.1.0.0.md` prints `PASS`, and `python3 D/sk-create-with-human-voice/scripts/hvr_scan.py S/changelog/v1.1.0.0.md` reports no hard blocker. Done: `PASS` 1 of 1 and 0 hard blockers on 2026-12-23 at 03:51.
- [x] T027 Set 1.1.0.0 here, in `description.json`, `mode-registry.json` and `hub-router.json`, and add the release row to `README.md`. Add the routing words and the `SKILL.md` changes of plan section 3, then run the generator named there (`S/SKILL.md`). Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs S` prints `SKILL.md version 1.1.0.0 matches the newest changelog entry`, `rg -l 'software factory'` over `S/hub-router.json`, `S/mode-registry.json`, `S/ROUTER.md`, `S/graph-metadata.json` and `S/SKILL.md` prints all five and `rg '"factory"' S/hub-router.json S/mode-registry.json` prints nothing. Done: the parent skill check passed with 0 warnings, and every carrier reads 1.1.0.0 on 2026-12-23 at 03:51.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T028 Take a Python fixture repository from setup to a pull request with the stub bot and the fake GitHub server (`S/runtime/tests/factory-setup.vitest.ts`). Verify: `vt factory-setup` passes, with the case `second repository` that finds one pull request. Done: `factory-setup` passed with 57 tests. The case `second repository` finds one pull request on the fake GitHub server, made by the stub bot from the shipped recipes.
- [x] T029 Run the type check, the whole suite and the recipe gate, and compare with the baseline (`scratch/final-gate.txt`). Verify: `npm run typecheck` exits 0, `npm test` shows no failed test and `node S/scripts/recipe-instantiate.cjs --check` prints no `FAIL` line. Result: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed, recipe check 14 `PASS` lines. Written in `scratch/final-gate.txt`.
- [ ] T030 After the operator's yes, follow the guide in a live Python repository to a pull request and then to a fifth bot, and count the person's actions (`scratch/second-repository-run.md`). Verify: the file holds the output of `gh pr view <url> --json state,headRefName`, the diff of the bot files against the first repository, the output of `bots secret list` for `F/bots-state` with `keychain` for each name and both action counts. Waits for the operator: not run.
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

- [x] CHK-001 [P0] The nine files of T001 exist [Evidence: the `ls` of T001 exited 0]
- [x] CHK-002 [P0] No task edits `S/runtime/lib/repo-config.ts` [Evidence: `git diff main` and `git diff HEAD` show no change of `runtime/lib/repo-config.ts`]
- [x] CHK-003 [P1] `scratch/baseline.txt` holds the starting numbers. Result: it holds them, taken over from the start of this worktree.
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` in `S/runtime` exits 0 [Evidence: `npm run typecheck` exited 0 on 2026-12-23 at about 03:15]
- [x] CHK-011 [P0] `rg -n "from '.*factory/" S/runtime/lib` prints nothing [Evidence: the `rg` printed nothing and exited 1]
- [x] CHK-012 [P1] Each refusal word of spec section 4 has a test that names it [Evidence: each word of spec section 4 is named in a file under `runtime/tests/`, found by `rg -l`]
- [x] CHK-013 [P1] No code comment holds a spec path, a phase number or a requirement id [Evidence: an `rg` for spec paths, phase numbers and ids over `runtime/factory`, the changed `runtime/lib` files and the changed scripts printed nothing]
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` or has a decision record Open: see the closure statement in `acceptance-criteria.md`.
- [x] CHK-021 [P0] The three new playbook scenarios were run and their verdicts are recorded Done on 2026-12-23: BOT-204 (a declined proposal), BOT-205 (a wrong field) and BOT-206 (a private recipe folder) passed with every expected signal. BOT-207 passed too.
- [x] CHK-022 [P1] A finished setup run again asks nothing and leaves `git status` clean [Evidence: the case `asks nothing and changes no file in a run after the last one` in `factory-setup`, which passed with `installer` as 204 of 204]
- [x] CHK-023 [P1] The suite total is the baseline plus the new cases, with none failed. Result: 5471 passed against 3,559 at the start, 0 failed. The new cases of all phases and of `main` are in that number.
<!-- /ANCHOR:testing -->

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] A planted key value is found in no config, job file, setup record or output of the setup test [Evidence: the setup cases search the checkout, the state folder, the job file and the output for the planted key, in the same 204 of 204]
- [x] CHK-031 [P0] A changed `bots/factory.json` in the clone's working files changes nothing the factory reads [Evidence: the case `is read from the HEAD commit and not from the working files`, `factory-profile-source` passed on 2026-12-23]
- [x] CHK-032 [P1] No profile command runs before the approval Done: `measureDesign` asks for the approval before the first command of every capture, and `runSetup` and `installPackages` ask before a setup command. Cases in `factory-parity-rule.vitest.ts` and `factory-feeder.vitest.ts` show no capture and no setup file without it.
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and the guide give the same two step lists Done: read side by side on 2026-12-23. The lists of six and three steps in plan section 3 and in guide sections 15.2 and 15.3 name the same actions in the same order, and SC-001 and SC-002 of `spec.md` give the same counts, six and three.
- [x] CHK-041 [P1] The guide names every refusal word of spec section 4 Done: a search found all ten words in `USER-GUIDE.md`.
- [x] CHK-042 [P2] `S/README.md` lists release 1.1.0.0 Done: `S/README.md` line 257 lists it.
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] The recorded gate output and the live run are in `scratch/`. Open in one part: the gate output is in `scratch/final-gate.txt`. The live run waits for the operator. Checked on 2026-12-24 by f009: `ls` prints `scratch/final-gate.txt` and `rg -c 'type check|passed|PASS' scratch/final-gate.txt` prints 4, and the file holds the final gate of 2026-12-23 (bots runtime type check exit 0, 5471 passed, 9 skipped, 0 failed, recipe check 14 PASS and 0 FAIL). Still open: the live run waits for the operator.
- [ ] CHK-051 [P1] Test clones and the live job are removed, and `bots schedule uninstall factory` was run on the test host Waits for the operator: no live job was installed and there is no live run.
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 7/8 |
| P1 Items | 10 | 8/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-23, partly. The phase is not complete.
<!-- /ANCHOR:summary -->

---
