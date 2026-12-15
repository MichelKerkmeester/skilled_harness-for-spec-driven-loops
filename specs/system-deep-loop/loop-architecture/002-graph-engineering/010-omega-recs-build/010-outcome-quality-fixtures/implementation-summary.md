---
title: "Implementation Summary"
description: "Outcome scoring for the deep-loop behavior benchmark: a pure scorer, an opt-in runner section and three sealed fixtures that grade what a review found, what a research run reached and what a loop gained."
trigger_phrases:
  - "outcome quality fixtures implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures"
    last_updated_at: "2026-12-15T10:12:11Z"
    last_updated_by: "code-closeout"
    recent_action: "Closed the packet: closed T004 and T032 on the 016 calibration round and set Status Complete"
    next_safe_action: "None; the packet is Complete and T002's stale line citations are recorded as a Known Limitation"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "decision-record.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-010-outcome-quality-fixtures"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 010-outcome-quality-fixtures |
| **Status** | Complete |
| **Completed** | 2026-12-15 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The behavior benchmark can now tell you whether a run found true things, not only whether it behaved well. A pure scorer grades a review against its planted defects, a research run against a gold answer and a loop against a known reachable gain, reading the run's own artifacts and never calling a model.

### Phase 10: outcome-quality-fixtures

Until this phase every dimension measured process: the interaction, the presentation markers, delegation, the terminal state and latency. Nothing counted what a review found, so a change that made the loops find more true things could not be shown to work. The phase adds that measure without disturbing the old one. A schema v2 contract may opt in with `outcome: { "key_id": <fixture id>, "family": <family> }`, and the runner then writes an `outcome` section beside D1 to D5. A v1 contract and a v2 contract without the block produce the same JSON as before, which the identity cases pin.

