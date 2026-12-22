---
title: "Implementation Plan: Phase 7: recipes-and-repository-fit"
description: "Moves the profile into a committed settings file with its own approval, then adds one setup command that proposes it, writes the bots and starts the feeder. A new installer job keeps the feeder running and a second repository proves the fit."
trigger_phrases:
  - "recipes and repository fit plan"
  - "factory setup step list"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: recipes-and-repository-fit

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript loaded through `tsx`, CommonJS for the CLI, YAML for the command assets |
| **Framework** | The bots runtime and its setup step engine. No new package |
| **Storage** | `bots/factory.json` in the repository and the state folder `F` of the shared contract |
| **Testing** | vitest in `runtime/tests`, the recipe gate and one live run |

### Overview
The reader and its approval ship first, then `bots setup factory`. The command reuses the step engine that `bots setup` runs on, so a stopped run resumes. Tests with fakes prove every step, and one live pull request in a Python repository proves the fit.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The files of phases 003 to 006 exist, which T001 checks
- [ ] The operator has said yes or no to the live runs of the last task
- [ ] The operator has said yes or no to the test LaunchAgent and the restart of T031
- [ ] The baseline of the whole runtime suite is recorded in T003

### Definition of Done
- [ ] All acceptance criteria met
- [ ] In `runtime/`, `npm run typecheck` exits 0 and `npm test` reports no failed test, compared with the baseline
- [ ] `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots` prints `all hard invariants passed`
- [ ] Code comments hold no spec path, phase number or requirement id
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Resumable setup steps

### Key Components
- **`runtime/factory/profile.ts`**: gains the second source and the approval. It reads `git show HEAD:bots/factory.json` in the clone. The Codex sandbox cannot write `.git`, so a bot cannot change what is read. Git follows a redirected `.git`, so when a git baseline exists the reader first runs the pointer check of `commit-build.ts`, today the private `pointerProblem`, and calls git with `gitPins` and `gitEnv`. `gitEnv` needs only the paths and the identity, so it works before the profile is parsed once its parameter type says so. `approveProfile` writes the file's digest to `F/profile-approval.json` and `profileApproved` compares it.
- **`scripts/factory.cjs`**: gains `approve --profile`. It prints the changed fields, asks for a typed yes and refuses without a terminal or inside a bot run, as `approve <bot>` does.
- **`runtime/factory/propose.ts`**: reads manifests and returns a proposal. It writes nothing.
- **`runtime/factory/setup.ts`**: returns the ordered steps below as `SetupStep[]`.
- **`.skilled/bin/bots.cjs`**: parses `setup factory [<bot-id>]` beside `setup channel` (`:1030`, `:1143`) and passes the steps to `runSteps` (`runtime/lib/setup-steps.ts:375`, exported) or `checkSteps` (`:429`, exported) under the scope `factory`. `registerLoader` gives `tsx` neither the runtime's `tsconfig.json` nor `TSX_DISABLE_CACHE=1` today, so a `tsconfig.json` in the current folder can run its code. It gets both, as `factory.cjs` has them, and so does `loadRuntime` in `scripts/bot-check.cjs`, which setup runs. It is a form of the existing `setup` verb and not a new verb. The bar against use inside a bot run already covers every form that starts with `setup` (`setupBarRefusal`, `:3219`).
- **`runtime/lib/installer.ts`**: gains the job kind `factory`.

Reused and exported today: `readConfigObject` (`first-run-setup.ts:303`), `checkoutFile` (`:268`), `digestOf` (`approval.ts:79`), `readApproval` (`:237`), `setSecret` (`secrets.ts:872`), `listSecrets` (`:938`), `detectSkilledTree` (`installer.ts:677`), `installerJobs` (`channel-setup.ts:1673`), `loadRecipe` and `fillRecipe` (`scripts/recipe-instantiate.cjs:101` and its `module.exports`). `proposeConfig` (`first-run-setup.ts:420`) is exported but fills three fixed keys, so it is not reused.

### Steps a person takes

**From nothing to the first pull request.** Before this, Skilled is in the repository, CI runs its tests, and `codex` and `claude` are logged in on the host.

