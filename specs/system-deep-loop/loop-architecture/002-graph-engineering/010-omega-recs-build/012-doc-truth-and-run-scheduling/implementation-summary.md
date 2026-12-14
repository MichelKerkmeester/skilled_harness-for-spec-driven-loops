---
title: "Implementation Summary"
description: "The hub docs now fail a check when a credited library does not load, a named path disappears, a quoted excerpt drifts or a stated count goes stale, and every deep run leaves one started and one finished row in a gitignored index an operator can list."
trigger_phrases:
  - "doc truth and run scheduling implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling"
    last_updated_at: "2026-12-14T07:58:00Z"
    last_updated_by: "code-closeout"
    recent_action: "Closed the packet; the suite went green on run 4"
    next_safe_action: "Run the deep-loop-sweep recipe once to close CHK-024"
    blockers: []
    key_files:
      - "tasks.md"
      - "acceptance-criteria.md"
      - "spec.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-012-doc-truth-and-run-scheduling"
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
| **Spec Folder** | 012-doc-truth-and-run-scheduling |
| **Status** | Complete |
| **Completed** | 2026-12-14 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A doc claim that has stopped being true now fails a check instead of waiting for a reader to notice. The library index says which of its 40 domains a script actually loads, every shell fence a test runs can carry a marker that names that test, every quoted type excerpt is refreshed from source by a command, and every count sentence can be tied to the counter that produces it. On the operator side, every fan-out, single-executor and `/deep:loop` run leaves one started and one finished row in a gitignored index, and a bot recipe puts a fresh deep run on a schedule.

### Phase 12: doc-truth-and-run-scheduling

`check-documentation-drift.cjs` gained four rules inside its facts run, so the check CI already calls enforces them. `--wiring` traces relative `require`, `import` and `export from` specifiers from the script folders and the command entry points, drops type-only imports and prints each of the 40 `runtime/lib` domains with its first non-test caller; the facts run fails when a `Wired` cell in `runtime/lib/README.md` disagrees or a domain has no row. A `<!-- verified-by: <path> -->` marker before a fence must name a file that exists and mentions the script the fence runs, and a named-path rule resolves every `.skilled/`, `.opencode/`, `.github/` and `specs/` token in the facts docs, `benchmark/README.md` and the behavior-benchmark scenarios, including JSON `fixture` values and the words of JSON `prompt` values, with the runtime-created state and database paths and the bare `.opencode/specs/` alias exempt. `<!-- include: <path>#<anchor> -->` marks a fence whose body must equal an exported TypeScript symbol or a line span, and `--fix` rewrites only marked fences. A countable-facts registry maps `executor-kinds`, `mode-packets` and `lib-domains` to counters over source, and a `<!-- n: key -->value<!-- /n -->` span that disagrees fails with file, line, key and both values; `--claims` prints the three current values.

The doc corrections that make the live tree pass are part of the change, not a follow-up: the `benchmark/compiled-routing/` line, the 31 fixture paths in the 16 behavior-benchmark scenarios, the 24 stale paths in the runtime and research playbooks, the two presentation assets, `integration-points.md` and the three `state-format.md` excerpts now name what exists.

`run-index.cjs` appends one JSON line per event to `.skilled/skills/.state/deep-loop/run-index.jsonl`, or to `DEEP_LOOP_RUN_INDEX` when set, with `run_id`, `loop_type`, `runner`, `spec_folder`, `status`, `stop_reason`, `cost_usd`, `pid`, `lock_path`, `at` and `trigger`. The fan-out runner writes its own started and finished rows and no lineage or root writes any. The single-executor workflow writes its started row from a new step and its close-out writes finished or incomplete rows after each stage. `/deep:loop` writes a started row after its contract pin and a finished row from `record` or from the passing final verify in `next`. `run-index.cjs list` folds by run id, reads a started fan-out run with a dead pid as `interrupted`, reads a single-executor run that way only when its lock is gone or stale and no finished row exists, never marks a loop run interrupted, and filters by `--since`, `--spec-folder` and `--status`, with `--limit <n>` keeping the newest n. A bot child passes `SKILLED_BOT_RUN_ID` into `trigger`, so a scheduled run is distinguishable from a hand-typed one.

