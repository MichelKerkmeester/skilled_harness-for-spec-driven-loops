---
title: "Implementation Plan: Phase 10: outcome-quality-fixtures"
description: "This phase adds outcome scoring to the deep-loop behavior benchmark. A pure scorer module grades planted-defect reviews, gold-answer research runs and a known-gain loop from the run's own artifacts, the runner writes the score as a separate result section and three small sealed fixtures start the set."
trigger_phrases:
  - "outcome quality fixtures plan"
  - "outcome scorer plan"
  - "planted defect fixture plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: outcome-quality-fixtures

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, JSON and Markdown |
| **Framework** | Node test runner and the plain-script runner test |
| **Storage** | Result JSON files in `--out-dir`, frozen fixture folders and key folders in the skill tree |
| **Testing** | `node --test` over the new outcome suites, the three existing behavior-bench suites, then strict spec validation |

### Overview
A new module `outcome-score.cjs` reads a fixture's sealed key and the run's own artifacts and returns one outcome record. `behavior-bench-run.cjs` calls it once per sample when a schema v2 contract opts in, writes it as an `outcome` section beside D1 to D5 and copies the scored artifacts so a result can be scored again after the fixture restore. Three starter fixtures, one per family, plus a drift self-check and a canary scan make the scores worth trusting, and the hermetic suites prove all of it without a live model.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` before the first edit.
- [ ] The two node:test suites `behavior-bench-run-git-timeout.test.cjs` and `behavior-bench-run-markers.test.cjs` each print `ℹ pass 4` and `ℹ fail 0`.
- [ ] The R9 row resolves: `rg -n '^\| R9 ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints line 118.
- [ ] Phase 011's plan names `outcome.metrics` with `recall` and `gainFraction` as its inputs: `rg -n 'gainFraction' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels/plan.md` prints line 65.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0`.
- [ ] The three existing behavior-bench suites still print their baseline results.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Opt-in scorer beside the rubric.

### Key Components
- **`outcome-score.cjs`** (new, pure, `node:` built-ins only): `loadOutcomeKey(keyPath)` validates the key and refuses an unknown family. `scoreReviewOutcome(key, artifacts)` matches `openFindings[]` by file suffix and `[start, end]` line window, counts each planted defect once, counts decoy hits and keeps other findings as `unmatched`. `scoreResearchOutcome(key, artifacts)` checks each gold claim's pattern set within one paragraph of `research/research.md`, counts known-false claims as `contradictions` and reports `recall` as gold claims reached over gold claims. `scoreLoopOutcome(key, artifacts)` runs the key's held-out check in the fixture copy under a 60-second timeout, reads `loop-state.jsonl` for verified work rows, compares the pass count with `baseline_pass` and `reachable_pass` and reports `gainFraction` as (finalPass - baselinePass) / (reachablePass - baselinePass). `scanForKeyExposure(key, texts)` looks for the canary and the key path. `scoreOutcome(contract, ctx)` dispatches and applies the graded rule.
- **`behavior-bench-run.cjs`**: the contract names its key by id as `outcome: { "key_id": <fixture id>, "family": <family> }`, and the runner resolves it to `outcome-keys/<key_id>/key.json`: at rest the tree sits beside `behavior-bench-run.cjs`, and for each run the key tree is staged out of the checkout into a runner-private vault outside the repository root and the key is resolved from the vault, so no scenario carries the key path. `runOnce` and `runSamples` both load the key before spawn, beside `invalidRegexMarker`, so a bad key is a contract error (exit 2) with one sample or many. `runOnce` then after postconditions [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1467] calls `scoreOutcome`, copies the scored files into `--out-dir/<scenario>-<leg><sample suffix>-artifacts/`, using the same `sampleSuffix(sampleIndex, sampleCount)` as `resultFilePath`, and adds `outcome` to the result object [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1498-1521]. `summarizeSampleResult` [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1150-1170] carries it per sample and `aggregateV2Sections` [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1172-1206] adds counts and the per-sample list.
- **Fixture and key trees**: `outcome-fixtures/<id>/` holds only what the subject may see. At rest `outcome-keys/<id>/key.json` holds planted windows, decoys, claim patterns, the held-out command, `canary`, `split`, `key_version`, `authored` and `owner`; for each run the runner stages the key tree out of the checkout and restores it after scoring. The loop key folder also holds the held-out test and the reference patch.
- **Scenarios**: `RVO-001` and `RSO-001` in the existing packages, `LPO-001` in a new `deep-loop/behavior-benchmark/` package laid out as the framework requires [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:330-334].

### Data Flow
The runner parses the contract, loads the key and spawns the leg with the prompt, which names only the fixture path. The loop writes its artifacts into the fixture. After the run the runner hands the artifact paths, stdout and terminal state to `scoreOutcome`. The scorer first scans for exposure, then checks the graded rule, then scores the family and sets `passed` from the key's pass rule. The runner copies the scored files out, writes the result and the operator's restore recipe then cleans the fixture [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:306-316].

