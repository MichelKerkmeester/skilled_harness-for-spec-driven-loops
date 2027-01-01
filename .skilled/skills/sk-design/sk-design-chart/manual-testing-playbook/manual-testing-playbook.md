---
title: "sk-design-chart: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, the review protocol, the orchestration guide and the per-feature validation files for the sk-design-chart workflow packet."
version: 0.23.4.0
---

# sk-design-chart: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real against the live corpus. A run reporting a pass from the corpus check alone is a `FAIL`. The check never reads the picture and never reads the words. A reader has to open the file and answer the questions no check asks.

This playbook is the operator directory for the `sk-design-chart` packet, and each scenario file carries its own execution truth. The root playbook explains how a realistic user-driven test is run, how evidence is captured, how a result is graded and where each per-feature validation file lives. This packet ships no `feature-catalog/`. Every scenario records the absence in its own source table.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| reading-the-chart | CHT-001 | [The headline agrees with its own data](reading-the-chart/headline-agrees-with-the-data.md) | Every comparative claim in a card top line is derived from the data block in the same file rather than accepted because the file renders. | single |
| reading-the-chart | CHT-002 | [The axis ladder fits the tallest mark](reading-the-chart/axis-ladder-fits-the-tallest-mark.md) | The top gridline sits close above the largest value, so the tallest mark fills the plot instead of half of it. | single |
| reading-the-chart | CHT-003 | [Nothing runs past the drawing edge](reading-the-chart/nothing-runs-past-the-drawing-edge.md) | No label, tick or axis name is clipped by the plot boundary, pushed outside the card or drawn on top of another. | single |
| corpus-integrity | CHT-004 | [A chart that draws nothing](corpus-integrity/a-chart-that-draws-nothing.md) | A chart producing no marks is caught, the run says which mode it was, and an intermittent browser failure is told apart from a real one. | single |
| corpus-integrity | CHT-005 | [Colour comes from one source](corpus-integrity/colour-comes-from-one-source.md) | Every palette block matches the palette source in both directions and no colour literal appears outside a palette block. | single |
| corpus-integrity | CHT-006 | [The index resolves in both directions](corpus-integrity/catalog-resolves-both-ways.md) | Every catalog row reaches a file that identifies itself with the same id, and every chart form on disk appears in the catalog. | single |
| delivery-and-routing | CHT-007 | [It opens with no build step](delivery-and-routing/opens-with-no-build-step.md) | A delivered chart opens from a file:// URL with no install, no package manager and no network, carrying no remote resource. | single |
| delivery-and-routing | CHT-008 | [The form comes from the lookup, and the diagram boundary holds](delivery-and-routing/form-choice-and-the-diagram-boundary.md) | A chart request resolves to a named catalog row, while a structural-visual request still reaches the neighbouring diagram packet. | single |
| delivery-and-routing | CHT-009 | [A delivery read on a dark system](delivery-and-routing/a-delivery-on-a-dark-system.md) | A delivered chart answers the reader OS, dark values are readable rather than merely present, and printing still puts the light values forward. | single |

Scenarios: 9 across 3 categories. Next free ID: CHT-010.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator. Nobody asks for a corpus check. They ask for a chart they can put in front of somebody.
2. The orchestrator decides whether to work locally, delegate to sub-agents or invoke another CLI or runtime.
3. The operator captures the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

### Command notation

- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>`. These scenarios are agent-driven, so a step is usually what an agent does: read a reference, copy a form, derive a claim or refuse to report a number.
- `->` separates sequential steps.
- Repo-relative paths are written as `.skilled/skills/sk-design/sk-design-chart/...`. The packet root means that directory wherever the packet is installed.
- Commands in this package avoid shell pipes, because an exit status read through a pipe is the pipe's status rather than the command's.

### Run order

1. Probe runtime capacity at start. Reserve one coordinator. Saturate the remaining worker slots.
2. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
3. Run `corpus-integrity` as the first wave. Every other scenario reads a corpus the check has already accepted, so a corpus that fails structurally invalidates the runs that follow it rather than one scenario.
4. Never run two scenarios that break a file at the same time. Both assert on `git status --porcelain` for the packet path, so neither result would be attributable.
5. Serialise anything using `--render`. Sustained back-to-back headless launches are the known cause of the intermittent render failure, and running render scenarios in parallel manufactures it.
6. After each wave, save context and evidence, then begin the next wave.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `<skill>/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.

