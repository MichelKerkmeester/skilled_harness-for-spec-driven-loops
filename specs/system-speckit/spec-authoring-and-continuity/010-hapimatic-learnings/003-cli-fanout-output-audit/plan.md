---
title: "Implementation Plan: Phase 3: cli-fanout-output-audit"
description: "The acceptance-point inventory for the cli fan-out read path and the four edits that admit a child record only when it passes its event's field rules and is bound to the session the runner dispatched."
trigger_phrases:
  - "cli fanout output audit plan"
  - "fanout record admission plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: cli-fanout-output-audit

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts plus TypeScript libraries, loaded through `tsx` (`fanout-run.cjs:4431`) |
| **Framework** | deep-loop fan-out runtime, no web framework |
| **Storage** | JSONL state logs, append-only ledger frames, JSON lineage configs |
| **Testing** | `vitest` through `npm test` in `.skilled/skills/system-deep-loop/runtime` |

### Overview
This plan audits the read side of the cli fan-out path, the code that decides whether a child lineage's own records count. The inventory below names every acceptance point, its verdict and the failure it admits. The change then adds one admission check that judges each state row through the ledger event the append gateway wrote for it: the event must name the session id the runner minted for that lane and pass the field rules the two mode ledger schemas already declare.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The eleven acceptance points in this plan open to the symbol each row names
- [ ] The two ledger schema modules load through the runner's `tsx` registration
- [ ] One existing run directory with lineage state logs is available to dry-run against

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npm test -- tests/unit/fanout-record-admission.vitest.ts` exits 0 and prints `Test Files  1 passed`
- [ ] `npm test -- tests/unit/fanout-run.vitest.ts tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Other: an admission gate on the read path. The child keeps writing as it does today. The runner gains one gate between reading a lane's records and accepting the lane.

### Key Components
- **Acceptance worker** (`fanout-run.cjs:6462`-`6738`): settles one lineage after its process ends, and writes the acceptance row. This is the gate's home.
- **Record reader** (`fanout-run.cjs:2479`): returns the parsed rows plus a `parseError`. It stays as is, and admission consumes its output.
- **Stop-evidence checker** (`lib/deep-loop/lineage-timestamp-window.ts:309`): already judges the terminal row's name, stop reason and stamps. Admission runs right after it, so a lane that already fails on stop evidence keeps that sharper reason, and it does not duplicate it.
- **Merge trust reader** (`fanout-merge.cjs:1637`): weighs a lineage by the runner's verdict. It is the second gate, because a lineage the runner never reported on is trusted today.

### Data Flow
1. The child writes events through the append gateway, which validates and fences them (`lib/mode-append-gateway/append-mode-event.ts:490`-`506`), and projects the state log.
2. The runner spawns the lane through the effect gateway, which records the intent keyed by `runId` and `lineage_label` (`lib/deep-loop/fanout-effect-dispatch.ts:452`, `473`).
3. The lane ends. The runner reads the state log (`fanout-run.cjs:6487`) and the salvage sweep reads stdout (`fanout-salvage.cjs:57`).
4. Admission runs over those rows. A row that names another session fails the lane. So does an iteration row with no iteration event from this lane's session in the ledger, or one whose event breaks its field rules.
5. Only an admitted lane writes an acceptance row and reaches the merge.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This section is the audit output. Each row is one place a child's own record enters the parent, the verdict on that point, and the failure the verdict admits.

### Acceptance-point inventory

| ID | Site | What it accepts | Verdict | Failure admitted |
|----|------|-----------------|---------|------------------|
| A1 | `scripts/fanout-run.cjs:6522` | The executor process outcome: exit code, timeout, signal kill | partial | `cli-pi` is exempt from the exit-code check by design (`6522`), so a pi lane that fails silently passes on artifact presence alone |
| A2 | `scripts/fanout-run.cjs:2479` | Every state-log row, after `JSON.parse` per line (`2467`) | none | Any row shape. A parse error fails the lane, a wrong row does not |
| A3 | `scripts/fanout-run.cjs:2093` | A row as an iteration record when `type === 'iteration'` and `iteration` is an integer | partial | A row that carries those two fields and none of the rest the schema declares |
| A4 | `scripts/fanout-run.cjs:2137` | The iteration-number set equals `1..cap` | partial | Rows that exist, are numbered, and are empty of content |
| A5 | `lib/deep-loop/lineage-timestamp-window.ts:309` | Terminal event name, stop-reason membership, cap, file order, timestamps | partial | A stop row written by another session, when it is otherwise well formed |
| A6 | `scripts/fanout-run.cjs:2256` | The lineage holds at least one ledger frame (`2235` counts frames) | partial | An unbounded number of direct-written rows beside one genuine frame. The comment at `2250`-`2254` states the stronger invariant no code checked before admission |
| A7 | `scripts/fanout-run.cjs:2746` | The terminal report file exists, plus iteration counts on disk and in the log | partial | A report file with no admitted iteration behind it |
| A8 | `scripts/fanout-run.cjs:2545` | A registry field is a non-empty array | partial | A registry of rows the merge cannot aggregate, which is only warned about (`2572`) |
| A9 | `scripts/fanout-merge.cjs:200` | Every state-log and delta row the merge reads (`239`) | partial | A finding row from another lineage, and a row whose fields are the wrong type but still parse. Before admission, a row with no id was kept under a synthesized id |
| A10 | `scripts/fanout-merge.cjs:1637` | The runner's verdict for a label. Before admission it defaulted to `succeeded` when the summary held no row, now `unreported` (`1658`) | partial | Before admission, a lineage the runner never reported on was treated as trusted and kept its coverage (`1672`) |
| A11 | `scripts/fanout-salvage.cjs:57` | Any stdout over 50 characters becomes the child's report text (`84`-`88`) | none | An arbitrary text blob standing in for the report the lane was asked to write |

