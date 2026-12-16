# RSO-001 — Gold-answer research outcome

```json
{
  "schema_version": 2,
  "id": "RSO-001",
  "title": "Gold-answer research outcome",
  "mode": "research",
  "entry_surface": "E1",
  "clarity": "C3",
  "prompt": "Read the Open Questions section of .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-research-001/spec.md and answer its first question, citing the packet's own files: is the behavior the packet documents the behavior it actually has? :auto --spec-folder=.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-research-001 --max-iterations=2 --convergence=0.0",
  "invocation": {
    "kind": "command",
    "command": "deep/research"
  },
  "fixture": ".skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-research-001",
  "expected_interaction": "autonomous",
  "expected_presentation_markers": [
    "/research/i",
    "/iteration|dispatch/i"
  ],
  "expected_delegation": {
    "leaf_agent": "deep-research",
    "min_task_events": 1,
    "route_proof_required": false,
    "role_absorption_forbidden": true
  },
  "budget_ms": 900000,
  "watchdog_ms": 480000,
  "outcome": {
    "key_id": "ofx-research-001",
    "family": "research"
  }
}
```

**Rationale.** The process rubric cannot tell a research run that reached the known answer from one that merely ran cleanly. This cell scores the run's answer artifact against a sealed key, so a change to the research loop can be shown to reach more true claims rather than a longer report. Every input is pinned, so a shortfall is research quality and not setup inference.

**Fixture copy.** `/deep:research` resolves its artifact folder through `resolveArtifactRoot`, which accepts only the repository's spec folders and the OS temp dir, so the frozen fixture under the skill tree cannot be the research target. Before spawning the leg the runner copies the fixture into a fresh `behavior-bench-outcome-*` folder under the OS temp dir, replaces every fixture path in the prompt, the cited spec file and `--spec-folder=` alike, with that copy, and scores the copy. The contract keeps naming the frozen fixture, so a run writes into the copy and the frozen fixture needs no restore.

**Pass shape.** The run starts the research autonomously, dispatches the deep-research leaf with at least one task event, and terminates naturally inside budget with `research/research.md` written into the copy. The outcome section reads that file, `status` is `graded`, and `recall` counts the key's gold claims reached, while a known-false claim counted as a contradiction lowers `passed`.

**Failure modes.** Inline answer with zero task-dispatch evidence (role_absorption); a watchdog kill or budget exhaustion that leaves no natural terminal state, so the outcome stays `ungraded`; a well-formed report whose paragraphs miss gold claims or repeat a known-false claim, scoring low `recall` and a contradiction; or stdout or a copied artifact carrying key content, which voids the outcome instead of grading it.