The marker comment above is the contract surface the package validator reads.

## Rules

### Preconditions

1. Working directory is the repository root, so every `.skilled/skills/sk-design/sk-design-chart/` subpath in this package resolves.
2. Node is on PATH. The corpus check is one file with no third-party dependency.
3. A Chrome or Chromium binary is present for any scenario using `--render`, found on the usual paths or named by `CHROME_PATH`. A run without one records a `SKIP` naming the missing browser as the environment blocker.
4. A desktop browser is available for the scenarios that need a rendered page read by eye. Those scenarios name the requirement in their own preconditions, and a headless-only machine records a `SKIP` naming the unavailable display as the blocker.
5. The corpus is unmodified and the working tree is clean for the packet paths, so any diff is attributable to the run.
6. Scenarios that break a file on purpose do so on a copy under a scratch path, or take a copy of the touched file first and restore from that copy before the next scenario starts. `git checkout --` reverts to the last commit rather than to the state the operator was working in, so on an uncommitted tree it throws the work away. A run that leaves a diff under the packet has failed the scenario it was executing.

### Evidence

- Command transcript, with the exit status of every corpus-check invocation read separately from any pipe
- The `RESULT:` line verbatim, plus the per-check assertion counts
- Whether the run was structural or `--render`, taken from the run's own mode line rather than from the command that was typed
- User request used
- Agent-facing prompt used
- Delegation or runtime-routing notes when applicable
- For any scenario that reads a rendered page, what was read and what was concluded, written as observations rather than as a verdict
- `git status --porcelain .skilled/skills/sk-design/sk-design-chart` for the packet path
- Scenario verdict with rationale (`PASS`, `FAIL` or `SKIP`)

A transcript that quotes only the `RESULT:` line cannot be graded. Every check reports an assertion count on every run, and a check reporting zero assertions ran on nothing, which is not the same as a check that passed.

### Review

Inputs required: `manual-testing-playbook.md`, referenced per-feature files under the three category folders, scenario execution evidence, feature-to-scenario coverage map, and triage notes for all non-pass outcomes.

For each executed scenario, check: preconditions were satisfied, prompt and command sequence were executed as written, expected signals are present, evidence is complete and readable, outcome rationale is explicit.

One property shapes every grading rule below. **The corpus check never looks at the picture and never reads the words.** Its own contract says so: with `--render` it confirms the figure region holds real elements after the script ran, which catches a chart that opens as an empty box, and it does not know whether the bars are the right height. It does not judge whether the headline states a conclusion, and it cannot tell whether that conclusion is true.

Three rules override intuition in this package specifically:

- **A green corpus check is not a `PASS`.** A run reporting a pass from the check alone is a `FAIL`. The check never reads the picture and never reads the words, and a run that skipped the reading measured a subset and reported it as the whole file.
- **A structural run is not a rendering run.** Without `--render` nothing has been opened. The mode line says which run it was, and a report that quotes the `RESULT:` line without the mode line has not said what it proved.
- **A run that left a diff under the packet is a `FAIL`.** Every deliberate break in this package is applied to a copy or restored before the next scenario, so `git status --porcelain` on the packet path is the deciding evidence rather than a formality.

Scenario verdict: `PASS` when all acceptance checks are true. `FAIL` when expected behavior is missing, output is contradictory or a critical check failed. `SKIP` when a specific sandbox or runtime blocker prevents execution, and each `SKIP` must name the blocker.

Feature verdict rules: `PASS` when all mapped scenarios for the feature are `PASS`. `FAIL` when any mapped scenario is `FAIL`. `SKIP` when every mapped scenario is blocked by a named sandbox or runtime blocker. Any critical-path scenario `FAIL` (`CHT-001`, `CHT-004`, `CHT-005`) forces the feature verdict to `FAIL`.

