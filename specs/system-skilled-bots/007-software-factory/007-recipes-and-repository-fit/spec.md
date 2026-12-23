---
title: "Feature Specification: Phase 7: recipes-and-repository-fit"
description: "Fitting the factory to a repository still means writing a hidden JSON file by hand and starting the feeder by hand. This phase moves the profile into bots/factory.json, adds one setup command that proposes it and gives users a short way to add a bot of their own."
trigger_phrases:
  - "recipes and repository fit"
  - "phase 7 recipes and repository fit"
  - "bots setup factory"
  - "bots factory json settings file"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: recipes-and-repository-fit

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 9 |
| **Predecessor** | 006-fixer-and-review-rotation |
| **Successor** | 008-design-parity-bot |
| **Handoff Criteria** | A second repository in another language has an open pull request made by the factory, and its only hand-made change is the settings file `bots/factory.json` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the Software factory loop bots specification.

**Scope Boundary**: This phase makes the factory easy to fit and easy to extend. It adds the settings file, one setup command, the private recipe folder, the host job and the documents. It adds no bot, no rule and no check to the publisher.

**Dependencies**:
- Phase 003 ships `profile.ts`, `factory-state.ts` and `scripts/factory.cjs`.
- Phase 004 ships `clone-prep.ts`, `feeder.ts` and the verbs `approve` and `run`.
- Phases 005 and 006 ship the four recipes `factory-ticket`, `factory-review`, `factory-upkeep` and `factory-fix`.
- The operator approves a second scratch repository on GitHub and the live runs in it.

**Deliverables**:
- The settings file `bots/factory.json`, its reader and its approval.
- `bots setup factory`, which takes a repository from nothing to a running feeder and adds more bots.
- A private recipe folder in the setup command and in `/bots:create`.
- A kept-alive host job with the id `factory`.
- The user guide, install guide, feature catalog, playbook, changelog and version 1.1.0.0.
- A record of the run in the second repository.
- A record of the launchd keychain test.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After phase 006 the factory works, but a user has to write `profile.json` by hand in a hidden state folder, clone the repository, store the secrets under a special state root, approve four bots and keep the feeder running. Making a fifth bot takes the same knowledge again. The profile also sits outside the repository, so nobody can review or merge a change to it.

### Purpose
A person fits the factory to a repository with one command and one merge, and adds a bot with the same command.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

The checkout in the temporary folder holds `bots/config.json` with an identity and a small `bots/factory.json`. Run from the repository root on 2026-12-22.

```text
$ W=$(mktemp -d); mkdir "$W/bots"; echo '{"identity":"local/p7"}' > "$W/bots/config.json"; echo '{"version":1}' > "$W/bots/factory.json"
$ node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs "$W" | head -2; test ! -e .skilled/skills/system-skilled-bots/runtime/factory/setup.ts && echo 'no setup'
PASS: config: bots/config.json reads cleanly
PASS: identity: local/p7 (from config)
no setup
```

So the runtime of today reads a repository with the settings file and needs no change. A `factory` key inside `bots/config.json` is refused as `unknown-key` and would stop every bot of the repository on an older runtime, which is why the operator chose the own file.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read the profile from the committed file `bots/factory.json`.
- Settle what happens when the old `profile.json` and the settings file both exist.
- Add `bots setup factory [<bot-id>]`, which proposes the profile from the repository's own manifests and lets a person confirm.
- Let the setup command and `/bots:create` take a recipe from a private folder.
- Keep the feeder running on a host through one new installer job.
- Update the documents and prove the whole path in a second repository.

### Out of Scope
- A fifth feeder rule or a way to load a rule from a user's repository - running code from the clone on the host would undo the design. A new bot reuses one of the four rules.
- Installing Skilled itself in the second repository - `/doctor:install` owns that.
- Creating the GitHub App - GitHub asks for that in a browser.
- A factory page in the terminal app - the parent spec excludes the app.
- The commit step and the diff guard inside the bots runtime - the publisher already does both.

### Files to Change