Code comments carry no task ids, finding ids or spec paths. They state the durable reason only, such as why a decoy hit is not a false finding of an unplanned issue.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `shared/behavior-benchmark/behavior-bench-run.cjs` | Scores D1 to D5 and classifies | Update: call site, artifact copy, sample and aggregate carry | Fake-leg tests for outcome, identity and canary |
| `shared/behavior-benchmark/outcome-score.cjs` | Does not exist | Create | `outcome-score.test.cjs` |
| `shared/behavior-benchmark/framework.md` | Normative contract | Update | `rg -n 'OUTCOME SCORING|RVO|LPO' framework.md` |
| RVB and RSB scenarios | Process scenarios | Unchanged, not consumers of `outcome` | Existing suites unchanged |
| Phase 011 `compare-variants.cjs` (planned) | Will read per-sample results | Consumer of `outcome.metrics` (`recall` for review and research, `gainFraction` for loop), `outcome.status`, `outcome.split` (kept only when `heldout`), `outcome.keyId` and `outcome.keyVersion` | ADR-006 field list |
| `deep-loop/scripts/loop.cjs` | Owns `loop-state.jsonl` rows | Unchanged, read only by the loop scorer | Self-check runs the reference patch through a real state file |

Required inventories:
- Consumers of the result shape: `rg -n 'schemaVersion|classification' .skilled/skills/system-deep-loop --glob '*.cjs' --glob '*.md'`. Each must tolerate an extra `outcome` key on opted-in v2 results only.
- Matrix axes: schema (v1, v2 without outcome, v2 with outcome), family (review, research, loop), terminal state (natural, killed, crash, env_error), artifact (present, missing, empty), exposure (none, canary, key path), samples (1, more than 1).
- Algorithm invariant: an outcome is `graded` only when the run terminated naturally, the scored artifact was read and no exposure was found, and a `graded` outcome is the same for the same artifacts and key.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the three suite baselines, confirms the result object and sample functions at their cited lines and checks that `/deep:loop` can bind a fixture packet with `--spec-folder`.

Implementation follows `tasks.md` in five work packages. WP1 builds the scorer against recorded artifacts. WP2 wires it into the runner with the identity tests. WP3 authors the three fixtures, keys and scenarios. WP4 adds the canary scan and the self-check. WP5 writes the framework, README and index text with the spend cap and owner.

Verification reruns every suite, runs `loop.cjs check --packet` on the loop fixture and then makes one manual calibration round of three live cells on the `claude-cli` leg, with evidence kept in the executing spec packet.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Three family scorers, the graded rule, the pass rule, the exposure scan and key validation | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` |
| Unit | Every fixture still matches its key, the loop baseline fails the held-out check and the reference patch reaches exactly `reachable_pass` | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` |
| Integration | Fake-leg runs: outcome present when opted in, absent for v1 and plain v2, `void` on canary, per-sample carry under `--samples 2` | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` |
| Regression | Existing timeout and marker behavior | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs` and `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs` |
| Contract | The loop fixture is a valid loop packet | `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001` exits 0 |
| Manual | One live round of `RVO-001`, `RSO-001` and `LPO-001` | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs --scenario <file> --leg claude-cli --out-dir <executing packet>/evidence` |
| Packet | This folder passes its own gates | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures --strict` |

Each public surface gets a happy path and one edge case. The review scorer is proven with all three defects found and with only the decoy hit. The research scorer is proven with every gold claim and with a known-false claim. The loop scorer is proven with the reference patch and with the untouched fixture. The runner is proven with an opted-in contract and with a v1 contract that must stay unchanged. The live round is a calibration, not a gate, and a contested cell follows the existing 3-sample rule [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:259-269].
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js and the three behavior-bench suites | Internal | Available, all green at HEAD | No change can be shown safe |
| `loop.cjs` R1 to R4 rules (`protected:`, baseline rows, failure cap) | Internal | Built | The loop fixture could pass by editing its visible tests |
| `/deep:review` findings registry and `/deep:research` `research.md` | Internal | Available | The review and research scorers have nothing to read |
| A `claude-cli` leg for the calibration round | External | Operator's account | Only the manual round waits, the hermetic gates do not |
| Phase 001 | Internal | Builds before this phase, the only phase this one waits on in the parent build graph | `LPO-001` and T004 rely on its `--no-review` stop rule |
| Phase 011 | Internal | Starts after this phase, 003 and 008 are built (full order in the parent spec) | Consumes the fields ADR-006 fixes, does not block this phase |

No new package dependency is planned. The scorer uses `node:fs`, `node:path`, `node:child_process` and `node:crypto` only.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A v1 or plain v2 result changes shape, an existing suite result drops or the loop held-out check touches a path outside its fixture copy.
- **Procedure**: Revert the `behavior-bench-run.cjs` call site in one commit, which leaves every existing scenario as it was. The scorer module, fixtures, keys and scenarios are additive and can stay or go in a second revert. Rerun the three existing suites to confirm the baseline results.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 ──► WP2 ──► WP3 ──► WP4 ──► WP5 ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | WP1 |
| WP1 scorer module | Setup | WP2 and WP3 |
| WP2 runner integration | WP1 | WP4 |
| WP3 fixtures, keys and scenarios | WP1 | WP4 |
| WP4 leak guard and self-check | WP2 and WP3 | WP5 |
| WP5 docs, spend cap and owner | WP4 | Verification |
| Verification | WP5 | Phase 011 |
<!-- /ANCHOR:phase-deps -->
