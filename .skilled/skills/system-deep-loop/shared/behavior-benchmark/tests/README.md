---
title: "Behavior Benchmark Tests: hermetic runner test suite"
description: "Hermetic tests that pin the behavior-bench-run.cjs scoring functions and CLI against synthetic and frozen fixtures."
---

# Behavior Benchmark Tests

---

## 1. OVERVIEW

Hermetic test suite for `../behavior-bench-run.cjs`. Pins the pure scoring and classification functions against synthetic inputs and pins the live runner CLI against a fake executor leg injected through `BEHAVIOR_BENCH_SPAWN_JSON`, so the suite needs no live model session. The outcome suites pin `../outcome-score.cjs` over the recorded artifacts under `fixtures/outcome/` and check every fixture against its sealed key. For a keyed run the `outcome-keys/` tree is staged out of the checkout into a runner-private vault outside the repository root and restored after scoring, so the workspace and fixture copy hold no key tree during a spawn. In a git checkout the tracked key files are marked `--skip-worktree` while staged so `git status` shows no key-tree deletion, and every restore path including startup self-heal clears the flag. Restore is crash-safe: `SIGINT` and `SIGTERM` restore the tree and launch scratch state and exit `130` and `143`; the vault marker lets `recoverOutcomeKeyTree` self-heal a tree left missing by an abrupt kill before any other startup work, and a missing tree with no recoverable marker refuses with exit `2`. The same cleanup path snapshots the run's fixture directory into a private temp copy before spawn and restores it exactly after the run, and a keyed run started on a non-pristine fixture is refused with exit `4`. A voided run can write an unredacted private copy outside the checkout when `BEHAVIOR_BENCH_PRIVATE_DIR` names an absolute directory outside the repository root; a path inside the repository is refused with exit `2`. The compare suite pins `../compare-variants.cjs` over synthetic result directories. The `OUTCOME_KEY_PATH_LITERAL` documentation drift rule and its scan scope are pinned by `.skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts`.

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
| `behavior-bench-run.test.cjs` | Asserts the runner's exported functions and `LEG_TABLE`, and builds spawn args per leg against a fake executor. Also covers the outcome section: present when a v2 contract opts in, absent for v1 and plain v2, `void` on a canary, `void` with `isolation_violation` and quarantine of out-of-fixture writes, and one carried outcome per sample under `--samples 2`. The exposure guard reads raw stdout and stderr, every Pi tool result and scored artifacts; a failed isolation probe also voids a keyed run. The leg, launch, preflight, command-start and vault crash-recovery cases are listed below. |
| `behavior-bench-run-git-timeout.test.cjs` | Stubs `execFileSync` before the runner loads, then asserts that git status disables fsmonitor and runs under a timeout, that a failed git status returns null instead of an empty list, that isolation is reported unavailable when git never answered and that paths outside the fixture and output folders still count as isolation violations. |
| `behavior-bench-run-markers.test.cjs` | Runs the CLI against the fake executor leg and asserts that a `/regex/` marker or delegation target that does not compile exits `2` before any leg runs, with and without `--samples`, that a valid regex marker still scores and that diagnostics carry the `[behavior-bench-run]` prefix. |
| `outcome-score.test.cjs` | Runs each family scorer over the recorded registry, `research.md` and `loop-state.jsonl` under `fixtures/outcome/`, and asserts the graded rule, the pass rule, the exposure scan and key validation, including the unknown-family refusal. |
| `outcome-fixtures-selfcheck.test.cjs` | Checks every fixture against its key: keyed lines still hold their snippets, the decoy is intact, the gold sources are present, the loop baseline fails the held-out check and the reference patch reaches exactly `reachable_pass`. A drifted fixture fails and names the defect. |
| `compare-variants.test.cjs` | Drives `../compare-variants.cjs` over synthetic result directories. Asserts `adopt` on twelve challenger wins with the report repeated exactly, `inconclusive` on a three-to-two split, on fewer pairs than the minimum and on two empty directories, and `reject` where regressions pass the cap with no gain, plus that a raised `--max-regressions` admits the pairs the default cap refuses. Covers the refusals: a differing scenario hash and a differing `keyVersion` each exit `2` naming the scenario. Covers the filters: ungraded, non-heldout and incomplete pairs are dropped and counted, an aggregate file is skipped, an artifacts folder holding a result is never read, samples pair by index within one scenario and the family primary metric is read per family. |
| `fixtures/` | Synthetic scenario contract and fake executor leg data the suite consumes, plus the recorded outcome artifacts under `outcome/`. See `fixtures/README.md`. |