`S` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `S/runtime/factory/profile.ts` | Modify | Read `bots/factory.json` from the clone's HEAD commit, settle two sources and keep the approval |
| `S/scripts/factory.cjs` | Modify | `approve --profile` |
| `S/runtime/factory/commit-build.ts` | Modify | Export the git pointer check, so the reader runs it before it asks git |
| `S/runtime/factory/diff-guard.ts` | Modify | Export `isTestPath` for the proposal. The guard's checks stay as they are |
| `S/runtime/factory/clone-prep.ts` | Modify | Run no profile command before the settings file is approved |
| `S/runtime/factory/propose.ts` | Create | Read manifests and return a proposed profile. Without it a person types every field |
| `S/runtime/factory/setup.ts` | Create | The ordered setup steps. Without it a person clones, stores secrets, approves and starts by hand |
| `S/runtime/lib/label.ts` | Modify | Reserve the id `factory` |
| `S/runtime/lib/installer.ts` | Modify | The job kind `factory` |
| `S/runtime/lib/plist-render.ts` | Modify | The job file of that kind |
| `.skilled/bin/bots.cjs` | Modify | Parse and start `setup factory`, plus its help lines. Load the runtime with the protections of `factory.cjs` |
| `S/scripts/bot-check.cjs` | Modify | The same protections, because setup runs the checker |
| `.skilled/commands/bots/create.md` and its three assets | Modify | `--recipes-dir <path>` |
| `S/command-metadata.json` | Modify | The new argument hint |
| `S/skilled-bot-creation/SKILL.md` | Modify | The private folder in the mode contract |
| `S/runtime/tests/factory-profile-source.vitest.ts` | Create | Tests for the reader |
| `S/runtime/tests/factory-propose.vitest.ts` | Create | Tests for the proposal |
| `S/runtime/tests/factory-setup.vitest.ts` | Create | Tests for the steps and the offline second repository |
| `S/runtime/tests/installer.vitest.ts`, `cli-setup.vitest.ts` | Modify | Cases for the new job and command |
| `S/runtime/tests/fixtures/systemd/factory.service` and `factory.plist` | Create | Golden job files, the same pair the bridge job has |
| `S/runtime/tests/fixtures/golden/cli-plain-output.txt` | Modify | The new help lines |
| `S/USER-GUIDE.md`, `S/INSTALL-GUIDE.md`, `S/ARCHITECTURE.md`, `S/README.md` | Modify | The factory section, the config key, the modules and the release row |
| `S/feature-catalog/feature-catalog.md` | Modify | One new section |
| `S/feature-catalog/factory/software-factory.md` | Create | The leaf every catalog entry must have |
| `S/manual-testing-playbook/manual-testing-playbook.md` | Modify | Three scenario rows |
| `S/manual-testing-playbook/factory/` | Create | Three scenario files |
| `S/changelog/v1.1.0.0.md` | Create | The release entry |
| `S/SKILL.md`, `S/description.json`, `S/mode-registry.json`, `S/hub-router.json` | Modify | Version 1.1.0.0, the routing words for the factory and the paragraph that leads to `factory.cjs` |
| `S/ROUTER.md`, `S/graph-metadata.json` | Modify | The same routing words |
| `scratch/second-repository-run.md` in this folder | Create | Evidence of the live proof |
| `scratch/launchd-keychain.txt` in this folder | Create | Exit statuses of the launchd keychain test |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/approval.ts
.skilled/skills/system-skilled-bots/runtime/lib/installer.ts
.skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts
.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs
.skilled/bin/bots.cjs
.skilled/commands/bots/assets/bots-create-auto.yaml
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The bots runtime ignores `bots/factory.json`. A repository with the file, valid or not, has the same config, checker result and bot approvals as one without it | AC-001 |
| REQ-002 | The factory reads the file from the clone's HEAD commit, never from the working files. A wrong field is refused by its dotted name, such as `limits.runsPerDay`. The key `clone` is refused too, so the clone is always `F/clone`. Once a git baseline exists, a redirected git pointer is refused as `git-pointer` before git reads the file | AC-002 |
| REQ-003 | With `bots/factory.json` and `profile.json` both present and equal as parsed profiles, `clone` aside, the committed file is used. When they differ, the factory refuses `profile-conflict` and names the first field. With neither it refuses `profile-missing` | AC-003 |
| REQ-004 | After an edit of the file, no command from the profile runs and no factory bot starts until a person has approved it with `factory.cjs approve --profile`. The feeder reports `profile-unapproved` | AC-004 |
| REQ-005 | `bots setup factory` proposes a profile from the repository's own manifests, prints the exact JSON and writes it only after a typed yes. A field without a value is left out, so the file parses. Beside the test command it says that a test which opens a local port fails in the Codex sandbox | AC-005 |
| REQ-006 | An edit of the file holds only the factory. The approval of every ordinary bot in the repository still matches | AC-006 |
| REQ-007 | Setup can be stopped or killed at every step. The next run checks each step again, repeats no finished write and goes on. It waits as `factory-not-on-base` until the file is merged | AC-007 |
| REQ-008 | A second repository in another language gets a pull request from the factory, with no change to a recipe body or to Skilled code | AC-008 |
| REQ-014 | Setup stores every secret it asks for in the login keychain and never in a file. A vault row with the backend `file` stops setup as `secret-in-file` | AC-014 |
| REQ-015 | Setup writes no factory bot that undoes the locked start of contract section 9. A shipped or private recipe whose filled bot does so is refused as `launch-unlocked` before a bot file is written | AC-015 |
| REQ-016 | The job `factory` is built only after a one-shot LaunchAgent has read a harmless keychain marker without a dialog, with the screen unlocked, with the screen locked and after a restart. It records only the exit status | AC-016 |
| REQ-017 | The proposed profile holds `allowedPaths`: the source, test and documentation folders read from the repository. It never proposes `.skilled/`. The person can change the list before the file is written and before it is approved | AC-017 |
| REQ-018 | `bots.cjs` and the bot checker run no code from the current folder. Both load the runtime with its own `tsconfig.json` and with `TSX_DISABLE_CACHE=1` set before the loader, as `factory.cjs` does | AC-018 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-009 | `bots setup factory <bot-id>` makes one more bot from a shipped recipe or from a recipe folder of the user, adds its profile entry and needs no code. A second bot on the ticket, review or fix rule is refused as `factory-rule-taken` | AC-009 |
| REQ-010 | `/bots:create <bot-id> --recipe <name> --recipes-dir <path>` copies a recipe from a private folder with the same checks as a shipped one | AC-010 |
| REQ-011 | The job `factory` keeps the feeder running after a kill and after a login, and one command removes it. It runs `factory.cjs` from the runtime tree of contract section 3 with `--repo` on the person's checkout and never on the clone, because a hub job on the clone sends the `bots` commands to the wrong state root | AC-011 |
| REQ-012 | Setup refuses inside a bot run, without a terminal, without a GitHub remote as `factory-remote-missing` and without a CI workflow as `ci-missing`. The last one rests on default D8 | AC-012 |
| REQ-013 | The guide, the install guide, the catalog, the playbook and the changelog describe what shipped, and every version carrier of the skill reads 1.1.0.0 | AC-013 |
| REQ-019 | A request that names the software factory reaches this hub, and the hub's text leads to `factory.cjs` and `bots setup factory`. The bare word "factory" is no routing word | AC-019 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: From an installed Skilled tree to the first pull request takes six actions, and two of them are the same command.
- **SC-002**: A fifth bot takes three actions and no code.
- **SC-003**: The pull request in the second repository exists, and a compare of its bot definitions with the first repository shows only ids, paths and recipe values.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 003 to 006 | Nothing here can be built | T001 checks that their files exist before any edit |
| Dependency | A second GitHub repository and live model runs | REQ-008 cannot be met | The offline test proves the path with fakes. The live row stays Unmet until the operator approves |
| Dependency | The operator's yes to a test LaunchAgent and a restart | REQ-016 cannot be met | The job tasks stay blocked until then |
| Risk | A launchd job may not read the keychain without a dialog | High. The job could not reach its secrets | T031 tests it before the job is built |
| Risk | A second approval beside the runtime's own | Medium. A missed check would run an unapproved command | One function in `profile.ts` compares the digest, and `clone-prep.ts` calls it before any profile command. A test shows that the command left no file |
| Risk | A proposed command is code that runs on the host | High | Nothing runs before the typed yes, the merge and the approval |
| Risk | The absolute job path is committed in each `BOT.md` | Medium. Only one host with one home folder can run the factory of a repository | Stated in the guide. The host file and the job lock are not changed |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The proposal reads only files in the repository root and the workflow folder, and the list of tracked paths that git gives. It starts no package manager and makes no network call.
- **NFR-P02**: After a crash the host starts the feeder again within the installer's 60 second throttle.

