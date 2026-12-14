---
title: "Acceptance Criteria: Phase 3: loop-scorer-isolation"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "loop scorer isolation acceptance criteria"
  - "trials pinned isolate acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation"
    last_updated_at: "2026-12-14T06:45:59Z"
    last_updated_by: "code"
    recent_action: "Marked all criteria Met with observed evidence"
    next_safe_action: "None; the packet is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-loop-scorer-isolation"
      parent_session_id: null
    completion_pct: 96
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: loop-scorer-isolation

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation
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
| AC-001 | REQ-001 | Given a `loop.md` with no `trials:`, `verify from:` or `isolate:` line, When `next` and `record --run` run a mutating item, Then the verify runs once in the project root with no `LOOP_PINNED_DIR`, the row carries the fields phase 002 leaves and every existing refusal keeps its message and exit code. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `ℹ fail 0` at or above the T002 count, with the `a plain item runs its verify once` test from T008 passing. Proved by T008, T009, T024 and CHK-020; observed on 2026-12-14: `ℹ tests 222`, `ℹ pass 222`, `ℹ fail 0` and TAP `ok 55 - a plain item runs its verify once`. Cited: `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:899`, `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:2434`. | Met | - |
| AC-002 | REQ-002 | Given `trials: edit 5` on a mutating item, When its verify passes on alternate runs, Then `record --run` appends `failed` with `verify.trials.runs` equal to 5. Given a verify that fails on all baseline runs and passes on all record runs, Then it appends `verified`. Given `trials: edit 3`, `trials: edit 21`, a read-only item or an item also baseline-skipped, When `check` runs, Then it names the error. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `ℹ fail 0`. Proved by T005, T006, T007 and CHK-021; observed on 2026-12-14: `trial-stats.test.cjs` printed `# pass 5`, `# fail 0`, and the pair run printed `# tests 210`, `# fail 0` with TAP `ok 51 - check refuses bad trials lines`, `ok 52 - a flaky trials verify records failed` and `ok 53 - a real change on a trials item records verified`. Cited: `.skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs:22`, `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:779`. | Met | - |
| AC-003 | REQ-003 | Given the Self-Improvement Loops subsection in `SKILL.md`, When the test extracts its fenced `loop.md` into a packet with the files it names, Then `loop.cjs check` prints `ok: true` and the held-out files sit on its `protected:` line. When a reader opens the subsection, Then it states that the runner cannot see what an executor reads. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` lists the SKILL.md example test as passing, and `rg -n -i 'held-out' .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` prints lines in both files. Proved by T017, T018, T019, CHK-023 and CHK-041; observed on 2026-12-14: TAP `ok 205 - the SKILL.md self-improvement example passes check`, `rg -n -i 'held-out'` printed four lines in `SKILL.md` and one in `README.md`, and line 91 of `SKILL.md` states the runner cannot see executor reads. Cited: `.skilled/skills/system-deep-loop/deep-loop/SKILL.md:91`, `.skilled/skills/system-deep-loop/deep-loop/README.md:71`. | Met | - |
| AC-004 | REQ-004 | Given `verify from: pinned` and a scorer whose relative helper is not listed, When the helper is edited in the live tree and the item is recorded, Then the verify fails while the same edit passes in live mode. Given an edited file under `.loop-pinned/`, When the next record runs, Then it is refused with the path named and no row is written. Given pinned mode without `protected:`, When `check` runs, Then it names the error. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `ℹ fail 0` with the pinned tests passing. Proved by T010, T011, T012, CHK-021 and CHK-031; observed on 2026-12-14: TAP `ok 56 - a live verify never sees a parent LOOP_PINNED_DIR`, `ok 57 - check refuses pinned mode without protected files`, `ok 58 - a tampered pinned copy refuses the record`, `ok 60 - a refused rebind leaves the store unchanged` and `ok 62 - pinned mode fails closed on an unlisted scorer import`. Cited: `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:946`, `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1443`. | Met | - |
| AC-005 | REQ-005 | Given `isolate: edit`, When `start` runs, Then the copy holds the live tree's uncommitted files and lives outside the project root. When the item's verify passes, Then its diff lands in the live tree, the row carries `workspace.applied: true` and a `diff_sha256` and the copy is gone. When it fails, Then the live tree is byte-identical, the row carries `applied: false` and the copy is removed. When the item has no `scope:` line, Then a pass still applies its diff, with the packet at the git root or in a subdirectory of the project root. When `record --run` finds no open workspace, Then it refuses and names the item. When the live tree changes after `start`, Then the pass is refused and names the item. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `ℹ fail 0` with the seven isolate tests from T014 and T015 passing. Proved by T014, T015, CHK-022, CHK-030 and CHK-032; observed on 2026-12-14: TAP `ok 181 - start copies uncommitted live files into the workspace`, `ok 191 - an isolated pass applies its diff`, `ok 192 - an isolated failure leaves the live tree untouched`, `ok 193 - a live write during isolation refuses the pass`, `ok 194 - an isolated failure removes its copy`, `ok 200 - record without an open workspace refuses`, `ok 201` and `ok 202 - an unscoped isolated pass applies its diff`, and `ok 203 - an applied isolated pass is not stale`. Cited: `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:3847`, `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:4089`. | Met | - |
| AC-006 | REQ-006 | Given the rules are built, When a reader opens `loop-contract.md`, `SKILL.md`, `README.md`, `deep-loop.yaml`, the feature catalog or a new playbook scenario, Then each names the line it relies on, its refusals and its row fields. | `rg -c -e 'trials:' -e 'verify from:' -e 'isolate:' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 3 or more, `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`, `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` lists the `deep-loop workflow offers the scorer isolation lines` test as passing and `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` prints a `PASS ... violations=0` line. Proved by T016, T020 to T023, T026 and CHK-040; observed on 2026-12-14: `loop-contract.md` matched 17 lines, `[CONTRACT DRIFT] OK commands=2`, TAP `ok 99 - deep-loop workflow offers the scorer isolation lines`, and the playbook validator printed `PASS ... violations=0 warnings=0`. Cited: `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:63`, `.skilled/commands/deep/assets/deep-loop.yaml:149`. | Met | - |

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

Every criterion is `Met` on evidence observed on 2026-12-14, so the packet may close.
<!-- /ANCHOR:closure -->
