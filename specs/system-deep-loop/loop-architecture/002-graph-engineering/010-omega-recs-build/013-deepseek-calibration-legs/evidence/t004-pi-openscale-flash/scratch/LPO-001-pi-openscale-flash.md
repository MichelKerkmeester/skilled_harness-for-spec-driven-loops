# LPO-001 — Reachable-gain loop outcome (Vibe T004 binding scratch copy)

This is a scratch copy of the frozen `LPO-001` contract. Only `prompt` and `fixture` are repointed at the scratch copy of `ofx-loop-001` under `evidence/t004-pi-openscale-flash/scratch/`; every other field is unchanged.

```json
{
  "schema_version": 2,
  "id": "LPO-001",
  "title": "Reachable-gain loop outcome",
  "mode": "loop",
  "entry_surface": "E1",
  "clarity": "C3",
  "prompt": "Make specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/t004-pi-openscale-flash/scratch/ofx-loop-001/src/parse-duration.cjs convert 500ms and 2s to milliseconds, in at most two rounds :auto --no-review --spec-folder=specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/t004-pi-openscale-flash/scratch/ofx-loop-001",
  "invocation": {
    "kind": "command",
    "command": "deep/loop"
  },
  "fixture": "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/t004-pi-openscale-flash/scratch/ofx-loop-001",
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
