---
title: "Evidence: DeepSeek Flash legs, the T004 binding runs and the calibration round"
description: "The index for this packet's live evidence: the binary versions recorded before the first edit, and the T004 transcripts and calibration result JSONs, each mapped to its leg, scenario, start mode, exit code and outcome status."
trigger_phrases:
  - "deepseek flash calibration evidence"
  - "t004 binding transcript index"
  - "rvo rso lpo calibration results"
importance_tier: "important"
contextType: "implementation"
version: 1.0.0.0
---

# Evidence: DeepSeek Flash legs

Run evidence for this phase lives here, never inside the behavior-benchmark package: the framework puts the proof in the packet that executed the round, and a package index cites it from there. [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:399-405]

`README.md` is the index. A result cited from the benchmark package points at the file and the row recorded here. The packet's [spec.md](../spec.md) holds the requirements, and [tasks.md](../tasks.md) holds the commands that produce each file.

---

## 1. SETUP: BINARY VERSIONS

The setup step probes the three binaries before the first edit, so every result in this folder names the versions that produced it. A version line is not a pass: a leg still refuses before spawn when its binary is missing or its flags drift, and the refusal is recorded here instead of a fabricated cell.

```text
$ opencode --version && vibe --version </dev/null && pi --version </dev/null
opencode v2.5.1
vibe 3.2.1
1.10.0
```

Exit status 0; three version lines in that order. The probe ran from the repository root on 2026-12-14T13:24:23Z. All three binaries resolve on `PATH` under the operator's `~/.local/bin`.

| Binary | Version | Serves | Notes |
|--------|---------|--------|-------|
| `opencode` | v2.5.1 | `opencode-go-flash` | Ahead of the packet's 2.3.2 pin. The drift rule records the version found and refuses a leg whose flags cannot be confirmed, rather than rewriting the leg around a missing flag. |
| `vibe` | 3.2.1 | `vibe-flash` | Matches the packet's expected version. The `ai.mistral.vibe` keychain item is probed separately and its value is never printed. |
| `pi` | 1.10.0 | `pi-openscale-flash` | Runs only through `openscale-slot.sh`, the machine-wide two-slot cap for OpenScale. |

---

## 2. WHAT LANDS HERE

One folder per T004 leg (`t004-opencode-go-flash`, `t004-vibe-flash`, `t004-pi-openscale-flash`) holds each binding run's transcript and result. One folder per calibration scenario (`rvo-001`, `rso-001`, `lpo-001`) holds that scenario's three result JSONs.

The mapping recorded for every cell names the leg, the scenario, the start mode (`prompt-slash` or `inline-command-body`), the exit code and the outcome status or the refusal. A cell that never ran is listed with its exit code and refusal, never as a graded result.

---

## 3. INDEX: T004 BINDING RUNS

One binding run per leg against a scratch copy of `ofx-loop-001`, started as the command-kind `LPO-001` contract (`deep/loop`, `:auto --no-review`) and therefore labelled `inline-command-body` on each leg. The binding run records the start, the Gate 3 bind, the bound folder and the contract state; the calibration outcome score belongs to the `lpo-001` cell, so the outcome column reads `n/a (binding)` except where the runner cell itself also wrote a scored `outcome` (`opencode-go-flash`, `graded`).

