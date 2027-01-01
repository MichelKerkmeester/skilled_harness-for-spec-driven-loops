---
title: "sk-code-quality: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, review protocol, execution expectations and per-feature validation files for the sk-code-quality skill."
version: 1.1.19.0
---

# sk-code-quality: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real against the live runner and its fixtures, not mocked and not stubbed. Each scenario reads tracked files, builds its fixtures in a temporary folder outside the working tree and removes that folder in its last step, and no scenario writes inside the repository. The only acceptable verdicts are PASS, FAIL, or SKIP with a named sandbox or runtime blocker.

This playbook is the operator directory for the `sk-code-quality` skill, and each scenario file carries its own execution truth. The root playbook explains how a scenario is run, how evidence is captured, how results are graded and where each per-feature validation file lives, and it acts as the review protocol. Per-feature execution detail lives in the category folders at the playbook root (`quality-gate/`), in the Feature Catalog split-document pattern.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| quality-gate | CQ-001 | [Quality gate routes to the sk-code-quality checklist](quality-gate/quality-checklist.md) | A comment-hygiene and P0/P1/P2 quality-gate prompt classifies as `QUALITY` and resolves the checklist set its `DEFAULT_RESOURCE` names. | single |
| quality-gate | CQ-002 | [Foreign polyglot change blocks on all seven seeded labels](quality-gate/foreign-polyglot-change.md) | A foreign polyglot change built from fixture F01 gets a real gate verdict in a repository with no surface packet. | single |
| quality-gate | CQ-003 | [A change with no checkable file reports nothing checked](quality-gate/unknown-language-change.md) | A change written in a language no surface declares is reported as uncovered and never as clean. | single |
| quality-gate | CQ-004 | [A CI workflow change lists the CI checklist](quality-gate/ci-target-change.md) | A change under `.github/workflows/` resolves the CI workflow checklist from the target path and reports the findings that checklist names. | single |
| quality-gate | CQ-005 | [Private surface resolves through its quality declaration](quality-gate/private-surface-change.md) | A private skill's declared surface resolves its checklists through the declaration, with the name supplied only at run time. | single |
| quality-gate | CQ-006 | [Absent required tool reports unverified](quality-gate/absent-required-tool.md) | A configured required check whose tool is missing reports `UNVERIFIED` with a repair line and exits 4. | single |
| quality-gate | CQ-007 | [Envelope round trip keeps both verdicts intact](quality-gate/envelope-round-trip.md) | The blocking envelope from CQ-002 and the `UNVERIFIED` envelope from CQ-006 keep their fields when the verify reader parses them. | single |
| quality-gate | CQ-008 | [Restraint prompt routes to the quality gate and the Design Restraint Ladder](quality-gate/restraint-prompt.md) | The restraint prompt `apply yagni to this change` routes to `sk-code-quality`, reports `CODE_QUALITY` and reaches the Design Restraint Ladder. | single |
| quality-gate | CQ-009 | [Untrusted config reads skipped untrusted until the operator grants trust](quality-gate/untrusted-config.md) | A check from an untrusted config reads `SKIPPED_UNTRUSTED` with its repair line, and the local trust key lets the same check run. | single |
| quality-gate | CQ-010 | [A checklist row fault stays scoped to the files its declaration reaches](quality-gate/scoped-checklist-faults.md) | A malformed `quality.checklists` row gates a reached change, only warns for an unreached one, and leaves the valid row listed. | single |
| quality-gate | CQ-011 | [A multi-file change gets one syntax finding per bad file from the parallel pool](quality-gate/parallel-syntax-pool.md) | The `syntax-node` pool reports one finding per bad file on a twenty-file change inside its deadline and refuses non-JSON input. | single |
| quality-gate | CQ-012 | [A repository that switches a hygiene rule off is not blocked by it](quality-gate/disabled-hygiene-rules.md) | A repository that disables a hygiene rule via `commentHygiene.disableRules` reads `NO_BLOCKER_FOUND` and lists the rule as disabled. | single |
| quality-gate | CQ-013 | [A hard-floor rule cannot be overridden or disabled](quality-gate/floor-override-refused.md) | A `## Rule overrides` row naming a hard-floor rule is refused with exit 1, and a fixed hygiene id stops the gate with `CONFIG_INVALID` and exit 3. | single |
| quality-gate | CQ-014 | [A declared generated path is read by the dist adapter](quality-gate/dist-staleness-adapter.md) | A declared generated path reaches the dist adapter: stale yields a P1 finding, attested reads clean, unmappable reads `ERROR`. | single |
| quality-gate | CQ-015 | [The ceiling report tags the markers whose trigger cannot fire](quality-gate/ceiling-marker-report.md) | The ceiling-marker report prints one line per marker with its tag, closes with the counts line and exits 0 either way. | single |
| quality-gate | CQ-016 | [The legacy write-time hook warns on a labelled comment and says nothing else](quality-gate/legacy-write-time-hook.md) | The legacy write-time adapter warns on a `Write` payload naming a labelled comment, prints nothing for an unhandled tool, and exits 0 either way. | single |
| quality-gate | CQ-017 | [An unblocked hygiene layer leaves a touched-file label as debt](quality-gate/hygiene-layers-and-debt.md) | A pre-commit hook naming the checker makes a touched-file hygiene finding block; the same change with no hook counts it as debt. | single |
| quality-gate | CQ-018 | [Every runner flag changes the run the way the CLI table says](quality-gate/cli-flag-surface.md) | Each documented runner flag changes the field the CLI table names, from `--base` scope to a multi-path `--explain`. | single |
| quality-gate | CQ-019 | [A request the runner cannot honour exits 3 and names the reason](quality-gate/refused-requests.md) | Each refusal code names its own unanswerable request with exit 3, and no refused run reports a gate value about the change. | single |
| quality-gate | CQ-020 | [A check that produced no evidence never reads as clean](quality-gate/no-evidence-states.md) | The five ways a run can end without answering each read their documented state, and none of them reads as clean. | single |
| quality-gate | CQ-021 | [Two checklists at one level that disagree leave the rule unverified](quality-gate/rule-override-conflict.md) | Two checklists declaring one rule differently for one file are reported in `rule_conflicts`, leave the rule unverified and apply neither row. | single |
| quality-gate | CQ-022 | [A manifest implies a check the runner suggests and never runs](quality-gate/manifest-suggestions.md) | A `package.json` script and a workflow file each produce one suggestion with its enabling entry, and nothing suggested was started. | single |
| quality-gate | CQ-023 | [The quality doctor shows the seats, the override rows and the disabled rules](quality-gate/quality-doctor.md) | The doctor's `status` names each checklist with its seat and override rows and the disabled rules; `init --apply` refuses an existing config. | single |
| quality-gate | CQ-024 | [Swift comment hygiene flags forbidden comments and skips strings](quality-gate/swift-comment-hygiene.md) | `scripts/check-comment-hygiene.sh` flags a forbidden id in a seeded `.swift` comment with exit 1 while clean Swift fixtures exit 0. | single |