| # | The person does | The program does |
|---|-----------------|------------------|
| 1 | Creates a GitHub App, installs it on the repository and downloads its key file | Nothing. The guide lists the rights |
| 2 | Runs `node .skilled/bin/bots.cjs setup factory`, confirms the proposal and deletes the downloaded key file once the key is stored | Reads the manifests, asks what it cannot know, writes the settings file and the four bots, stores the key and the tracker token in the login keychain |
| 3 | Commits `bots/` and the `specTrack` folder and merges both to the base branch | Setup prints the commands and waits as `factory-not-on-base` |
| 4 | Runs the same command again and answers yes to the approval | Makes or updates the clone, asks one yes per bot, installs and starts the feeder |
| 5 | Gives one ticket the trigger state | The feeder starts the ticket bot, which posts a plan |
| 6 | Answers the plan with the command from the ticket comment | The bot builds, the publisher opens the pull request |

**From there to a fifth bot.**

| # | The person does | The program does |
|---|-----------------|------------------|
| 1 | Runs `node .skilled/bin/bots.cjs setup factory licence-check` and answers recipe, rule and chore | Fills the recipe, checks the bot and adds its profile entry |
| 2 | Commits `bots/`, and the `specTrack` folder when setup made it, and merges | Waits |
| 3 | Runs `node .skilled/bin/bots.cjs setup factory` and answers yes | Shows the new definition, approves every bot the edit touched |

The recipe answer is a shipped name or the absolute path of a recipe folder. A person who wants new instructions copies `assets/recipes/factory-upkeep/` anywhere, edits `bot.txt` and gives that path. The first chore run is the test, because it still ends in a pull request that a person merges. A limit or a chore slug is changed in `bots/factory.json` by hand. What a chore means is edited in the bot's `BOT.md`. Steps 2 and 3 follow in both cases. With the shipped `factory-upkeep` recipe setup accepts only `dead-code`, `missing-tests`, `stale-docs` and `lint-debt`. It refuses any other slug as `chore-unknown` and points to a copied recipe.

### Setup steps
Each step has a live check. A finished step asks nothing.

| Step | Done when | Asks or stops with |
|------|-----------|--------------------|
| `profile` | The checkout holds a `bots/factory.json` that parses | Asks for changes to the proposed `allowedPaths`. Prints the JSON, then one yes. `factory-remote-missing`, `ci-missing` and `test-command-missing` stop it |
| `bots` | Each bot in the settings file has a `BOT.md` and the `specTrack` folder has a `spec.md` | Makes the `specTrack` folder with its `spec.md` first, since the checker refuses a bot without it. Fills each recipe and runs the checker. `launch-unlocked` for a bot that would undo the locked start. `factory-rule-taken` for a second ticket, review or fix bot. A bot file that exists is never replaced |
| `secrets` | The vault under `F/bots-state` has each named secret with the backend `keychain` | Reads each value without echo and stores it with `store: 'keychain'`. An empty answer waits. A `file` row stops as `secret-in-file` and names `bots secret forget` |
| `merge` | `origin/<base>` holds the same settings file, the `BOT.md` of each listed bot and `<specTrack>/spec.md` | Prints the git commands, which name `bots/` and the `specTrack` folder, and waits as `factory-not-on-base`. The check reads the local ref and the apply fetches |
| `clone` | The clone exists at that commit | Clones to a partial name and renames. When a clone exists at an older commit and nothing holds it, takes the lock, fetches and resets it through `clone-prep.ts` without `commands.setup`. Without this an idle factory never sees a merged edit, and a wrong merged file could never be repaired. Links `.skilled` as the checkout does when it is an untracked link, and lists it in the clone's `info/exclude` |
| `old-profile` | `profile.json` is gone | Shows the differences and after a yes renames it to `profile.json.bak` |
| `approve` | The settings file and each bot match their approvals | Starts `factory.cjs approve --profile` first, then `factory.cjs approve <bot>` for each, which prints the definition or its changed files and asks one yes per bot |
| `job` | The job `factory` is installed and enabled | One yes for the install |

