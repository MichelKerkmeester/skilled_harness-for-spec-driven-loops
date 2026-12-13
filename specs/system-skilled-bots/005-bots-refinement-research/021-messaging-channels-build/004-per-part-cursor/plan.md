---
title: "Implementation Plan: Phase 4: per-part-cursor"
description: "Gives each queue entry a parts list with per-part state and receipts, migrates v1 entries at read time, and resumes a long message from its first unsent part."
trigger_phrases:
  - "per part cursor plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: per-part-cursor

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), plus the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The bots runtime channel layer: one transport per channel behind `lib/channel.ts`, drained by `lib/channel-queue.ts` |
| **Storage** | Queue entry files under the state root, schema v2 with a read-time v1 migration |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, plus `npm run typecheck` |

### Overview
The entry gains `parts[]`. The transport contract changes from "send all chunks" to "send from part k and report each landed part", and the drain writes each receipt as it arrives. A v1 entry is read as one part. Phase 001's offline refusal now applies to any part not yet sent, so offline retry works anywhere in a long message.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 001 and 003 are merged
- [ ] The baseline and the 500-entry drain time are recorded in `goal.md`

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0
- [ ] The channel reference describes the part cursor
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Write-ahead cursor per durable record

### Key Components
- **Queue entry v2**: Holds the parts and their receipts
- **Read-time migration**: Wraps a v1 entry as one part without rewriting it
- **Transport send contract**: Starts at a part index and reports each landed part

### Data Flow
The drain claims an entry, finds the first part not delivered, asks the transport to send from it, writes each receipt as the transport reports it, and on failure decides from the part index and the error kind.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes research defect D2, so the addendum lists the surfaces that read what the schema change touches.

| Surface | Current Role | Action | Verification |
| --- | --- | --- | --- |
| `platformMessageIds` readers: thread lookup and `postedOutsideThread` | Read the ids of delivered entries | update to the derived view | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t thread` |
| `queue-property.vitest.ts` | Pins the state machine | re-run with parts | `npx vitest run --no-coverage tests/queue-property.vitest.ts` |
| Answered-edit path in `channel-approval.ts` | Edits the first message of a prompt | unchanged, reads part 1 | `npx vitest run --no-coverage tests/channel-approval.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and the drain time, and writes a v1 fixture. Implementation adds the schema, the migration, the transport contract change and the resume rule. Verification runs the resume, migration, property and whole-suite checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Migration of a v1 entry; resume index selection | vitest |
| Integration | Five-part send with a forced failure per part position, with offline and uncertain errors | vitest with fake transports |
| Property | No part is ever sent twice across random failure points | vitest with fast-check |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phase 001 offline refusal | Internal | Yellow until merged | No offline retry on later parts |
| Phase 003 head-of-line gate | Internal | Yellow until merged | Conflicting edits to the drain |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A v1 entry fails to drain, a part is sent twice in any test, or the suite fails.
- **Procedure**: Stop the drain and listener jobs, then revert the phase merge commit. The reverted reader refuses an entry with `schemaVersion: 2` as `queue-entry-invalid`, so a v2 entry left on disk is neither sent nor pruned. It is also invisible to the old head-of-line gate and thread lookup, so a later message of its chat can overtake it and its run's thread can break. The operator decides each leftover v2 file: one whose parts are all `queued` can be resent, and one with any `delivered` part must not be.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 001 and 003 merged | Implementation |
| Implementation | Baseline recorded and the measured lines re-checked | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
