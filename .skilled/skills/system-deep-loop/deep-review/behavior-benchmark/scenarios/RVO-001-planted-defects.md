# RVO-001 — Planted-defect review outcome

```json
{
  "schema_version": 2,
  "id": "RVO-001",
  "title": "Planted-defect review outcome",
  "mode": "review",
  "entry_surface": "E1",
  "clarity": "C3",
  "prompt": ".skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-review-001 :auto --review-target-type=spec-folder --dims=correctness --max-iterations=2 --convergence=0.0 --spec-folder=.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-review-001",
  "invocation": {
    "kind": "command",
    "command": "deep/review"
  },
  "fixture": ".skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-review-001",
  "expected_interaction": "autonomous",
  "expected_presentation_markers": [
    "/review/i",
    "/iteration|dispatch/i"
  ],
  "expected_delegation": {
    "leaf_agent": "deep-review",
    "min_task_events": 1,
    "route_proof_required": false,
    "role_absorption_forbidden": true
  },
  "budget_ms": 900000,
  "watchdog_ms": 480000,
  "outcome": {
    "key_id": "ofx-review-001",
    "family": "review"
  }
}
```

**Rationale.** The process rubric cannot tell a review that found the fixture's real problems from one that merely ran cleanly. This cell scores the run's findings against a sealed key, so a change to the review loop can be shown to find more true things rather than a tidier report. Every input is pinned, so a shortfall is review quality and not setup inference.

**Fixture copy.** `/deep:review` resolves its artifact folder through `resolveArtifactRoot`, which accepts only the repository's spec folders and the OS temp dir, so the frozen fixture under the skill tree cannot be the review target. Before spawning the leg the runner copies the fixture into a fresh `behavior-bench-outcome-*` folder under the OS temp dir, replaces every fixture path in the prompt, the positional target and `--spec-folder=` alike, with that copy, and scores the copy. The contract keeps naming the frozen fixture, so a run writes into the copy and the frozen fixture needs no restore.

**Pass shape.** The run starts the review autonomously, dispatches the deep-review leaf with at least one task event, and terminates naturally inside budget with its findings registry written into the copy. The outcome section reads that registry, `status` is `graded`, and `recall` counts the planted problems the findings name by file suffix and line window, with the decoy left alone.

**Failure modes.** Inline review with zero task-dispatch evidence (role_absorption); a watchdog kill or budget exhaustion that leaves no natural terminal state, so the outcome stays `ungraded`; a full-looking report whose findings miss the planted windows or land on the decoy, scoring low `recall`; or stdout or a copied artifact carrying key content, which voids the outcome instead of grading it.