Scenarios: 24 across 1 categories. Next free ID: CQ-025.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic quality-gate request reaches the sk-code hub.
2. The hub routes it to `sk-code-quality`, which runs the gate over the change or resolves the checklists the target path needs.
3. The operator captures the exact prompt and the command transcript, including every exit status.
4. The scenario passes only when the pass criteria of that scenario hold and its evidence is complete. A resolved path set and a matching intent are what CQ-001 grades, not a package-wide rule.

### Command notation

- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>`.
- `->` separates sequential steps.
- Paths in a scenario are relative to the repository root unless the scenario names the skill root.
- A path a scenario creates inside a temporary fixture is written `<fixture>/<path>`, and a scratch folder the operator creates is written `<scratch>/<path>`, because neither exists until the run builds it.

### Run order

This section records wave planning for the manual testing package. It is not a runtime support matrix by itself.

1. The package is small enough for one operator in one wave.
2. Pre-assign each scenario ID and its per-feature file before execution.
3. Save the evidence for each scenario before recording its verdict.
4. Record the evidence paths in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `sk-code-quality/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

1. Working directory is the repository root.
2. `.skilled/skills/sk-code/sk-code-quality/SKILL.md` resolves on disk.
3. Every file under `.skilled/skills/sk-code/sk-code-quality/references/` resolves on disk.
4. The operator has `node` at the version the runner supports, `git`, `python3` with the interpreter the runner's checkers use, `rg`, `mktemp`, `sed`, `test` and `bash`. No scenario needs network access.
5. No scenario writes inside the repository. Each one reads tracked files, builds its fixtures in a temporary folder outside the working tree, and removes that folder in its last step. The one config edit a scenario makes names the scratch path absolutely, so no step can reach the committed repository config.

