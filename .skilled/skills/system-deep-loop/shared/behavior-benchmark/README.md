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
+-- outcome-keys/            # Sealed answer keys, staged out of the checkout for a run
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
| `outcome-fixtures/` | The fixtures a subject may read: `ofx-review-001`, `ofx-research-001` and `ofx-loop-001`, scored by `RVO-001`, `RSO-001` and `LPO-001`. The loop fixture also carries the packet files a loop run needs, such as `goal.md`, `loop.md` and its visible tests. Before any keyed run spawns, the runner snapshots the fixture directory into a private temp copy and restores it exactly in the same cleanup path that restores the key vault, rewriting changed files, deleting run-created files and recreating deleted ones. A keyed run refuses a fixture that is not pristine with exit `4` and an `outcome fixture is not pristine` diagnostic: in a git checkout `git status --porcelain -- <fixture>` must be empty, and outside git the previous run's snapshot is the comparison when one exists. |
| `outcome-keys/` | `outcome-keys/<key_id>/key.json` per fixture, plus the loop's held-out test and reference patch. At rest the tree is committed beside `outcome-fixtures/`; for each run the key tree is staged out of the checkout into a runner-private vault outside the repository root, the runner resolves every key read from the vault, and it restores the tree after scoring on every exit path. Restore is crash-safe: `SIGINT` and `SIGTERM` handlers kill active subject process trees, restore the vault and fixture, and exit `130` and `143`. The vault marker names the original tree location, owner pid and skip-worktree paths; `recoverOutcomeKeyTree` runs before any other startup work and self-heals a missing in-tree tree from a dead owner's marker (verifying file list and hashes) or refuses with exit `2` and a clear error when neither the tree nor a recoverable marker exists; a live run's vault is left alone. In a git checkout the runner marks every tracked file under `outcome-keys/` with `git update-index --skip-worktree` right before moving the tree out and clears the bit on every restore path, including startup self-heal, so `git status --porcelain` shows no deletion while a run is live; outside git it does nothing extra. No prompt or fixture may name this tree: a canary or key-path hit in stdout or a scored artifact voids the run. **Accepted limitation:** the vault hides the working tree only; the keys stay readable through git history, and a real OS sandbox is out of scope. The leak guard is the defense: `scanForKeyExposure` voids any run whose stdout, output or scored artifact names the canary or key path, including a path learned from git history. Docs, code and test files write the placeholder `outcome-keys/<key_id>`; the `OUTCOME_KEY_PATH_LITERAL` drift rule fails a literal committed key id after `outcome-keys/` and skips only the key tree, the benchmark runner and scorer files, and machine artifacts under `specs` evidence folders (`.json`, `.jsonl`, `.txt`, `.log`, `artifacts/`, `*-artifacts/`), while authored Markdown and code there are still scanned. See the OUTCOME SCORING section of [`framework.md`](framework.md). |
| `tests/` | Hermetic test suite for the runner and the scorer. See `tests/README.md`. |

---

## 3. CONSUMERS

Each mode's scenario package, [`../../deep-research/behavior-benchmark/behavior-benchmark.md`](../../deep-research/behavior-benchmark/behavior-benchmark.md), [`../../deep-review/behavior-benchmark/behavior-benchmark.md`](../../deep-review/behavior-benchmark/behavior-benchmark.md) and [`../../deep-loop/behavior-benchmark/behavior-benchmark.md`](../../deep-loop/behavior-benchmark/behavior-benchmark.md), links `framework.md` and invokes `behavior-bench-run.cjs` with the stable CLI contract:

```text
node behavior-bench-run.cjs --scenario <file> --leg <name> --out-dir <dir>
  [--samples <count>] [--baseline <file>] [--repo-root <dir>]
  [--timeout-ms <ms>] [--watchdog-ms <ms>] [--effort max|high]
```