### Security
- **NFR-S01**: No secret value is printed or written to any file, `bots/factory.json`, the job file and the setup record among them.
- **NFR-S02**: Only a person at a terminal can write the settings file, approve it or install the job.

### Reliability
- **NFR-R01**: A second run of a finished setup asks nothing and changes no file.
- **NFR-R02**: The clone appears under its final name only when it is complete.

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a repository with no known manifest gets no guessed test command. Setup asks for one, and an empty answer stops as `test-command-missing`.
- Maximum input: a repository with several manifests lists every match and lets the person choose. The first in the order of plan section 3 is only the suggestion.
- No folder to propose: a repository whose code lies in its root or under `.skilled/` gets an empty `allowedPaths` proposal, and setup asks for the list. It writes no file while the list is empty.
- Host without a keychain program: a secret cannot be stored, so setup stops as `secret-keychain-unavailable`.
- Failure path: a declined yes ends with `setup-waiting` and exit 5. A missing terminal ends with `setup-needs-tty` and exit 4. Both change nothing.
- Open question during an edit: the clone keeps its old HEAD until the question is answered, so the parked run keeps its profile and its approval.
- A bot edits `bots/factory.json` in the clone: the factory does not see it, because it reads the commit. The publisher refuses the file as a protected path.
- Downgrade: an older runtime ignores the file. The factory itself does not run there, and the ordinary bots go on.
<!-- /ANCHOR:edge-cases -->

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | Two new modules, one job kind, one command form and eight documents |
| Risk | 14/25 | The installer, a new approval record and commands that run on the host |
| Research | 6/20 | Reuses the setup engine and the installer. The live proof is the open part |
| **Total** | **42/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Answered: the profile is its own committed file, `bots/factory.json` (Q010).
- May the live proof create a second scratch repository and spend model runs? UNKNOWN. The operator's answer settles it before T030.
- Can a launchd job read the keychain without a dialog? UNKNOWN. T031 settles it.
- May a factory host run Linux? The secret choice names the macOS login keychain and it was measured on macOS only. UNKNOWN.
- Do `pip` and Go caches work in the Codex sandbox? UNKNOWN. The live proof uses a Python repository with only the standard library, so it does not depend on the answer.
- Defaults D4, D5, D6, D7, D8 and D11 of the contract are used here and the operator confirmed them.
<!-- /ANCHOR:questions -->

---

