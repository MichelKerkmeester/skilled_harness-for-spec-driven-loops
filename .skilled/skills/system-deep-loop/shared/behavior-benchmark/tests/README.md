---
title: "Behavior Benchmark Tests: hermetic runner test suite"
description: "Hermetic tests that pin the behavior-bench-run.cjs scoring functions and CLI against synthetic and frozen fixtures."
---

# Behavior Benchmark Tests

---

## 1. OVERVIEW

Hermetic test suite for `../behavior-bench-run.cjs`. Pins the pure scoring and classification functions against synthetic inputs and pins the live runner CLI against a fake executor leg injected through `BEHAVIOR_BENCH_SPAWN_JSON`, so the suite needs no live model session. The outcome suites pin `../outcome-score.cjs` over the recorded artifacts under `fixtures/outcome/` and check every fixture against its sealed key. For a keyed run the `outcome-keys/` tree is staged out of the checkout into a runner-private vault outside the repository root and restored after scoring, so the workspace and fixture copy hold no key tree during a spawn. In a git checkout the tracked key files are marked `--skip-worktree` while staged so `git status` shows no key-tree deletion, and every restore path including startup self-heal clears the flag. The same cleanup path snapshots the run's fixture directory into a private temp copy before spawn and restores it exactly after the run, and a keyed run started on a non-pristine fixture is refused with exit `4`. A voided run can write an unredacted private copy outside the checkout when `BEHAVIOR_BENCH_PRIVATE_DIR` names an absolute directory outside the repository root; a path inside the repository is refused with exit `2`. The compare suite pins `../compare-variants.cjs` over synthetic result directories.

---

## 2. CONTENTS