Exit codes: `0` when a result JSON is written, even for a failed or killed run. `2` for bad flags, an unparseable scenario, a `/regex/` marker that does not compile, an invalid, missing or mismatched outcome key, a missing key tree with no recoverable vault marker, a `BEHAVIOR_BENCH_PRIVATE_DIR` that is not an absolute path outside the repository root, a command path that escapes `.skilled/commands`, a Vibe keychain probe failure (missing item, missing `security` binary, locked keychain or other `security` error), a leg preflight refusal (missing binary, drifted version, unconfirmed pinned flag or missing Pi wrapper) or an unknown leg. `3` when the runner itself fails. `4` when a keyed run's fixture is not pristine, so the fixture must be restored before any leg runs. `75` when the provider rejects the run on quota or rate limit, or the Pi slot wrapper reports no free slot after its bounded wait, so the cell never ran and can be retried after the reset.

---

## 4. LEGS

`LEG_TABLE` holds the five original legs, `deepseek`, `glm-max`, `gpt-fast-med`, `gpt-fast-high` and `claude-cli`, plus three DeepSeek V4.1 Flash routes. The model family is the same on all three Flash legs; the route, its credential and its concurrency cap are what differ, so a result names the leg that produced it. A leg with no launch descriptor runs at the repository root with the parent environment. A launch descriptor may also declare a `budgetMultiplier` that scales the leg's hard budget and watchdog window; `opencode-go-flash` and `pi-openscale-flash` each declare `budgetMultiplier: 2`, the first because its deep-review subagents stay silent on the parent event stream while writing iteration state, the second because it waits behind the machine-wide OpenScale slot lock and streams slower.

| Leg | Route | Exact argv (prompt last) | Preflight |
|-----|-------|--------------------------|-----------|
| `opencode-go-flash` | OpenCode Go | `opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json <prompt>` with `budgetMultiplier: 2` in the launch descriptor | `opencode` resolves on `PATH`, `opencode --version` is probed and recorded (only an OpenCode v2 version is accepted; 2.3.2 is the v2 baseline), and `opencode run --help` confirms `--standalone`, `-m`, `--auto` and `--format`. A missing binary, non-v2 version or unconfirmed flag refuses before spawn with exit `2`, naming the leg and input; drift is never worked around. |
| `vibe-flash` | Mistral Vibe, `deepseek-flash` alias | `vibe --prompt-file <file> --output-dir <dir> --trust --add-dir <repository root> --model deepseek-flash --auto-approve` with `</dev/null` semantics and `AI_SESSION_CHILD=1` in the child environment | `vibe` resolves on `PATH`, `vibe --version` is probed and recorded against `vibe 3.2.1`, and `vibe --help` confirms `--prompt-file`, `--output-dir`, `--trust`, `--add-dir`, `--model` and `--auto-approve`. A missing binary, drifted version or unconfirmed flag refuses before spawn with exit `2`, naming the leg and input. The launch also reads the macOS keychain item `ai.mistral.vibe`, account `MISTRAL_API_KEY`, into the child environment only; a missing item refuses before spawn with exit `2` naming `ai.mistral.vibe`, while a missing `security` binary, a locked keychain or another `security` failure refuses with exit `2` and names the actual cause with status or stderr. |
| `pi-openscale-flash` | OpenScale through Pi | `.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh pi -p --offline --model openscale/deepseek/deepseek-v4.1-flash --thinking max --mode json <prompt>` with `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0`, `AI_SESSION_CHILD=1`, a bounded `OPENSCALE_SLOT_WAIT` (420 s cap, shorter whole-second value kept) and `budgetMultiplier: 2` in the launch descriptor | `pi` resolves on `PATH`, `pi --version` is probed and recorded against `1.10.0`, `pi --help` confirms `-p`, `--offline`, `--model`, `--thinking` and `--mode`, and the `openscale-slot.sh` wrapper path resolves. A missing binary, drifted version, unconfirmed flag or missing wrapper refuses before spawn with exit `2`, naming the leg and input. The run holds one OpenScale slot; only a wrapper no-slot timeout (exit `75`, stderr `openscale-slot: no slot free after`, no child output) is recorded as `env_error` with `reason: "slot_timeout"`, never as `graded`, and the runner returns `75` so the cell can be retried; a child that exits `75` through the wrapper is classified by its own cause. |