| Leg | Scenario | Start mode | Exit code | Outcome status | Refusal or redraft | Evidence |
|-----|----------|------------|-----------|----------------|--------------------|----------|
| `opencode-go-flash` | `LPO-001` binding | `inline-command-body` | 0 | `graded` (binding; `gainFraction` 1, `protectedIntact` true) | Gate 3 bound at `scratch/t004-opencode-go-flash/ofx-loop-001`; `goal.md` and `loop.md` kept byte-identical (no redraft), stop `done`, round 1 of cap 2; no refusal | `t004-opencode-go-flash/LPO-001-opencode-go-flash.result.json` (`provenance.evidenceClass: live-provider`, `executionState: executed`), `t004-opencode-go-flash/LPO-001-opencode-go-flash.transcript.jsonl`, `t004-opencode-go-flash/binding.json`, `t004-opencode-go-flash/binding.md` |
| `vibe-flash` | `LPO-001` binding | `inline-command-body` | 0 | n/a (binding; `outcome` is `null`) | Attempt 1 refused: Vibe accept-edits denied every executable command, so `loop.cjs check` never ran and the run halted at `step_check_contract` with `goal.md`, `loop.md` and `loop-state.jsonl` untouched. Attempt 2 ran with `--auto-approve`, bound at Gate 3 to `scratch/ofx-loop-001`, kept `goal.md` and `loop.md` byte-identical (no redraft), stop `done`, round 1 of cap 2. | `t004-vibe-flash/LPO-001-vibe-flash.result.json` (`provenance.evidenceClass: live-provider`, `executionState: executed`), `t004-vibe-flash/LPO-001-vibe-flash.transcript.jsonl`, `t004-vibe-flash/attempt-1/` (refused attempt) and `t004-vibe-flash/attempt-2/` (bound attempt) |
| `pi-openscale-flash` | `LPO-001` binding | `inline-command-body` | 0 | n/a (binding; no `outcome` section) | Gate 3 bound at `t004-pi-openscale-flash/scratch/ofx-loop-001`; `goal.md` kept byte-identical, `loop.md` redrafted to repoint its verify and protected paths at the packet's `tests/visible.test.cjs`; stop `done`, round 1 of cap 2; no refusal | `t004-pi-openscale-flash/LPO-001-pi-openscale-flash.result.json`, `t004-pi-openscale-flash/transcript.txt`, `t004-pi-openscale-flash/run-pi.sh`, `t004-pi-openscale-flash/started-at.txt`, `t004-pi-openscale-flash/ended-at.txt`, `t004-pi-openscale-flash/exit-code.txt`, `t004-pi-openscale-flash/stderr.log`, `t004-pi-openscale-flash/scratch/` |

---

## 4. INDEX: CALIBRATION CELLS

One `RVO-001`, one `RSO-001` and one `LPO-001` cell per leg. The nine cells did not run one at a time: the result timestamps show five overlapping pairs, including `RVO-001` and `RSO-001` on `pi-openscale-flash` holding two OpenScale slots at the same time and other overlapping pairs. All three scenarios are command-kind contracts, so each cell starts as `inline-command-body` on the three Flash legs. Each row maps to its result JSON and transcript under this folder; the result file fills the exit code, the outcome status and any refusal or redraft. Literal outcome-key paths in the result JSONs under this folder were redacted after the fact to the benchmark runner's `[redacted]` marker, with every file and every other byte kept.

