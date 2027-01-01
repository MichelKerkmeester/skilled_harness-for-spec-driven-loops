---
title: "GitHub Workflows: Repository CI Gates"
description: "GitHub Actions workflows that validate repository conventions, routing assets, documentation and runtime boundaries."
trigger_phrases:
  - "GitHub Actions workflows"
  - "repository CI gates"
  - "pull request checks"
---

# GitHub Workflows: Repository CI Gates

---

## 1. OVERVIEW

`.github/workflows/` contains the repository's GitHub Actions definitions. The workflows cover documentation integrity, naming, routing drift, mirror synchronization, runtime boundaries and scheduled freshness checks.

Section 2 lists what each workflow checks and which events it answers to. Section 3 names the workflows that run a guard script of their own.

---

## 2. CONTENTS

| Workflow | Responsibility |
|---|---|
| `advisory-checks.yml` | Runs the AGENTS.md manifest check (`agents-md-manifest.cjs --check`) as a report-only step, then blocks on ten gate-critical node suites and on the blocking `lane-residue` job, which runs `sweep-lane-residue.mjs repo` so a retired embedding lane term in a tracked file outside `specs/` fails the check, except at the exact paths its allowlist names, with the four trigger-index outputs judged entry by entry instead of as whole files. |
| `agent-mirror-sync.yml` | Keeps the `.skilled` and `.claude` agent mirrors aligned. |
| `board-tests.yml` | Runs the `node --test` suites of the progress board generator: its records, its guards and its command line. |
| `bots-git-hooks.yml` | Runs the shell harnesses that drive the real `post-commit` and `post-rewrite` hooks through the bots command, on macOS. A change to one of those hooks or the shell libraries they source runs these and not the bots vitest suites. |
| `bots-image.yml` | Builds the Docker image of the bots host on arm64 and amd64 and tries it end to end with `check-image.sh`: tool versions, a sandbox, a bot whose question gets answered, a recreate, a rebuild and a stop. Publishes nothing. Also runs by hand. |
| `bots-runtime.yml` | Runs the bots runtime typecheck and its vitest suites on macOS and Linux, and lints and tests the terminal screen crate on both. On Linux it also checks the design system folder of that crate. Three more Linux jobs check the systemd units, take the pictures of a design check with no skipped case, and drill an upgrade from the newest release and back. |
| `bots-ui-release.yml` | Builds the two macOS binaries of the bots terminal screen with a SHA-256 manifest and checks them. Runs only when a maintainer starts it, and publishes a release only when that start asks for it. |
| `broken-move-drill.yml` | Deletes each gate input in a clone of the repository and checks that the hook using it blocks or warns. Runs when a hook, the gate-input check or the drill changes, and every week for a change elsewhere. |
| `changed-packet-validation.yml` | Validates the spec packets a commit or pull request changed. Compares the set of failing rules at head against the merge base, or the previous tip on a push, and blocks when head fails a rule the base did not. |
| `chart-corpus.yml` | Checks the chart corpus contract and runs its mutation suite. |
| `codeql.yml` | Scans the workflows and the JavaScript, TypeScript, Python and Rust code with CodeQL and uploads the alerts to code scanning. It replaces GitHub's default setup, which must stay off because GitHub refuses these results while it is on. |
| `command-tree-parity.yml` | Keeps the OpenCode and Claude command trees identical, and the Vibe skill, agent and prompt copies equal to their sources. No other workflow checks the Vibe copies. |
| `comment-hygiene.yml` | Rejects forbidden ephemeral-artifact pointers in code comments, except for the rules the repository's quality config switches off through `commentHygiene.disableRules`. |
| `deep-loop-runtime.yml` | Runs the deep-loop runtime suites in two parallel jobs, each after the command-contract drift check. One runs the vitest files that must run one at a time. The other runs the rest of the vitest files, then every `node --test` suite under the skill except the visible test of the `ofx-loop-001` benchmark fixture, which is meant to fail. |
| `dependabot-auto-merge.yml` | Turns on auto-merge for an npm security pull request from Dependabot whose every bump is a patch release. Every other Dependabot pull request waits for a person. |
| `diagram-corpus.yml` | Checks the diagram corpus contract, its mutation suite and both applicator gates. |
| `dispatch-enforcement-guard.yml` | Checks that every declared dispatch rule is reachable and discriminates. |
| `gate-inputs.yml` | Checks that every hook, workflow and composite-action input resolves and that every path filter names both `.opencode/` and `.skilled/`. |
| `hook-vitest-suites.yml` | Runs the whole `.skilled/hooks` vitest tree: the runtime adapter suites, Pi's preflight lint and directive dedup, and the Codex shell-tool names. |
| `markdown-link-integrity.yml` | Checks repository Markdown link integrity. |
| `message-contract.yml` | Holds each pushed commit message, each new branch name and each pull request description to the sk-git templates, so neither a missing hook nor a skipped hook turns the check off. A fork's branch names and a Dependabot pull request's description are not checked. |
| `naming-standard-guard.yml` | Enforces the repository filesystem naming standard. |
| `opencode-v2-battery.yml` | Installs OpenCode 2.6.7 into its own prefix and runs the version battery on it. Also runs the config-shape, battery, default-model-id, models-form and setup-helper classify unit tests. |
| `opencode-plugin-tests.yml` | Runs two parallel jobs that each provision every listed tree. The first runs the OpenCode plugin suites under `.opencode/plugins/tests`, the inventory and registration guards among them, and the hook suites written for `node --test` that the vitest config skips. Then it runs the CLI exit taxonomy smoke, the headless browser profile tests, and the vitest suites of `.skilled/bin`, the DESIGN.md generator and the sk-git Pi gate. The second runs the `node --test` suites of `.skilled/bin`, sk-doc, the sk-code benchmark and the DESIGN.md generator, with tmux installed for the conversation runner suite. Last it switches to Node 24, builds the Code Mode server and runs its startup suite and the launcher suite against that build. A weekly scheduled run bypasses the cache so the cold install path still runs. |
| `pi-entry-checks.yml` | Type-checks the Pi entry template through `tsconfig.pi.json` and runs `hook-wiring-check.cjs`, so an entry whose adapter cannot load fails here and not at session start. Provisions the trees first, because some adapters import compiled spec-kit code. |
| `pi-extension-tests.yml` | Finds each folder under `.pi/extensions/` that holds a `package.json` at run time, so a new extension needs no edit here. Installs it from its lockfile, runs its test script, which every extension must define, then its typecheck and pack check when it defines them. |
| `playbook-operator-contract.yml` | Checks the manual-testing-playbook operator-scenario contract. |
| `prompt-card-sync.yml` | Checks prompt and knowledge-card synchronization. |
| `repo-rules-corpus.yml` | Keeps the `.skilled/repo-rules/` corpus loadable. |
| `routing-registry-drift.yml` | Detects drift between routing registries and skill surfaces. |
| `rule-canary-sync.yml` | Checks rule canaries against their source rules. |
| `runtime-no-spec-import.yml` | Prevents runtime code from importing the mutable spec tree. |
| `sk-code-script-tests.yml` | Runs the sk-code script tests, among them the drift-guard runner test, then the stack-folder, router-sync and doc-claims guards on the live hub. |
| `sk-doc-script-tests-filtered.yml` | Runs the sk-doc script tests that guard sk-doc's own scripts, when an sk-doc path changes, and leaves out the two repository-walking tests. Two of its tests read markdown under `.skilled` and one manifest under `specs`, and a change to those alone does not start it. |
| `sk-doc-script-tests.yml` | Runs the two sk-doc script tests that walk the whole repository on every push, the durable-directory manifest and the README verdict baseline. Its other jobs validate every feature catalog package, hold the render ledger and package every skill strictly, hold new and edited changelog entries to the shared layout, and check for new broken citations. |
| `sk-git-script-tests.yml` | Runs the four sk-git shell suites in named steps, so a failure names its suite: worktree naming, allocation and provisioning, commit-id naming, legacy branch-name migration and branch stamping. Then runs every `node --test` suite under sk-git, among them the advisory hook, its rule checks and the message-hook git timeout. Also runs the suite of `.skilled/bin/ci-report.cjs`, which the finish workflow calls after a push. |
| `skill-advisor-stress.yml` | Runs the skill advisor's stress suite, which needs `SPECKIT_RUN_STRESS` and so ran nowhere else, then scans the skill graph and runs the advisor's default suite, which includes the Python compatibility suite. |
| `skill-doc-frontmatter.yml` | Validates skill reference and asset frontmatter. |
| `spec-kit-check.yml` | Typechecks and tests the spec-kit packages, their stress suite included, and checks that the runtime mirrors other than Vibe agree with their sources. Every `npm ci` runs through `.github/scripts/npm-ci-retry.sh`, which repeats a failed install up to three times. |
| `strict-pass-freshness-report.yml` | Weekly whole-corpus validation report. Downloads the previous successful run's report as its baseline, which needs `actions: read`. A first run with no baseline records one instead of failing. Does not gate. |
| `trigger-index-rebuild.yml` | Rebuilds the committed trigger index after a push to `main` or `skilled/**`, staging `trigger-index.json` plus its three fixture sidecars `corpus-manifest.json`, `generation-diagnostics.json` and `phrase-variants.json`. The loop guard skips commits whose message ends with the `Trigger-Index-Rebuild: ci` trailer. The commit body carries `[skip ci]`, so the pushed rebuild starts no workflow run; the loop guard stays as the fallback that skips a run if a commit carrying the trailer ever starts one anyway. It runs in two jobs. `rebuild` holds no secret and no write scope: it generates, verifies, commits and uploads the commit as a one-commit bundle. `push` runs on a fresh runner, checks the bundle with git and pushes it; the write token reaches only that job's push step, and the job runs no repository code. A push rejected because the branch moved exits 0 with a notice, since the run for the newer commit rebuilds the index on its tip. A newer commit pushed with the default `GITHUB_TOKEN` starts no run, so the index then stays unrebuilt until a later push that does start one. A ruleset or authentication failure exits 1, and so does any other push failure. |

