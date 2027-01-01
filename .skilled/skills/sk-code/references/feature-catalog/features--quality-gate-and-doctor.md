---
title: "sk-code: QUALITY GATE AND DOCTOR"
description: "Feature catalog for QUALITY GATE and DOCTOR COMMANDS."
version: 1.0.8.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "codebase-agnostic quality gate"
  - "quality gate runner"
  - "quality-gate.cjs"
  - "run the quality gate"
  - "repository quality config"
  - "repository/quality.json"
  - "configured quality checks"
  - "skilled.trustRepoChecks"
  - "rule overrides and hygiene policy"
  - "rule overrides section"
  - "commentHygiene disableRules"
  - "drop or replace a quality rule"
  - "sk-code setup and quality doctor"
  - "/doctor:sk-code"
  - "sk-code setup battery"
  - "doctor sk-code quality"
  - "ci workflow doctor and switches"
  - "/doctor:ci"
  - "ci switch"
  - "turn off the ci"
---

# sk-code: QUALITY GATE AND DOCTOR

## Codebase-Agnostic Quality Gate

**Codebase-Agnostic Quality Gate (quality-gate.cjs)**

One runner prints one machine verdict for a change in any repository, from built-in sensors, a comment-hygiene call, a parse floor and the checks the repository names.

`node .skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs` reads a change, runs what it can prove and reports what it could not check. It writes no file. No verdict ever reads pass: exit 0 says only that no blocker was found and every required check produced evidence, and the acting agent still owns every judgment item.

### How It Works

#### Scope

The runner checks one scope per run. `--worktree`, the default, reads the uncommitted change against `HEAD`. `--base REF` reads everything since the merge base of `REF` and `HEAD`. `--files PATH...` reads exactly the named files and is the only scope that works outside git. `--explain PATH [PATH...]` says why each checklist and check applies to each named file and runs nothing. For every file it also names the surfaces, the folder each surface loads from, the seat that declared each checklist and that checklist's parsed `## Rule overrides` rows. `--lines changed|file` reports findings on changed lines only or on the whole file.

#### What Runs

Built-in sensors, one comment-hygiene call and a parse floor run on every scope. The runner probes which hooks and workflows enforce hygiene and resolves the checklists that the hub and the repository declare. The universal floor applies to every file, and this repository's house style loads only for files its SKILLED surface covers. The run also reads the `## Rule overrides` section of every checklist it loads: a refused section or a row whose rule id no declaring document carries ends the run `ERROR` with `CONFIG_INVALID`, each accepted row is recorded in `rule_overrides` and in the envelope's `p0_p1_p2_decisions`, and two checklists that disagree at one precedence level keep the default and join `summary.unverified`. The only commands a repository can make it start are the ones its committed config names, each run as an argv array under a deadline and inside the workspace guard. A command a manifest only implies is reported under `suggested_checks` and never started. `--no-run` lists the spawned and configured checks as `LISTED` and starts none, and `--only` and `--skip` narrow the check ids.

#### Comment Hygiene And Swift

The comment-hygiene call reads `.skilled/skills/sk-code/sk-code-quality/assets/comment-syntax.json`, which maps a file's extension or shebang to a comment family. The table now includes the `swift` family for `.swift` files. It carries `//` line comments, nested `/* */` block comments, triple-quoted multi-line strings, hash-delimited raw strings such as `#"text"#` and `##"text"##`, and interpolation inside both ordinary and raw strings.

