---
title: "Behavior Benchmark: shared executor-behavior contract and runner"
description: "Normative scenario contract and reference runner for scoring live executor behavior at the deep-loop command surface."
---

# Behavior Benchmark

---

## 1. OVERVIEW

Shared behavior-benchmark contract consumed by every deep-loop mode (`deep-research`, `deep-review`, `deep-loop`). `framework.md` is the single source of truth for the scenario schema, scoring rubric and classification taxonomy. `behavior-bench-run.cjs` is the reference runner that executes one scenario against one executor leg and emits a scored result JSON. Per-mode scenario packages live under each `deep-*` skill's own `behavior-benchmark/` folder and link back to `framework.md` rather than redefining the contract.

---

## 2. CONTENTS

```text
behavior-benchmark/
+-- behavior-bench-run.cjs   # Reference runner and CLI
+-- outcome-score.cjs        # Pure outcome scorer for review, research and loop runs
+-- compare-variants.cjs     # Paired incumbent and challenger comparison for a held-out metric
+-- framework.md             # Normative scenario contract and rubric
+-- outcome-fixtures/        # Frozen review, research and loop fixtures
+-- outcome-keys/            # Sealed answer keys, never named by a prompt or fixture
+-- tests/                   # Hermetic runner tests
|   `-- fixtures/            # Fake executor leg, synthetic scenario and recorded outcome artifacts
`-- README.md
```

| File | Purpose |
|------|---------|
| `behavior-bench-run.cjs` | Reference runner. Spawns an executor leg for one scenario, watches the live process against a no-progress watchdog, extracts checkpoints and delegation evidence from the transcript and scores the run against the five-dimension rubric. |
| `outcome-score.cjs` | Pure outcome scorer for review, research and loop runs. Loads a fixture's sealed key, grades the run's own artifacts, applies the graded rule and the key's pass rule and scans stdout and the scored artifacts for key exposure. A schema v2 contract opts in with `outcome: { "key_id": <id>, "family": <family> }`; the OUTCOME SCORING section of `framework.md` owns the contract. |
| `compare-variants.cjs` | Paired comparison for a proposed runtime change. Loads an incumbent and a challenger result directory, pairs the two by `scenarioId` and sample index, keeps only pairs where both sides are graded, held-out and executed, refuses with exit `2` a pair whose scenario hash or key version differs and reads the family's primary metric against the Wilson bound to print `adopt`, `reject` or `inconclusive` with the pair, `b`, `c`, tie and dropped counts. Tested by `node --test tests/compare-variants.test.cjs`. |
| `framework.md` | Normative scenario contract: v1/v2 schema, D1-D5 scoring rubric, classification taxonomy, entry-surface and clarity codes, budget policy and the outcome scoring rules. |
| `outcome-fixtures/` | The fixtures a subject may read: `ofx-review-001`, `ofx-research-001` and `ofx-loop-001`, scored by `RVO-001`, `RSO-001` and `LPO-001`. The loop fixture also carries the packet files a loop run needs, such as `goal.md`, `loop.md` and its visible tests. |
| `outcome-keys/` | `outcome-keys/<key_id>/key.json` per fixture, plus the loop's held-out test and reference patch. No prompt or fixture may name this tree: a canary or key-path hit in stdout or a scored artifact voids the run. The guard detects exposure rather than preventing it, because the subject runs with `cwd` at the repository root. See the OUTCOME SCORING section of [`framework.md`](framework.md). |
| `tests/` | Hermetic test suite for the runner and the scorer. See `tests/README.md`. |

---

## 3. CONSUMERS

Each mode's scenario package, [`../../deep-research/behavior-benchmark/behavior-benchmark.md`](../../deep-research/behavior-benchmark/behavior-benchmark.md), [`../../deep-review/behavior-benchmark/behavior-benchmark.md`](../../deep-review/behavior-benchmark/behavior-benchmark.md) and [`../../deep-loop/behavior-benchmark/behavior-benchmark.md`](../../deep-loop/behavior-benchmark/behavior-benchmark.md), links `framework.md` and invokes `behavior-bench-run.cjs` with the stable CLI contract:

```text
node behavior-bench-run.cjs --scenario <file> --leg <name> --out-dir <dir>
  [--samples <count>] [--baseline <file>] [--repo-root <dir>]
  [--timeout-ms <ms>] [--watchdog-ms <ms>]
```

Exit codes: `0` when a result JSON is written, even for a failed or killed run. `2` for bad flags, an unparseable scenario, a `/regex/` marker that does not compile, an invalid, missing or mismatched outcome key, or an unknown leg. `3` when the runner itself fails. `75` when the provider rejects the run on quota or rate limit, so the cell never ran and can be retried after the reset.

---

## 4. LEGS

`LEG_TABLE` holds the five original legs, `deepseek`, `glm-max`, `gpt-fast-med`, `gpt-fast-high` and `claude-cli`, plus three DeepSeek V4.1 Flash routes. The model family is the same on all three Flash legs; the route, its credential and its concurrency cap are what differ, so a result names the leg that produced it. A leg with no launch descriptor runs at the repository root with the parent environment.

| Leg | Route | Exact argv (prompt last) | Preflight |
|-----|-------|--------------------------|-----------|
| `opencode-go-flash` | OpenCode Go | `opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json <prompt>` | `opencode --version` is recorded against the 2.3.2 pin. A binary whose flags cannot be confirmed refuses the leg and the drift is reported, never worked around. |
| `vibe-flash` | Mistral Vibe, `deepseek-flash` alias | `vibe --prompt-file <file> --output-dir <dir> --trust --add-dir <repository root> --model deepseek-flash` with `</dev/null` semantics | `vibe --version` is recorded. The key is read at spawn from the macOS keychain item `ai.mistral.vibe`, account `MISTRAL_API_KEY`, into the child environment only; a missing item refuses before spawn with exit `2` and names the item. |
| `pi-openscale-flash` | OpenScale through Pi | `.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh pi -p --offline --model openscale/deepseek/deepseek-v4.1-flash --thinking max <prompt>` with `PI_BLACKHOLE_PASSIVE=true` | `pi --version` is recorded and the run holds one OpenScale slot. A slot-wrapper exit `75` is recorded as `env_error` with `reason: "slot_timeout"`, never as `graded`, and the runner returns `75` so the cell can be retried. |

The Vibe preflight also builds its launch: a disposable `VIBE_HOME` outside the checkout seeded from `.vibe/config.toml`, a `trusted_folders.toml` naming the scratch cwd, the repository hooks rendered into the home, and a scratch cwd inside the checkout below its root so the prompt's repository-relative fixture paths resolve. The key value never reaches argv, stdout, stderr, a transcript, a result JSON or any file under `evidence/`. No Pi launch bypasses `openscale-slot.sh`.

### Command-start modes

Every result carries `commandStart` so a reader can tell a plain prompt, host expansion and inlined workflow text apart.

| `commandStart` | Legs | Prompt sent |
|----------------|------|-------------|
| `prompt` | Any leg, prompt-kind contract | The scenario prompt, unchanged. |
| `prompt-slash` | `claude-cli` only, command-kind contract | `/<command with / replaced by :> <prompt>` as the first prompt line, because the host expands the slash form. |
| `inline-command-body` | Every other leg, including the three Flash legs | The body of `.skilled/commands/<command>.md` with its YAML frontmatter removed and `$ARGUMENTS` replaced by the scenario prompt. A missing command file exits `2` before spawn and names the path. |

### Effort rule

Every Flash leg starts at `max`: OpenCode carries `#max` on the model id, Pi passes `--thinking max`, and Vibe takes `max` from its `deepseek-flash` row and passes no `--thinking`, as its contract requires. A provider that refuses `max` is rerun at `high`, and the evidence index records the refusal and the effective effort rather than a silent downgrade. Live transcripts and result JSONs live in the executing spec packet's `evidence/` folder, never in this package.

---

## 5. TESTS

```bash
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs
node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs
node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs
node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs
```

All six run hermetically. No live model session is required. Expected: the first prints `behavior-bench-run.test.cjs: all assertions passed`, the second and third each report `pass 4` and `fail 0`, and the three `node:test` suites each report `fail 0`. See [`tests/README.md`](tests/README.md).