### Push versus pull-request coverage

The repository's documented flow pushes release lines directly, so a gate that runs only on pull requests never sees those commits. The table says which trigger each workflow answers to and why.

| Workflow | Push | Pull request | Why |
|---|---|---|---|
| `advisory-checks.yml`, `playbook-operator-contract.yml` | yes | yes | Guards over the whole tree |
| `dispatch-enforcement-guard.yml`, `hook-vitest-suites.yml`, `rule-canary-sync.yml` | yes, except pushes that change only `specs/` | yes, no path filter | Guards over the whole tree that read nothing under `specs/` |
| `sk-doc-script-tests.yml` | yes, except pushes that change only `specs/` files other than a `README.md` | yes, no path filter | Of the packets, its jobs read only the README files |
| `codeql.yml` | yes, except pushes that change only `specs/` | yes, no path filter | The ruleset on `main` waits for its results on a pull request, so a filter there would leave the pull request waiting. A push that changes no Rust file skips the Rust scan. Also runs every Monday at 03:41 UTC and by hand |
| `naming-standard-guard.yml` | `main` and release lines | yes | Runs on `main` and `skilled/v*` pushes and every pull request |
| `gate-inputs.yml` | yes, except pushes that change only `specs/` | yes, no path filter | Guards a move of the source tree. A move also changes files outside `specs/`, so the filter cannot hide one |
| `board-tests.yml`, `bots-git-hooks.yml`, `bots-image.yml`, `bots-runtime.yml`, `broken-move-drill.yml`, `chart-corpus.yml`, `command-tree-parity.yml`, `deep-loop-runtime.yml`, `diagram-corpus.yml`, `markdown-link-integrity.yml`, `opencode-v2-battery.yml`, `opencode-plugin-tests.yml`, `pi-entry-checks.yml`, `pi-extension-tests.yml`, `repo-rules-corpus.yml`, `routing-registry-drift.yml`, `runtime-no-spec-import.yml`, `sk-code-script-tests.yml`, `sk-doc-script-tests-filtered.yml`, `sk-git-script-tests.yml`, `skill-advisor-stress.yml`, `skill-doc-frontmatter.yml`, `spec-kit-check.yml` | yes, path-filtered | yes, path-filtered | Run only when their inputs change |
| `changed-packet-validation.yml` | yes | yes | Validates the packets a commit changed and blocks only when head fails a rule the base did not. On push it diffs against the previous tip |
| `agent-mirror-sync.yml`, `comment-hygiene.yml`, `prompt-card-sync.yml` | no | yes | Review-time checks. agent-mirror-sync.yml runs only when an agent file, the mirror checker or the shared package it loads changes; the pre-commit hook runs the same checkers on every commit |
| `dependabot-auto-merge.yml` | no | yes, Dependabot only | Acts only on Dependabot's own pull requests |
| `message-contract.yml` | yes, every branch | yes, including edits | Holds commit messages, branch names and the pull request description to the templates even when local hooks were skipped. Fork branch names and Dependabot descriptions are exempt |
| `strict-pass-freshness-report.yml` | schedule | no | A weekly report, not a gate. It downloads the previous successful run's report as its baseline and records one when a first run finds none |
| `trigger-index-rebuild.yml` | yes, `main` and `skilled/**` | no | Rebuilds the committed index after a push, and its commit carries `[skip ci]` so no other workflow runs on it. Also runs by hand |