The scanner in `scanner.py` carries open constructs across lines while `constructs.py` finds where each construct opens and ends within a line. A string or comment is skipped so a label inside it never reaches the rule patterns. Nested block comments keep depth past an inner `*/`, and a raw string closes only at its own quote and hash count. An interpolation body (`\(` in a normal or multi-line string and `\` followed by the delimiter's hashes and `(` in a raw string) is skipped with balanced parentheses and nested strings before the scanner compares closers, so a nested raw string or triple-quoted string inside an interpolation never ends the outer string early. Recursion depth is bounded so pathological nesting cannot exhaust the Python stack. After a raw string, a multi-line string or a raw multi-line string closes, scanning returns to code and a real comment on the same or next line is still checked.

#### Verdict And Exit Codes

`--format json|text|envelope` picks the output form, and JSON is the default. The exit code carries the verdict: 0 `NO_BLOCKER_FOUND`, 1 `BLOCKED` for a blocking P0 finding or a failed required P0 configured check, 2 `NOTHING_CHECKED` when no check applied to any file, 3 `ERROR` for a usage or config error or a check that changed the workspace, and 4 `UNVERIFIED` when nothing blocks but a required check produced no evidence or two checklists disagree on a rule. The run verdict has three readers: the verify workflow, the `Quality Gate` field of the @code return and `sk-code-review`, which reads it as input evidence only.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs` | Script | The runner: scope resolution, sensors, checks and the verdict |
| `.skilled/skills/sk-code/sk-code-quality/scripts/lib/run-check.cjs` | Shared | Argv spawns, process-group kills and the workspace guard |
| `.skilled/skills/sk-code/sk-code-quality/scripts/lib/parallel-node-check.cjs` | Shared | The bounded `node --check` pool behind the parse floor |
| `.skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh` | Script | The comment-hygiene checker the runner calls once |
| `.skilled/skills/sk-code/sk-code-quality/assets/comment-syntax.json` | Shared | The comment-family table: tokens, flags and the extension and shebang map including Swift |
| `.skilled/skills/sk-code/sk-code-quality/scripts/lib/comment_hygiene/constructs.py` | Shared | String, raw-string, multi-line and interpolation skippers with nested-string and depth guards |
| `.skilled/skills/sk-code/sk-code-quality/scripts/lib/comment_hygiene/families.py` | Shared | The comment-family table loader that validates the Swift nested-comment, raw-string and interpolation flags |
| `.skilled/skills/sk-code/sk-code-quality/scripts/lib/comment_hygiene/scanner.py` | Shared | The line scanner and its multi-line state, including Swift interpolation frames |
| `.skilled/skills/sk-code/sk-code-quality/references/runner-contract.md` | Shared | The CLI, exit codes, states, verdict schema and envelope grammar |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-runner-units.test.cjs` | Node test | Flags, the envelope, the scope listing and exit precedence |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-surfaces.test.cjs` | Node test | Scope resolution: the surfaces, the shebang dispatch and the no-git fallback |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-explain-and-overrides.test.cjs` | Node test | The multi-file explain output |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/parallel-node-check.test.cjs` | Node test | The parse-floor pool |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/check-comment-hygiene.test.sh` | Automated test | The comment-hygiene checker, including the Swift comment, string and interpolation fixtures |
| `.skilled/skills/sk-code/sk-code-quality/manual-testing-playbook/quality-gate/swift-comment-hygiene.md` | Manual playbook | CQ-024, the Swift comment-hygiene scenario |

### Related

- [Repository Quality Config](#repository-quality-config) for the commands a repository can name.
- [sk-code Setup And Quality Doctor](#sk-code-setup-and-quality-doctor) for the doctor that probes the gate.

## Repository Quality Config

**Repository Quality Config (repository/quality.json)**

A committed `repository/quality.json` in the `sk-code-quality` packet names the commands a repository runs as quality checks, and a configured check starts only from a config the repository or an operator vouched for.

A committed `repository/quality.json` in the `sk-code-quality` packet names the commands a repository runs as quality checks, and a configured check starts only from a config the repository or an operator vouched for.

The quality runner reads the file on every run, and `/doctor:sk-code quality` shows, checks and creates it. Both read it through one module, so they never disagree about what the file says. The file tightens the author gate only, except that `commentHygiene.disableRules` also relaxes the core hygiene set, for the runner, the pre-commit hook and the CI job alike.

### How It Works

#### Discovery

The runner picks exactly one source, the most explicit first: `--config PATH` relative to the working directory, then the git config value `skcode.qualityConfig` from a config file, then `repository/quality.json` in the `sk-code-quality` packet, then none. A `git -c` or `GIT_CONFIG_*` value is ignored, because one invocation must not swap the commands a repository committed. A named path that does not exist exits 3 with `CONFIG_PATH_MISSING` and never falls back to the next source. With no config the runner uses the shipped base layer alone. A `repository` field limits the file to the repository it names, so a copy shipped with the skills into another repository is ignored, and a file left at the former root-level `.sk-code/` path is refused rather than read.

#### Schema And Merge

`schemaVersion` must be `1`, and an unknown key at any level is a config error. The file can carry `checks`, `checklists`, `generated`, `exclude`, `commentHygiene` and `sensors`. `commentHygiene.disableRules` lists core hygiene rules to switch off, and an unknown id or one the shared contract fixes is `CONFIG_INVALID`. The shipped base layer loads first and names no command, so `checks` come only from the repository layer. Lists append, and an exact sensor whose findings block cannot be switched off.

#### Trust Boundary

A configured check runs only from a trusted config: the operator named the file with `--config`, the value is stored in the repository's own `.git/config`, `git config --local skilled.trustRepoChecks` reads `true`, or the repository shares its git common dir with the checkout that holds the runner. Otherwise the check reads `SKIPPED_UNTRUSTED`, starts nothing and carries the repair line `git config --local skilled.trustRepoChecks true`. Every command runs as an argv array with no shell, under its own deadline, as the leader of a process group the runner kills. The workspace guard brackets each run, and a changed snapshot ends the run with `CHECK_MUTATED_WORKSPACE` and reverts nothing.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config.cjs` | Shared | Discovery, validation and the merge over the base layer |
| `.skilled/skills/sk-code/sk-code-quality/assets/quality-defaults.json` | Shared | The shipped base layer |
| `.skilled/skills/sk-code/sk-code-quality/assets/quality-config.template.json` | Shared | The template the doctor fills on init |
| `.skilled/skills/sk-code/sk-code-quality/references/quality-config.md` | Shared | The schema, discovery order, error codes and trust boundary |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-config-discovery.test.cjs` | Node test | One discovery case per source, the legacy-path refusal and the repository field |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-config-validation.test.cjs` | Node test | Every config error the schema reports, and the merge rule over the base layer |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/configured-checks-outcomes.test.cjs` | Node test | The outcomes a configured run reaches: absent tool, failing check and a mutated workspace |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/configured-checks-trust.test.cjs` | Node test | The trust states a committed check resolves to |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/configured-checks-execution.test.cjs` | Node test | Argv execution, the workspace guard and the timeout kill |

### Related

- [Codebase-Agnostic Quality Gate](#codebase-agnostic-quality-gate) for the runner that reads the file.
- [sk-code Setup And Quality Doctor](#sk-code-setup-and-quality-doctor) for the doctor that creates it.

## Rule Overrides And Hygiene Policy

**Rule Overrides And Hygiene Policy (`## Rule overrides`, `commentHygiene.disableRules`)**

A repository drops or replaces any quality or review rule outside a fixed hard floor, in a Rule overrides section of a checklist it already declares and in commentHygiene.disableRules.

A repository drops or replaces any quality or review rule outside a fixed hard floor, in a `## Rule overrides` section of a checklist it already declares and in `commentHygiene.disableRules`.

Each repository keeps its own house style. One wants almost no inline comments, and another wants a comment on every function. The quality and review modes ship defaults, and this feature is how a repository says "not here" or "this instead" without editing the modes. Both modes read the same section in the same files, so a rule dropped for quality does not return as a review finding.

### How It Works

#### The Section

An override lives in an optional section of a checklist that a declaration already names: a hub surface's `quality.checklists`, an outside skill's `quality` block, or `checklists[]` in `repository/quality.json`, the quality config the `sk-code-quality` packet holds. The heading reads `## Rule overrides`, or `## 7. RULE OVERRIDES` in a checklist that numbers its headings. The table has three columns: a rule id, an action and an optional reason. The action is `none`, which drops the rule, or `replace: <text>`, which puts the text in its place at the same severity.

A rule id is `<class>.<name>`. The classes are the runner's own (`hygiene`, `conflict`, `secret`, `syntax`, `debug`, `dist`), the universal floor's `floor.*` rules and the review lens's `review.*` rules. When more than one source speaks to the same rule, the higher level wins: the hard floor, then the repository checklist, then a specific surface, then the SKILLED fallback, then the default.

#### The Hard Floor

The floor holds the rules whose breach causes an incident in any codebase: parse failures, merge-conflict markers, credential signatures, hardcoded secrets, input validation, silent failures, initialization safety, resource cleanup, accessibility for UI code and the review severity ids, reach rule and security and correctness minimums. A row that names one is refused. The ids live once in `rule-overrides.json`, and a test fails when the contract text and the JSON differ. The shared linter exits 1 on a refused row, and the explain output marks the whole checklist `refused`, so none of its rows apply.

#### The Hygiene Key

`commentHygiene.disableRules` in the `sk-code-quality` packet's `repository/quality.json` switches off named core comment-hygiene rules, written bare (`task`) or with their class (`hygiene.task`). The runner, the pre-commit hook and the CI job all read it, so a rule switched off for one is off for all three, and the verdict lists what is off in `config.hygiene.disabled`. An unknown id, or an id the shared contract fixes such as `secret.private-key`, is `CONFIG_INVALID` with exit 3 before any check runs. The hygiene row of a checklist changes what the agent and the review mode apply, while the runner's own check changes only through this key, so a repository that wants a rule off everywhere sets both.

#### Reading Overrides

`quality-gate.cjs --explain` takes several files at once. For each file it prints the surfaces, the folder each surface loads from, every checklist with the seat that declared it, each checklist's parsed rows and the rule conflicts for that file. The review mode reads this output instead of detecting surfaces itself.

#### Applying And Recording

A quality run reads the section of every checklist it loads through the same linter. A refused section ends the run `ERROR` with `CONFIG_INVALID` and exit 3, and the error names the checklist and every reason. So does a row whose rule id no declaring document carries: the shared registry reads the ids from the runner contract, the universal standards and the review mode's rule table, so a row added to one of them is known at once. Each accepted row lands in `rule_overrides` with the files it applies to after precedence, and in the envelope's `p0_p1_p2_decisions` as `override <rule id> <none|replace> from <checklist>`, ahead of `PENDING_AGENT_JUDGMENT`. Two checklists at one precedence level that disagree on a rule for a file are listed in `rule_conflicts` and as `override-conflict <rule id> <checklist> <checklist>`. Neither row applies, the rule keeps its default and joins `summary.unverified`, so the gate reads `UNVERIFIED` with exit 4. The runner's own comment-hygiene check still changes only through `commentHygiene.disableRules`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-code/shared/references/universal/rule-overrides.md` | Shared | The contract: section format, ids, hard floor, precedence and how an override is recorded |
| `.skilled/skills/sk-code/shared/references/universal/rule-overrides.json` | Shared | The hard floor as data, read by the linter and the config check |
| `.skilled/skills/sk-code/shared/scripts/check-rule-overrides.cjs` | Script | The linter, the only path through which a mode reads a section |
| `.skilled/skills/sk-code/shared/scripts/lib/rule-registry.cjs` | Script | The rule ids a row may name, read from the documents that declare them |
| `.skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config.cjs` | Shared | Validation of `disableRules` and the flags handed to the checker |
| `.skilled/skills/sk-code/sk-code-quality/scripts/hygiene-config-flags.cjs` | Script | The `--disable-rule` flags the pre-commit hook and the CI job read |
| `.skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs` | Script | The runner and its multi-file explain output |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/shared/scripts/tests/check-rule-overrides.test.cjs` | Node test | The linter and the floor agreement with the JSON |
| `.skilled/skills/sk-code/shared/scripts/tests/rule-registry.test.cjs` | Node test | The registry's derivation and its refusal to shrink unnoticed |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-config-hygiene.test.cjs` | Node test | The `disableRules` cases and the hygiene values a config may not carry |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-explain-and-overrides.test.cjs` | Node test | The explain output and the run's refusal, recording and conflict cases |
| `.skilled/skills/sk-code/sk-code-quality/manual-testing-playbook/quality-gate/disabled-hygiene-rules.md` | Manual playbook | CQ-012, a repository that switches a hygiene rule off |
| `.skilled/skills/sk-code/sk-code-quality/manual-testing-playbook/quality-gate/floor-override-refused.md` | Manual playbook | CQ-013, a floor row and a fixed hygiene id refused |

### Related

- [Repository Quality Config](#repository-quality-config) for the file that carries `disableRules`.
- [Review Floor, Default Lens And Rule Overrides](features--review-calibration.md#review-floor-default-lens-and-rule-overrides) for how the review mode applies the same rows.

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

- [Repository Quality Config](#repository-quality-config) for the file the quality target creates.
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