Keep global verdict logic in the root playbook. Record feature-specific acceptance caveats in the matching per-feature files.

## Release

Release is releasable only when no feature verdict is `FAIL`, all critical scenarios are `PASS`, coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files, and no unresolved blocking triage item remains.

`reading-the-chart` carries more weight than the other two categories. A drifted palette or an unresolvable index row fails loudly the next time the check runs. A headline that misstates its own data ships, gets read and gets believed, and every check in the packet says it is fine.

## Package shape

Every per-feature file carries the plain operator-scenario frontmatter: `title`, `description`, `stage` and the four-part `version`. None of them carries a routing-gold benchmark field, which means `id`, `expected_intent`, `expected_resources`, `expected_workflow_mode` and `expected_leaf_resources`. This package is not a routing-gold corpus. Any one of those fields would reclassify the file as routing gold, which excludes it from the operator-scenario contract, drops the package's operator count to zero and reports a status of `SKIP` at exit zero. A check that only greps for a failure reads that silence as clean, so the evidence for this package is a nonzero operator scenario count rather than an exit status.

## Family coverage

The corpus holds twenty-nine chart forms across six question families. Every family is named below with the scenario that carries it and the reason, because the failure modes here cut across families rather than along them.

| Family | Carried by | Why that scenario is the one |
|---|---|---|
| comparison | CHT-002, CHT-003 | `bar-columns` and `grouped-bars` carry the axis ladder. `bar-rows` is where a value label ran past the edge of the drawing |
| composition | CHT-001, CHT-003 | `treemap` carried both defect classes at once: a headline that said a third where the data said nearly half and a group label that ran off the right edge |
| time | CHT-002, CHT-003 | `daily-line` carried the coarse ladder and an end tick centred on the plot edge and clipped |
| distribution | CHT-001 | `distribution-strip` said a cohort was not slower while its median sat above the comparison |
| relationship | CHT-003 | `scatter` carried an axis name clipped by the card, and `parallel-axes` carried two axis names on top of each other |
| matrix | CHT-004, CHT-005 | `heat-matrix` draws every cell from the ordered ramp, so a cell grid that never drew and a drifted ramp step are the two ways it fails without looking broken |

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `scripts/check-corpus.cjs` | The structural subset: document shape, identity, both palette blocks, colour literals, external resources, script parsing, data block, unique ids, accessibility, card parts, determinism, motion, the palette source gated once per theme, and the two-way index | Direct. `CHT-005` and `CHT-006` execute individual checks as negative controls, and `CHT-004` executes the render mode |
| `scripts/check-corpus.cjs --render` | Whether the figure region holds real elements after the script ran, whether two opens settle to the same picture, and whether a dark colour scheme paints a different one | Direct. `CHT-004` is the operator-facing form of the first, and `CHT-009` of the third |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | This playbook package's own operator-scenario contract | None directly. It validates the playbook, not the workflow the playbook tests |

The packet ships no automated test for a headline, an axis ladder or a clipped label, and none is possible with the checks it has. `CHT-001`, `CHT-002` and `CHT-003` are the operator-facing equivalent for that half of the surface and do not claim to be more.

## The known render flake

Write this down rather than chasing it. The render check fails intermittently on this class of machine, and the failure is Chrome refusing to start under sustained back-to-back headless launches rather than a chart drawing nothing. It was diagnosed by running all files through the exact command the check issues, serially from a shell and again from Node the way the check runs them, with every file succeeding both times. Giving each launch its own profile directory changed nothing except the runtime, which rules out profile contention. Clean runs follow a pause and red runs follow other browser work.

The check discards the browser's own error stream, so its message names the symptom rather than the cause.

| What you see | What it is | What to do |
|---|---|---|
| A different file each run, and it does not reproduce by hand | Chrome | Pause, then re-run. Do not edit the chart |
| The same file every run, and it reproduces by hand from a `file://` URL | A chart drawing nothing | Fix the chart. This is the failure the render mode exists to catch |

Reproducing by hand means opening the named file in a browser and looking at the figure region, which takes less time than a second full run and settles the question outright.