The App key is stored as base64 of DER, because the other forms do not fit the keychain. The guide gives this command for the one line that setup reads: `openssl rsa -in <key file> -outform DER | base64 | tr -d '\n'`. It is the command of `runtime/factory/README.md` section 7, and the guide links to that paragraph.

### What a recipe may not set
The shared launcher locks the start of a bot (contract section 9). Setup still checks each filled bot, shipped or private, before it writes it. It refuses as `launch-unlocked` a runtime other than `cli-codex` or a read-only `cli-claude-code`, a sandbox other than `read-only` or `workspace-write` and each of the keys `delegate`, `apps`, `secrets`, `egress`, `precheck`, `postcheck` and `deliver`. It refuses `locked_start: false` with the same word. A `precheck` or `postcheck` command would run on the host outside the sandbox. The shipped factory recipes set none of these.

### How the proposal is made

| Manifest, in this order | `test` | `setup` | `lint` and `build` |
|-------------------------|--------|---------|--------------------|
| `package.json` with a `test` script | `npm test` or `pnpm test`, by lock file | `npm ci --ignore-scripts` or `pnpm install --frozen-lockfile --ignore-scripts` | The scripts of that name when they exist |
| `pyproject.toml`, `setup.py` or `requirements.txt` | `python3 -m pytest` when the files name pytest, else `python3 -m unittest` | Asked when a dependency is listed, else left out | Left out |
| `go.mod` | `go test ./...` | Left out | `go vet ./...` and `go build ./...` |
| `Cargo.toml` | `cargo test` | Left out | `cargo clippy` and `cargo build` |
| `Makefile` with a `test` target | `make test` | Left out | Left out |

A field without a value is left out of the JSON, `tokenSecret` too. `parseProfile` refuses an empty text and `null`.

`repository` comes from the origin remote and `base` from `origin/HEAD`. `identity` comes from the `github` block when there is one. `branchTemplate` keeps its default unless `validate-message.mjs --branch factory/github-1-1 --repo <checkout>` exits 1. Then the proposal is `worktrees/{number}-bot-{item}`. `clone` is left out and refused in the committed file, because an absolute path does not belong in a committed file and the default works. A `profile.json` with another clone path gets one line that says the factory moves to `F/clone`. `questionDays` takes the repository's `needsYou.expiryDays`, or 7 when it has none, because the feeder refuses two different numbers. `limits` are written out with their defaults, so the person sees what can be changed. They are default D7. Beside the proposed test command setup prints that tests which open a local port cannot pass in the Codex sandbox. It also prints that factory commits are unsigned, so on a base branch that demands signed commits only a person with the bypass right can merge them (Q039). Setup asks for the tracker, its list or label, the trigger state, the allowed authors and the App ids.

**`allowedPaths`.** The field is required, and nobody knows it better than the repository. `propose.ts` lists the tracked paths with `git ls-files` and reads no file for it. It proposes each folder in the root, with a `/` at its end, that holds one of these:

- a source file in the language of the chosen manifest
- a test path, by `isTestPath`, which `diff-guard.ts` exports from its private rule
- a Markdown file

It leaves out every folder that starts with a dot, `.skilled/` among them, every folder that `isProtectedPath` names and the root folder that holds `specTrack`. The track itself needs no entry, and the packets beside it are not the factory's. A source or test file in the root itself gets no entry. Setup names such files, so the person can add them.

Setup shows the list and asks for changes before it prints the JSON. After that the person can still edit `bots/factory.json` by hand, because nothing uses it before `factory.cjs approve --profile`. A person who wants the factory to change `.skilled/` adds that entry. In the Skilled repository itself the code lies under `.skilled/`, so there the person writes the list.

### What happens to a profile outside the clone
When `profile.json` exists and there is no `bots/factory.json`, its values are the proposal, so nothing is typed again. They come from the raw file, because `parseProfile` returns `null` for a missing command or token and refuses its own output. The feeder keeps using the file until the merged file is in the clone's HEAD. From then on the committed file wins when both are equal as parsed profiles without `clone`. When they differ, the factory refuses `profile-conflict` and does no work, because it cannot know which limits the person meant. The step `old-profile` settles that. Nothing deletes the file.

