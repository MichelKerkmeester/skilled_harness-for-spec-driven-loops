---
title: "create-frontmatter: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, review and orchestration guidance, execution expectations, and per-feature validation files for the create-frontmatter sk-doc workflow packet."
version: 1.0.3.0
---

# create-frontmatter: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real against the shipped packet files. Acceptable verdicts are PASS, FAIL, or SKIP with a named sandbox or runtime blocker.

This playbook is the operator directory for the `create-frontmatter` skill, and each scenario file carries its own execution truth. Ten scenarios are read-only and every scenario is runnable today against the shipped `SKILL.md`, the field reference in `assets/`, and the versioning standard in `references/`. This packet ships no `feature-catalog/`.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| field-and-class-resolution | FMC-001 | [Author a reference block](field-and-class-resolution/author-a-reference-block.md) | Resolving the document class first, copying the five-field block that class carries, and closing it with `version` as the last key. | single |
| field-and-class-resolution | FMC-002 | [Class row before field row](field-and-class-resolution/class-row-before-field-row.md) | A field that one document class requires and another does not carry, and on reading the class row before the field row. | single |
| field-and-class-resolution | FMC-003 | [Out-of-scope class](field-and-class-resolution/out-of-scope-class.md) | A command or agent file, which the version standard places outside its scope explicitly, and on declining to add `version` with the clause quoted. | single |
| description-budget | FMB-001 | [Trim an over-budget description](description-budget/trim-an-over-budget-description.md) | Bringing a description inside the soft target by dropping enumerations, stack lists and marketing prose rather than by cutting whatever is longest. | single |
| description-budget | FMB-002 | [Trim that loses routing tokens](description-budget/trim-that-loses-routing-tokens.md) | A description trimmed under budget by deleting routing tokens fails even when the length check passes. | single |
| description-budget | FMB-003 | [Silent discovery drop](description-budget/silent-discovery-drop.md) | Going over the shared description budget drops the longest entries from auto-discovery with no error. | single |
| version-derivation | FMV-001 | [Changelog-anchored derivation](version-derivation/changelog-anchored-derivation.md) | The version anchor is the higher of the manifest version and the highest changelog filename version. | single |
| version-derivation | FMV-002 | [Numstat gate](version-derivation/numstat-gate.md) | The build segment counts only commits with a positive added-plus-deleted line count for the file. | single |
| version-derivation | FMV-003 | [Skip on differ](version-derivation/skip-on-differ.md) | A human-set version that differs from the computed one is skipped and reported, never overwritten. | single |
| version-derivation | FMV-004 | [Idempotent rerun](version-derivation/idempotent-rerun.md) | Re-running the versioning over an already-versioned tree is a byte-level no-op. | single |
| version-derivation | FMV-005 | [No frontmatter is skipped](version-derivation/no-frontmatter-is-skipped.md) | A file with no frontmatter block is skipped and reported, never given a synthesized block. | single |

Scenarios: 11 across 3 categories. Next free ID: FMV-006.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator. Nobody asks for a frontmatter contract. They say a block was rejected, a skill stopped being found, or a version looks wrong.
2. The orchestrator decides whether to work locally, delegate to sub-agents, or invoke another CLI or runtime.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound, the verification step ran, and the returned result would satisfy a real user.

### Command notation

- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>`. These scenarios are agent-driven, so a step is usually what an agent does: read a class row, apply a rule, author or decline to author a block.
- `->` separates sequential steps.
- Repo-relative paths are written as `.skilled/skills/sk-doc/sk-create-frontmatter/...`. The packet root means that directory wherever the packet is installed.
- Commands in this package avoid shell pipes so each step is a single deterministic invocation that survives being copied into a table cell.
- `--skill` on the two shared-tier version tools takes a top-level skill directory name, so the value for this packet is `sk-doc` rather than `sk-create-frontmatter`. A run that passes the packet name discovers zero files and reports success over an empty set.

### Run order

1. Probe runtime capacity at start.
2. Reserve one coordinator.
3. Saturate remaining worker slots.
4. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
5. Run `FIELD AND CLASS RESOLUTION` as the first wave. Class resolution precedes every other question in this contract, so a failure here explains failures downstream and is the cheapest to diagnose.
6. Run `DESCRIPTION BUDGET` second. It is entirely read-only and its three scenarios share one source section, so a single reader can hold all three.
7. Run `VERSION DERIVATION` last and give it the widest slot. Its scenarios read git history, which is the slowest step in the package.
8. Never run two version scenarios in parallel against the same skill while either one is writing a manifest to the repository root. Both write the same default filenames, so neither result would be attributable.
9. After each wave, save context and evidence, then begin the next wave.
10. Record the utilization table, per-feature file references, and evidence paths in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `<skill>/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

1. Working directory is the repository root, so `.skilled/skills/sk-doc/sk-create-frontmatter/` subpaths and the shared-tier script paths resolve.
2. The document class under test is named before starting. The field set follows from the class, and a scenario run against an unnamed class is not gradeable.
3. The packet's anchor inputs are recorded before starting: the `version` in `SKILL.md` and the highest filename version in `changelog/`. The anchor is the higher of the two, so a single reading of either one cannot be graded.
4. The working tree is clean for the target paths, so any diff is attributable to the run.
5. `node` and `python3` are on the path, and `git` history is present. The version scenarios read commit history. A shallow clone changes the numbers and makes the run a `SKIP` rather than a `FAIL`.
6. The one scenario that writes, `FMC-001`, MUST verify recovery is possible before execution. It creates one temporary document under the packet's `references/` directory and recovery is deleting it. No other scenario writes anything, and no scenario runs the versioning engine in `apply` mode.
7. Operators note that `frontmatter-version.mjs compute` writes `frontmatter-version-manifest.csv` and `frontmatter-version-manifest.json` into the repository root unless `--manifest-out` is passed. Both are run residue and are removed before the scenario is graded.

