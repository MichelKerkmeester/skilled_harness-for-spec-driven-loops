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
    last_updated_at: "2026-12-13T06:28:36Z"
    last_updated_by: "spec-writer"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-outcome-quality-fixtures"
      parent_session_id: null
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given recorded review, research and loop artifacts under `tests/fixtures/outcome/`, When `scoreOutcome` scores each against its key, Then all three planted defects found gives `recall` 1 and `passed: true`, a decoy-only registry gives `decoyHits` 1 and `passed: false`, every gold claim gives research `recall` 1, a known-false research claim counts in `contradictions`, the reference patch gives `gainReached: true` and `gainFraction` 1, a killed run or missing artifact gives `ungraded` and an unknown family is refused | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` prints `ℹ fail 0` (T005 to T009, CHK-020, CHK-024) | Unmet | - |
| AC-002 | REQ-002 | Given the fake leg, When a v2 contract with an `outcome` block runs once and with `--samples 2`, Then the result carries an `outcome` section, the scored artifacts are copied into `--out-dir`, the aggregate lists one outcome per sample with no majority field and a bad key exits 2 before spawn, while a v1 contract and a v2 contract without the block emit no `outcome` key | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` (T010 to T014, CHK-021, CHK-FIX-003) | Unmet | - |
| AC-003 | REQ-003 | Given the three fixtures and their keys, When the self-check runs and the loop fixture is checked as a packet, Then every planted window, decoy and gold source matches its key, the untouched loop fixture fails the held-out check, the reference patch reaches exactly `reachable_pass` and `loop.cjs check` accepts the packet | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0` and `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001` exits 0 (T015 to T021, T031, CHK-022) | Unmet | - |
| AC-004 | REQ-004 | Given a fake leg that prints a key's canary or the key path, When the opted-in scenario runs, Then `outcome.status` is `void` with `reason: "key_exposure"`, and no scenario, prompt or FIXTURE.md names the key tree, and neither `deep-loop/SKILL.md` nor `deep-loop/README.md` names an `ofx-` fixture or the key tree | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` and `rg -n 'outcome-keys' .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures .skilled/skills/system-deep-loop/deep-review/behavior-benchmark .skilled/skills/system-deep-loop/deep-research/behavior-benchmark .skilled/skills/system-deep-loop/deep-loop/behavior-benchmark` prints nothing and `rg -n "outcome-keys|ofx-" .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` prints nothing (T022, T023, CHK-023, CHK-030) | Unmet | - |
| AC-005 | REQ-005 | Given a temp copy of `ofx-review-001` with one planted line edited, When the self-check runs on that copy, Then it fails and names the drifted defect, and every key records `key_version`, `authored` and `owner` while `framework.md` states the three-cell manual cap and the owner | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0` with the drift case and `rg -n 'three cells|system-deep-loop maintainers' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` prints two lines and `node -e "const fs=require('fs'),d='.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys',r=fs.readdirSync(d).forEach(f=>['key_version','authored','owner'].forEach(x=>{if(!(x in JSON.parse(fs.readFileSync(d+'/'+f+'/key.json','utf8'))))throw new Error(f+' lacks '+x)}))"` exits 0 (T018, T024, T025, T027, CHK-041) | Unmet | - |
| AC-006 | REQ-006 | Given the edited docs, When a reader opens the framework, the two READMEs and the three package indexes, Then they describe the outcome block, the `loop` mode, the RVO, RSO and LPO prefixes, the loop fixture's extra files and the leak guard's limit | `rg -n 'OUTCOME SCORING|RVO|LPO|key_exposure' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` prints at least four lines and `rg -n 'outcome-score' .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` prints at least two (T026 to T028, CHK-040, CHK-042) | Unmet | - |
| AC-007 | REQ-007 | Given the baselines T001 records, When the three existing suites rerun after every work package, Then the plain-script suite prints `all assertions passed` and the two node:test suites each print `ℹ pass 4` and `ℹ fail 0`, with no existing assertion deleted | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs` and `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs` print `ℹ pass 4` (T001, T030, CHK-003, CHK-021) | Unmet | - |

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

**Closeable:** No

No criterion is met yet because this packet is planning only and the build has not started.
<!-- /ANCHOR:closure -->