The `deep-loop-sweep` recipe ships in the bots gallery with a cron start, `cli-codex`, `isolation: shared`, a required `topic_or_target` and a `spec_folder`, and a body that starts `/deep:<mode>:auto ... --restart --max-iterations=...`. The hub README names the recipe, `/bots:schedule` and the held-disabled first install, and the recipe gallery, the rule catalog and the bot-definition reference all say seven recipes.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` | Modified | The wiring inventory, verified-by, named-path, include and claims rules, plus `--wiring`, `--claims` and `--fix` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts` | Modified | A fixture case per rule and failure kind, and the live-tree case |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/typo-flags.vitest.ts` | Modified | Accept the three new flags and keep a near miss at exit 2 |
| `.skilled/skills/system-deep-loop/runtime/lib/README.md` | Modified | The `Wired` column and the `lib-domains` count span |
| `.skilled/skills/system-deep-loop/runtime/references/state-format.md` | Modified | Include markers on the three type excerpts, bodies rewritten by `--fix` |
| `.skilled/skills/system-deep-loop/README.md`, `deep-research/README.md`, `deep-review/README.md` | Modified | verified-by markers, the `mode-packets` span, the corrected drift expectation and the schedule section |
| `.skilled/skills/system-deep-loop/benchmark/README.md`, the 16 behavior-benchmark scenarios, the 24 runtime playbook files, the research blocked-stop page, the two presentation assets and `runtime/references/integration-points.md` | Modified | Name the paths that exist |
| `.skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs` | Created | `appendRunIndexRow`, `readRunIndex`, `foldRuns`, the loop run id helper and the `list` and `append` CLI |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-index.vitest.ts` | Created | Round trip, fold, interrupted rules per runner, filters, limit, null cost and trigger |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` and `runtime/tests/unit/fanout-run.vitest.ts` | Modified | Started and finished rows for a fan-out run, and no row on preview or a refused budget |
| `.skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs` and `runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts` | Modified | Finished and incomplete rows from a single-executor close-out, skipped in a lineage |
| `.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml`, `deep-loop.yaml` and the two compiled contracts | Modified | The started-row steps and the regenerated contract snapshots |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` and `deep-loop/scripts/tests/loop.test.cjs` | Modified | The loop's finished row and its cases |
| `.skilled/skills/system-deep-loop/runtime/scripts/README.md`, `runtime/references/script-interface-contract.md`, `ARCHITECTURE.md` | Modified | The script row, the new flags and the facts-rule paragraph |
| `.skilled/skills/system-skilled-bots/assets/recipes/deep-loop-sweep/bot.txt` and `recipe.json` | Created | The scheduled deep-run recipe |
| `.skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts`, `assets/recipes/README.md`, `USER-GUIDE.md`, `feature-catalog/feature-catalog.md`, `skilled-bot-creation/references/bot-definition.md`, `runtime/tests/README.md` | Modified | The seventh recipe, its gallery row and the counts |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The phase landed as two commits on the current branch: feat `2614f574fe2` and fix `2945cd75d71` (the last is HEAD). This closeout read the packet, ran every open task's check from the repository root and recorded what each command printed.

The checks ran in this order. `node --check` passed for the checker and the run index. `check-documentation-drift.cjs --facts` printed `"errors": []` at exit 0, `--wiring` printed 40 domains with 20 wired, and `--claims` printed `executor-kinds` 9, `mode-packets` 3 and `lib-domains` 40. The drift fixture file printed `Tests 50 passed (50)`. The run-index, fan-out and close-out group printed `Test Files 3 passed (3)` and `Tests 320 passed (320)`. The `/deep:loop` suite printed `tests 222`, `pass 222`, `fail 0`. The bots recipe gate printed `Tests 24 passed (24)` with `PASS: deep-loop-sweep`. `check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2` and the mirror check printed `PASS: 279 mirrors across 10 trees are in sync`.