### Evidence

- Command transcript, including exit status where a command is executed
- User request used
- Exact prompt used
- The resolved frontmatter block and the `INTENT_SIGNALS["QUALITY"]` excerpt
- Output snippets for each resource check
- Scenario verdict with rationale: PASS, FAIL, or SKIP

### Review

Inputs required:

1. `manual-testing-playbook.md`
2. Referenced per-feature files under `manual-testing-playbook/<category>/`
3. Scenario execution evidence
4. Feature-to-scenario coverage map
5. Triage notes for all non-pass outcomes

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Scenario verdict:
- `PASS`: every pass criterion that scenario states holds, and the evidence it asks for is complete
- `FAIL`: any of that scenario's pass criteria does not hold, or its evidence is missing or contradictory
- `SKIP`: a named sandbox or runtime blocker prevents the scenario from running, such as a missing `python3` for the checks that need it

CQ-001 grades a resolved path set and a matching intent because that is its pass criterion. The other scenarios grade the gate value, the exit code, the check state and the findings they read, and the root applies no second rule over them.

Feature verdict rules:

- `PASS`: all mapped scenarios for the feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Keep global verdict logic in the root playbook. Put feature-specific acceptance caveats in the matching per-feature files. Each per-feature file carries the realistic user request that should trigger the behavior, the prompt that drives the test, the expected execution process, the desired user-visible outcome and the `SKILL.md` anchors that justify the pass and fail rules.

## Release

Hard rule:
- CQ-001 is critical-path. A `FAIL` there forces the feature verdict to `FAIL`.

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files (`COVERED_FEATURES == TOTAL_FEATURES`).
4. No unresolved blocking triage item remains.

