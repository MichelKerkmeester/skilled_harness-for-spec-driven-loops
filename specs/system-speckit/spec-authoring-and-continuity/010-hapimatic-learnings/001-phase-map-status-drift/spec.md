---
title: "Feature Specification: Phase 1: phase-map-status-drift"
description: "A phase parent's PHASE DOCUMENTATION MAP can say Pending for a child whose own spec.md says Complete, and no validator rule reads that table, so the repair is manual. This phase adds a warn-first rule that dry-runs the existing sync and compares status buckets, plus a write-mode sync at closeout."
trigger_phrases:
  - "phase map status drift"
  - "phase 1 phase map status drift"
  - "phase documentation map status validator"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: phase-map-status-drift

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 5 |
| **Predecessor** | None |
| **Successor** | 002-evidence-state-fingerprint |
| **Handoff Criteria** | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift --strict` prints a `RESULT: PASSED` line, and the census counts are recorded in `goal.md` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Hapimatic learnings: five spec-kit improvement phases specification.

**Scope Boundary**: One new shell rule, one registry row, one scoped dist-freshness entry, one vitest fixture pair and suite, and the closeout call in `/speckit:complete`. The sync module itself, `lib/status-classifier.sh`, `lib/dist-freshness.cjs` logic and every other rule stay untouched.

**Dependencies**:
- `runtime/cli/spec/sync-phase-map-status.ts` and its build at `runtime/cli/dist/spec/sync-phase-map-status.js`, which own the map parse and the child status resolution.
- `runtime/cli/lib/status-classifier.sh`, which owns the bucket words the rule compares.
- `runtime/cli/lib/dist-freshness.cjs`, which owns the stale-build verdict the rule reports instead of a clean pass.

**Deliverables**:
- `runtime/cli/rules/check-phase-map-status-drift.sh`, registered as `PHASE_MAP_STATUS_DRIFT`.
- A scoped `sync-phase-map-status` dist entry, a drifted fixture parent, a clean fixture parent and a vitest suite over both.
- The write-mode sync call in `assets/speckit-complete.yaml` `step_12_completion`, named in `complete.md`.
- Two census runs recorded in `goal.md`, before and after.

<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The phase map is the one place a phase parent states which child is done, and nothing validates it. `sync-phase-map-status.ts` already computes the exact correction, but only its own vitest suite and a comment in `create.sh:1962` name it, so a parent can carry `Pending` beside a child whose `spec.md` says `Complete` and `validate.sh --strict` stays green. The reviewed case, reported to this packet as a hand fix, was `009-command-only-spec-gate/spec.md`, whose seven rows now read `Complete` (`spec.md:116`); the repair was manual because no rule asks for it.

### Purpose
A validator rule reports phase-map rows that disagree with the child's own status, and `/speckit:complete` repairs the map at the moment a child is marked complete, so no map is corrected by hand again.

<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js --dry-run specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings
sync-phase-map-status (dry-run)
phaseParentPath: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings
directChildren: 5
descendantSpecFiles: 5
phaseMapRowsCorrected: 5
completionPctMismatchesFound: 0
phaseMapChanges:
- specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/spec.md :: 001-phase-map-status-drift: Draft -> Complete (implementation-summary)
- specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/spec.md :: 002-evidence-state-fingerprint: Draft -> Complete (implementation-summary)
- specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/spec.md :: 003-cli-fanout-output-audit: Draft -> Complete (implementation-summary)
- specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/spec.md :: 004-parallel-task-overlap-check: Draft -> Complete (implementation-summary)
- specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/spec.md :: 005-retry-loop-stall-detector: Draft -> Complete (implementation-summary)

$ # the census loop recorded in goal.md section 4, over every phase parent carrying a map table
$ # (windows into review/, scratch/, containment/, quarantine/ and z_archive/ excluded)
CLEAN_PARENTS_WITH_MAP=336
CLEAN_PARENTS_RAW_DRIFT=124
CLEAN_TOTAL_RAW_ROWS=534
CLEAN_PARENTS_BUCKET_DRIFT=111
```

