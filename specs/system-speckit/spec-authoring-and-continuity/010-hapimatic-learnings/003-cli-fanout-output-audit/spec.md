---
title: "Feature Specification: Phase 3: cli-fanout-output-audit"
description: "Audit of the cli fan-out result path: every point where a child lineage's own records are accepted, whether that point validates anything, and the smallest admission check that rejects a record failing its event's field rules or claiming a lineage it was not dispatched as."
trigger_phrases:
  - "cli fanout output audit"
  - "phase 3 cli fanout output audit"
  - "fanout lineage record admission"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: cli-fanout-output-audit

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
| **Phase** | 3 of 5 |
| **Predecessor** | 002-evidence-state-fingerprint |
| **Successor** | 004-parallel-task-overlap-check |
| **Handoff Criteria** | `plan.md` carries one inventory row per acceptance point, each row cites a `file:line` that opens to the named symbol, and the admission change is specified as four named edits with a unit test file |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Hapimatic learnings: five spec-kit improvement phases specification.

**Scope Boundary**: the result side of the cli fan-out path in `.skilled/skills/system-deep-loop/runtime/`. In scope: `scripts/fanout-run.cjs`, `scripts/fanout-merge.cjs`, `scripts/fanout-salvage.cjs`, the shared checkers under `lib/deep-loop/`, and the field rules the two mode ledger schemas already declare. Out of scope: the child-side append gateway, the deep-loop projection and provenance libraries, and any record already written to disk. The parent packet and sibling phases are read-only.

**Dependencies**:
- No predecessor phase is required to start. This audit reads shipped code only.
- `deep-research-ledger-schema` and `deep-review-ledger-schema` supply the field rules admission would reuse. Both are present in `runtime/lib/` and load through the `tsx` loader the runner already registers (`fanout-run.cjs:4661`).

**Deliverables**:
- An acceptance-point inventory of the read path, one row per site, each with a validated/not verdict and the failure it admits. It is written into `plan.md`.
- The admission change specified as four named edits across `fanout-run.cjs`, `fanout-merge.cjs` and one new unit test file.
- Acceptance criteria that decide closure on the inventory and on the admission test, not on a code diff.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The cli fan-out runner accepts each lineage's own state log as the record of what that child did. It parses the JSONL (`fanout-run.cjs:2467`, `2479`), then checks iteration-number sets (`2137`), a terminal event name and its stop reason (`lib/deep-loop/lineage-timestamp-window.ts:271`, `309`), and that the lineage's ledger holds at least one frame (`fanout-run.cjs:2256`). It never validates a row against the mode ledger schema and never compares a row's run identity with the session id it minted for that lane (`5439`), so a lane that writes schema-invalid rows, or rows written by another run, still reads as complete. The same file even records why: two executor models wrote every iteration twice, once through the gateway and once directly (`2115`-`2121`).