### New leg and command-start cases

| Case | What it proves |
|------|----------------|
| `LEG_TABLE` holds `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash` beside the five existing legs | The three Flash routes are registered with the old legs kept, so a table edit cannot silently rename or drop a leg. |
| `opencode-go-flash` argv | The leg starts `opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json <prompt>`, pinning the model id, the max effort suffix and the JSON format flag; its launch descriptor declares `budgetMultiplier: 2` for the silent subagent route. |
| `vibe-flash` argv | The leg starts `vibe ... --model deepseek-flash --auto-approve` with no `--thinking`, pinning the route's Flash alias and the headless approval flag so print-mode `bash` and `node` execute instead of being denied at exit `0`. |
| `pi-opencode-go-flash` argv | `pi` is the first element, `-p --offline --model opencode-go/deepseek-v4.1-flash --thinking max --mode json` follows, so the leg pins the opencode-go Flash model, starts at max effort and runs with the JSON event stream. |
| Vibe headless environment | `AI_SESSION_CHILD=1` is in the `vibe-flash` child environment, so the headless child envelope matches the `--auto-approve` launch rule. |
| Pi JSON progress and watchdog | `--mode json` emits one JSON event per line; `extractPiEventText` extracts assistant text and tool execution events for scoring, passes a non-JSON line through, emits one canonical text line per message and one tool event per `toolCallId`, while the transcript keeps the raw lines and periodic event lines keep a live run inside the watchdog window. A realistic multi-event Pi stream replay pins the dedupe, and a Pi session event followed by a nonzero exit classifies as `crash`. The child environment carries `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` beside `PI_BLACKHOLE_PASSIVE=true`. |
| Watchdog activity clock | `watchdogActivityMs` counts child output, fixture `mtime` changes and the newest file `mtime` under the repository's `.skilled/skills/.state/deep-loop` folder (bounded depth `6` and `2000` entries), so a fresh subagent state write counts as progress and a watchdog kill with no output, fixture change or fresh state write is `stuck_no_progress`. Files modified before the run start are ignored and future mtimes are ignored, and a missing state folder keeps the last data activity time. |
| Flash budget multipliers | The `pi-opencode-go-flash` and `opencode-go-flash` launch descriptors declare `budgetMultiplier: 2`, other legs keep the base multiplier `1`, and `effectiveTimeouts` doubles both the hard budget and the watchdog window (a 900000 ms budget becomes 1800000 ms and the 120000 ms default watchdog becomes 240000 ms). A Pi run records `budgetMultiplier`, `effectiveBudgetMs` and `effectiveWatchdogMs` in its result and the doubled values in `budgetEdge`. |
| Key staging and isolation | For a keyed run the runner stages `outcome-keys/` out of the checkout into a runner-private vault and restores it after scoring; the subject workspace and fixture copy hold no key tree during a spawn, no scenario prompt or fixture names it, and the leak guard still voids a canary or key-path hit in raw stdout, stderr, every Pi tool result or a scored artifact. In a git checkout the tracked key files are skip-worktree while staged, so `git status --porcelain` reports no outcome-keys line, and the flag is cleared after restore and after a simulated crash is self-healed on the next invocation. |
| Vault crash recovery | A keyed fake-leg run killed mid-flight with `SIGTERM` (and `SIGINT`) restores the in-tree key tree, clears skip-worktree and removes the vault, exiting `130` or `143`; a `SIGKILL` leaves the marker and the next invocation self-heals the tree before other startup work; a tree missing with no marker exits `2` with a missing-tree error; a partial or altered tree or failed flag clear keeps the vault and marker, and a repeated restore is idempotent. |
| Leg binary preflight | Injectable probes accept a matching binary, version and pinned flags; a missing or drifted binary or unconfirmable flag refuses before spawn with exit `2` naming the leg and input, writing no crash result at exit `0`. |
| Sample-mode launch refusal | With `--samples 2`, a missing Vibe keychain item refuses with exit `2` instead of the runner converting the missing sample file into exit `3`. |
| `buildSpawnArgs` descriptor parity | `buildSpawnArgs` matches `buildLegLaunch` for `vibe-flash` and `pi-opencode-go-flash`, while old legs keep their spawn args. |
| Command path confinement | `resolveCommandStart` refuses an absolute path or `..` segment that escapes `.skilled/commands` with exit `2` before spawn, an error stating the path escapes `.skilled/commands` and no result JSON; a missing command file still exits `2` and names the path. |
| Vibe descriptor argv and result `commandStart` | The Vibe launch pins `--prompt-file <existing file>`, `--output-dir <existing dir>`, `--trust` and `--add-dir <repository root>`; result JSONs record `commandStart` as `prompt`, `prompt-slash` and `inline-command-body` for the three start modes. |
| Effort override | `--effort high` renders OpenCode `#high` and Pi `--thinking high`, Vibe stays max-only with no `--thinking`, results and the aggregate record `effort: "high"`, and an invalid effort exits `2` naming the allowed levels. |
| Voided-run private copy | A `BEHAVIOR_BENCH_PRIVATE_DIR` inside the repository root is refused with exit `2` before spawn and creates nothing; an absolute directory outside the repository root receives the unredacted transcript and raw stdout of a voided canary run while the public transcript stays redacted. |
| Out-of-fixture writes quarantined and voided | A fake child writes a file under the repo outside its fixture, creates a nested directory, and changes tracked files including an executable and a symlink; the created paths are gone from the repo and present under `--out-dir/quarantine/`, created empty directories are removed, the tracked files are restored to their pre-run content (including pre-existing dirty or untracked bytes) with the committed executable mode and symlink type, and the result outcome is `void` with `reason: "isolation_violation"` even when the fixture artifact scored; a keyed run whose isolation probe could not run is voided the same way. |
| Keyed fixture restore and dirty refusal | A fake child that edits a fixture file, adds new files and deletes a fixture file leaves the fixture byte-identical after the run, including the run-created `loop-state.jsonl` removal and deleted file recreation; a run started on a pre-dirtied fixture is refused with exit `4`, an `outcome fixture is not pristine` diagnostic naming the changed paths, and no result JSON. |
| `buildLegLaunch('vibe-flash', ...)` | The launch returns a cwd that is not the repository root, a `VIBE_HOME` outside the checkout, and a sentinel key only in `env`; the serialized launch and every written artifact hold no sentinel. |
| Missing Vibe keychain item | A key reader that throws refuses before spawn with exit 2 and names `ai.mistral.vibe`, so a missing key is a preflight failure and not a model call. |
| Vibe keychain failure causes | An injectable probe covers a missing keychain item, a missing `security` binary (`ENOENT`), a locked keychain, another `security` failure and an empty key output; a missing item refuses before spawn with exit `2` naming `ai.mistral.vibe`, while the other causes name the binary, lock or `security` status and stderr instead of reporting a missing item. |
| Vibe transcript redaction | A fake leg that prints the Vibe key leaves no sentinel in the transcript or result JSON, replacing it with `[redacted]`, while short numeric settings and long numeric values under non-secret names are not over-redacted. |
| Vibe launch cleanup | The disposable `VIBE_HOME` and `run-*` scratch cwd are removed after a Vibe run on every exit path, including normal exit, spawn error, watchdog kill, hard timeout and signal, even with read-only cached plugin files. |
| `buildLegLaunch('pi-opencode-go-flash', ...)` | The child environment carries `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1`, and the argv starts with a direct `pi` spawn carrying the pinned flags. |
| `resolveCommandStart('claude-cli', ...)` | A command-kind contract returns `prompt-slash`, recording the one host that expands a slash prompt as host expansion. |
| `resolveCommandStart` on each new leg | Each Flash leg returns `inline-command-body`; the prompt starts with the plain run-it-now instruction naming the command and arguments, then a blank line and the unchanged command body with `$ARGUMENTS` substituted; a missing command file exits 2 and names the path, and an absolute or `..` escaping path refuses with exit 2 and an escape diagnostic. |
| `buildLegLaunch` on command-kind contracts | `pi-opencode-go-flash` and `opencode-go-flash` launches end with a prompt that starts with the run-it-now instruction and still carries the command body and scenario arguments. |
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

Expected: the first prints `behavior-bench-run.test.cjs: all assertions passed`. The second is a `node:test` file and reports `pass 5` and `fail 0`; the third is a `node:test` file and reports `pass 4` and `fail 0`. The two outcome suites are `node:test` files and each report `fail 0`. The compare suite is a `node:test` file and reports `pass 16` and `fail 0`. The `OUTCOME_KEY_PATH_LITERAL` rule scope, literal rejection, placeholder and wildcard acceptance, runner/scorer exclusions and authored-evidence scanning are pinned by `.skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts`.

---

## 4. RELATED

- [`../README.md`](../README.md)
- [`fixtures/README.md`](fixtures/README.md)