The first block is why the verdict cannot be the sync's raw output: all five rows it offers here are driven by a scaffolded `Completed` date in a child whose own `spec.md` says `Draft`, so enforcing the raw list would promote five unfinished phases to complete. The census counts are why enforcement cannot ship on: 111 of the 336 real phase parents carry at least one row whose buckets genuinely disagree today, and the raw sync reports 124 of 336, so 13 parents and the difference between 534 and the bucket-confirmed rows are the false-fire class the bucket filter exists to remove.

<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `runtime/cli/rules/check-phase-map-status-drift.sh`: applicability, stale-dist guard, dry-run parse, bucket filter and verdict.
- Add the `PHASE_MAP_STATUS_DRIFT` row to `runtime/cli/lib/validator-registry.json` at severity `error`, so `fail` becomes an error while `warn` stays a warning.
- Add a scoped `sync-phase-map-status` entry to `runtime/cli/lib/dist-freshness.cjs`, beside the existing `is-phase-parent` entry, because the guard cannot name a build it does not know.
- Add `tests/fixtures/phase-map-status-drift/` with one drifted parent, one clean parent and `tests/phase-map-status-drift.vitest.ts` over both.
- Call the sync in write mode from `assets/speckit-complete.yaml` `step_12_completion` (`:1020`), guarded to phase children whose parent carries a map table, and name the call in `complete.md`.

### Out of Scope
- Changing `sync-phase-map-status.ts` - its parse, its row comparison (`:114`) and its status resolution (`:144`, `:149`) are the contract this rule reuses, and a second parser would be the bug this phase exists to prevent.
- Reconciling the 111 drifting parents - that is a follow-up sweep whose size the census fixes; this phase only reports them.
- Flipping enforcement on by default - held behind `SPECKIT_PHASE_MAP_STATUS_ENFORCE` until the census backlog reaches zero.
- A `/speckit:save` call - the closeout call covers the moment a child flips to Complete, and the save writer already refreshes graph metadata.
- A shell harness beside `tests/check-graph-metadata-child-drift.sh` - the vitest suite covers the same cases through `run_check`.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` | Create | The rule |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Modify | One `PHASE_MAP_STATUS_DRIFT` row |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/dist-freshness.cjs` | Modify | One scoped dist entry and its `entrySourceCandidates` |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/` | Create | Drifted parent and clean parent |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts` | Create | The rule's contract |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | Modify | Write-mode sync in `step_12_completion` |
| `.skilled/commands/speckit/complete.md` | Modify | Workflow summary names the call |
| `.skilled/skills/system-spec-kit/README.md` | Modify | Two `43-rule registry` claims become the new count |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | On a phase parent whose map row says `Pending` for a child whose `spec.md` says `Complete`, the rule reports a warning entry naming the child folder and both statuses, and the rule adds no error to the report. |
| REQ-002 | A row counts as drift only when the map cell and the child's own `spec.md` Status classify to different buckets through `lib/status-classifier.sh`; a `Done` child against a `Complete` row, and the five `implementation-summary`-driven rows the first Measured Behavior block shows, are not drift. |
| REQ-003 | With `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true`, the same folder under `--strict` reports an error entry. |
| REQ-004 | With `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false` the rule reports an advisory pass and never fails, and an unrecognized value keeps the configured state and names itself in `RULE_DETAILS`. |
| REQ-005 | A `dist-freshness.cjs check` that exits 69, or any other non-zero, produces a warning naming the rebuild command and never a clean pass. |
| REQ-006 | The rule writes nothing: its only sync call passes `--dry-run`, and a fixture `spec.md` digest is byte-identical after a `--strict` run. |
| REQ-007 | A folder that is not a phase parent, or whose `spec.md` carries no map table, reports not applicable and never fails. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | The whole-tree census runs before enforcement is enabled, and both count sets with their command are recorded in `goal.md`. |
| REQ-009 | `/speckit:complete` calls the sync in write mode on the parent when the completed folder is a phase child whose parent `spec.md` carries a `PHASE DOCUMENTATION MAP` table, and does nothing otherwise. |
| REQ-010 | The vitest suite covers the drifted parent, the clean parent, a `Done`/`Complete` row pair, strict escalation, the switch off, an unrecognized switch value and a leaf folder. |
| REQ-011 | The two `43-rule registry` claims in `.skilled/skills/system-spec-kit/README.md` name the registry's new size, so `tests/validator-registry-doc-count.vitest.ts` still passes. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` prints a `RESULT: PASSED` line for this packet.
- **SC-002**: `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` prints `Test Files  1 passed (1)`.
- **SC-003**: On the drifted fixture the entry reads `warn` with the switch unset and `error` with `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true --strict`; on the clean fixture it reads `pass` under both settings.
- **SC-004**: `goal.md` holds the before and after census count sets, each with the command that produced it.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `runtime/cli/dist/spec/sync-phase-map-status.js` | No build, no dry-run, no verdict | The guard reports a warning naming `npm --prefix .skilled/skills/system-spec-kit run build`, and never a clean pass |
| Risk | Comparing raw status words makes `Done`, `Shipped` and `Completed` disagree with `Complete` | High, and it would fire on correct parents | Compare buckets from `lib/status-classifier.sh:26`, whose complete list already holds all four words |
| Risk | The sync promotes a `Draft` child from a scaffolded `Completed` date | High, measured above on all five rows of the parent packet | The rule discards any row whose child `spec.md` bucket does not differ from the map cell, so the `implementation-summary` route cannot move a `Draft` child |
| Risk | 111 of 336 real phase parents drift today, so enforcement by default turns `--strict` red across the tree | High | Ship warn-only with `SPECKIT_PHASE_MAP_STATUS_ENFORCE` unset; enable only after the census backlog reaches zero |
| Risk | A stale build answers the old logic and reports clean | Med | The scoped dist entry plus the `dist-freshness.cjs` guard, copied from `check-graph-metadata-child-drift.sh:65` |
| Risk | The rule doubles the per-packet spawn cost on parents with many children | Low | One sync spawn and one guard spawn per packet, and neither when the folder has no numbered children |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The rule adds at most two `node` spawns per validated phase parent, and takes neither on a leaf packet.