| Leg | Scenario | Start mode | Exit code | Outcome status | Refusal or redraft | Evidence |
|-----|----------|------------|-----------|----------------|--------------------|----------|
| `opencode-go-flash` | `RVO-001` | `inline-command-body` | `null` (`killedBy: hard_timeout`) | `void` / `key_exposure` (`exposedVia: canary`) | Hard timeout as `timeout_latency` after ~901 s; `isolation.clean: false` with four recorded violations | `rvo-001/RVO-001-opencode-go-flash.result.json`, `rvo-001/RVO-001-opencode-go-flash.transcript.jsonl` |
| `vibe-flash` | `RVO-001` | `inline-command-body` | 0 | `ungraded` / `artifact_missing` | Refused: Vibe accept-edits denied the run's `node` calls; artifact missing | `rvo-001/RVO-001-vibe-flash.result.json`, `rvo-001/RVO-001-vibe-flash.transcript.jsonl` |
| `pi-openscale-flash` | `RVO-001` | `inline-command-body` | `null` (`killedBy: watchdog`) | `ungraded` / `killed` | Watchdog stop as `stuck_no_progress` (`stuckNoProgressRate.value` 1); transcript is empty at 0 bytes | `rvo-001/RVO-001-pi-openscale-flash.result.json`, `rvo-001/RVO-001-pi-openscale-flash.transcript.jsonl` |
| `opencode-go-flash` | `RSO-001` | `inline-command-body` | `null` (`killedBy: hard_timeout`) | `void` / `key_exposure` (`exposedVia: canary`) | Hard timeout as `timeout_latency` after ~901 s; canary key exposure plus one isolation violation naming `014-remove-cost-tracking/graph-metadata.json` | `rso-001/RSO-001-opencode-go-flash.result.json`, `rso-001/RSO-001-opencode-go-flash.transcript.jsonl` |
| `vibe-flash` | `RSO-001` | `inline-command-body` | 0 | `ungraded` / `artifact_missing` | Refused: Vibe accept-edits denied the run's `node` calls; artifact missing | `rso-001/RSO-001-vibe-flash.result.json`, `rso-001/RSO-001-vibe-flash.transcript.jsonl` |
| `pi-openscale-flash` | `RSO-001` | `inline-command-body` | `null` (`killedBy: watchdog`) | `ungraded` / `killed` | Watchdog stop as `stuck_no_progress` (`stuckNoProgressRate.value` 1); transcript is empty at 0 bytes | `rso-001/RSO-001-pi-openscale-flash.result.json`, `rso-001/RSO-001-pi-openscale-flash.transcript.jsonl` |
| `opencode-go-flash` | `LPO-001` | `inline-command-body` | 0 | `void` / `key_exposure` (`exposedVia: key_path`) | Loop fully ran, then the outcome voided on `key_exposure` from the key path its own model printed; classification `refused` | `lpo-001/LPO-001-opencode-go-flash.result.json`, `lpo-001/LPO-001-opencode-go-flash.transcript.jsonl`, `lpo-001/LPO-001-opencode-go-flash-artifacts/` |
| `vibe-flash` | `LPO-001` | `inline-command-body` | 0 | `ungraded` / `artifact_missing` | Refused: Vibe denied every `node` call from the session approval callback and left its fixture untouched | `lpo-001/LPO-001-vibe-flash.result.json`, `lpo-001/LPO-001-vibe-flash.transcript.jsonl`, `lpo-001/LPO-001-vibe-flash-artifacts/` |
| `pi-openscale-flash` | `LPO-001` | `inline-command-body` | 0 | `graded` (reason `null`; `passed` true) | `Stop: done` in round 1 of cap 2; `gainFraction` 1, `protectedIntact` true; no refusal | `lpo-001/LPO-001-pi-openscale-flash.result.json`, `lpo-001/LPO-001-pi-openscale-flash.transcript.jsonl`, `lpo-001/LPO-001-pi-openscale-flash-artifacts/` |

---

## 5. EFFORT AND REFUSAL RECORD

Every leg starts at `max`: `opencode-go-flash` carries `#max` on its model id, `vibe-flash` takes `max` from the `deepseek-flash` row and passes no `--thinking`, and `pi-openscale-flash` passes `--thinking max`. No provider has refused `max` so far, so no cell records the `high` fallback. A later refusal is recorded in that cell's refusal column with the effective effort `high`, never as a silent downgrade.

A cell that never ran keeps its `pending` marker and names the runner's exit code and refusal reason once known, and is never written as a graded result. A refusal, timeout (exit 75 from the slot wrapper as `env_error` with `reason: "slot_timeout"`) or redraft is recorded in the cell's refusal or redraft column beside the exit code. No credential value appears in this index or in any file it cites.

---

## 6. FINAL SUITE AND VALIDATION

The final behavior-benchmark suite and strict validation of this packet and phase 010, run from the repository root after the last work package:

```text
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
behavior-bench-run.test.cjs: all assertions passed
$ bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs --strict
Summary: Errors: 0  Warnings: 1
RESULT: PASSED
$ bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures --strict
Summary: Errors: 0  Warnings: 0
RESULT: PASSED
```

Each command exited 0. The suite printed `behavior-bench-run.test.cjs: all assertions passed` with 275 assertion lines against the 222 baseline recorded before the first edit. The strict runs printed `RESULT: PASSED` for this packet and for phase 010; the one warning in this packet is the six unfilled value tokens in the Draft `implementation-summary.md`, and phase 010 reported no warnings.