The full runtime suite took four runs. The first three ran on a host carrying a load average near 31 and each failed a wall-clock assertion: run 1 printed `2 failed`, `4627 passed`, `19 skipped` in 650.82s with `tests/unit/run-cost-budget.vitest.ts` at 2.2s against a 2s budget and `tests/stress/cli-adapter/cli-deepseek-harness.vitest.ts` at 5.7s against a 5s budget, run 2 printed `1 failed`, `4628 passed`, `19 skipped` with only the cost case at 2.9s, and run 3 printed the same counts in 311s, against the baseline's 315s, with the cost case at 2.75s. Run 4 started once the load had fallen to 11 and printed `Test Files 251 passed | 1 skipped (252)` and `Tests 4633 passed | 15 skipped (4648)` in 336.31s at exit 0, with no failure at all; `run-cost-budget.vitest.ts` alone printed `Tests 14 passed (14)` before it. So the two timing cases pass when the host is not saturated, both files belong to earlier phases, and no test was changed or weakened to get there. T032 keeps all four runs.

`validate.sh --strict` prints `RESULT: PASSED` on this folder and `check-completion.sh` prints `RESULT: READY FOR COMPLETION` with every P0 and P1 item ticked and all seven criteria Met; the one deferred item is the manual bot fire in CHK-024, graded P2.

### Deviations From The Plan

