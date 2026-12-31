---
title: "sk-code: DOCTOR COMMANDS"
description: "Feature catalog for the DOCTOR COMMANDS category of the sk-code skill."
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-code setup and quality doctor"
  - "/doctor:sk-code"
  - "sk-code setup battery"
  - "doctor sk-code quality"
  - "ci workflow doctor and switches"
  - "/doctor:ci"
  - "ci switch"
  - "turn off the ci"
---

# sk-code: DOCTOR COMMANDS

## sk-code Setup And Quality Doctor

**sk-code Setup And Quality Doctor (/doctor:sk-code)**

/doctor:sk-code runs the read-only nine-leg setup battery by default, and its quality target shows, checks and once creates the repository quality config.

The command is a thin router over two workflows. `setup` is the default target and only reads. `quality` writes `repository/quality.json` in the `sk-code-quality` packet only after the workflow prints its plan and the operator approves, and never over an existing file.

### How It Works

#### Setup Battery

`/doctor:sk-code` and `/doctor:sk-code setup` both run the battery. It runs nine legs in order, provisioning, parent-skill, root-metadata, guard, sync, drift-guards, derived-freshness, probe and quality, and names the repair command for each failing leg. The quality leg checks that `python3` is on PATH, that the runner and checker are executable, that the quality tables parse, that the quality tests pass and that a quality prompt routes to `sk-code-quality`. `--prompt=<text>` replaces the default prompt the route probe sends.

#### Quality Target

`/doctor:sk-code quality` drives the config script in three modes. `status` reports the config source, its errors, the trust state, a probe of each tool a check names, the hygiene layers and a `Hygiene:` line that names the core rules the config switches off. It then shows what the gate would apply: each checklist with the seat that declared it (`default`, `repo-config`, `hub-surface` or `outside-skill`), its override rows or the reasons its section was refused, each same-level conflict and a `Hygiene rules:` line for the rules in force. The doctor asks the runner for this through `--explain` over a sample of one file per first three folders and extension, in batches of 500 files, and starts no check; it also checks each repository `checklists[]` row the sample did not reach. A refused section, an unknown rule id or a missing checklist fails the status with `CONFIG_INVALID` or `CHECKLIST_MISSING`, because every gate run that loads it stops with exit 3. A conflict is listed and does not fail it, because the gate reads `UNVERIFIED` and still runs. The sample is not the whole tree: a path selector deeper than three folders or a content marker can miss every sampled file, so a hub or outside-skill checklist the sample misses goes unlisted. `check` validates the config and reports its errors and trust state with no tool probe. `init` prints the template filled with the suggested checks and writes nothing, and in a repository with no `specs/` folder it also suggests the 15 spec-kit vocabulary rules for `commentHygiene.disableRules` without writing them, and its apply step creates the file once and refuses with `CONFIG_EXISTS` when one exists. `--dry-run` shows the init plan and stops before the write. The doctor never runs a configured command.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/doctor/sk-code.md` | Handler | The command router and its targets |
| `.skilled/commands/doctor/scripts/sk-code-setup-check.cjs` | Script | The nine-leg setup battery |
| `.skilled/commands/doctor/scripts/sk-code-quality-config.cjs` | Script | The `status`, `check` and `init` modes of the quality target |
| `.skilled/commands/doctor/assets/doctor-sk-code-setup.yaml` | Shared | The setup workflow |
| `.skilled/commands/doctor/assets/doctor-sk-code-quality.yaml` | Shared | The quality workflow and its approval step |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/tests/sk-code-setup-check.test.cjs` | Node test | The battery legs, their verdicts and repairs |
| `.skilled/commands/doctor/scripts/tests/sk-code-quality-config.test.cjs` | Node test | The quality modes and the one-time init write |

### Related