Coverage note: `sk-code-quality` routes primarily by target path, through the checklist map in `SKILL.md` section 3, and its discoverability from the parent hub is the hub `quality` signal. The corpus covers the runner's five gate values, its ten check states and its error codes, its CLI, config discovery and trust boundary, the outside-skill checklist rows, the rule-override and hygiene paths, the dist adapter, the ceiling report, the legacy write-time adapter, the manifest suggestion lane and the quality doctor. Two scenarios check routing rather than the runner: the prompt-intent `QUALITY` projection and the restraint prompt. The corpus does not cover the layer probe's `untrusted`, `broken` and `unknown` states, the `quality-config-*.test.cjs` parts of the suite, or the path-keyed checklist families for the SKILLED, agent, command, spec-folder and language rows.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `scripts/tests/quality-gate-hygiene.test.cjs` | The named hygiene fixtures, the secret redaction and the checker's config faults | CQ-002 |
| `scripts/tests/quality-gate-surfaces.test.cjs` | Scope resolution, the target-path fixtures, the shebang dispatch and the no-git fallback | CQ-003, CQ-004 |
| `scripts/tests/quality-gate-outside-skills.test.cjs` | The outside-skill row faults, both refusals and the scoped-fault warning | CQ-005, CQ-010 |
| `scripts/tests/quality-gate-layers-and-generated.test.cjs` | The layer probe's hook spellings and a repository's generated rows | CQ-017 |
| `scripts/tests/quality-gate-dist.test.cjs` | The dist adapter and the four states it reads | CQ-014 |
| `scripts/tests/quality-gate-explain-and-overrides.test.cjs` | The multi-file explain output and the override pass with its refusal, recording and conflict cases | CQ-012, CQ-013, CQ-021 |
| `scripts/tests/quality-gate-runner-units.test.cjs` | The flags, the envelope, the scope listing, exit precedence and the guard boundary | CQ-018 |
| `scripts/tests/configured-checks-outcomes.test.cjs` | A configured run's outcomes: an absent tool, a failing check, a mutated workspace and the suggestion lane | CQ-006, CQ-020 |
| `scripts/tests/configured-checks-trust.test.cjs` | The trust boundary: the states a committed check resolves to and the one-time grant | CQ-009 |
| `scripts/tests/configured-checks-execution.test.cjs` | Argv execution, the workspace guard, the timeout kill and the package-folded cwd | CQ-020 |
| `scripts/tests/parallel-node-check.test.cjs` | The bounded pool helper, its input-order records and its usage error | CQ-011 |
| `scripts/tests/ceiling-report.test.sh` | The report's comment families, tags, counts and argument errors | CQ-015 |
| `scripts/hooks/claude-posttooluse.test.sh` | A parse check of the live Node write-time adapter, plus a broken copy that must fail it | CQ-016 |
| `scripts/tests/quality-config-discovery.test.cjs` | Config discovery, one case per source, and the legacy-path refusal | no scenario replays this module |
| `scripts/tests/quality-config-validation.test.cjs` | The schema's error list and the merge rule | no scenario replays this module |
| `scripts/tests/quality-config-hygiene.test.cjs` | The hygiene values a config may not carry, and the `disableRules` cases | CQ-012, CQ-013 |
| `scripts/tests/quality-config-help.test.cjs` | `--help` and `-h` printing the usage | none |
| `scripts/tests/check-comment-hygiene.test.sh` | The checker's rules, skips and exit codes, including the Swift comment family | [CQ-024](quality-gate/swift-comment-hygiene.md) replays the Swift fixtures, and the runner calls the checker in CQ-002 and CQ-017 |
| `../../shared/scripts/tests/check-rule-overrides.test.cjs` | The override linter, including the hard-floor refusals | no scenario replays this module; the linter itself runs in CQ-013 |
| `scripts/tests/fixtures.cjs` | The builder and the snapshot check every fixture scenario runs through | CQ-002, CQ-004, CQ-005, CQ-006, CQ-007, CQ-009, CQ-010, CQ-011, CQ-014, CQ-017, CQ-018, CQ-019, CQ-020, CQ-021, CQ-022 |

Target-path checklist routing is covered for the CI workflow path by CQ-004, and for outside-skill path markers by CQ-005 and CQ-010. The path families no scenario reaches are the SKILLED, agent, command, spec-folder and language rows; CQ-001 checks the prompt-intent route only.

## Feature catalog cross-reference index

Every row names the feature-catalog entry that carries the same capability, or `none` where the catalog has no entry for it. A row that reads `none` names the nearest entry in its own per-feature file, so the exception is explicit rather than implied.