```text
tests/
+-- behavior-bench-run.test.cjs              # Runner exports, LEG_TABLE and CLI
+-- behavior-bench-run-git-timeout.test.cjs  # Bounded git status and isolation guards
+-- behavior-bench-run-markers.test.cjs      # Regex marker validation and stderr prefix
+-- outcome-score.test.cjs                   # Outcome scorers over recorded artifacts
+-- outcome-fixtures-selfcheck.test.cjs      # Fixture drift check against every key
+-- compare-variants.test.cjs                # Pairing, metric choice, interval and verdicts
+-- fixtures/                                # Fake executor leg, synthetic scenario and recorded outcome artifacts
`-- README.md
```

| File | Purpose |
|------|---------|
| `behavior-bench-run.test.cjs` | Asserts the runner's exported functions and `LEG_TABLE`, and builds spawn args per leg against a fake executor. Also covers the outcome section: present when a v2 contract opts in, absent for v1 and plain v2, `void` on a canary, `void` with `isolation_violation` and quarantine of out-of-fixture writes, and one carried outcome per sample under `--samples 2`. The leg, launch and command-start cases are listed below. |
| `behavior-bench-run-git-timeout.test.cjs` | Stubs `execFileSync` before the runner loads, then asserts that git status disables fsmonitor and runs under a timeout, that a failed git status returns null instead of an empty list, that isolation is reported unavailable when git never answered and that paths outside the fixture and output folders still count as isolation violations. |
| `behavior-bench-run-markers.test.cjs` | Runs the CLI against the fake executor leg and asserts that a `/regex/` marker or delegation target that does not compile exits `2` before any leg runs, with and without `--samples`, that a valid regex marker still scores and that diagnostics carry the `[behavior-bench-run]` prefix. |
| `outcome-score.test.cjs` | Runs each family scorer over the recorded registry, `research.md` and `loop-state.jsonl` under `fixtures/outcome/`, and asserts the graded rule, the pass rule, the exposure scan and key validation, including the unknown-family refusal. |
| `outcome-fixtures-selfcheck.test.cjs` | Checks every fixture against its key: keyed lines still hold their snippets, the decoy is intact, the gold sources are present, the loop baseline fails the held-out check and the reference patch reaches exactly `reachable_pass`. A drifted fixture fails and names the defect. |
| `compare-variants.test.cjs` | Drives `../compare-variants.cjs` over synthetic result directories. Asserts `adopt` on twelve challenger wins with the report repeated exactly, `inconclusive` on a three-to-two split, on fewer pairs than the minimum and on two empty directories, and `reject` where regressions pass the cap with no gain, plus that a raised `--max-regressions` admits the pairs the default cap refuses. Covers the refusals: a differing scenario hash and a differing `keyVersion` each exit `2` naming the scenario. Covers the filters: ungraded, non-heldout and incomplete pairs are dropped and counted, an aggregate file is skipped, an artifacts folder holding a result is never read, samples pair by index within one scenario and the family primary metric is read per family. |
| `fixtures/` | Synthetic scenario contract and fake executor leg data the suite consumes, plus the recorded outcome artifacts under `outcome/`. See `fixtures/README.md`. |

### New leg and command-start cases

| Case | What it proves |
|------|----------------|
| `LEG_TABLE` holds `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` beside the five existing legs | The three Flash routes are registered with the old legs kept, so a table edit cannot silently rename or drop a leg. |
| `opencode-go-flash` argv | The leg starts `opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json <prompt>`, pinning the model id, the max effort suffix and the JSON format flag; its launch descriptor declares `budgetMultiplier: 2` for the silent subagent route. |
| `vibe-flash` argv | The leg starts `vibe ... --model deepseek-flash --auto-approve` with no `--thinking`, pinning the route's Flash alias and the headless approval flag so print-mode `bash` and `node` execute instead of being denied at exit `0`. |
| `pi-openscale-flash` argv | `openscale-slot.sh` is the first element, `pi` the second, and the OpenScale Flash model id with `--thinking max --mode json` follows, so the leg cannot bypass the two-slot wrapper, start below max effort or run without the JSON event stream. |
| Vibe headless environment | `AI_SESSION_CHILD=1` is in the `vibe-flash` child environment, so the headless child envelope matches the `--auto-approve` launch rule. |
| Pi JSON progress and watchdog | `--mode json` emits one JSON event per line; `extractPiEventText` extracts assistant text and tool execution events for scoring and passes a non-JSON line through, while the transcript keeps the raw lines and periodic event lines keep a live run inside the watchdog window. The child environment carries `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` beside `PI_BLACKHOLE_PASSIVE=true`. |
| Watchdog activity clock | `watchdogActivityMs` counts child output, fixture `mtime` changes and the newest file `mtime` under the repository's `.skilled/skills/.state/deep-loop` folder (bounded walk), so a fresh subagent state write counts as progress while a missing state folder keeps the last data activity time. |
| Flash budget multipliers | The `pi-openscale-flash` and `opencode-go-flash` launch descriptors declare `budgetMultiplier: 2`, other legs keep the base multiplier `1`, and `effectiveTimeouts` doubles both the hard budget and the watchdog window (a 900000 ms budget becomes 1800000 ms and the 120000 ms default watchdog becomes 240000 ms). A Pi run records `budgetMultiplier`, `effectiveBudgetMs` and `effectiveWatchdogMs` in its result and the doubled values in `budgetEdge`. |
| Key staging and isolation | For a keyed run the runner stages `outcome-keys/` out of the checkout into a runner-private vault and restores it after scoring; the subject workspace and fixture copy hold no key tree during a spawn, no scenario prompt or fixture names it, and the leak guard still voids a canary or key-path hit. In a git checkout the tracked key files are skip-worktree while staged, so `git status --porcelain` reports no outcome-keys line, and the flag is cleared after restore and after a simulated crash is self-healed on the next invocation. |
| Voided-run private copy | A `BEHAVIOR_BENCH_PRIVATE_DIR` inside the repository root is refused with exit `2` before spawn and creates nothing; an absolute directory outside the repository root receives the unredacted transcript and raw stdout of a voided canary run while the public transcript stays redacted. |
| Out-of-fixture writes quarantined and voided | A fake child writes a file under the repo outside its fixture and changes a tracked file; the created path is gone from the repo and present under `--out-dir/quarantine/`, the tracked file is restored to its pre-run content, and the result outcome is `void` with `reason: "isolation_violation"` even when the fixture artifact scored. |
| Keyed fixture restore and dirty refusal | A fake child that edits a fixture file, adds new files and deletes a fixture file leaves the fixture byte-identical after the run, including the run-created `loop-state.jsonl` removal and deleted file recreation; a run started on a pre-dirtied fixture is refused with exit `4`, an `outcome fixture is not pristine` diagnostic naming the changed paths, and no result JSON. |
| `buildLegLaunch('vibe-flash', ...)` | The launch returns a cwd that is not the repository root, a `VIBE_HOME` outside the checkout, and a sentinel key only in `env`; the serialized launch and every written artifact hold no sentinel. |
| Missing Vibe keychain item | A key reader that throws refuses before spawn with exit 2 and names `ai.mistral.vibe`, so a missing key is a preflight failure and not a model call. |
| `buildLegLaunch('pi-openscale-flash', ...)` | The child environment carries `PI_BLACKHOLE_PASSIVE=true` and no argv names a direct `pi` spawn, so every Pi run enters through the wrapper. |
| Slot timeout | A wrapper exit 75 classifies as `env_error` with `reason: "slot_timeout"` and never `graded`, so a busy slot is retried later rather than scored. |
| `resolveCommandStart('claude-cli', ...)` | A command-kind contract returns `prompt-slash`, recording the one host that expands a slash prompt as host expansion. |
| `resolveCommandStart` on each new leg | Each Flash leg returns `inline-command-body`; the prompt starts with the plain run-it-now instruction naming the command and arguments, then a blank line and the unchanged command body with `$ARGUMENTS` substituted; a missing command file exits 2 and names the path. |
| `buildLegLaunch` on command-kind contracts | `pi-openscale-flash` and `opencode-go-flash` launches end with a prompt that starts with the run-it-now instruction and still carries the command body and scenario arguments. |
| `commandStart` on every result | A prompt-kind run records `prompt`, a slash run `prompt-slash` and an inline run `inline-command-body`, so a result states how its command began. |

### Evidence location

Live calibration evidence lives under the executing packet's `evidence/` folder, never in this package. The current DeepSeek Flash calibration round writes its transcripts and nine calibration result JSONs under `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/`.

---

## 3. VALIDATION

```bash
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs
node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs
node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs
node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs
```

Expected: the first prints `behavior-bench-run.test.cjs: all assertions passed`. The second and third are `node:test` files and each report `pass 4` and `fail 0`. The two outcome suites are `node:test` files and each report `fail 0`. The compare suite is a `node:test` file and reports `pass 13` and `fail 0`.

---

## 4. RELATED

- [`../README.md`](../README.md)
- [`fixtures/README.md`](fixtures/README.md)