- [Repository Quality Config](feature-catalog-quality-gate.md#repository-quality-config) for the file the quality target creates.
- [CI Workflow Doctor And Switches](#ci-workflow-doctor-and-switches) for the CI doctor.

## CI Workflow Doctor And Switches

**CI Workflow Doctor And Switches (/doctor:ci)**

/doctor:ci reports every GitHub Actions workflow with its switch state, scaffolds a new workflow from the standards templates and toggles one CI switch after approval, all read against the repository's own CI profile.

The command is a thin router over three targets. `report` is the default and writes nothing. `scaffold` and `toggle` change the tree or a repository variable only after the workflow prints its plan and the operator answers yes, and any other answer changes nothing.

### How It Works

#### The CI Profile

Branch names, switch variables, protected workflows, path twins, the workflows README and the setup action differ from one repository to the next, so the three scripts read them from a profile. The lookup order is `--profile=<path>`, the file-scoped git config value `skcode.ciProfile`, `.skilled/skills/sk-code/sk-code-ci/repository/ci.json`, then a generic default that forces nothing: it requires no switch, checks no README row, assumes no branch and protects no workflow. An unknown key in a profile is an error. A `repository` field limits the file to the repository it names, and a file left at the former root-level `.sk-code/` path is refused rather than read. This repository commits its profile, so its report, templates and switches are unchanged, and another repository with its own `ACME_CI` switches reads clean without one.

#### Report

`report` lists every workflow with its switch state, triggers, path filters, purpose and drift flags, and the newest commit on main that is not a trigger-index rebuild. The repository variable values come from `gh variable list` and are reduced to a state, so a value is never printed. The report detects a switch by shape, so any variable a job compares against `off` counts, and its JSON names the profile source. `--json` prints the script's JSON alone, `--sha=<sha>` reports a named 40-hex commit and `--no-gh` makes no gh call, so every switch reads unknown.

#### Scaffold

`scaffold` creates one new file under `.github/workflows/` from the workflow standards templates. It renders the templates with the profile, so a repository with no profile gets none of this repository's names, refuses a path that exists and a protected workflow name, prints the whole file and writes it only after a yes. It never edits an existing workflow and never stages or commits. `--name=<file>` names the file and `--dry-run` stops before the write.

#### Toggle And The Switches

The switches are the repository variables a job's `if:` compares against `off`. Here they are six: the master switch `SKILLED_CI` and the group switches `SKILLED_CI_TESTS`, `SKILLED_CI_REPORTS`, `SKILLED_CI_REVIEW`, `SKILLED_CI_FRESHNESS` and `SKILLED_CI_MESSAGES`. `toggle` takes `--variable=<name>` and `--state=<on|off>`: `off` sets the variable to off and `on` deletes it. It prints the exact `gh variable` command and the current state, runs it only after a yes and reads the state back. It refuses a variable that skips a job whose status context the live branch ruleset requires, a variable in the profile's `neverOff` list and one its workflows README says must stay unset, because a skipped job reports Success and the requirement would pass with nothing run. Here that keeps `SKILLED_CI_MESSAGES` and `SKILLED_CI` unset. A change to the state a variable already has is refused as a no-op, and a change that stops a protected workflow prints the workflow with its role and asks for the variable name a second time.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/doctor/ci.md` | Handler | The command router, its targets and flags |
| `.skilled/commands/doctor/scripts/ci-report.cjs` | Script | The read-only report and the switch detection |
| `.skilled/commands/doctor/scripts/lib/ci-profile.cjs` | Script | Profile discovery, validation and the generic default |
| `.skilled/commands/doctor/scripts/ci-toggle.cjs` | Script | The toggle planner and its refusals |
| `.skilled/commands/doctor/scripts/ci-scaffold.cjs` | Script | The template renderer and the protected list |
| `.skilled/skills/sk-code/sk-code-ci/repository/ci.json` | Config | This repository's committed profile |
| `.skilled/commands/doctor/assets/doctor-ci-report.yaml` | Shared | The report workflow |
| `.skilled/commands/doctor/assets/doctor-ci-scaffold.yaml` | Shared | The scaffold workflow and its approval step |
| `.skilled/commands/doctor/assets/doctor-ci-toggle.yaml` | Shared | The toggle workflow and its refusals |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/tests/ci-report.test.cjs` | Node test | The report rows, switch states and flags |
| `.skilled/commands/doctor/scripts/tests/doctor-ci-contract.test.cjs` | Node test | The router, route and workflow contract |
| `.skilled/commands/doctor/scripts/tests/ci-profile.test.cjs`, `ci-toggle.test.cjs`, `ci-scaffold.test.cjs` | Node test | The profile loader, the toggle refusals and the render, each with a foreign repository |
| `.skilled/skills/sk-code/sk-code-ci/manual-testing-playbook/foreign-repository/foreign-repository-profile.md` | Manual playbook | A repository with `ACME_CI` switches reads clean, and the toggle refuses the required-check variable |

### Related

- [sk-code Setup And Quality Doctor](#sk-code-setup-and-quality-doctor) for the sk-code doctor.