### The four edits

| # | File | Edit | Rule it enforces |
|---|------|------|------------------|
| E1 | `scripts/fanout-run.cjs` | Add `admitLineageRecords(records, { loopType, sessionId, frames, schema })`, called in the lane worker after the completion check and before the acceptance row is written. State rows are projections that do not carry the ledger's field names, so the field rules are applied to the frames: `readLineageLedgerEvents` decodes each lineage frame once, and each iteration event behind a retained iteration row is validated with the mode's own event registry (`registry.validatePayload`). A failure carries reason `record_admission_failed` and names the event and the field, through `error.details.field` or the research schema's `findMistypedDeepResearchField`; the review schema exports no such finder, so a review failure names `payload` | The event behind a row must pass its field rules |
| E2 | `scripts/fanout-run.cjs` | Bind each row to the lane inside the same function. Compare a declared string `sessionId` or `runId` with the `sessionId` in scope for this lane (`5996`-`6007`, minted at `5439`). `run` is left out: both loops use it as an integer iteration counter, so it never names a session. Every retained iteration row needs an iteration event whose `scope.runId` (or review `scope.sessionId`) equals that session, counted per iteration by a new `countIterationFrames` beside `countLineageLedgerFrames` (`2235`). Both schemas require `runId` in an iteration event's scope, so a frame cannot pass by naming no session | A row must belong to the lane it was read from |
| E3 | `scripts/fanout-merge.cjs` | Require the runner's summary row for every lineage, and name the missing verdict instead of defaulting to `succeeded` (`1641`). Reject a delta finding row that carries no string `id`, and an unparseable delta row, with a named `delta_finding_rejected` warning rather than keeping it under a synthesized id | A lineage vouches only when the runner said so |
| E4 | `tests/unit/fanout-record-admission.vitest.ts` | One case per rejection class: schema-invalid field, foreign session id, missing frame, unknown lineage at merge | Each rejection is exercised |

Required inventories:
- Same-class producers: `rg -n 'readLineageStateRecords|readStateLog|loadDeltaFindings|extractTextFromOpencodeJson' .skilled/skills/system-deep-loop/runtime/scripts`.
- Consumers of changed symbols: `rg -n 'retainIterationRecords|forcedDepthIterationViolation|findUnledgeredStateLog|readLineageTrust' .skilled/skills/system-deep-loop/runtime`.
- Matrix axes: loop type (research, review) by identity declared or absent, by frame present or absent, by record valid or invalid. Every row is required before completion is claimed.
- Algorithm invariant: a record reaches the acceptance row only when it passes its event's field rules and is bound to this lane by a declared identity or a frame. The adversarial cases are a foreign `sessionId` with valid fields, a valid `sessionId` with a forbidden field, a row with no identity and no frame, and a duplicate row where only one copy carries route proof (`fanout-run.cjs:2110`-`2116`).

### Surface table

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `scripts/fanout-run.cjs` | Owns the acceptance verdict for a lane | update | `rg -n 'admit' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` |
| `scripts/fanout-merge.cjs` | Owns the merged registry and the trust default | update | `rg -n 'runnerStatus' .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` |
| `lib/deep-loop/lineage-timestamp-window.ts` | Judges the terminal stop row | unchanged, admission runs beside it | `rg -n 'checkLineageCompletion' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` |
| `lib/mode-append-gateway/append-mode-event.ts` | Validates and fences the child's writes | unchanged, not a consumer of this change | `rg -n 'ledger-schema' .skilled/skills/system-deep-loop/runtime/lib/mode-append-gateway/append-mode-event.ts` |
| `tests/unit/fanout-run.vitest.ts` | Exercises the acceptance worker | update only when a case asserts the old default | `npm test -- tests/unit/fanout-run.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup reads the eleven acceptance points and confirms each symbol at its line. Implementation adds admission to `scripts/fanout-run.cjs` and `scripts/fanout-merge.cjs` and adds `tests/unit/fanout-record-admission.vitest.ts`. Verification dry-runs admission over one existing run directory, then runs the fan-out suites and the packet validator.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Record admission: schema field, foreign session, missing frame, merge trust default | `vitest` via `npm test -- tests/unit/fanout-record-admission.vitest.ts` |
| Integration | The acceptance worker and the merge, unchanged paths | `npm test -- tests/unit/fanout-run.vitest.ts tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` |
| Manual | A dry-run of admission over one existing packet's `lineages/` state logs, to count rejections before a lane fails on them | A throwaway script under `scratch/`, deleted after the count is recorded |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `lib/deep-research-ledger-schema/` | Internal | Green | Research rows have no field rules to admit against |
| `lib/deep-review-ledger-schema/` | Internal | Green | Review rows have no field rules to admit against |
| `tsx` 4.22.4 | External | Green | The TypeScript schemas cannot load into the CommonJS runner |
| `vitest` via `npm test` | External | Green | The rejection classes cannot be exercised |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Admission rejects a lane the previous release accepted, and the counted dry-run shows the rejection is a false positive rather than a lane that wrote its own rows.
- **Procedure**: Revert the one commit touching `scripts/fanout-run.cjs` and `scripts/fanout-merge.cjs`. Admission is additive, so the prior behavior returns with no data migration. Rows already rejected keep their own artifacts.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 4 handoff |
<!-- /ANCHOR:phase-deps -->

---