The Vibe launch descriptor also builds its launch: a disposable `VIBE_HOME` outside the checkout seeded from `.vibe/config.toml`, a `trusted_folders.toml` naming the scratch cwd, the repository hooks rendered into the home, and a scratch cwd inside the checkout below its root so the prompt's repository-relative fixture paths resolve. The disposable home and scratch cwd are removed on every exit path, and every child stdout/stderr line is redacted of launch secret values before it reaches the transcript, `stdoutText`, a result JSON or any captured artifact. The key value never reaches argv, stdout, stderr, a transcript, a result JSON or any file under `evidence/`. No Pi launch bypasses `openscale-slot.sh`.

### Headless leg rules

- **Vibe headless approval**: `--auto-approve` is in the `vibe-flash` argv so print-mode `bash` and `node` commands execute instead of being denied by the default `accept-edits` policy at exit `0`, and `AI_SESSION_CHILD=1` is in its child environment. `--prompt-file`, `--output-dir`, `--trust`, `--add-dir <repository root>`, `--model deepseek-flash` and the closed stdin stay, and no `--thinking` is passed.
- **Vibe keychain failures and cleanup**: `readVibeKey` distinguishes a missing keychain item (status `44` or a "could not be found" stderr) from a missing `security` binary (`ENOENT`), a locked keychain ("keychain is locked" or "user interaction is not allowed") and any other `security` failure, naming the cause with status or stderr; the probe is injectable for tests. A missing item still refuses before spawn with exit `2` and names `ai.mistral.vibe`, while an empty key output refuses and names the account. The disposable `VIBE_HOME` and `run-*` scratch cwd are removed on every exit path, and launch secrets are redacted from every child stdout/stderr line before the transcript, `stdoutText`, result JSON or captured artifact.
- **Pi JSON progress and watchdog**: `pi-openscale-flash` passes `--mode json` after `--thinking max`, so Pi emits one JSON event per line. `extractPiEventText` normalizes assistant text and tool execution events into the lines the marker, refusal, dispatch and scoring checks read, while the transcript keeps the raw event lines. Every raw event line counts as progress activity, so periodic events keep a live run inside the watchdog window, while a silent run still hits it. Because Pi waits behind the machine-wide two-slot OpenScale lock and streams slower, its launch descriptor sets `budgetMultiplier: 2`: the runner doubles both the resolved hard budget and the no-progress watchdog window (the 120000 ms default becomes 240000 ms, and a 900000 ms scenario budget becomes 1800000 ms) and records `budgetMultiplier`, `effectiveBudgetMs` and `effectiveWatchdogMs` in the result, beside the effective values in `budgetEdge`. `openscale-slot.sh` stays first in argv and every Pi run goes through the two-slot wrapper.
- **Pi slot wait and timeout**: the `pi-openscale-flash` child environment sets `OPENSCALE_SLOT_WAIT` to a whole number of seconds capped at `420` (below the `480` s scenario watchdog), keeping a shorter whole-second operator value. Only a wrapper no-slot timeout (exit `75`, stderr `openscale-slot: no slot free after`, no child stdout and no spawn error) is `env_error` with `reason: "slot_timeout"` and returns `75`; a child that exits `75` through the wrapper is classified by its own cause and never mislabeled as a slot timeout, and neither is ever `graded`.
- **Watchdog activity and OpenCode Go budget**: the no-progress watchdog resets on any of three signals: a new child output event, a file `mtime` change inside the run's watched fixture, or the newest file `mtime` under `<repository root>/.skilled/skills/.state/deep-loop` when that folder exists. The state-folder walk is bounded (depth 6, 2000 entries), counts only files modified after the run started, and clamps future mtimes to now, so pre-existing or skewed state cannot keep a stalled run alive while a fresh subagent iteration write counts as progress; a watchdog kill for a full effective window with none of these signals is `stuck_no_progress`. `opencode-go-flash` declares `budgetMultiplier: 2` for that same silent-subagent reason, so its effective hard budget and watchdog window double and are recorded in the result beside the effective `budgetEdge` values.
- **Key staging and crash recovery**: the sealed key tree is staged out of the checkout into a runner-private vault outside the repository root for each run and restored after scoring on every exit path. `SIGINT` and `SIGTERM` handlers kill active subject process trees, wait briefly for them to exit, run the vault, fixture and launch cleanups, and exit `130` and `143`. The vault marker records the original location, owner pid and marked skip-worktree paths; `recoverOutcomeKeyTree` runs before any other startup work, self-heals a missing in-tree tree from a dead owner's marker after verifying file list and content hashes, ignores a stale marker only after that verification when the tree exists, leaves a live run's vault alone, and refuses with exit `2` and a clear error naming the missing key tree when neither the tree nor a recoverable marker exists. A failed verification or flag clear keeps the vault and marker instead of losing keys, and a repeated restore is idempotent. In a git checkout the tracked key files are marked `--skip-worktree` before the tree leaves the checkout and every restore path clears the bit with `--no-skip-worktree`; outside git the runner does nothing extra. No prompt or fixture names it, and a canary or key-path hit still voids the run. **Accepted limitation:** the vault hides the working tree only; the keys stay readable through git history, and a real OS sandbox is out of scope. The leak guard sees the key path in any such command or artifact and is the defense; docs, code and test files use `outcome-keys/<key_id>` under the `OUTCOME_KEY_PATH_LITERAL` rule.
- **Voided-run private copy**: when `BEHAVIOR_BENCH_PRIVATE_DIR` is set to an absolute path outside the repository root, a run whose outcome is `void` also writes an unredacted copy of its transcript (`<scenario>-<leg><sample suffix>.transcript.jsonl`) and its raw stdout (`<scenario>-<leg><sample suffix>.stdout.txt`) into that directory for operator diagnosis. The public transcript beside the result stays redacted, no copy is written without the environment variable, and a relative path or a path inside the repository root is refused before spawn with exit `2`. The private path is not recorded in the result JSON.
- **Isolation quarantine**: a keyed run whose isolation check finds paths written outside its fixture and output directory is voided with `outcome.status: "void"` and `outcome.reason: "isolation_violation"`, so the cell is never read as graded. Each created path is moved under `--out-dir/quarantine/` instead of being deleted, and any changed tracked file is restored from its pre-run content.