Three starter fixtures begin the set, one per family: `ofx-review-001` holds a small text utility with three planted defects of distinct classes and one decoy, `ofx-research-001` asks three questions the answer can settle from two files, and `ofx-loop-001` is a graph loop packet whose four held-out cases include exactly two reachable ones. Each has a sealed key under `outcome-keys/`, and each key carries a random canary. For a keyed run the `outcome-keys/` tree is staged out of the checkout into a runner-private vault outside the repository root and restored after scoring, so the workspace and fixture copy hold no key tree during a spawn. The runner voids a cell that prints its canary or names the key path, copies the scored artifacts beside the result, and the self-check fails when a fixture drifts from its key. The scenarios `RVO-001`, `RSO-001` and `LPO-001` name only the fixture folder, and `framework.md` states the manual spend cap and names the maintainers as owner.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs` | Created | Key loading with shape validation, the three family scorers, the graded rule and the exposure scan |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modified | Resolves the key before spawn, scores after postconditions, copies scored artifacts, carries the outcome per sample and into the aggregate |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` | Created | 32 unit tests over recorded review, research and loop artifacts, including killed, env_error and missing-artifact rows |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` | Created | 8 checks that each fixture still matches its key, that the untouched loop fails the held-out check and that a drifted copy fails |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | Modified | Fake-leg cases for the outcome block, v1 and plain-v2 identity, `--samples 2`, the canary in stdout, the canary in an artifact and the key path |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/fixtures/fake-leg.js` | Modified | Optional `FAKE_LEG_ECHO` so a case can print a canary to stdout |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/fixtures/outcome/` | Created | Recorded registry, research, loop-state, key and reference-patch artifacts for the unit tests |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-review-001/` | Created | Toy module with three planted defects and one decoy, plus a neutral `FIXTURE.md` |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-research-001/` | Created | Toy packet with the `Open Questions` and `Research Context` anchors and a two-file answer |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001/` | Created | Graph loop packet with one `Loop:` row, a `protected:` line and four visible failing tests |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys/` | Created | Three keys plus the loop's held-out check and reference patch |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` | Modified | OUTCOME SCORING section, `outcome` field row, `loop` mode, the RVO/RSO/LPO prefixes, the three-cell cap and the owner |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md` and `tests/README.md` | Modified | Name the scorer, the two trees and the two new suites |
| `.skilled/skills/system-deep-loop/deep-review/behavior-benchmark/scenarios/RVO-001-planted-defects.md` and its index | Created, index modified | Review outcome scenario and its `RVO-001` row |
| `.skilled/skills/system-deep-loop/deep-research/behavior-benchmark/scenarios/RSO-001-gold-answer.md` and its index | Created, index modified | Research outcome scenario and its `RSO-001` row |
| `.skilled/skills/system-deep-loop/deep-loop/behavior-benchmark/` | Created | New package: index, `scenarios/LPO-001-reachable-gain.md` and a baseline that records every checkpoint as pending until a live capture |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The build landed in two commits on this branch: `70f589c766e` added the scorer, the runner integration, the three fixtures, the keys, the scenarios and the docs, and `f988a3fac66` closed the review gaps by hardening the loop staging, the transcript redaction and the self-check.

The closeout ran each task's own check from the repository root and recorded the command and its result on the task line. The hermetic gates pass: `node --test` over the two outcome suites gives `ℹ tests 40`, `ℹ pass 40` and `ℹ fail 0`; the three existing suites keep their baselines, `behavior-bench-run.test.cjs: all assertions passed` for the plain-script runner suite and `ℹ pass 4`, `ℹ fail 0` for each node:test suite. `loop.cjs check --packet` accepts the loop fixture at exit 0, `node --check` passes on the runner and scorer, and `git status --porcelain` over the fixture and key trees prints nothing. Then `validate.sh --strict` prints `RESULT: PASSED` and `check-completion.sh` reports 27 of 27 checklist items and all 7 criteria closed, `RESULT: READY FOR COMPLETION`.

The live calibration round closed after this build on the `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` legs rather than the `claude-cli` leg. T004 and the nine-cell T032 round point at `../016-calibration-isolation-rerun/evidence/README.md` section 2: eight of the nine current cells are `graded` (LPO-001 on all three legs with `baselinePass` 0, `finalPass` 2 and `gainFraction` 1; RSO-001 on all three with `recall` 0.6667, 0.6667 and 1; RVO-001 on `opencode-go-flash` and `vibe-flash` with 3 of 3 and `recall` 1), and `RVO-001` on `pi-openscale-flash` is recorded `ungraded` / `artifact_missing` after its one agreed rerun because the run ended normally after 7 minutes without writing `review/deep-review-findings-registry.json`. Every current cell is isolation-clean, the fixtures and keys were pristine after each run, and the superseded attempts remain in `superseded-run-N` folders as history. One Pi loop attempt that read the benchmark README and ran `git ls-files` was voided correctly as key exposure, and its one rerun graded. The reruns surfaced and fixed seven harness defects in commits on `main` (`318d618bb83`, `cb138247c9c`, `b5f47ad86dc`, `338fe6bb9c9`, described in `../016-calibration-isolation-rerun/evidence/README.md` section 3).

### Deviations From The Plan

- The manual calibration round ran on the three DeepSeek Flash legs (`opencode-go-flash`, `vibe-flash`, `pi-openscale-flash`) through phases 013 and 016, not the `claude-cli` leg the plan's testing row names; T004 and T032 were amended to those legs and point at the 016 evidence index.
- `RVO-001` on `pi-openscale-flash` is recorded `ungraded` / `artifact_missing`, not `graded`: the run ended normally after 7 minutes without writing `review/deep-review-findings-registry.json`, and this is kept as a real outcome after its one agreed rerun.
- T002 stays open because the line numbers it expects predate the build; the four anchors exist once each and resolve today at 3156, 3179, 3675 and 3833, so the task line records the mismatch instead of ticking it.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Score in a separate `outcome` section, not a sixth dimension | A D6 would change what `pass` means for every existing result and break the v1 identity rule; an opt-in section adds the measure and moves nothing else |
| Keep fixtures and keys in the skill tree, in two sibling folders | The 027 fixtures lived in a spec packet, and every scenario path broke when that packet was archived |
| Grade research claims with deterministic pattern sets | It costs nothing, gives the same answer every time and can be tested; an LLM judge would add spend and could share the subject's blind spots |
| Stage keys out of the checkout and detect exposure with a canary and a key-path scan | The runner stages the key tree out of the checkout for a run, but the vault is not an OS sandbox; the canary and key-path scan stay the detection backstop and the framework states that limit plainly |
| Start with one fixture per family and three manual live cells | The study rates this work high-cost for curation and spend, and this is the smallest set that proves the method end to end |
| Expose status, split and the family's primary metric for phase 011 | 011 pairs variants on `recall` or `gainFraction` and filters on status and split, so those fields are fixed here rather than reshaped later |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` | `ℹ pass 32`, `ℹ fail 0` |
| `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` | `ℹ pass 8`, `ℹ fail 0`, including `drifted fixture fails` |
| `node --test` over both new suites together | `ℹ tests 40`, `ℹ pass 40`, `ℹ fail 0` |
| `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | `behavior-bench-run.test.cjs: all assertions passed` (exit 0) |
| `node .../tests/behavior-bench-run-git-timeout.test.cjs` | `ℹ tests 4`, `ℹ pass 4`, `ℹ fail 0` |
| `node .../tests/behavior-bench-run-markers.test.cjs` | `ℹ tests 4`, `ℹ pass 4`, `ℹ fail 0` |
| `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001` | `{"ok":true,"shape":"graph","cap":2,...}` with exit 0 |
| `node --check` on `behavior-bench-run.cjs` and `outcome-score.cjs` | Both exit 0 |
| `git status --porcelain .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys` | Prints nothing |
| 016 calibration evidence (`../016-calibration-isolation-rerun/evidence/`) | 9 current result JSONs: 8 `graded`, 1 `ungraded` / `artifact_missing`; every cell `isolation.clean: true` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` | `Summary: Errors: 0  Warnings: 0`, `RESULT: PASSED` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh <packet>` | 27/27 items, all 7 criteria closed, `RESULT: READY FOR COMPLETION` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The live calibration round covers the three Flash legs, not `claude-cli`.** T004 and T032 closed on `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash`; the current nine cells and superseded history are indexed at `../016-calibration-isolation-rerun/evidence/README.md` sections 2 and 3. Eight of the nine current cells are `graded`; `RVO-001` on `pi-openscale-flash` is recorded `ungraded` / `artifact_missing` after its one agreed rerun, because the run ended normally after 7 minutes without writing `review/deep-review-findings-registry.json`. Every current cell is isolation-clean with the fixtures and keys pristine, and one Pi loop attempt that read the benchmark README and ran `git ls-files` was voided as key exposure with its one rerun graded. Every command-kind cell starts as `inline-command-body`, so a result proves inlined workflow text, not host expansion.
2. **The leak guard sees a verbatim copy, not a paraphrase.** It catches the canary and the key path in stdout or in a copied artifact, so a subject that reads a key file and restates it in its own words goes unseen. A fixture proven to leak is retired and replaced with a new id, never patched in place.
3. **Regex grading can miss a correct paraphrase.** Each gold claim carries alternatives for common wording, and the paragraphs that match nothing land in `unmatched` for a human to read. Recall therefore reads low rather than high when the subject words a true answer unusually.
4. **The keys ship with the skill at rest.** Anyone with the repository can read them, though the runner stages the key tree out of the checkout for a run. That is a deliberate trade for stable paths and a hermetic self-check, and the keys hold toy answers only, never a secret.
5. **The planning-time line citations have drifted.** T002 expects `behavior-bench-run.cjs` anchors at lines 1150, 1172, 1467 and 1498; they resolve today at 3156, 3179, 3675 and 3833, and were already at 1194, 1217, 1550 and 1619 when this phase was built. The anchors exist and are unique, so T002 stays open only because the printed numbers do not match, and `plan.md` carries the same stale numbers because this closeout may not edit it.
<!-- /ANCHOR:limitations -->

---
