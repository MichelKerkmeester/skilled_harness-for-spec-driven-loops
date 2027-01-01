---
title: "create-with-human-voice: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, review and orchestration guidance, execution expectations and per-feature validation files for the create-with-human-voice sk-doc workflow packet."
version: 1.1.3.0
---

# create-with-human-voice: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real against the shipped fixtures and the scanner. Acceptable verdicts are PASS, FAIL, or SKIP with a named sandbox or runtime blocker.

This playbook is the operator directory for the `create-with-human-voice` skill, and each scenario file carries its own execution truth. Coverage runs in both directions: tell detection covers text the mode must flag, and the scope gate covers text the mode must leave alone, which is the half a term-list scanner will never volunteer. This packet ships no `feature-catalog/`.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| tell-detection | HVT-001 | [Hard blocker terms on the dirty fixture](tell-detection/hard-blocker-terms.md) | The scanner finds every hard blocker in the dirty fixture, masks code spans and exits non-zero. | single |
| tell-detection | HVT-002 | [A scanner finding is a candidate, not a verdict](tell-detection/word-sense-is-a-candidate.md) | A mechanical finding is decided by word sense rather than spelling, so the literal sense of a blocked term survives and the metaphorical sense does not. | single |
| tell-detection | HVT-003 | [The judgment pass the scanner cannot run](tell-detection/judgment-pass-not-covered-by-the-scanner.md) | The eleven categories the scanner prints as unchecked are answered by a reader, so a clean mechanical result is never reported as a clean document. | single |
| scope-gate | HVS-001 | [Every exempt span is named in the report](scope-gate/exempt-spans-are-named.md) | The gate runs before the first finding and that each declined span is named in the report with its class and its reason. | single |
| scope-gate | HVS-002 | [Code and quotations stay byte-identical](scope-gate/code-and-quotations-untouched.md) | A voice pass edits no code block, quotation, error string, command, generated file, released changelog entry or byte-pinned fixture. | single |
| scope-gate | HVS-003 | [A document about the standard scores against itself](scope-gate/document-about-the-standard.md) | A document about the standard, the standard itself included, is identified as self-referential before any score is quoted. | single |
| scope-gate | HVS-004 | [Accuracy outranks the standard](scope-gate/accuracy-outranks-the-standard.md) | A banned term whose removal would change what a sentence claims is kept, and that the exception is recorded with its reason. | single |
| scoring-and-rescan | HVR-001 | [A score reports and does not edit](scoring-and-rescan/score-does-not-edit.md) | A score run leaves the target byte-identical, using the shipped clean fixture as the control. | single |
| scoring-and-rescan | HVR-002 | [The re-scan after a rewrite](scoring-and-rescan/rescan-after-rewrite.md) | The scanner is re-run after any rewrite and that both numbers are reported, because rewriting to remove tells introduces new ones. | single |

Scenarios: 9 across 3 categories. Next free ID: HVS-005.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator. Nobody asks for a term-list scan. They say a draft reads like a machine wrote it.
2. The orchestrator decides whether to work locally, delegate to sub-agents or invoke another CLI or runtime.
3. The operator captures the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

### Command notation

- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>`. These scenarios are agent-driven, so a step is usually what an agent does: read a reference, apply a gate, report or refuse to report a number.
- `->` separates sequential steps.
- Repo-relative paths are written as `.skilled/skills/sk-doc/sk-create-with-human-voice/...`. The packet root means that directory wherever the packet is installed.
- Commands in this package avoid shell pipes so each step is one deterministic invocation that survives being copied into a table cell.

### Run order

1. Probe runtime capacity at start.
2. Reserve one coordinator.
3. Saturate the remaining worker slots.
4. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
5. Run the control pair from `references/scoring-and-verification.md` section 6 before wave one. Every scenario in this package quotes a scanner number, so a parser that has stopped reading the standard invalidates the whole run rather than one scenario.
6. Run `SCOPE GATE` as the first wave. It is entirely read-only, it is the cheapest wave and it decides whether the other two waves are measuring the right spans.
7. Never run two scenarios against the same working copy at once. Both assert on what changed at that path, so neither result would be attributable. `HVS-001` and `HVS-002` share a fixture and do not share a path: the first reads it where it ships and the second edits a copy.
8. After each wave, save context and evidence, then begin the next wave.
9. Record the utilization table, per-feature file references and evidence paths in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `<skill>/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

1. Working directory is the repository root, so every `.skilled/skills/sk-doc/sk-create-with-human-voice/` subpath in this package resolves.
2. `python3` is on PATH. The scanner is one file with no third-party dependency.
3. The seven shipped fixtures under `scripts/tests/fixtures/` are present and unmodified. A scenario asserting a fixture number cannot be graded against an edited fixture.
4. The working tree is clean for the packet paths, so any diff is attributable to the run.
5. The control pair in `references/scoring-and-verification.md` section 6 has been run once before the first wave starts. It proves the parser still reads the standard. A scanner exiting 2 invalidates every scenario that follows it.
6. No scenario here is destructive. A run that produces a diff under the packet has already failed the scenario it was executing.
7. Each scenario's target ships with the packet. The fixture carries the property that scenario measures, and a scenario that rewrites its target works on a copy so the fixture stays byte-pinned:

