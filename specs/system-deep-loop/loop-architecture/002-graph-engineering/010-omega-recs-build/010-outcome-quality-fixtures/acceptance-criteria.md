---
title: "Acceptance Criteria: Phase 10: outcome-quality-fixtures"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "outcome quality fixtures acceptance criteria"
  - "outcome scorer acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures"
    last_updated_at: "2026-12-15T10:12:11Z"
    last_updated_by: "code-closeout"
    recent_action: "Set Status Complete after closing T004 and T032 on the 016 calibration round"
    next_safe_action: "None; the packet is Complete and T002's stale line citations are recorded as a Known Limitation"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-outcome-quality-fixtures"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: outcome-quality-fixtures

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures
**Level:** 2
**Status:** Complete
**Date:** 2026-12-15
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given recorded review, research and loop artifacts under `tests/fixtures/outcome/`, When `scoreOutcome` scores each against its key, Then all three planted defects found gives `recall` 1 and `passed: true`, a decoy-only registry gives `decoyHits` 1 and `passed: false`, every gold claim gives research `recall` 1, a known-false research claim counts in `contradictions`, the reference patch gives `gainReached: true` and `gainFraction` 1, a killed run or missing artifact gives `ungraded` and an unknown family is refused | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` prints `ℹ fail 0` (T005 to T009, CHK-020, CHK-024; `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs:218` covers the all-planted and decoy cases, `:276` gold claims, `:340` reference patch and `:556` killed run). Observed 2026-12-14: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` printed `ℹ pass 32`, `ℹ fail 0`, including `killed run is ungraded` and `env_error run is ungraded`. | Met | - |
| AC-002 | REQ-002 | Given the fake leg, When a v2 contract with an `outcome` block runs once and with `--samples 2`, Then the result carries an `outcome` section, the scored artifacts are copied into `--out-dir`, the aggregate lists one outcome per sample with no majority field and a bad key exits 2 before spawn, while a v1 contract and a v2 contract without the block emit no `outcome` key | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` (T010 to T014, CHK-021, CHK-FIX-003; `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs:2324` holds the `outcome present when opted in` case). Observed 2026-12-14: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0). | Met | - |
| AC-003 | REQ-003 | Given the three fixtures and their keys, When the self-check runs and the loop fixture is checked as a packet, Then every planted window, decoy and gold source matches its key, the untouched loop fixture fails the held-out check, the reference patch reaches exactly `reachable_pass` and `loop.cjs check` accepts the packet | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0` and `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001` exits 0 (T015 to T021, T031, CHK-022; `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs:395` holds the `drifted fixture fails` case). Observed 2026-12-14: the self-check printed `ℹ pass 8`, `ℹ fail 0`, and `loop.cjs check --packet .../ofx-loop-001` printed `{"ok":true,"shape":"graph","cap":2,...}` with exit 0. | Met | - |
| AC-004 | REQ-004 | Given a fake leg that prints a key's canary or the key path, When the opted-in scenario runs with the key tree staged out of the checkout for the run, Then `outcome.status` is `void` with `reason: "key_exposure"`, the tree is restored after scoring, and no scenario, prompt or FIXTURE.md names the key tree, and neither `deep-loop/SKILL.md` nor `deep-loop/README.md` names an `ofx-` fixture or the key tree | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` and `rg -n 'outcome-keys' .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures .skilled/skills/system-deep-loop/deep-review/behavior-benchmark .skilled/skills/system-deep-loop/deep-research/behavior-benchmark .skilled/skills/system-deep-loop/deep-loop/behavior-benchmark` prints nothing and `rg -n -e "outcome-keys" -e "ofx-" .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` prints nothing (T022, T023, CHK-023, CHK-030). Observed 2026-12-14; rechecked 2026-12-15: `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs:2577` and `:2723` assert `outcome.reason` is `key_exposure`, the suite printed `all assertions passed`, and both `rg` scans printed nothing (exit 1). | Met | - |
| AC-005 | REQ-005 | Given a temp copy of `ofx-review-001` with one planted line edited, When the self-check runs on that copy, Then it fails and names the drifted defect, and every key records `key_version`, `authored` and `owner` while `framework.md` states the three-cell manual cap and the owner | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0` with the drift case and `rg -n -e 'three cells' -e 'system-deep-loop maintainers' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` prints two lines and `node -e "const fs=require('fs'),d='.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys',r=fs.readdirSync(d).forEach(f=>['key_version','authored','owner'].forEach(x=>{if(!(x in JSON.parse(fs.readFileSync(d+'/'+f+'/key.json','utf8'))))throw new Error(f+' lacks '+x)}))"` exits 0 (T018, T024, T025, T027, CHK-041). Observed 2026-12-14; rechecked 2026-12-15: the self-check printed `ℹ pass 8`, `ℹ fail 0` including `drifted fixture fails`; the framework scan printed `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:531` and `:541`; the key-field `node -e` check exited 0 for all three keys. | Met | - |
| AC-006 | REQ-006 | Given the edited docs, When a reader opens the framework, the two READMEs and the three package indexes, Then they describe the outcome block, the `loop` mode, the RVO, RSO and LPO prefixes, the loop fixture's extra files and the leak guard's limit | `rg -n -e 'OUTCOME SCORING' -e 'RVO' -e 'LPO' -e 'key_exposure' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` prints at least four lines and `rg -n 'outcome-score' .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` prints at least two (T026 to T028, CHK-040, CHK-042; `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:438` holds the OUTCOME SCORING section). Observed 2026-12-14: the framework scan printed 10 matching lines and the two-README scan printed 7. | Met | - |
| AC-007 | REQ-007 | Given the baselines T001 records, When the three existing suites rerun after every work package, Then the plain-script suite prints `all assertions passed` and the two node:test suites each print `ℹ pass 4` and `ℹ fail 0`, with no existing assertion deleted | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs` and `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs` print `ℹ pass 4` (T001, T030, CHK-003, CHK-021; `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs:46` and `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs:56` pin the existing timeout and marker behavior). Observed 2026-12-14: `behavior-bench-run-git-timeout.test.cjs` and `behavior-bench-run-markers.test.cjs` each printed `ℹ tests 4`, `ℹ pass 4`, `ℹ fail 0`, and `behavior-bench-run.test.cjs` printed `all assertions passed`. | Met | - |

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

Every criterion is Met on observed evidence: the two outcome suites pass 40 of 40, the three existing suites keep their baselines, the canary and key-path scans are silent and `loop.cjs check` accepts the loop fixture. The packet is Complete: every P0 and P1 checklist item is ticked. T004 and T032 closed on the 016 calibration round indexed at `../016-calibration-isolation-rerun/evidence/README.md` section 2, where all three LPO-001 and RSO-001 cells are `graded`, RVO-001 is `graded` on `opencode-go-flash` and `vibe-flash` (3 of 3, `recall` 1) and recorded `ungraded` / `artifact_missing` on `pi-openscale-flash` after its one agreed rerun, every current cell is isolation-clean and the fixtures and keys were pristine after each run. T002 remains open only because its expected line numbers predate the build (the four anchors resolve today at 3156, 3179, 3675 and 3833); it is recorded in `implementation-summary.md` under Known Limitations.
<!-- /ANCHOR:closure -->