`playbook-operator-contract.yml` also runs on a daily schedule at 06:17 UTC, besides its push and pull request runs. `broken-move-drill.yml` also runs every Monday at 04:47 UTC and by hand.

### On/off switches

Every job except the two in `dependabot-auto-merge.yml` carries a job-level condition that reads two repository variables: the master switch `SKILLED_CI` and one group variable. Set either to `off` under Settings, Secrets and variables, Actions, Variables, and the job is skipped before a runner starts. A job runs only when both of its variables differ from `off`.

| Variable | Turns off | Workflows |
|---|---|---|
| `SKILLED_CI` | Every switched job | All workflows except `dependabot-auto-merge.yml` |
| `SKILLED_CI_FRESHNESS` | The whole-tree guards, the CodeQL scan, the naming guard, the gate-input check and the changed-packet check | `advisory-checks.yml`, `changed-packet-validation.yml`, `codeql.yml`, `dispatch-enforcement-guard.yml`, `gate-inputs.yml`, `hook-vitest-suites.yml`, `naming-standard-guard.yml`, `playbook-operator-contract.yml`, `rule-canary-sync.yml`, `sk-doc-script-tests.yml` |
| `SKILLED_CI_TESTS` | The path-filtered suites | `board-tests.yml`, `bots-git-hooks.yml`, `bots-image.yml`, `bots-runtime.yml`, `broken-move-drill.yml`, `chart-corpus.yml`, `command-tree-parity.yml`, `deep-loop-runtime.yml`, `diagram-corpus.yml`, `markdown-link-integrity.yml`, `opencode-v2-battery.yml`, `opencode-plugin-tests.yml`, `pi-entry-checks.yml`, `pi-extension-tests.yml`, `repo-rules-corpus.yml`, `routing-registry-drift.yml`, `runtime-no-spec-import.yml`, `sk-code-script-tests.yml`, `sk-doc-script-tests-filtered.yml`, `sk-git-script-tests.yml`, `skill-advisor-stress.yml`, `skill-doc-frontmatter.yml`, `spec-kit-check.yml` |
| `SKILLED_CI_REVIEW` | The review-time checks | `agent-mirror-sync.yml`, `comment-hygiene.yml`, `prompt-card-sync.yml` |
| `SKILLED_CI_REPORTS` | The weekly report and the trigger index rebuild | `strict-pass-freshness-report.yml`, `trigger-index-rebuild.yml` |
| `SKILLED_CI_MESSAGES` | The message contract | `message-contract.yml` |