| Feature ID | Feature Name | Category | Feature File | Catalog |
|---|---|---|---|---|
| CQ-001 | Quality gate routes to the sk-code-quality checklist | QUALITY GATE | [CQ-001](quality-gate/quality-checklist.md) | none |
| CQ-002 | Foreign polyglot change gets a real verdict | QUALITY GATE | [CQ-002](quality-gate/foreign-polyglot-change.md) | codebase-agnostic-quality-gate |
| CQ-003 | Unknown language change is never read as clean | QUALITY GATE | [CQ-003](quality-gate/unknown-language-change.md) | codebase-agnostic-quality-gate |
| CQ-004 | CI workflow change resolves the CI checklist by path | QUALITY GATE | [CQ-004](quality-gate/ci-target-change.md) | codebase-agnostic-quality-gate |
| CQ-005 | Private surface resolves through its quality declaration | QUALITY GATE | [CQ-005](quality-gate/private-surface-change.md) | codebase-agnostic-quality-gate |
| CQ-006 | Absent required tool reports UNVERIFIED | QUALITY GATE | [CQ-006](quality-gate/absent-required-tool.md) | repository-quality-config |
| CQ-007 | Envelope round trip keeps both verdicts intact | QUALITY GATE | [CQ-007](quality-gate/envelope-round-trip.md) | none |
| CQ-008 | Restraint prompt routes to the quality gate and the Design Restraint Ladder | QUALITY GATE | [CQ-008](quality-gate/restraint-prompt.md) | none |
| CQ-009 | Untrusted config reads SKIPPED_UNTRUSTED until the operator grants trust | QUALITY GATE | [CQ-009](quality-gate/untrusted-config.md) | repository-quality-config |
| CQ-010 | A checklist row fault stays scoped to the files its declaration reaches | QUALITY GATE | [CQ-010](quality-gate/scoped-checklist-faults.md) | rule-overrides-and-hygiene-policy |
| CQ-011 | A multi-file change gets one syntax finding per bad file from the parallel pool | QUALITY GATE | [CQ-011](quality-gate/parallel-syntax-pool.md) | none |
| CQ-012 | A repository that switches a hygiene rule off is not blocked by it | QUALITY GATE | [CQ-012](quality-gate/disabled-hygiene-rules.md) | rule-overrides-and-hygiene-policy |
| CQ-013 | A hard-floor rule cannot be overridden or disabled | QUALITY GATE | [CQ-013](quality-gate/floor-override-refused.md) | rule-overrides-and-hygiene-policy |
| CQ-014 | A declared generated path is read by the dist adapter | QUALITY GATE | [CQ-014](quality-gate/dist-staleness-adapter.md) | none |
| CQ-015 | The ceiling report tags the markers whose trigger cannot fire | QUALITY GATE | [CQ-015](quality-gate/ceiling-marker-report.md) | none |
| CQ-016 | The legacy write-time hook warns on a labelled comment | QUALITY GATE | [CQ-016](quality-gate/legacy-write-time-hook.md) | none |
| CQ-017 | An unblocked hygiene layer leaves a touched-file label as debt | QUALITY GATE | [CQ-017](quality-gate/hygiene-layers-and-debt.md) | rule-overrides-and-hygiene-policy |
| CQ-018 | Every runner flag changes the run the way the CLI table says | QUALITY GATE | [CQ-018](quality-gate/cli-flag-surface.md) | codebase-agnostic-quality-gate |
| CQ-019 | A request the runner cannot honour exits 3 and names the reason | QUALITY GATE | [CQ-019](quality-gate/refused-requests.md) | codebase-agnostic-quality-gate |
| CQ-020 | A check that produced no evidence never reads as clean | QUALITY GATE | [CQ-020](quality-gate/no-evidence-states.md) | codebase-agnostic-quality-gate |
| CQ-021 | Two checklists at one level that disagree leave the rule unverified | QUALITY GATE | [CQ-021](quality-gate/rule-override-conflict.md) | rule-overrides-and-hygiene-policy |
| CQ-022 | A manifest implies a check the runner suggests and never runs | QUALITY GATE | [CQ-022](quality-gate/manifest-suggestions.md) | repository-quality-config |
| CQ-023 | The quality doctor shows the seats, the override rows and the disabled rules | QUALITY GATE | [CQ-023](quality-gate/quality-doctor.md) | doctor-commands/sk-code-setup-and-quality-doctor; [system-skilled-doctor playbook](../../../system-skilled-doctor/manual-testing-playbook/manual-testing-playbook.md) |
| CQ-024 | Swift comment hygiene flags forbidden comments and skips strings | QUALITY GATE | [CQ-024](quality-gate/swift-comment-hygiene.md) | codebase-agnostic-quality-gate |
