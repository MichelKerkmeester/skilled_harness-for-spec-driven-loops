---
title: "Behavior Benchmark Test Fixtures: synthetic scenario and golden data"
description: "Fixture data consumed by the behavior-benchmark hermetic test suites so they run without a live model session."
---

# Behavior Benchmark Test Fixtures

---

## 1. OVERVIEW

Fixture data consumed by `../behavior-bench-run.test.cjs` and `../outcome-score.test.cjs`. Provides a smoke scenario contract, a fake executor leg and recorded outcome artifacts so the hermetic suites exercise the real runner CLI and the outcome scorer without spawning a live model session.

---

## 2. CONTENTS

| File | Purpose |
|------|---------|
| `SMOKE-000-fake.md` | Hermetic smoke scenario contract (schema v1). The test repoints its `fixture` path at a runtime tmp directory and writes a scenario file from this contract before invoking the runner. |
| `fake-leg.js` | Stand-in executor leg, run as an ES module. Prints the presentation marker, emits one task-dispatch line and writes one fixture artifact, then exits 0. An optional `FAKE_LEG_ECHO` value is printed to stdout before exit, so a case can prove the outcome guard voids a run that prints a key's canary. A `FAKE_LEG_HANG` mode prints one line then idles forever to exercise the runner's watchdog kill path. |
| `outcome/` | Recorded outcome artifacts for `../outcome-score.test.cjs`. `review/` holds a key and three findings registries (all planted defects found, decoy only, empty), `research/` a key and two answers (every gold claim, one known-false claim) and `loop/` a key, a held-out check, a reference patch, a fixture copy and two `loop-state.jsonl` files (no verified row, one verified row). Each case copies the recorded files into a temp folder at the depth a real run writes. |

---

## 3. RELATED

- [`../README.md`](../README.md)
- [`../behavior-bench-run.test.cjs`](../behavior-bench-run.test.cjs)
