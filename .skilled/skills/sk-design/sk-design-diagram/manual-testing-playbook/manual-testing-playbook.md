---
title: "sk-design-diagram: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the sk-design-diagram workflow packet in the sk-design hub."
version: 1.0.9.0
---

# sk-design-diagram: Manual Testing Playbook

This playbook is the operator directory for the `sk-design-diagram` packet, and each scenario file carries its own execution truth. The per-feature files under `manual-testing-playbook/<category>/` provide the deeper execution contract for each scenario, including the user request, orchestrator prompt, execution process, source anchors, and validation criteria. The feature-catalog package ships as a sibling deliverable at `references/feature-catalog/feature-catalog.md`.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| diagram-generation | DIA-001 | [Type selection and routing](diagram-generation/type-selection-and-routing.md) | Selecting the correct diagram type from the 27-type selection guide and loading the matching type reference before drawing. | single |
| diagram-generation | DIA-002 | [Editorial style and connectors](diagram-generation/editorial-style-and-connectors.md) | The 4px grid, single-accent focal rule, orthogonal elbows, fanned attach points, masked arrow labels, and bottom-strip legend. | single |
| diagram-generation | DIA-003 | [Onboarding flow](diagram-generation/onboarding-flow.md) | Preserving the shipped guide after a decline and applying only approved token changes. | conversation |
| diagram-generation | DIA-004 | [Primitive variants](diagram-generation/primitive-variants.md) | Annotation callouts, the sketchy displacement filter, the terminal skin, and the monochrome icon library. | single |
| import-export | IMP-001 | [draw.io import](import-export/drawio-import.md) | Extracting a .drawio source into a digest, setting the four dials, redrawing rather than converting, and shipping a fidelity ledger. | single |
| import-export | IMP-002 | [Mermaid import](import-export/mermaid-import.md) | Extracting Mermaid sources via mermaid_extract.py, redrawing without copying the renderer layout, and shipping a fidelity ledger. | single |
| import-export | IMP-003 | [Export guidance](import-export/export-guidance.md) | manual-only, diagram-only export via references/import-export/export.md, the Playwright PNG path, and an unchanged source HTML. | single |
| command-and-hub-integration | CMD-001 | [create-diagram command](command-and-hub-integration/design-diagram-command.md) | Mode resolution, workflow YAML binding, and the presentation boundary between the router and the presentation contract. | single |
| command-and-hub-integration | CMD-002 | [Hub registration](command-and-hub-integration/hub-registration.md) | The mode-registry entry, the leaf-manifest references, the absence of a packet-local graph-metadata.json, and a clean package-structure validator run. | single |
| capture-review | CAP-001 | [Capture review of the rendered corpus](capture-review/capture-review.md) | The six judged reads on a rendered capture, the skin-pinned and settled pairs, and the label-mask measurement. | single |

Scenarios: 10 across 4 categories. Next free ID: DIA-005.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator.
2. The orchestrator decides whether to work locally, delegate to sub-agents, or invoke another CLI/runtime.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

### Command notation

- CLI commands shown as `python3 <script> <args>` or `node <script> <args>`.
- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>` -- these scenarios are agent-driven, so the "command" is what an agent does: read a reference, run a script, write an HTML file.
- `->` separates sequential steps.
- Repo-relative paths are written as `.skilled/skills/sk-design/sk-design-diagram/...`; `<skill-dir>` means the packet root wherever the packet is installed.

### Run order

1. Probe runtime capacity at start.
2. Reserve one coordinator.
3. Saturate remaining worker slots.
4. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
5. Run the style-guide mutation scenario (DIA-003) in a wave that first confirms the recovery path (git revert or scratch checkout) is available.
6. After each wave, save context and evidence, then begin the next wave.
7. Record utilization table, per-feature file references, and evidence paths in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `<skill>/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.
The capture-review scenario (`CAP-001`) persists through the same runner.
Every `SKIP` carries its reason in the reason column, and a `SKIP` with an empty reason is a failed run.

## Rules

### Preconditions

1. Working directory is the repository root, so `.skilled/skills/sk-design/sk-design-diagram/` subpaths and the `.skilled/commands/create/` assets resolve.
2. Python 3.9+ is available on `PATH` for the extraction scripts (`drawio_extract.py` / `mermaid_extract.py`).
3. For the PNG export step of IMP-003, Playwright (`playwright` Python package + Chromium) must be installed; otherwise IMP-003 is a documented `SKIP` with a named blocker and a surfaced install instruction.
4. Generated artifacts (`.html`, `.svg`, `.png`) are written to a scratch or docs output directory outside the packet. The one documented in-package mutation is `references/foundations/style-guide.md` during the onboarding scenario (DIA-003), which runs on a scratch checkout or restores from a copy of the file taken before the scenario starts. Restore from a copy, not from `git checkout --`: that command reverts to the last commit rather than to the state the operator was working in, so on an uncommitted tree it silently throws the work away.
5. No destructive scenarios exist -- the skill only writes new files and never mutates source inputs -- but every import and export scenario MUST confirm the source file is byte-unchanged afterward.

### Evidence

- Command transcript
- User request used
- Orchestrator or agent-facing prompt used
- Delegation or runtime-routing notes when applicable
- The exact prompt, expected signals, and pass/fail criteria from the per-feature file
- Output snippets (digest output, grep results, validator output)
- Generated artifact path and, where applicable, a source-file checksum before and after
- Scenario verdict with rationale (`PASS` / `FAIL` / `SKIP`)

### Review

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output, or a critical check failed
- `SKIP`: a specific sandbox or runtime blocker prevents execution (each `SKIP` must name the blocker)

Feature verdict:
- `PASS`: all mapped scenarios for feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Hard rule:
- Any critical-path scenario `FAIL` (DIA-001, DIA-002, IMP-001, IMP-002, CMD-001) forces the feature verdict to `FAIL`.

Keep global verdict logic in the root playbook. Put feature-specific acceptance caveats in the matching per-feature files.

## Release

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files.
4. No unresolved blocking triage item remains.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `scripts/drawio_extract.py` | draw.io IR extraction, digest, budget flags | IMP-001 |
| `scripts/mermaid_extract.py` | Mermaid IR extraction, digest, supported kinds | IMP-002 |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate_skill_package.py` | Packet structure and metadata invariants | CMD-002 |

Note: `sk-design-diagram` ships no committed automated feature test suite. The two extraction scripts are executable tooling exercised directly by the import scenarios, and the packet-structure validator is a packaging gate, not a feature test. This playbook is the operator-facing manual equivalent and does not claim otherwise.

## Graduation log

A judged read that becomes computable moves *into* the corpus checker as a named family beside the others under `scripts/families/`, and the move is logged here with its date, its family, and the evidence that the family held on the current corpus. Nothing travels the other way: a family never returns to the eye, because a rule the checker holds is enforced on every run while a rule handed back to a reader is enforced on no run at all. The table stays empty until the first judged read crosses.

| Item | Graduated | Family | Evidence | Removed from |
|---|---|---|---|---|