`off` is the only token that disables a job. An unset variable runs the job, and so does an empty value, `0`, `false`, `no` or a typo. A clone that sets nothing runs everything.

To turn the weekly report off, set `SKILLED_CI_REPORTS` to `off`. The same variable covers `trigger-index-rebuild.yml`, so the committed trigger index also stops rebuilding while it is set. Delete the variable to turn both back on.

`dependabot-auto-merge.yml` has no switch on either of its jobs, so no variable turns Dependabot's merge off.

A job skipped by its condition reports Success, so a switched-off job that a ruleset requires stops blocking merges instead of failing. `message-contract.yml` holds the only context the ruleset requires. SKILLED_CI_MESSAGES must stay unset while the ruleset requires that context, and so must `SKILLED_CI`, which switches the same job off. The ruleset also waits for CodeQL results on a pull request, so a pull request to `main` cannot merge while `SKILLED_CI_FRESHNESS` is off.

Run `/doctor:ci report` to see each switch state. Run `/doctor:ci toggle` to change one after your yes.

### Composite setup action

`.github/actions/setup/action.yml` provisions the dependency trees and build outputs that the OpenCode, plugin and routing jobs need. It restores them from the Actions cache, then runs the repository's provisioning walk. The walk checks only that each tree's first dependency directory exists and that the five build outputs named in `.skilled/skills/sk-git/scripts/worktree-provision-paths.txt` carry a stamp matching their tracked sources. The other cached outputs get no check. A cache hit therefore shortens install and build work without verifying installed versions or every build input. The `cache` input defaults to `true`. Setting it to `false` forces a cold provision, which the scheduled run of `opencode-plugin-tests.yml` uses.

