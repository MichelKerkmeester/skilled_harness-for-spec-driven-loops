---
title: Job Shape Rules
description: Timeout sizing, least-privilege permissions, the concurrency template, the composite setup action and the switch condition shape for a GitHub Actions job.
trigger_phrases:
  - "workflow timeout"
  - "workflow permissions"
  - "workflow concurrency"
  - "composite setup action"
  - "ci switch condition"
importance_tier: normal
contextType: general
version: 1.1.18.0
---

# Job Shape Rules

How long a job may run, what it may touch and when it may be skipped are set before its steps, in a handful of lines a reviewer skims past. Getting them wrong stays invisible until a hang, a leak or a wasted run shows up on the bill.

---

## 1. OVERVIEW

### Purpose

Five parts of a job sit here: its timeout, its permissions, its concurrency group, the composite setup action that provisions it and the switch condition that can turn it off. Each part states the rule, the file and line that show it and what enforces it.

### When to Use

- Before writing a new job or changing an existing one
- When a job's timeout, permissions, concurrency, setup step or switch needs review
- When a reviewer needs the file and line behind one of those five parts

The shape of each part is universal. The values a repository fills in, its timeout floor, its setup action and its switch variables, come from the repository CI profile described in `references/protected-set.md`. A line marked Skilled example shows this repository's value and holds nowhere else.


---

## 2. TIMEOUTS

A job with no `timeout-minutes` runs until GitHub stops it at 360 minutes, so a hang costs six hours of runner time. Size the timeout from measured runs and never guess it.

**Formula.** `max(<floor>, ceil(3 x job p50 minutes), ceil(2 x job p100 minutes))` with a floor of 10 minutes. Pull at least 40 recent runs of job-level timings (`gh run view --json jobs`), compute p50 and p100 per job and state the observed p100 next to the chosen value in the commit or the workflow comment. A successful job in the sample should never exceed half of its new timeout.

**Today.** `60 of 60` jobs in the 39 workflows carry a timeout, on one job-level line each. `39` of them sit at the 10 minute floor. The other **21 jobs** sit above it.

| Workflow | Job | Line | Value |
|---|---|---|---|
| `advisory-checks.yml` | `gate-critical` | `:64` | 15 |
| `bots-ui-release.yml` | `publish` | `:108` | 15 |
| `skill-doc-frontmatter.yml` | `doc-version-raise` | `:69` | 15 |
| `bots-runtime.yml` | `bots-runtime` | `:74` | 20 |
| `bots-runtime.yml` | `bots-systemd` | `:128` | 20 |
| `bots-runtime.yml` | `bots-tui` | `:205` | 20 |
| `changed-packet-validation.yml` | `changed-packets` | `:21` | 20 |
| `codeql.yml` | `analyze` | `:34` | 20 |
| `message-contract.yml` | `message-contract` | `:25` | 20 |
| `opencode-plugin-tests.yml` | `plugin-and-hook-tests` | `:88` | 20 |
| `opencode-plugin-tests.yml` | `bin-skill-and-code-mode-tests` | `:184` | 20 |
| `skill-advisor-stress.yml` | `skill-advisor-stress` | `:57` | 25 |
| `bots-ui-release.yml` | `build` | `:31` | 30 |
| `broken-move-drill.yml` | `broken-move-drill` | `:45` | 30 |
| `routing-registry-drift.yml` | `golden-prompt-gate` | `:257` | 37 |
| `deep-loop-runtime.yml` | `deep-loop-runtime` | `:62` | 40 |
| `spec-kit-check.yml` | `check` | `:107` | 51 |
| `spec-kit-check.yml` | `cli-vitest` | `:154` | 51 |
| `spec-kit-check.yml` | `legacy-lanes` | `:215` | 51 |
| `spec-kit-check.yml` | `runtime-vitest` | `:253` | 51 |
| `strict-pass-freshness-report.yml` | `strict-pass-freshness` | `:30` | 143 |

Enforcement: honour-system. Re-run `grep -n 'timeout-minutes' .github/workflows/*.yml` to refresh the table.

---

## 3. PERMISSIONS

Least privilege is the default. A workflow declares `permissions: contents: read` at the top, and a job widens it only for what that job needs.

- **Read-only workflow.** `permissions: contents: read` written as a block, as in `.github/workflows/message-contract.yml:13`.
- **No scope at the workflow level.** `permissions: {}` at the top and a scope on each job, as in `.github/workflows/trigger-index-rebuild.yml:12`. The rebuild job then asks for `contents: read` at `:40` and the push job asks for `actions: read` and `contents: write` at `:195-196`.
- **A write scope belongs only to a job that runs no repository code.** The rebuild job installs, builds and runs the repository's generator, so it holds no write scope and no secret. The push job runs `gh` and `git` only and is the one place the push token is visible. Splitting the two keeps repository code away from the token.
- **A job that holds a write scope, or pushes, checks out with `persist-credentials: false`.** The checkout then leaves no token in the git config for a later step to reuse, and the job passes its token only to the command that needs it, as in `.github/workflows/trigger-index-rebuild.yml:203`. Enforcement: honour-system.

Today 38 of the 39 workflows declare `permissions:` at the top. `bots-ui-release.yml` sets a scope on each job instead. Thirty-six grant `contents: read` and nothing else. `strict-pass-freshness-report.yml` adds `actions: read` at `:19` and `trigger-index-rebuild.yml` grants nothing at the top. Seven jobs set a scope of their own: the two jobs of `bots-ui-release.yml` at `:32` and `:111`, the `analyze` job of `codeql.yml`, which adds `security-events: write` at `:37`, the two jobs of `trigger-index-rebuild.yml` above, the `metadata` job of `dependabot-auto-merge.yml` with `contents: read` and `pull-requests: read` at `:26-27` and its `auto-merge` job with `contents: write` and `pull-requests: write` at `:47-48`.