### Security
- **NFR-S01**: The rule writes no file and reads none beyond what the sync reads; the folder reaches the sync as an argument element, never as an interpolated shell string.
- **NFR-S02**: The rule reads no credential and makes no network call.

### Reliability
- **NFR-R01**: An undetermined run, meaning a non-zero sync exit, a missing `phaseMapRowsCorrected:` line, or a guard failure, is a warning that names the rebuild command and never a pass.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a phase parent with zero numbered children, or a `spec.md` with no map table, reports not applicable and never fails.
- Maximum input: the 336-parent census completed in one pass; a single packet pays one sync spawn over its direct children only.
- Failure path: a missing `dist/`, an unreadable child `spec.md`, or an unknown dist entry each produce a warning naming the rebuild command, and `validate.sh` keeps its own exit code.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | One rule, one registry row, one dist entry, two fixtures, one suite, two closeout lines |
| Risk | 10/25 | A validator rule runs on every packet, and a wrong verdict either hides drift or fails correct parents |
| Research | 6/20 | Seams located: the sync, the classifier, the guard and the two sibling rules |
| **Total** | **24/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does enforcement ship on, given the census? Decision: no. The switch stays unset, the rule warns, and `--strict` escalates only under `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true`, because 111 real parents drift today and a red gate across them stops being read.
- Does `/speckit:save` call the sync too? Decision: no in this phase. The closeout call covers the moment a child flips to Complete, and a save must not rewrite a parent's map behind the operator.
- Should the 13-parent false-fire gap close inside this phase? Decision: no. The bucket filter removes the class, and any residue is recorded in `goal.md` for the follow-up sweep.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance**: See `acceptance-criteria.md`
