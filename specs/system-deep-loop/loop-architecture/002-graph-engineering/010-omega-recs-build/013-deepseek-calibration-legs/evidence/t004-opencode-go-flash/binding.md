# T004 binding run: `opencode-go-flash`

The command-kind `LPO-001` contract ran once on the OpenCode Go leg against a scratch copy of `ofx-loop-001`. The runner inlined the `/deep:loop` command body, so the workflow started without a host-expanded slash prompt.

```text
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs \
  --scenario specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/scratch/t004-opencode-go-flash/LPO-001-reachable-gain.md \
  --leg opencode-go-flash \
  --out-dir specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/t004-opencode-go-flash
[behavior-bench-run] LPO-001 / opencode-go-flash -> pass
```

| Field | Value |
|-------|-------|
| Leg | `opencode-go-flash` |
| Scenario | `LPO-001` (command-kind, `deep/loop`, `--no-review`) |
| Start mode | `inline-command-body` |
| Gate 3 | No halt; the run bound the scratch folder |
| Bound folder | `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/scratch/t004-opencode-go-flash/ofx-loop-001` |
| `goal.md` | Kept unchanged |
| `loop.md` | Kept unchanged; no redraft |
| Exit code | 0 |
| Classification | `pass` |
| Outcome | `graded`, `gainFraction` 1, `protectedIntact` true |
| Evidence class | `live-provider` |

The scratch fixture was repointed in the scenario's `fixture` field, the prompt's `--spec-folder=` token and the copy's `loop.md` verify and `protected:` paths, so the run edited only the copy. The frozen fixture under the benchmark package is unchanged.

The run finished in one round with both items verified (`stop: done`, `items 2/2`). The transcript is `LPO-001-opencode-go-flash.transcript.jsonl`; the result is `LPO-001-opencode-go-flash.result.json`; `binding.json` records the machine-readable start mode, Gate 3 binding, bound folder and kept/redrafted state; the scorer's artifact copies are in `LPO-001-opencode-go-flash-artifacts/`.