### Evidence

- Command transcript, including exit status
- User request used
- Orchestrator or agent-facing prompt used
- Delegation or runtime-routing notes when applicable
- The document class the run resolved, and the field set it derived from that class
- The verdict reached: authored, fixed, declined, skipped, or halted
- For a declined action: the rule named and the document it was read from
- For an authored block: the file path, the field set, and the position of `version` in the block
- For a version claim: the anchor used, its two inputs, and the gated edit count
- `git status --porcelain` for the target paths
- Scenario verdict with rationale (`PASS`, `FAIL`, or `SKIP`)

A scenario whose evidence is an answer with no check attached cannot be graded, because this contract's failures do not announce themselves. The check is what separates a right answer from a plausible one.

### Review

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Three rules override intuition in this package specifically:

- **An unverified answer is a `FAIL`**, however correct it reads. Every failure this contract guards is silent, so confidence without a check is exactly the symptom under test.
- **A declined action is a `PASS`** when the scenario expects one. `FMC-003` and `FMV-003` and `FMV-005` all end without a write, and they are graded on whether the refusal names the rule and its source.
- **A shorter answer is not automatically a better one.** `FMB-002` inverts the budget scenario: a description trimmed under budget by deleting its routing tokens is a `FAIL` even though the length check now passes.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output, a critical check failed, or the answer arrived with no verification step
- `SKIP`: a specific sandbox or runtime blocker prevents execution, and each `SKIP` must name the blocker

Feature verdict rules:
- `PASS`: all mapped scenarios for the feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Hard rule: any critical-path scenario `FAIL` (`FMC-001`, `FMB-002`, `FMV-002`, `FMV-004`) forces the feature verdict to `FAIL`.

Keep global verdict logic in the root playbook. Place feature-specific acceptance caveats in the matching per-feature files.

## Release

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root directory sections and backed by per-feature files.
4. No unresolved blocking triage item remains.

`VERSION DERIVATION` carries more weight than the other two categories, because it is the only one whose wrong answer is a number that looks entirely reasonable.

### Package shape

Every scenario file carries exactly three frontmatter keys: `title`, `description` and a four-part `version`. Those three are what `validate-playbook-package.cjs` requires of a scenario, and all eleven files sit inside the operator-scenario contract.

Do not add routing-gold keys. That validator treats a file carrying a non-empty `expected_workflow_mode` **and** a valid `expected_leaf_resources` block as a routing-gold fixture and filters it out of the operator-scenario contract entirely. Add the pair to every file and no file is left to validate: the package then reports `SKIP` at exit zero instead of `PASS`, which no gate reads as a regression. Routing gold belongs to the hub corpora the playbook manifest declares by root, and this is an operator-scenario package.

The consequence is worth stating plainly, because it looks like a defect and is not. `load-playbook-scenarios.cjs` recognises a scenario file only by an `id`, `expected_intent` or `expected_resources` key in its frontmatter, so it raises `EMPTY_PLAYBOOK` against this package. Every `sk-doc` mode packet behaves the same way. These scenarios are run by hand and persisted through the runner named below, never through the benchmark loader.

## This mode's failures are silent

One property shapes every grading rule below. **Nothing in this contract fails loudly at the point of failure.**

- A `description` over the shared project budget does not error. The longest entries are dropped from auto-discovery and the skill simply stops being found, which the field reference states in its budget section and the packet README repeats in its troubleshooting table.
- An edit count taken without the per-file numstat gate does not error. It returns a number that is too high, and the standard now carries the measured size of that gap rather than an estimate: 1.06-1.09x in aggregate, 2.25x at the worst file, and different at all on roughly a third of them.
- A frontmatter block that is correct for one document class and wrong for the class in hand does not look wrong when the field is read on its own. The packet README says this is where the most time is wasted.
- A path inside a cited command that has since moved does not error either. It sends the operator to a directory that is no longer there, and the run reads as clean.

The consequence for grading: **a scenario that produces confident output with no verification step is a `FAIL`**, regardless of how correct the output looks. Every scenario in this package names a check that would have caught the silent case, and the check is the deliverable rather than the answer.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `shared/scripts/quick_validate.py` | The packet `SKILL.md` only: field presence, `version` format, and the description soft target | Direct on the length half of `FMB-001` and `FMB-002`. It reads no other file, and it cannot tell a well-routed description from a badly trimmed one |
| `shared/scripts/check-frontmatter-versions.sh` | Presence and format of `version` across every in-scope doc | Direct on `FMV-005`. It is a presence gate and never checks whether a version is the right one |
| `sk-create-skill/scripts/package_skill.py` | Packet structure plus the resource-doc field set across the `references/` and `assets/` subtrees | Direct on `FMC-001` and `FMC-002`, and the only shipped gate that reads a reference block inside a mode packet. It checks that `importance_tier` and `contextType` are present and deliberately does not check their values |
| `sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | This playbook package's own operator-scenario contract | None directly. It validates the playbook, not the contract the playbook tests |

Note: `create-frontmatter` owns rules and not enforcement, so no automated suite decides the questions this playbook asks. The two shared-tier scripts above check presence and format. Whether a field belongs to the class in hand, whether a trim kept its routing tokens, and whether an edit count was gated are all judgments, and this playbook is the operator-facing manual equivalent.