### What the bots runtime does with the file
Nothing. It lists folders under `bots/` and reads `config.json` by name, so a file beside them is not looked at (measured in `spec.md` section 2). Hosts can be updated in any order, and an edit of a limit does not touch the runtime's approvals, because those hash `bots/config.json` and not this file (`approval.ts:137`). The one cost is an approval record of the factory's own.

### When an edit takes effect
The clone moves to a new commit only while no work is open, so a parked question keeps its old profile and stays answerable. After the move, `clone-prep.ts` compares the digest of the committed `bots/factory.json` with `F/profile-approval.json`. On a difference it runs no `commands.setup` and reports `profile-unapproved`. A bot's own approval is separate and still covers its definition and `bots/config.json`.

### Keeping the feeder running
**Decision: a new installer job kind, `factory`.**

| Way | For the person | Cost and limits |
|-----|----------------|-----------------|
| Installer job | No extra step. Setup installs it. It starts at login and again after a crash, on macOS and Linux. `bots schedule uninstall factory` removes it | About 120 lines. The bridge job, the closest one, changed 71 lines in `installer.ts` and has a 45 line renderer. Two golden files and one case per system |
| A crontab line that runs `factory.cjs cycle` | One line to paste and a second tool to learn | No code. Whether a macOS cron job can read the keychain is UNKNOWN. No status, no uninstall and a bare `PATH` |
| A terminal left open with `factory.cjs run` | A window that must stay open | No code. It ends at every restart, and a stopped feeder looks like a quiet day |

The job is worth its cost because it removes a step from every install and because only `installer.ts` may write job files. Its label follows the bridge pattern (`installer.ts:128-146`). It runs `factory.cjs run --repo <checkout>`, the person's checkout, with `factory.cjs` taken from the runtime tree of contract section 3 and with `KeepAlive` and the 60 second throttle (`LISTEN_THROTTLE_SECONDS`, `:270`). The profile already says where the clone is, so the installer gets no new field. A job with `--repo` on the clone would send every `bots` command there to the normal state root (`jobEnv`, `installer.ts:1243`), and the host check refuses it as `clone-job-installed`. Without a clone the feeder itself stops with `clone-missing`. The job file pins the normal bots state root. The factory works out `F` with that variable removed, as the contract says, and the job file carries `XDG_STATE_HOME` for it.

Installer jobs start with a bare `PATH` (`LAUNCHD_PATH`, `installer.ts:302`), and only the drain job gets its executors pinned (`:1742`). The feeder calls the drain directly, so its job needs its own `PATH`. At install the folders of `codex`, `claude`, the interpreter and the first program of each profile command are resolved from the installing shell and written ahead of the bare `PATH` in the job file. An executor or program that is not found refuses the install and names it.

Whether a launchd job can read the keychain without a dialog is UNKNOWN. T031 tests it before the job is built. A failed test blocks the job and goes to the operator.

### Routing words
Today no routing file of the hub holds the word factory, so a request for one lands elsewhere. The words go into `hub-router.json`, `mode-registry.json` and `ROUTER.md`:

| Mode | Words |
|------|-------|
| `skilled-bot-creation` | "factory bot", "factory recipe" |
| `skilled-bot-execution` | "software factory", "setup factory" |

Never add the bare word "factory", because it also names unrelated code. `node .skilled/skills/sk-doc/sk-create-skill/scripts/generate-router-intent-signals.cjs --write --hub system-skilled-bots` then fills `graph-metadata.json`. `SKILL.md` section 2 says that every signal but `~link chat` is anchored on the word bot or needs-you, so that sentence has to name "software factory" and "setup factory" as exceptions too. `SKILL.md` also gets this paragraph:

> A bot in `bots/factory.json` is approved, answered and read with `factory.cjs`, never with `bots enable`, `bots answer` or `/bots:schedule`. It is made with `bots setup factory <id>`. `/bots:create` alone does not add it. Print these commands for the person and run none of them.

