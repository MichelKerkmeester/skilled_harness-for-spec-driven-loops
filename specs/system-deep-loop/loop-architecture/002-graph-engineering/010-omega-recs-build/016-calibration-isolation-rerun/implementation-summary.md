---
title: "Implementation Summary"
description: "The calibration round is now isolation-clean and result-backed: the sealed key tree stays out of the subject's reach during a run, the Vibe and Pi legs run headless, eight of nine current cells are graded with the ninth recorded as artifact_missing, and every superseded attempt stays in history with its reason."
trigger_phrases:
  - "calibration isolation rerun implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun"
    last_updated_at: "2026-12-16T06:00:29Z"
    last_updated_by: "generate-context"
    recent_action: "Alignment round 2 and Vibe 1214 row removal pushed"
    next_safe_action: "Run alignment pass 3 and fix in-scope findings"
    packet_purpose: "Purpose: Put the sealed keys out of subject reach for the duration of a run without losing the leak guard, give the Vibe and Pi legs the headless flags their contracts require, rerun all nine calibration cells strictly one at a time into a result-backed evidence index under this packet, and amend phase 01..."
    blockers: []
    key_files:
      - "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/implementation-summary.md"
      - ".skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs"
    session_dedup:
      fingerprint: "sha256:dbf7facca211dd7908ca7b5fe02bea2b49b07203a805852feb41f26db69520d4"
      session_id: "closeout-016-calibration-isolation-rerun"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "fe505444-3422-47a2-8ca9-49214234941c"
      workspace: "/Users/michelkerkmeester/worktrees/public/726-omega-recs-build"
      savedAt: "2026-12-16T06:00:29Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 95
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
| **Spec Folder** | 016-calibration-isolation-rerun |
| **Status** | Complete |
| **Completed** | 2026-12-15 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The calibration round now proves what it reports. While a keyed benchmark run is live the sealed key tree is staged out of the checkout into a runner-private vault outside the repository root and restored afterward on every exit path, the Vibe and Pi legs run headless the way their dispatch contracts require, and the nine current cells sit under this packet's `evidence/` folder with an index derived from their result files. The calibration ran on 2026-12-14 and 2026-12-15 before the OpenScale retirement, and the evidence keeps the recorded `pi-openscale-flash` leg name; at HEAD the Pi leg is `pi-opencode-go-flash` on `opencode-go/deepseek-v4.1-flash`, a direct `pi` spawn with no slot wrapper and no slot-timeout class, and `buildLegLaunch('pi-openscale-flash', ...)` returns null. Eight of the nine current cells are `graded`; `RVO-001` on the recorded `pi-openscale-flash` leg is `ungraded` / `artifact_missing`, recorded with its exact reason after one agreed rerun, and every current cell is isolation-clean with the fixtures and committed key tree pristine.

### Phase 16: calibration-isolation-rerun

The runner stages `outcome-keys/` into a vault before spawn, resolves every key read from the vault and restores the tree in `finally`, on `SIGINT` and `SIGTERM`, and from an earlier marker on startup. While the tree is staged, tracked key files are marked `skip-worktree` so `git status` does not print their deletion. A keyed fixture is snapshotted, restored and checked pristine, and a run that writes outside its fixture is voided with `isolation_violation` and quarantined. The Vibe leg adds `--auto-approve`, `AI_SESSION_CHILD=1` and closed stdin; the Pi leg adds `--mode json` with `extractPiEventText` feeding scoring and each raw event line counting as watchdog activity. The runner also adds leg binary/version preflight, descriptor-backed `buildSpawnArgs`, sample-mode refusal exit preservation, transcript secret redaction that ignores short numeric values, Vibe temp cleanup, keychain cause reporting, command path confinement, an `--effort max|high` override recorded in results, and deep-loop state writes counted as progress with the OpenCode Go budget and watchdog doubled. At HEAD the Pi leg is `pi-opencode-go-flash` with a direct `pi` spawn, `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0`, `AI_SESSION_CHILD=1` and `budgetMultiplier: 2`; the merged-main OpenScale retirement removed the pre-retirement slot wrapper, `OPENSCALE_SLOT_WAIT` and the `slot_timeout` class, and a child exiting 75 is crash-labeled by its own cause.

