---
title: "Acceptance Criteria: Phase 1: phase-map-status-drift"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "phase map status drift acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift"
    last_updated_at: "2026-12-17T07:40:00Z"
    last_updated_by: "markdown-agent"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-phase-map-status-drift"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: phase-map-status-drift

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `001-phase-map-status-drift`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`F` below is `.skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift` and `V` is `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a phase parent whose `001-complete-stale/` child `spec.md` says `Complete` and whose map row says `Pending`, When `V F/drifted-parent --json` runs, Then the `PHASE_MAP_STATUS_DRIFT` entry reads `warn` and names the child folder and both statuses | The entry's `status` read from the `--json` report is `warn`, and its `details` name `001-complete-stale` Observed: the first `--json` line, the parent's own entry since a fixture parent validates recursively, reads `warn`, and its details read `001-complete-stale: phase map says 'Pending' (planned) but its spec.md says 'Complete' (complete)`. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:107 | Met | - |
| AC-002 | REQ-002 | Given a child whose status is `Done` and a map row that says `Complete`, and given the five `Draft` children under `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/`, When the rule runs on each, Then neither is drift because the buckets agree or the child bucket is `planned` on both sides | `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts -t 'Done'` exits 0 Observed: `-t 'Done'` ran 2 tests, both passed; the five `Draft` children of the 010 parent compare `planned` with `planned`. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:123 | Met | - |
| AC-003 | REQ-003 | Given `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true`, When `V F/drifted-parent --strict --json` runs, Then the entry is `error` | The entry's `status` read from that report is `error` Observed: the first `--json` line reads `error`. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:138 | Met | - |
| AC-004 | REQ-004 | Given `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false`, When `V F/drifted-parent --strict` runs, Then the entry is a pass whose message says ADVISORY; given the value `maybe`, Then enforcement stays on and the details name `maybe` | `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false V F/drifted-parent --strict` prints `ADVISORY` once, and `SPECKIT_PHASE_MAP_STATUS_ENFORCE=maybe V F/drifted-parent --strict` prints `maybe` at least once Observed: `ADVISORY` printed once, and `maybe` printed once. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:150 | Met | - |
| AC-005 | REQ-005 | Given a `dist-freshness.cjs` check that exits 69, or any other non-zero, When the rule runs, Then the entry is a warning naming the rebuild command and the rule never reports pass | `node .skilled/skills/system-spec-kit/runtime/cli/lib/dist-freshness.cjs check --package system-spec-kit/runtime/cli --entry sync-phase-map-status; echo $?` prints `0` on a fresh build, and the suite's stale-dist case names the rebuild command Observed: the freshness check printed `0`; the stale case (exit 69) and the broken-sync case both warn and name `npm run build`. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:211 | Met | - |
| AC-006 | REQ-006 | Given the drifted fixture, When a `--strict` run finishes, Then `spec.md` is byte-identical and the rule's only sync call carries `--dry-run` | `shasum -a 256 F/drifted-parent/spec.md` prints the same digest before and after, and `rg -c -- '--dry-run' .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` prints 1 or more Observed: digest `13da5425…44482` before and after; `--dry-run` count 2. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:107 | Met | - |
| AC-007 | REQ-007 | Given a leaf packet, or a parent with no map table, When the rule runs, Then the entry says not applicable and the command's exit is unaffected | `V specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint --json` shows the entry as not applicable Observed: the 002 leaf entry reads `pass` with `phase map status check not applicable; not a phase parent with a phase map`. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:156 | Met | - |
| AC-008 | REQ-008 | Given the packet's `goal.md`, When the census rows are read, Then both count sets and the command that produced them are present, and the earlier set predates the rule | `rg -c 'PARENTS_BUCKET_DRIFT=[0-9]' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift/goal.md` prints 4 Observed: prints 4. Citation: specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift/goal.md:85 | Met | - |
| AC-009 | REQ-009 | Given a phase child whose parent carries the map table, When `/speckit:complete` reaches closeout, Then the workflow calls the sync in write mode on that parent; given a leaf packet, Then it calls nothing | `rg -c 'sync-phase-map-status' .skilled/commands/speckit/assets/speckit-complete.yaml` prints 1 and the block names the phase-child condition Observed: prints 1, and `applies_when` names the phase-child condition. Citation: .skilled/commands/speckit/assets/speckit-complete.yaml:1031 | Met | - |
| AC-010 | REQ-010 | Given the suite, When it runs, Then it covers the drifted parent, the clean parent, a `Done`/`Complete` pair, strict escalation, the switch off, an unrecognized switch value and a leaf | `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` prints `Test Files  1 passed (1)` Observed: `Test Files  1 passed (1)`, `Tests  13 passed (13)`. Citation: .skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts:174 | Met | - |
| AC-011 | REQ-011 | Given the new registry row, When the doc-count suite runs, Then every `<N>-rule registry` claim equals the registry length | `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/validator-registry-doc-count.vitest.ts` prints `Test Files  1 passed (1)` Observed: `Test Files  1 passed (1)` inside the three-suite run (`Tests  24 passed (24)`). Citation: .skilled/skills/system-spec-kit/README.md:44 | Met | - |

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

All eleven rows are Met with observed evidence, and none is waived or superseded.

<!-- /ANCHOR:closure -->