Enforcement: honour-system.

---

## 4. CONCURRENCY

A workflow that answers to pushes and pull requests carries one group, so a newer push does not leave an older run burning minutes.

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}
```

The recommended default cancels a superseded run on a pull request and never cancels a run on a branch push. The alternative is `cancel-in-progress: true` on main as well, which saves more runner minutes and leaves some commits on the branch with no completed run.

A workflow whose runs must queue instead of cancel sets `cancel-in-progress: false` and says why. `.github/workflows/trigger-index-rebuild.yml:21-23` does, because a newer pending run replaces an older pending one and the run for the newest push is never dropped.

Today 39 of 39 workflows carry a `concurrency:` block. Thirty-six use the pull-request-only value above. Three use `false`: the rebuild workflow, `bots-ui-release.yml`, which only a maintainer starts, and `dependabot-auto-merge.yml`, because a cancelled run could stop before it turns auto-merge on.

Enforcement: honour-system.

---

## 5. THE COMPOSITE SETUP ACTION

Every workflow that needs the repository's dependency trees calls one composite action instead of repeating the install and build steps. The profile's `setupAction` names it, and the job template adds the step only when the profile does. Everything below in this section is the Skilled example.

```yaml
- name: Provision the dependency trees
  uses: ./.github/actions/setup
```

The action is `.github/actions/setup/action.yml`. The rules it follows:

- **The key covers every lockfile plus the Node major.** The cache key is built from the runner OS, the Node major read from the runner, the bun version and a hash of every lockfile and package manifest the trees install from. A change to any of them is a different key.
- **No `restore-keys`.** A partial match would restore a tree built from another lockfile and pass a stale install. A miss means a cold provision.
- **The provisioning walk runs on a hit.** The repository's own `provision_worktree` still runs after a restore and checks that each tree's first dependency directory exists and that each listed build output exists with a stamp matching the tracked sources its list line names, so a hit shortens the install and is never a version check.
- **The cache is saved only on a miss**, and an input named `cache` set to `false` forces a cold provision so the install path stays exercised.
- **Bun comes from a SHA-pinned setup action**, never from an `npm install` of bun in the workflow.
- **The scan reads it.** `.github/scripts/check-gate-inputs.sh:507-512` (the `if [[ -d "$ROOT/.github/actions" ]]` block) scans `.github/actions/**` with the workflow parser, so a path in an action is held to the twin rule.

Today six jobs in four workflows call the action: `pi-entry-checks.yml` at `:63`, `opencode-v2-battery.yml` at `:103`, `opencode-plugin-tests.yml` at `:115` and `:208` and `routing-registry-drift.yml` at `:145` and `:266`. A new provisioning workflow calls the action and does not copy its steps.

---

## 6. THE SWITCH IF SHAPE

A job can be switched off from repository variables with one condition between `name:` and `runs-on:`. With no variable set, everything runs. A switch is any repository variable the condition compares against `off`, so `/doctor:ci report` reads any repository's names. The profile's `switch.master` and `switch.groups` name them, and the example below uses neutral names.

- A job whose status context the branch ruleset requires is never switched off, and the other protected workflows follow `references/protected-set.md`.
- A workflow in the profile's `switch.exempt` gets no switch. When `switch.required` is true, every other job carries one.

```yaml
jobs:
  example:
    name: Example job
    if: vars.ACME_CI != 'off' && vars.ACME_CI_TESTS != 'off'
    runs-on: ubuntu-latest
```

Skilled example: `if: vars.SKILLED_CI != 'off' && vars.SKILLED_CI_FRESHNESS != 'off'`.

- The condition is **job-level**, because `on:` filters see no contexts.
- Where a job already has a condition, the switch is ANDed onto it and never replaces it.
- `off` is the only disable token. `0`, `false` or a typo leaves the job on. That is fail-safe and must be documented wherever the variables are described.
- Skilled example: `SKILLED_CI` is the master switch. The five group switches are `SKILLED_CI_TESTS`, `SKILLED_CI_REPORTS`, `SKILLED_CI_REVIEW`, `SKILLED_CI_FRESHNESS` and `SKILLED_CI_MESSAGES`.
- Skilled example: `message-contract.yml` holds the required context, and `dependabot-auto-merge.yml` is the exempt workflow.

Skilled example: the shape is the rule. Today 55 of the 57 jobs carry it, and all 55 test `SKILLED_CI`. The two `bots-ui-release.yml` jobs test the master alone. The group variables of the other 53 split as 31 on `SKILLED_CI_TESTS`, 15 on `SKILLED_CI_FRESHNESS`, 3 on `SKILLED_CI_REVIEW`, 3 on `SKILLED_CI_REPORTS` and 1 on `SKILLED_CI_MESSAGES`. Four jobs AND the switch onto an existing condition: `bots-ui-release.yml:106`, `skill-doc-frontmatter.yml:67`, `trigger-index-rebuild.yml:33` and `trigger-index-rebuild.yml:189`. The two jobs without the switch are the `metadata` and `auto-merge` jobs of `dependabot-auto-merge.yml`, so a reader who finds no switch there is reading the current tree and not a gap in this file.

Enforcement: honour-system.