The nine-cell rerun found seven harness defects beyond the original plan and fixed each in its own commit on `main`: loop fixtures edited in place, runs writing outside the fixture, over-eager redaction, the staged key tree visible as a git deletion, inline command bodies read as documentation, a test file spelling real sealed-key paths, and the watchdog killing a silent review subagent. The false-void doc gap was closed with the `OUTCOME_KEY_PATH_LITERAL` drift rule and the placeholder `outcome-keys/<key_id>` in docs. Phase 010's T004 and T032 evidence notes point at this packet's evidence index.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modified | Key vault staging, restore, signal handlers, startup recovery and skip-worktree hiding; fixture snapshot, restore and pristine gate; `isolation_violation` quarantine; Vibe headless launch; Pi JSON event extraction and headless env; leg preflight; descriptor-backed spawn args; sample refusal exit; transcript redaction; Vibe cleanup; keychain cause reporting; command confinement; effort override; deep-loop state writes as progress. The later OpenScale retirement removed the slot wrapper, slot wait and slot-timeout class and renamed the Pi leg to `pi-opencode-go-flash` |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | Modified | Isolation, vault crash recovery, Vibe and Pi launch/parser/watchdog, preflight, sample refusal, redaction, cleanup, keychain, child-exit-75 classification, command path, commandStart, effort and progress assertions, with no slot wrapper or slot timeout at HEAD |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md`, `framework.md`, `tests/README.md` | Modified | Key staging, skip-worktree, pristine gate, Vibe and Pi rules, preflight probes, effort fallback and evidence location; the retirement removed the Pi wrapper and slot wait from the current docs |
| `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`, `runtime/tests/unit/check-documentation-drift.vitest.ts` | Modified | `OUTCOME_KEY_PATH_LITERAL` rule and tests, scanning code and tests as well as Markdown |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/feature-catalog.md` | Modified | Eight `stopReason` values in `STOP_REASONS` |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation/spec.md`, `tasks.md`, `010-outcome-quality-fixtures/{spec,plan,tasks,acceptance-criteria,decision-record,implementation-summary}.md`, `011-benchmark-and-experiment-labels/tasks.md`, `013-deepseek-calibration-legs/{acceptance-criteria.md,evidence/README.md}`, parent `spec.md` | Modified | Key-location wording, T004 and T032 evidence amendments to the 016 index, Phase 013 overlap and nine-result count corrections, parent `Remaining` row and phase 010 closure wording |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/{spec,plan,tasks,acceptance-criteria,implementation-summary}.md` | Modified | Packet requirements, plan, tasks, criteria and closeout |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/` | Created | Nine current result JSONs and transcripts, superseded attempts in `superseded-run-N`, artifact folders and the result-backed `README.md` index |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The phase landed on `main` in one plan commit and five implementation commits: `d9be514a517` planned the packet and corrected the key-location and stale-doc statements; `e86d1898d3d` added the key vault, Vibe `--auto-approve`, Pi `--mode json`, the preflight, descriptor-backed spawn args, sample refusal exit, redaction, command confinement, Vibe cleanup and the doc key-path rule; `318d618bb83` added fixture snapshot/restore/pristine gate, `isolation_violation` quarantine, numeric-safe redaction and the doubled Pi budget; `cb138247c9c` hid the staged key tree from git and added the run-it-now preface; `b5f47ad86dc` replaced synthetic test ids and widened the drift rule to code and tests; and `338fe6bb9c9` counted deep-loop state writes as progress and doubled the OpenCode Go budget and watchdog window.

The rerun then ran the nine cells strictly one at a time before the OpenScale retirement, on the then-current `pi-openscale-flash` leg. Earlier attempts stay under `superseded-run-N` beside the current cells and are listed with their reasons in `evidence/README.md` section 3. The first round produced `key_exposure` voids, a fixture contamination and an isolation write outside the fixture; each was superseded after its fix. One genuine void remains as history: a Pi loop attempt read the benchmark README and ran `git ls-files`, and the guard voided it correctly; its one rerun is the current graded `LPO-001` recorded `pi-openscale-flash` cell. The `RVO-001` `opencode-go-flash` cell hit the 30-minute hard timeout mid-iteration-2 and graded 3 of 3 with recall 1 on a 60-minute budget; `RVO-001` on the recorded `pi-openscale-flash` leg timed out twice before its one agreed rerun ended normally after 7 minutes with `artifact_missing` and no registry, recorded as a real outcome.

Closeout reran the packet's verifies and the final gate. The runner suite printed `behavior-bench-run.test.cjs: all assertions passed` with 502 assertion lines, the other behavior-benchmark suites and `outcome-score.test.cjs` passed with `fail 0`, contract drift printed `[CONTRACT DRIFT] OK commands=2`, documentation drift printed `"errors": []` at exit 0, `validate.sh --strict` printed `RESULT: PASSED` on this packet and phase 010, and `check-completion.sh` printed `RESULT: READY FOR COMPLETION`. The host's `/usr/bin/git` shim refused the Xcode license during closeout, so the git-dependent test and validation commands ran with the working CommandLineTools git first on `PATH`; no file changed for that.

### Deviations From The Plan

- The rerun took 14 superseded result attempts plus one transcript-only Vibe attempt before the nine current cells were settled. The plan anticipated nine cells once; the harness defects and the two agreed reruns produced the history now kept under `superseded-run-N`. No fixtures, keys or Phase 013 evidence were edited.
- The plan's `RVO-001` budget was the 900000 ms scenario budget; the final `opencode-go-flash` cell records `budgetMultiplier` 2 with `effectiveBudgetMs` 3600000 (60 minutes) after the 30-minute attempt timed out mid-iteration-2.
- The `RVO-001` cell recorded on the pre-retirement `pi-openscale-flash` leg remains `ungraded` / `artifact_missing`; the packet closes because every leg has at least one graded cell (`LPO-001` and `RSO-001` on all three legs, `RVO-001` on `opencode-go-flash` and `vibe-flash`) and the non-graded reason is recorded verbatim. At HEAD the Pi leg is `pi-opencode-go-flash` and the recorded result files keep their `pi-openscale-flash` leg name unchanged.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Stage the sealed key tree into a runner-private vault outside the checkout (ADR-001) | The committed keys stay in git for the hermetic self-check and fresh checkouts, while the subject's cwd and fixture copy hold no key tree during a spawn; the leak guard stays detection-only as the backstop |
| Keep the textual `outcome-keys/<key_id>` marker in the leak guard (ADR-002) | The guard catches a run that prints or copies the key path learned from docs or model output; changing the marker would weaken existing tests and results |
| Give the Vibe leg `--auto-approve` and `AI_SESSION_CHILD=1` (ADR-003) | Print-mode `accept-edits` denies bash with an exit-0 refusal, which produced the missing-artifact cells; the headless contract names the flag |
| Give the Pi leg `--mode json` and normalize its event stream (ADR-004) | JSON events emit progress for the watchdog while keeping scoring and transcript behavior; a raised leg-specific watchdog would hide a stuck run. The leg is `pi-opencode-go-flash` at HEAD after the OpenScale retirement renamed it |
| Prove sequentiality from result timestamps (ADR-005) | Phase 013 contained five overlapping pairs, so the next round's own `startedAt` and `endedAt` values make the sequence auditable |
| Record non-graded outcomes verbatim (ADR-006) | A leg that cannot reach a graded cell keeps its exact reason and blocks closure rather than being written as graded; here every leg has a graded cell |
| Write docs with `outcome-keys/<key_id>` and enforce it with `OUTCOME_KEY_PATH_LITERAL` (ADR-007) | Specs are browsable by a subject, so a literal key path in any doc can void a run even with the tree staged out; the rule keeps docs and code clean |
| Restore on signals, write a vault marker and self-heal on startup (ADR-008) | A tracked directory is briefly moved, so an abrupt kill must be recoverable and a missing tree with no marker must fail closed |
| Fix every review finding at the producer (ADR-009) | Preflight, descriptor spawn args, refusal exit, redaction, cleanup, keychain cause, command confinement, pinned tests and effort override all close real gaps; no finding was rejected. The merged-main OpenScale retirement later removed the bounded slot wait and slot-timeout class and moved the Pi leg to a direct `pi` spawn |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | PASS — `behavior-bench-run.test.cjs: all assertions passed`; `rg -c 'assert\.'` printed 502 |
| `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs` and `behavior-bench-run-markers.test.cjs`, plus `node --test` over `outcome-score.test.cjs`, `outcome-fixtures-selfcheck.test.cjs` and `compare-variants.test.cjs` | PASS — `tests 56`, `pass 56`, `fail 0`; `outcome-score.test.cjs` alone printed `tests 32`, `pass 32`, `fail 0` |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` | PASS — `[CONTRACT DRIFT] OK commands=2`, exit 0 |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` | PASS — `"errors": []`, exit 0 |
| `npm --prefix .skilled/skills/system-deep-loop/runtime test` | PASS (recorded in T022) — `246 passed files`, `1 skipped (247)` files, `4461 passed tests`, `16 skipped (4477)` tests |
| T013-T019 verifies | PASS — `rvo-3`, `rso-3`, `lpo-3`, `sequential 9 cells`, `index-lists-9`, `each leg graded`, `phase-010-evidence-016` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun --strict` | PASS — `RESULT: PASSED` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures --strict` | PASS — `RESULT: PASSED` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun` | PASS — `RESULT: READY FOR COMPLETION`, 16/16 P0, 16/16 P1, 2/2 P2, 20/20 criteria Met |
| Evidence scan and pristine check | PASS — `evidence-scan-clean`; `git diff --name-only` over `outcome-fixtures` and `outcome-keys` is empty |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Calibration evidence predates the OpenScale retirement.** The 016 cells ran before the retirement on the then-current `pi-openscale-flash` leg and keep that recorded leg name; at HEAD the Pi leg is `pi-opencode-go-flash` with a direct `pi` spawn and no slot wrapper.
2. **`RVO-001` on the recorded `pi-openscale-flash` leg is ungraded.** The run ended normally after 7 minutes without writing `review/deep-review-findings-registry.json`, recorded as `ungraded` / `artifact_missing` after its one agreed rerun. The leg still has graded cells (`LPO-001` and `RSO-001`), so the closure target holds; a later review run of this cell would need the registry written before the normal exit.
3. **The vault is not an OS sandbox.** It removes the key tree from the checkout and fixture copy and keeps the leak guard as the detection backstop; a same-user child could still inspect temp paths or the parent process. R10's OS sandbox was out of scope.
4. **`RVO-001` on `opencode-go-flash` needs the doubled budget.** The cell grades 3 of 3 with recall 1 at `effectiveBudgetMs` 3600000 (60 minutes); a run at the default 900000 ms budget hit the hard timeout mid-iteration-2.
5. **One genuine void stays in history.** The `LPO-001` `pi-openscale-flash` attempt in `superseded-run-3` read the benchmark README and ran `git ls-files`, so the guard voided it correctly; its rerun graded. It remains in the index as history and is not a current cell.
<!-- /ANCHOR:limitations -->

---