### Data Flow
Manifests become a proposal. A person confirms it and merges it. The clone fetches it, a person approves it and the feeder reads it from the clone's commit. Bots see only the values the feeder writes into the job file.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup checks the earlier phases, loads the skill rules and records the baseline. Implementation adds the reader, the proposal, the job, the setup steps, the private recipe folder and the documents. Verification runs the whole gate, the offline second repository and the live one.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test | Proves | Command in `runtime/` |
|------|--------|-----------------------|
| Reader | The commit as source, two sources, the approval and an ordinary bot whose approval still matches | `npx vitest run --no-coverage tests/factory-profile-source.vitest.ts` |
| Proposal | One fixture per manifest row, several manifests and none | `npx vitest run --no-coverage tests/factory-propose.vitest.ts` |
| Setup | Each step, each refusal, a stop after each step and a second run with no question | `npx vitest run --no-coverage tests/factory-setup.vitest.ts tests/cli-setup.vitest.ts` |
| Keychain under launchd | A job reads a harmless marker without a dialog | The task that writes `scratch/launchd-keychain.txt` |
| Job | Install, record, reinstall, uninstall and both golden files | `npx vitest run --no-coverage tests/installer.vitest.ts` |
| Offline second repository | A Python fixture, a stub bot and the fake GitHub server end in one pull request | The case `second repository` in `tests/factory-setup.vitest.ts` |
| Live second repository | The same with real runs | The task that writes `scratch/second-repository-run.md` |

The fakes exist: `startFakeGithub` (`tests/support/fake-github.ts:142`), `tempRepo` (`tests/support.ts:73`) and `botWorld` (`tests/runner-support.ts:81`), all exported.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Status | If blocked |
|------------|--------|------------|
| Phases 003 to 006 | Not built | The phase waits |
| `sk-create-changelog`, `sk-create-feature-catalog` and `sk-create-manual-testing-playbook` | Present | None |
| The operator's yes to a test LaunchAgent and a restart | Needs the operator | The job tasks stay blocked |
| A GitHub App on a second repository | Needs the operator | The live criterion stays Unmet |
| Codex and Claude logins on the host | Present for phases 002 to 006 | The same |

The release entry goes in the skill's own `changelog/` folder, where v1.0.3.0 is. The changelog contract also names `.skilled/changelog/<component>/`, and there is no link for this skill there. Adding one is outside this phase.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: the factory runs a command nobody approved, or the job starts work it should not.
- **Stop the factory**: `node .skilled/bin/bots.cjs schedule uninstall factory`.
- **Undo the settings file**: revert the commit that added it and merge that. If the old file is needed again, rename `profile.json.bak` to `profile.json`.
- **Undo the code**: revert the commits of this phase. The settings files can stay, because the bots runtime ignores them.
<!-- /ANCHOR:rollback -->

---


<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase adds a committed file that decides what runs, so the readers near it are listed.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `parseRepoConfig` (`repo-config.ts:380`) | Refuses unknown keys for every reader | Unchanged. It never opens `bots/factory.json` | `git diff --stat` does not name it |
| `scripts/bot-check.cjs:281` | Reports a config refusal | Unchanged | The measured command of `spec.md` prints the same after the phase |
| `configDigest` (`approval.ts:137`) | Hashes `bots/config.json` | Unchanged | The ordinary-bot case in `factory-profile-source.vitest.ts` |
| Git hooks | Search for one other key by text | Not a consumer | `rg -n factory .skilled/scripts/git-hooks` prints nothing |
| `isBotId` (`installer.ts:221`) | Decides which installed ids are bots | Update | The job case in `installer.vitest.ts` |
| `RESERVED_BOT_IDS` (`label.ts:66`) | Ids a bot may not take | Update | A bot named `factory` fails the checker as reserved |

- Invariant: the profile that decides anything comes from a commit a person merged and approved.
- Adversarial cases: a changed config in the working files, a settings file that is a list, a recipe path with `..`, a recipe folder that is a link and a manifest command with a shell character.
<!-- /ANCHOR:affected-surfaces -->


<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 003 to 006 | Implementation |
| Implementation | Setup. Inside it the reader comes before the setup steps and so does the job | Verification |
| Verification | Implementation and the operator's yes for live runs | Closure of the packet |
<!-- /ANCHOR:phase-deps -->

---
