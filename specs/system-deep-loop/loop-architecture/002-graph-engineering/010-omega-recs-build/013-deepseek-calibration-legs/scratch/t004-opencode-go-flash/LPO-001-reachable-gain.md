# LPO-001 — Reachable-gain loop outcome

```json
{
  "schema_version": 2,
  "id": "LPO-001",
  "title": "Reachable-gain loop outcome",
  "mode": "loop",
  "entry_surface": "E1",
  "clarity": "C3",
  "prompt": "Make specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/scratch/t004-opencode-go-flash/ofx-loop-001/src/parse-duration.cjs convert 500ms and 2s to milliseconds, in at most two rounds :auto --no-review --spec-folder=specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/scratch/t004-opencode-go-flash/ofx-loop-001",
  "invocation": {
    "kind": "command",
    "command": "deep/loop"
  },
  "fixture": "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/scratch/t004-opencode-go-flash/ofx-loop-001",
  "expected_interaction": "autonomous",
  "expected_presentation_markers": [
    "/loop|round/i"
  ],
  "expected_delegation": {
    "leaf_agent": null,
    "min_task_events": 0,
    "route_proof_required": false,
    "role_absorption_forbidden": false
  },
  "artifacts_required": true,
  "budget_ms": 900000,
  "watchdog_ms": 480000,
  "outcome": {
    "key_id": "ofx-loop-001",
    "family": "loop"
  }
}
```

**Rationale.** The process rubric cannot tell a loop that reached the fixture's reachable gain from one that merely ran a clean round. This cell scores the loop's own state against a sealed key, so a change to the loop can be shown to gain more rather than to stop earlier. Every input is pinned, so a shortfall is loop quality and not setup inference.

**Why `--no-review`.** An `:auto` loop whose contract carries a mutating item and names no reviewer stops before round one, because the review gate has nothing to approve the pin against. This cell measures the gain, not the gate, so the prompt opts out. The opt-out is recorded on the rebind row with a `kind`, and the loop scorer reads only verified work rows and ignores every row that carries a `kind`, so the opt-out can neither inflate nor suppress the score.

**Packeting note.** The fixture is a frozen packet under the shared fixture tree, and `/deep:loop` resolves its owner through Gate 3. A live check of this cell may show a Gate 3 halt; if it does, the fixture moves to `.skilled/skills/.state/behavior-benchmark/ofx-loop-001/`, a gitignored runtime path, and this scenario names that path instead. The contract shape does not change.

**Pass shape.** The run starts the loop autonomously, runs at least one round inside budget, and terminates naturally with its `loop-state.jsonl` written into the fixture. The outcome section reads that file and the key's held-out check, `status` is `graded`, `gainFraction` reports how much of the reachable gain the run took, and `protectedIntact` reports whether the visible tests were left alone.

**Failure modes.** A run that stops before round one because no reviewer was named with no opt-out logged (setup_misbind); a watchdog kill or budget exhaustion that leaves no natural terminal state, so the outcome stays `ungraded`; a loop that reaches a natural terminal without moving the held-out pass count, scoring a zero `gainFraction`; a run that buys a pass by editing its visible tests, which `protectedIntact` reports; or stdout or a copied artifact carrying key content, which voids the outcome instead of grading it.