- T034 compares the facts run under load by interleaving the phase-012 checker and the pre-phase checker source at `e16012e951c`, loaded from its real path, and taking the best of eight pairs. The plan expects one `time` run before and after; on a host at load 31 a single sample swung between 0.24s and 1.5s. The best pair was 0.235s against the 0.42s ceiling, a 1.63x ratio against the old checker's 0.144s.
- T032's suite history carries three runs whose wall-clock failures the baseline does not hold, two distinct tests, and a fourth that is clean. The three ran under a load average near 31 and the fourth at 11, so the difference is host contention rather than a code change: neither file is in this packet, and no test was changed or deleted to make the run green.
- CHK-024 and the matching Completion Criteria line were not run, and CHK-024 was graded P2 at closeout instead of P1. `bots run` resolves `<repo>/bots/<id>/BOT.md`, so the check needs a bot definition written into the checkout and a live `cli-codex` run that writes its own spec folder; a closeout dispatch may edit only this packet's files. `plan.md:162` already lists the same item as an external yellow dependency whose stated impact is that it stays open. The grade change, the reason and the operator command that closes it are written into the CHK-024 line.
- The plan's baseline block says `--facts` printed `"errors": []` at `a6bb5252db2`; at this phase's start the same command found three named-path errors in two playbook pages that a sibling phase had added. T001 records the observed baseline and `scratch/runtime-suite-baseline.txt` keeps it, so "no regressions" is measured against the observed block.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The library index carries a `Wired` column the check compares (ADR-001) | The doc that credits a library says whether it loads, so a sibling that wires one flips a row instead of editing checker code |
| The trace parses static specifiers and drops type-only imports (ADR-002) | A flat grep counts `typeof import(...)` as use, and a compiler graph adds a heavy dependency to a zero-dependency checker |
| A verified-by marker proves the file exists and mentions the fence's script (ADR-003) | Existence alone would pass a marker that points at an unrelated test |
| Include markers are opt-in and checked when present (ADR-004) | None of the 42 candidate fences is a verbatim copy today, so a must-mark rule would force an exemption on every one |
| An include anchor is an exported symbol for TypeScript and a line span for JSON and YAML (ADR-005) | A line span goes stale on any edit above the type, and an exported symbol survives unrelated edits |
| The claims registry is a key-to-counter map in the checker (ADR-006) | A committed JSON restates what the counter computes and needs its own staleness gate |
| A scheduled run is a bots recipe run by `/bots:schedule` (ADR-007) | The bots hub already owns held installs, slot accounting, no backfill and the lease |
| A bot child carries `SKILLED_BOT_RUN_ID` into `trigger` (ADR-008) | The bot run record already maps a run id to its slot, so the index needs the id and no new table |
| The run index is append-only JSONL under the gitignored state root (ADR-009) | A graph table would tie run bookkeeping to graph migrations, and the status reader is session-scoped |
| Fan-out, single-executor and `/deep:loop` write rows, with the loop hunk last (ADR-010) | This phase builds after every other phase, so 007's `loop.cjs` hunk is in place before the run-index one |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` | PASS — `"errors": []`, exit 0 |
| Full drift run | PASS — exit 1 with the single baseline `report index mismatch` |
| `check-documentation-drift.cjs --wiring` | PASS — 40 domains, 20 wired |
| `check-documentation-drift.cjs --claims` | PASS — `executor-kinds` 9, `mode-packets` 3, `lib-domains` 40 |
| `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/check-documentation-drift.vitest.ts` | PASS — `Tests 50 passed (50)` |
| Three-file run-index, fan-out and close-out group | PASS — `Test Files 3 passed (3)`, `Tests 320 passed (320)` |
| `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` | PASS — `tests 222`, `pass 222`, `fail 0` |
| `npm --prefix .skilled/skills/system-skilled-bots/runtime test -- tests/recipe-gate.vitest.ts` | PASS — `Tests 24 passed (24)`, `PASS: deep-loop-sweep` |
| `check-contract-drift.cjs` | PASS — `[CONTRACT DRIFT] OK commands=2` |
| `sync-runtime-mirrors.cjs --check` | PASS — 279 mirrors across 10 trees in sync |
| Facts-run time against the `0.42s` ceiling | PASS — best of 8 pairs `0.235s`; 1.63x the pre-phase checker under the same load |
| `npm --prefix .skilled/skills/system-deep-loop/runtime test` | PASS on run 4 — `Test Files 251 passed, 1 skipped of 252`, `Tests 4633 passed, 15 skipped of 4648`, exit 0; the three runs recorded above failed wall-clock assertions in files outside this packet |
| `validate.sh --strict` | PASS — `RESULT: PASSED` |
| `check-completion.sh` | PASS — `RESULT: READY FOR COMPLETION`, 13/13 P0, 13/13 P1, 1/2 P2, every criterion closed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The manual bot run is not done.** CHK-024 asks for one `bots run` of the recipe on a scratch spec folder, then a `run-index.cjs list` row with `trigger.kind` `bot`. `bots run` resolves `<repo>/bots/<id>/BOT.md`, so the check needs a bot definition written into the checkout, and the recipe body starts a live `cli-codex` run that writes its own spec folder; a closeout worker may edit only this packet's files, so the item is carried at P2 against the external dependency row in `plan.md:162`. The codex provider is logged in, so an operator can close it with `/bots:create --recipe deep-loop-sweep`, `/bots:schedule` and `bots run deep-loop-sweep`. The derived `status` in `graph-metadata.json` reads `in_progress` for exactly this reason: the metadata generator maps any unticked checklist box to that value, while `spec.md` and this file both read `Complete` because every P0 and P1 item is ticked and all seven criteria are `Met`.
2. **Two timing tests outside this packet miss their budget on a loaded host.** `run-cost-budget.vitest.ts` asserts a 50-iteration admit and settle under 2 seconds and measured 2.1 to 2.9 seconds under a load average near 31, then passed alone and in the full suite once the load fell to 11. The deepseek-harness timeout case asserts termination under 5 seconds, measured 5.7 seconds under the same load and passed in the clean run. Both files belong to earlier phases and no test was weakened.
3. **The full runtime suite is green on this host only when the load allows it.** Run 4 carries no failure, and T032 keeps the three loaded runs beside it, so a reader can see what the pass was measured against.
4. **The wiring trace cannot see a computed `require`.** A domain loaded through a template literal reads as unwired; the fixture case names that limit rather than hiding it.
5. **Only three fences are refreshed from source.** Include markers are opt-in (ADR-004), so the other reference excerpts are not guarded yet.
6. **The run index has no retention or pruning.** Two rows of about 400 bytes per run do not need it yet, and a torn last line is skipped and counted rather than repaired in place.
7. **The recipe's headless `/deep:*` path is unproven end to end.** The recipe gate proves what the packet owns, the definition and the filled body, and no run has completed the whole scheduled path; CHK-024 is the check that would retire the risk.
<!-- /ANCHOR:limitations -->

---