### Purpose
Name every point where a child's own records enter the runner, record whether each point validates anything, and specify the smallest admission check that rejects a record failing its event's field rules or claiming a lineage the runner did not dispatch.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -n 'record\.sessionId|record\.session_id|payload\.run_id|run_id !==' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | wc -l
0
$ rg -c --include-zero 'ledger-schema|assertDeepResearchProjectionState|assertDeepReview' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:0
.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:0
$ rg -c 'run_id|sessionId' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/fanout-effect-dispatch.ts
8
```

The first number is the finding: the read path compares a record's run identity `0` times, while the dispatch module that wrote the intent refers to that identity `8` times and compares it once, at `lib/deep-loop/fanout-effect-dispatch.ts:247`. The second group says neither read-path script references either ledger schema, so the `0` at `fanout-run.cjs:0` and the `0` at `fanout-merge.cjs:0` are the same gap on both sides of the merge.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Inventory each acceptance point in the read path with a `file:line` and a verdict: does it validate schema, lineage or provenance.
- Record the one failure each unvalidated point admits, in the same row.
- Specify the admission check at the runner's acceptance point, reusing the field rules the two mode ledger schemas declare.
- Specify per-row gateway backing to replace the one-frame-per-lineage proxy.
- Specify the merge changes and one unit test file that covers every rejection class.

### Out of Scope
- The child-side gateway `appendModeEvent` - it already validates, authorizes and fences on write (`lib/mode-append-gateway/append-mode-event.ts:490`-`506`). Changing it would move the failure into the child and lose the runner's verdict.
- A new schema module - both ledger schemas already declare per-event field rules (`lib/deep-research-ledger-schema/deep-research-ledger-schema.ts:259`-`333`, `lib/deep-review-ledger-schema/deep-review-ledger-schema.ts`).
- The deep-loop `result-envelopes`, `provenance-reduction` and `dispatch-receipts` libraries - they are the model to follow and this phase must not change them.
- Records already on disk - admission runs on read, so a historical run keeps the verdict it already has.
- `system-cli-orchestration/shared/` - it holds two reference documents and no fan-out code (`references/child-dispatch-preamble.md`, `references/delegation-and-orchestration.md`), so it is doctrine, not an acceptance point.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | Modify | Add record admission before the acceptance row is written, and replace the lineage-level frame check with per-row backing. |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs | Modify | Stop defaulting an unreported lineage to `succeeded`, and admit a finding row before it enters the merged registry. |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-record-admission.vitest.ts | Create | One case per rejection class. No test today feeds a schema-invalid row or a foreign-session row to the reader. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `plan.md` lists every acceptance point in the read path as one row with a `file:line`, and `rg -c '^\| A[0-9]+ \|' plan.md` prints 11. |
| REQ-002 | Each inventory row names the verdict (`none`, `partial` or `full`), what it checks, and the failure it admits, and its cited line opened with `sed -n '<n>p' <file>` prints the symbol the row names. |
| REQ-003 | The specified admission judges each state-log iteration row through the ledger frame behind it, rejects the lane when that frame's event fails its declared field rules, and fails the lane with a reason naming the event and the field. |
| REQ-004 | The specified admission rejects a foreign session id, meaning a row or frame whose declared session identity differs from the session id the runner holds for that lane at `fanout-run.cjs:5439` (the state row's integer `run` counter is not an identity and is excluded), and rejects an iteration row with no ledger frame from that session behind it. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The merge no longer defaults a lineage absent from the runner summary to `succeeded` (`fanout-merge.cjs:1658`), and names the missing verdict instead. |
| REQ-006 | A delta finding row that fails admission is rejected and named in the merge output, not dropped silently and not relabelled with a synthesized id (`fanout-merge.cjs:239`, `loadDeltaFindings`). |
| REQ-007 | A rejection fails one lane only: it throws inside that lane's worker, so sibling lanes keep running and the pool settles the lane as rejected. |
| REQ-008 | One unit test file covers each rejection class: schema-invalid field, foreign session id, missing frame, and unknown lineage at merge. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The inventory in `plan.md` holds one row per acceptance point and `rg -c '^\| A[0-9]+ \|' plan.md` prints 11.
- **SC-002**: Every inventory row's citation opens to the named symbol, and each row carries a verdict word from the fixed three.
- **SC-003**: The admission section names, for each rejection class, the record shape rejected, the check that rejects it, and the failure reason reported.
- **SC-004**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` prints `RESULT: PASSED` for this packet.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The two ledger schema modules (`lib/deep-research-ledger-schema/`, `lib/deep-review-ledger-schema/`) | Admission has no field rules to reuse | Read them through the same `tsx` registration the runner already performs (`fanout-run.cjs:4661`) |
| Dependency | A run directory holding real lineage state logs | The rejection count cannot be measured before the check fails a lane | Dry-run the admission over an existing packet's `lineages/` directories and record the count first |
| Risk | A lane that wrote rows directly, bypassing the gateway, starts failing (today it is tolerated, `fanout-run.cjs:2115`-`2121`) | High - it changes completion verdicts on existing behavior | Measure the rejection count on real artifacts before the check fails a lane, and report it in the packet |
| Risk | An identity check reads a schema-optional field as foreign when the field is simply absent | Medium - false rejections on compliant lanes | Reject only on a declared-and-different value, or on a missing frame. Never on an absent optional field |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Admission adds no second read of a state log. It consumes the records `readLineageStateRecords` already returned (`fanout-run.cjs:6487`).
- **NFR-P02**: Admission costs one check per state-log record and one per finding row, with no per-row file re-read.

### Security
- **NFR-S01**: A record's claimed label or session id never selects a path. Admission compares strings and rejects, and path containment stays where it is (`fanout-merge.cjs:150`-`174`).
- **NFR-S02**: A rejected record's text is truncated and provider-redacted in the failure message, following the existing `redactProviderText` helper (`fanout-run.cjs:2041`).

### Reliability
- **NFR-R01**: A rejection throws inside the lane worker, so the pool settles that lane only and sibling lanes keep running, the pattern already used for a failed exit (`fanout-run.cjs:6522`-`6568`).
- **NFR-R02**: `appendModeEvent` and its six gateway phases stay unchanged, so write-side refusal behavior is identical after the change (`lib/mode-append-gateway/append-mode-event.ts:490`-`506`).
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a lineage with no state log reads as `missing`, and the existing completion check already fails that lane with a named reason (`fanout-run.cjs:6675`-`6680`).
- Maximum input: a state log of every iteration up to the cap plus duplicates collapses to one row per iteration before admission, so admission judges the retained row (`fanout-run.cjs:2093`, `2115`-`2121`).
- Failure path: malformed JSON is caught where the file is read (`fanout-run.cjs:2488`-`2497`), the parse error travels as the lane's failure detail, and admission never sees a half-parsed log.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 7/25 | Three files: two read-path scripts and one test file. No new module, no dependency |
| Risk | 9/25 | Changes completion verdicts for lanes that wrote straight to the state log |
| Research | 6/20 | The audit located every acceptance point. What remains is confirmation, not discovery |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Resolved: does a ledger frame carry an event id that matches a state-log row? No. A research frame carries `scope.iteration` and `scope.runId`, and a review frame carries `data.record` plus `scope.runId` and `scope.sessionId`, but no event id names a state row. Per-row backing is therefore frames-per-iteration for the lane's session, as `plan.md` specifies and operator decision Q001 in `decision-record.md` confirms.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`, which owns the acceptance-point inventory.
- **Task Breakdown**: See `tasks.md`.
- **Acceptance Criteria**: See `acceptance-criteria.md`.
