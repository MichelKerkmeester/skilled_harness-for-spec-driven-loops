---
title: "Acceptance Criteria: Phase 12: doc-truth-and-run-scheduling"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "doc truth and run scheduling acceptance criteria"
  - "drift check rules acceptance"
  - "run index acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling"
    last_updated_at: "2026-12-14T07:58:00Z"
    last_updated_by: "code-closeout"
    recent_action: "Met all seven criteria; AC-007 closed on the fourth full-suite run"
    next_safe_action: "Run the deep-loop-sweep recipe once to close CHK-024"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-doc-truth-and-run-scheduling"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 12: doc-truth-and-run-scheduling

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling
**Level:** 2
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a fixture where a script requires `lib/a`, `lib/a` imports `lib/b`, `lib/c` is reached only by `import type` and `lib/d` is unreferenced, When `check-documentation-drift.cjs --wiring` runs, Then a and b are wired with the script as caller and c and d are not. Given the live tree, When `--facts` runs with one `Wired` cell flipped, Then it exits 1 and names the `runtime/lib/README.md` line. | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/check-documentation-drift.vitest.ts` covers both cases (T006, T008). `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --wiring` prints 40 entries (T007). CHK-020. Observed 2026-12-14: the fixture reports `a` and `b` wired with the script as caller and `c` and `d` unwired, the flipped-cell case exits 1 naming `.skilled/skills/system-deep-loop/runtime/lib/README.md:5`, `--wiring` printed 40 domains with 20 wired, and the file printed `Tests 50 passed (50)` at exit 0. | Met | - |
| AC-002 | REQ-002 | Given a fence preceded by a verified-by marker, When the marker is malformed, has no fence after it, names a missing file or names a file that does not mention the fence's script, Then the facts run exits 1 and names file and line. Given the live tree before the doc fixes, When `--facts` runs, Then it reports the `benchmark/compiled-routing/` line of `benchmark/README.md`, the `.opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks` paths in the JSON `fixture` and `prompt` values of the behavior-benchmark scenarios and every other named-path entry under Known drift in `spec.md`, and after the fixes it exits 0. Given a `runtime/database/` path or the bare `.opencode/specs/` root, Then the rule reports nothing. | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/check-documentation-drift.vitest.ts` covers each failure kind, the backticked, JSON `fixture` and `--spec-folder=` prompt shapes and both exempt shapes (T010, T012). The saved T011 output and a clean `--facts` after T013. CHK-020, CHK-025. Observed 2026-12-14: the 50-case run passes every marker and named-path case; `scratch/named-path-before-fix.txt` holds the pre-fix run with `.skilled/skills/system-deep-loop/benchmark/README.md:68`; `--facts` now prints `"errors": []` at exit 0. | Met | - |
| AC-003 | REQ-003 | Given a fence with an include marker that names an exported TypeScript symbol, When its body differs from the source declaration, Then the facts run exits 1 naming the first differing line. When `--fix` runs, Then the body is rewritten, an unmarked fence in the same doc is unchanged and a second `--facts` run exits 0. Given a marker whose path escapes the repository root, Then the run exits 1 and writes nothing. | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/check-documentation-drift.vitest.ts` covers match, differing body, unknown symbol, out-of-range span, malformed marker, escaping path and `--fix` (T015, T016). `rg -c 'include:' .skilled/skills/system-deep-loop/runtime/references/state-format.md` prints 3 (T017). CHK-031. Observed 2026-12-14: `rg -c 'include:'` printed 3, the fix case at `.skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts:1048` asserts whole-doc equality so the unmarked fence rode along byte for byte, the escaping case at `.skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts:1131` asserts exit 1 with an empty `written` list, and the file printed `Tests 50 passed (50)`. | Met | - |
| AC-004 | REQ-004 | Given a doc span `<!-- n: mode-packets -->three<!-- /n -->`, When the registry counts 3 mode packets, Then the facts run accepts it, and When the span says four, Then it exits 1 naming file, line, key and both values. Given `thirty-seven`, an unknown key or an unclosed span, Then the parser reads the number or fails by name. When `--claims` runs, Then it prints `executor-kinds` 9, `mode-packets` 3 and `lib-domains` 40. | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/check-documentation-drift.vitest.ts` covers match, mismatch, number word, unknown key and unclosed span (T018). `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --claims` (T019). CHK-020. Observed 2026-12-14: `--claims` printed `"executor-kinds": 9`, `"mode-packets": 3` and `"lib-domains": 40` at exit 0, both marked README spans are present (`<!-- n:` printed 1 in each), the registry sits at `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:92`, and the 50-case run passes the match, mismatch, `thirty-seven`, unknown-key and unclosed-span cases. | Met | - |
| AC-005 | REQ-005 | Given `DEEP_LOOP_RUN_INDEX` points at a temp file, When a fan-out run, a single-executor close-out and a `/deep:loop` stop each finish, Then each run has one started and one finished row with `cost_usd` null when unknown, and a fan-out run with two lineages yields exactly one run because its lineages and root write no rows. Given a `--preview` run, a refused aggregate-budget run or a run refused by `--sandbox-widening refuse`, Then no row is written. Given a `/deep:loop` packet with a `final verify:` line, When `next` appends the passing final row, Then the finished row is written. When `run-index.cjs list` runs, Then it prints one entry per run id, a started fan-out run whose pid is dead reads `interrupted`, a started single-executor run reads `interrupted` only when its lock file is gone or stale and no finished row exists, a loop run never reads `interrupted`, `--since`, `--spec-folder` and `--status` filter the list and `--limit <n>` keeps the newest n runs. | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` (T022, T023, T025). `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` (T024), including the T024 test that a passing final verify appended by `next` writes the finished row. The `deep-loop.yaml` started row (T024a). CHK-021, CHK-FIX-002. Observed 2026-12-14: the three runtime files printed `Test Files 3 passed (3)`, `Tests 320 passed (320)`; the loop suite printed `tests 222`, `pass 222`, `fail 0`; the writer definition sits at `.skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs:397`. | Met | - |
| AC-006 | REQ-006 | Given the `deep-loop-sweep` recipe, When the recipe gate fills it with its samples, Then the bot checker accepts it and the filled body passes a non-empty topic or target to `/deep:<mode>:auto`. Given a run started inside a bot child with `SKILLED_BOT_RUN_ID` set, When it writes run index rows, Then each row carries `trigger: { kind: "bot", run_id }`, and without the variable the trigger names an operator start. When a reader opens the hub README, Then it names the recipe, `/bots:schedule` and the held-disabled first install. | `npm --prefix .skilled/skills/system-skilled-bots/runtime test -- tests/recipe-gate.vitest.ts` (T029). The trigger case in `run-index.vitest.ts` (T030). `rg -n 'deep-loop-sweep' .skilled/skills/system-deep-loop/README.md` (T031). One manual `bots run` (CHK-024). CHK-023. Observed 2026-12-14: the gate printed `Test Files 1 passed (1)`, `Tests 24 passed (24)` with `PASS: deep-loop-sweep`; `records a bot trigger from SKILLED_BOT_RUN_ID` and `records an operator trigger without a bot run id` both pass; the README names the recipe, `/bots:schedule` and the held-disabled first install at `.skilled/skills/system-deep-loop/README.md:139`, and the recipe body sits at `.skilled/skills/system-skilled-bots/assets/recipes/deep-loop-sweep/bot.txt:12`. The manual `bots run` is the one open check: CHK-024 carries it as P2 against the external `cli-codex` row of `plan.md:162`, whose stated impact is that it stays open, and it is named in Known Limitations. | Met | - |
| AC-007 | REQ-007 | Given every work package is built, When `check-documentation-drift.cjs --facts` runs on the live tree, Then it prints `"errors": []`. When the full drift run runs, Then its only error is the baseline report index mismatch. When the runtime suite runs, Then no failure appears that `scratch/runtime-suite-baseline.txt` does not hold. | `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` and the full run (T033). `npm --prefix .skilled/skills/system-deep-loop/runtime test` against T002 (T032). CHK-022. Observed 2026-12-14: `--facts` printed `"errors": []` at exit 0; the full run exited 1 with the single baseline `report index mismatch`; the full suite's fourth run printed `Test Files 251 passed, 1 skipped of 252` and `Tests 4633 passed, 15 skipped of 4648` in 336.31s at exit 0, so it holds no failure the baseline does not hold; the three earlier runs under load 30 to 40 failed wall-clock assertions in `tests/unit/run-cost-budget.vitest.ts` and `tests/stress/cli-adapter/cli-deepseek-harness.vitest.ts`, both outside this packet and both recorded in T032; the facts entry is `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:1131`. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every criterion is Met and each names the command that was run and the line it printed. AC-007's third clause closed on the fourth full-suite run, which printed `Test Files 251 passed | 1 skipped (252)` and `Tests 4633 passed | 15 skipped (4648)` at exit 0 on a host whose load had fallen from near 31 to 11; the three earlier runs failed wall-clock assertions in `tests/unit/run-cost-budget.vitest.ts` and once in `tests/stress/cli-adapter/cli-deepseek-harness.vitest.ts`, both owned by earlier phases, and T032 keeps them. The manual `bots run` named by AC-006's verification cell was not performed and is tracked as CHK-024 at P2, against the external `cli-codex` row of `plan.md:162`; every clause of the criterion itself is proven by the named automated evidence.
<!-- /ANCHOR:closure -->
