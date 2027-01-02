---
title: "sk-design: Manual Testing Playbook"
description: "Operator-facing index for sk-design smart-router validation: the canvas modes' resource loading, holdout generalization probes, and cross-canvas ambiguity."
version: 1.0.5.0
---

# sk-design: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against the live sk-design hub — no mocks, no stubs. Scenarios verify the AI's actual routing behavior: which `workflowMode` the smart router picks (per `SKILL.md` and `ROUTER.md`, resolved through `mode-registry.json` / `hub-router.json`), which resources it loads, and how it behaves under ambiguous input. Acceptable verdicts: PASS, PARTIAL, FAIL, or SKIP (with documented blocker).

This document is the operator directory for the sk-design manual testing playbook. Per-scenario execution detail lives in the category folders below; each scenario file ships a YAML contract (id, expected_intent, expected_resources) plus setup, expected behavior and success criteria. Source of truth for routing behavior: `.skilled/skills/sk-design/SKILL.md` and `ROUTER.md`, resolved at runtime through `mode-registry.json` / `hub-router.json`.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| progress-board | SD-011 | [Loop progress artifact request for a loop reaches sk-design-loop-artifact](progress-board/loop-request.md) | A plain request for a loop progress artifact of a loop routes to the sk-design-loop-artifact mode and loads its rule reference for SD-011. | single |
| progress-board | SD-012 | [Loop progress artifact requests for a goal and a spec packet reach sk-design-loop-artifact](progress-board/goal-and-packet-requests.md) | Plain requests for a loop progress artifact of a goal and of a spec packet both route to the sk-design-loop-artifact mode for SD-012. | single |
| progress-board | SD-013 | [A gantt chart request does not reach sk-design-loop-artifact](progress-board/gantt-goes-to-diagram.md) | A plain request to draw a gantt chart routes to sk-design-diagram and not to the sk-design-loop-artifact mode for SD-013. | single |
| resource-loading | SD-005 | [FLOWCHART intent loads only assets/ascii-patterns/*](resource-loading/assets-only.md) | FLOWCHART assets-only resource loading for SD-005. | single |
| unknown-fallback | SD-007 | [Doc-quality prompt asking for flowcharts routes to DIAGRAM](unknown-fallback/ambiguous-multi-intent.md) | A doc-quality prompt asking for flowcharts routes to the diagram mode for SD-007. | single |
| holdout | SD-H05 | [Holdout — FLOWCHART via natural phrasing](holdout/flowchart-natural.md) | Routing-gold scenario SD-H05: Holdout — FLOWCHART via natural phrasing. | single |
| holdout | SD-H10 | [Independent holdout — FLOWCHART (keyword-blind)](holdout/ind-flowchart.md) | Routing-gold scenario SD-H10: Independent holdout — FLOWCHART (keyword-blind). | single |

Scenarios: 7 across 4 categories. Next free ID: SD-014.
<!-- playbook-index:end -->

## How to run

### Running the gate

```
node .skilled/skills/sk-doc/sk-create-skill/scripts/validate-playbook-topology.cjs \
  --skill-dir .skilled/skills/sk-design --strict
```

`--strict` is not optional. Without it the gate prints `verdict=FAIL` and exits 0, which reads as a pass to anything checking exit status.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/sk-design/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Overview

This corpus exists because the two canvas modes moved here. `sk-design-chart` and `sk-design-diagram` were modes of the documentation hub until the design hub took ownership of both canvases, and their routing scenarios came with them. The typed-gold gate is per-hub by design, so a scenario naming a mode has to live under the hub that owns it.

### Why the ids read `SD-`

They are the ids these scenarios were authored under in the documentation hub's corpus, and benchmark reports dated 2026-07-21 key their results to them. Keeping the ids means those reports still resolve to a file. The prefix names where a scenario came from, not where it lives.

**SD-007 is the one whose meaning changed.** It paired document quality with flowchart while both were modes of one hub. Those two modes now sit in different hubs and no per-hub gate can validate a cross-hub pair, so it was repointed to the chart-versus-flowchart ambiguity the design hub actually owns. A reader of the 2026-07-21 reports should expect the earlier pairing there.

- **SD-005** — `resource-loading/assets-only.md` — FLOWCHART loads only `assets/ascii-patterns/*`.
- **SD-007** — `unknown-fallback/ambiguous-multi-intent.md` — CHART and FLOWCHART tie within `AMBIGUITY_DELTA=1`.
- Router loads only the expected resource set for an assets-only FLOWCHART request.

| # | Category | Folder | Scenario IDs | One-line summary |
|---|----------|--------|--------------|------------------|
| 1 | Resource Loading | `resource-loading/` | SD-005 | Router loads only the expected resource set for an assets-only FLOWCHART request. |