`pi-entry-checks.yml`, `opencode-v2-battery.yml`, `opencode-plugin-tests.yml` and `routing-registry-drift.yml` use the action.

### Checkouts that skip loop state

About two thirds of the tracked files are loop state under `specs/`: the `research/`, `review/`, `scratch/` and `z_archive/` folders. A full checkout fetches all of it and takes about a minute. Nine workflows whose suites read none of it skip those four folder kinds with a non-cone sparse checkout: `bots-git-hooks.yml`, `bots-runtime.yml`, `command-tree-parity.yml`, `hook-vitest-suites.yml`, `opencode-v2-battery.yml`, `opencode-plugin-tests.yml`, `playbook-operator-contract.yml`, `sk-git-script-tests.yml` and `skill-advisor-stress.yml`. `opencode-plugin-tests.yml` names two archived packets again after the exclusions, because a plugin test and a routing test read them.

Five workflows skip all of `specs/`, because their jobs read nothing in it: `advisory-checks.yml`, `dispatch-enforcement-guard.yml`, `message-contract.yml`, `naming-standard-guard.yml` and `sk-doc-script-tests.yml`. In the last one, the repository walk keeps the README files of the packets. A job that needs the history fetches it without old file contents. `gate-inputs.yml` and `markdown-link-integrity.yml` keep the full checkout, because they check that paths under `specs/` exist.

<!-- readme-check
allow-count Nine workflows | the sentence names all nine workflow files
allow-count Five workflows | the sentence names all five workflow files
-->

Three larger jobs do the same with the few paths their suites read: the CLI and runtime vitest jobs of `spec-kit-check.yml` and `deep-loop-runtime.yml`. The CLI job names two archived packets again, and the deep-loop job names the folders of five recorded loop logs. A test added to one of these jobs that reads another loop-state path must add that path to the job's pattern list. A workflow that validates packets, checks links or walks every README keeps the full checkout, as do the other four jobs of `spec-kit-check.yml`.

---

## 3. GUARD ENTRYPOINTS

The naming guard runs the naming checker and its focused tests. The runtime-import guard runs the real-tree check plus clean and failing fixtures.

The gate-input workflow runs `.github/scripts/tests/check-gate-inputs.test.sh` against its fixtures, then `.github/scripts/check-gate-inputs.sh` over the real tree, then every `*.test.sh` hook suite and every `*.test.sh` suite of `bin/` under the source root the hooks select. The worktree harness `install-git-hooks-worktree-harness.sh` runs locally only. `fsmonitor-daemon-reaper.test.sh` prints a skip line there, because its script works on macOS only. The broken-move drill, `.github/scripts/tests/broken-move-drill.sh`, has its own workflow because it clones the whole repository. A workflow whose guard script is missing fails that step instead of skipping it.

---

## 4. RELATED

- [`GitHub Actions documentation`](https://docs.github.com/en/actions)
- [`/doctor:ci`](../../.skilled/commands/doctor/ci.md) reports each workflow's switch state, scaffolds a new workflow and toggles one switch after a yes
