---
title: "Behavior Benchmark Tests: hermetic runner test suite"
description: "Hermetic tests that pin the behavior-bench-run.cjs scoring functions and CLI against synthetic and frozen fixtures."
---

# Behavior Benchmark Tests

---

## 1. OVERVIEW

Hermetic test suite for `../behavior-bench-run.cjs`. Pins the pure scoring and classification functions against synthetic inputs and pins the live runner CLI against a fake executor leg injected through `BEHAVIOR_BENCH_SPAWN_JSON`, so the suite needs no live model session. The outcome suites pin `../outcome-score.cjs` over the recorded artifacts under `fixtures/outcome/` and check every fixture against its sealed key. The compare suite pins `../compare-variants.cjs` over synthetic result directories.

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
| `behavior-bench-run.test.cjs` | Asserts the runner's exported functions and `LEG_TABLE`, and builds spawn args per leg against a fake executor. Also covers the outcome section: present when a v2 contract opts in, absent for v1 and plain v2, `void` on a canary and one carried outcome per sample under `--samples 2`. |
| `behavior-bench-run-git-timeout.test.cjs` | Stubs `execFileSync` before the runner loads, then asserts that git status disables fsmonitor and runs under a timeout, that a failed git status returns null instead of an empty list, that isolation is reported unavailable when git never answered and that paths outside the fixture and output folders still count as isolation violations. |
| `behavior-bench-run-markers.test.cjs` | Runs the CLI against the fake executor leg and asserts that a `/regex/` marker or delegation target that does not compile exits `2` before any leg runs, with and without `--samples`, that a valid regex marker still scores and that diagnostics carry the `[behavior-bench-run]` prefix. |
| `outcome-score.test.cjs` | Runs each family scorer over the recorded registry, `research.md` and `loop-state.jsonl` under `fixtures/outcome/`, and asserts the graded rule, the pass rule, the exposure scan and key validation, including the unknown-family refusal. |
| `outcome-fixtures-selfcheck.test.cjs` | Checks every fixture against its key: keyed lines still hold their snippets, the decoy is intact, the gold sources are present, the loop baseline fails the held-out check and the reference patch reaches exactly `reachable_pass`. A drifted fixture fails and names the defect. |
| `compare-variants.test.cjs` | Drives `../compare-variants.cjs` over synthetic result directories. Asserts `adopt` on twelve challenger wins with the report repeated exactly, `inconclusive` on a three-to-two split, on fewer pairs than the minimum and on two empty directories, and `reject` where regressions pass the cap with no gain, plus that a raised `--max-regressions` admits the pairs the default cap refuses. Covers the refusals: a differing scenario hash and a differing `keyVersion` each exit `2` naming the scenario. Covers the filters: ungraded, non-heldout and incomplete pairs are dropped and counted, an aggregate file is skipped, an artifacts folder holding a result is never read, samples pair by index within one scenario and the family primary metric is read per family. |
| `fixtures/` | Synthetic scenario contract and fake executor leg data the suite consumes, plus the recorded outcome artifacts under `outcome/`. See `fixtures/README.md`. |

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