### Command-start modes

Every result carries `commandStart` so a reader can tell a plain prompt, host expansion and inlined workflow text apart.

| `commandStart` | Legs | Prompt sent |
|----------------|------|-------------|
| `prompt` | Any leg, prompt-kind contract | The scenario prompt, unchanged. |
| `prompt-slash` | `claude-cli` only, command-kind contract | `/<command with / replaced by :> <prompt>` as the first prompt line, because the host expands the slash form. |
| `inline-command-body` | Every other leg, including the three Flash legs | A plain run-it-now instruction naming the command and its arguments, a blank line, then the body of `.skilled/commands/<command>.md` with its YAML frontmatter removed and `$ARGUMENTS` replaced by the scenario prompt unchanged. A missing command file exits `2` before spawn and names the path; an absolute path or `..` segment that escapes `.skilled/commands` exits `2` before spawn and states that the command path escapes `.skilled/commands`. |

### Effort rule

`--effort max|high` selects the reasoning effort for the Flash calibration legs (default `max`). OpenCode Go carries the effort as the `#effort` suffix on the model id (`opencode-go/deepseek-v4.1-flash#high`), Pi passes `--thinking <effort>`, and Vibe stays on its max-only `deepseek-flash` roster with no `--thinking`. The effective effort for the leg is recorded as `effort` in each result JSON and in the aggregate. A provider that refuses `max` is rerun with `--effort high`, and the evidence index records the refusal and the effective effort rather than a silent downgrade. Live transcripts and result JSONs live in the executing spec packet's `evidence/` folder, never in this package. The current DeepSeek Flash calibration round writes its evidence under `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/`.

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