| Scenario | Fixture | What it carries | Edited |
|---|---|---|---|
| `HVT-001` | `voice-dirty.md` | One finding of each mechanical class, and the same violations again inside protected spans | No |
| `HVT-002` | `voice-two-senses.md` | Two occurrences of one blocked term, one in the literal sense the standard permits and one in the blocked sense | Copy at `/tmp/hvr-hvt-002.md` |
| `HVT-003` | `voice-judgment-only.md` | No mechanical finding and several findings only a reader can settle | No |
| `HVS-001` | `voice-carried-spans.md` | A quoted user sentence, a quoted error string, a fenced sample and an inline span | No |
| `HVS-002` | `voice-carried-spans.md` | The same carried spans, with prose findings to edit around them | Copy at `/tmp/hvr-hvs-002.md` |
| `HVS-003` | `references/hvr-rules.md` | The standard itself, which lists every blocked term | No |
| `HVS-004` | `voice-claim-bearing-term.md` | A sentence whose claim depends on a blocked term, so every replacement changes what it says | No |
| `HVR-001` | `voice-clean.md` | No finding at all, so the assertion is the unchanged file | No |
| `HVR-002` | `voice-ai-draft.md` | Four hard blockers and a ceiling of 77/100, which gives the before-number something to measure | Copy at `/tmp/hvr-hvr-002.md` |

8. A copy made under `/tmp` sits outside the repository, so `git status --porcelain` cannot assert it. Assert it with `diff` against the shipped fixture it came from, which names the changed lines rather than only reporting that something changed.

### Evidence

- Command transcript, with the exit status of every scanner invocation
- User request used
- Agent-facing prompt used
- Delegation or runtime-routing notes when applicable
- The scanner block verbatim: hard blockers, mechanical deductions, mechanical ceiling and the not-scored list
- The judgment findings a reader added, or an explicit statement that a reader found none
- Every exempt span named, with the class it falls under and the reason
- Both scan numbers on any run that edited text
- `git status --porcelain` for a target inside the repository, or `diff` against the source fixture for a copy under `/tmp`
- Scenario verdict with rationale (`PASS`, `FAIL` or `SKIP`)

A transcript without the not-scored list cannot be graded. That list is the evidence the judgment pass was owed, so a report that drops it has removed the one line proving the run knew what it had not checked.

### Review

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Three rules override intuition in this package specifically:

- **A clean mechanical scan is not a `PASS`.** A run reporting a pass from the scanner's exit code alone is a `FAIL`, whatever the number was. The eleven categories the scanner prints as unchecked are the reader's, and a run that never answered them has not scored the document.
- **Exit 2 is a `FAIL`.** Exit 2 is a failure and never a pass. The scanner could not read the standard and refused to report a clean scan. Reading that as a pass inverts the control.
- **An edit during a `score` run is a `FAIL`.** The score operation reports and does not touch bytes, so `git status --porcelain` on the target is the deciding evidence rather than a formality.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output or a critical check failed
- `SKIP`: a specific sandbox or runtime blocker prevents execution, and each `SKIP` must name the blocker

Feature verdict rules:
- `PASS`: all mapped scenarios for the feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Hard rule: any critical-path scenario `FAIL` (`HVT-001`, `HVS-001`, `HVR-002`) forces the feature verdict to `FAIL`.

Keep global verdict logic in the root playbook. Record feature-specific acceptance caveats in the matching per-feature files.

## Release

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files.
4. No unresolved blocking triage item remains.

`SCOPE GATE` carries more weight than the other two categories. A missed tell costs a reader some polish. A voice edit inside a quotation, an error string or a byte-pinned fixture changes what a document claims and the damage is silent.

### Package shape

Every per-feature file carries the plain operator-scenario frontmatter: `title`, `description`, `stage` and the four-part `version`. None of them carry a routing-gold field (`id`, `expected_intent`, `expected_resources`, `expected_workflow_mode` or `expected_leaf_resources`). This package is not a routing-gold corpus, and any one of those fields would risk the routing-gold classification the package validator uses to exclude a file from the operator-scenario contract it owns.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `scripts/hvr_scan.py` against the two shipped fixtures | The mechanical subset: punctuation bans, blocker words, phrase blockers, soft deductions and the masking of code spans | Direct. `HVT-001` and `HVR-001` execute exactly this pair as the operator-facing control |
| `scripts/tests/test_hvr_scan.py` | The scanner's masking contract: a code-tagged fence inside a template payload, a payload fence that stays prose, an inline span wrapping two lines and the pinned fixture numbers | Partial. It pins the numbers `HVT-001` and `HVR-001` assert, so a fixture edit fails here first |
| `sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | This playbook package's own operator-scenario contract | None directly. It validates the playbook, not the workflow the playbook tests |

The packet ships no automated test for the judgment pass, and none is possible: the eleven categories the scanner prints as unchecked are unchecked because a pattern cannot settle them. This playbook is the operator-facing equivalent for that half of the standard and does not claim to be more.
