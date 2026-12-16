---
title: "Decision Record: Phase 3: memory-proposal-sightings"
description: "The repeat skip event rides the shared observability sink's allowed key set, narrowing reason: fact-proposed to counted repeats and naming the stop word when a count fails."
trigger_phrases:
  - "memory proposal sightings decision"
  - "repeat skip event sink allowlist"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings"
    last_updated_at: "2026-12-16T06:20:00Z"
    last_updated_by: "phase-3-review-fixes"
    recent_action: "Recorded the sink allowlist constraint and the narrowed repeat-event contract"
    next_safe_action: "Review and commit the fix round"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "fix-round-003-memory-proposal-sightings"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 3: memory-proposal-sightings

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
### ADR-001: The repeat skip event keeps the sink's allowed keys and names the stop word

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-16 |
| **Deciders** | Fix round under review R-005 |

---

<!-- ANCHOR:adr-001-context -->
### Context

The phase first planned to keep `reason: fact-proposed` on every repeat skip and add `itemId` and `sightings` beside it. The shared observability sink in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/observability-events.cjs` filters each payload through `sinkAllowlist`, which keeps only `SINK_ALLOWLIST_KEYS`; `itemId`, `sightings` and `sighting` are not in that set and were dropped. That sink is owned by the loop skill, so this phase may not widen it.

The event was therefore written on keys the sink already keeps: the count as `count`, the matched item as `detail`, and the word that stopped a count as `reason`. That means `reason: fact-proposed` now appears only when the count landed; a failed count carries its stop word (`item-busy`, `item-closed`, `already-counted`, `item-unknown`, `item-missing`, `item-unreadable`, `item-invalid`, `item-field-invalid`, `unknown-key`, `item-id-not-run-id`, `item-id-invalid`, `identity-invalid`, `not-a-proposal`, `source-invalid` or `item-unwritable`) instead. No in-tree consumer filters repeat-skip rows by `reason === 'fact-proposed'`, but the narrowed contract must be recorded rather than hidden inside an amended requirement.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: keep the shared sink as it stands and accept the narrowed repeat-event contract on its allowed keys.

**How it works**: a counted repeat emits `memory-proposal` `skipped` with `reason: 'fact-proposed'`, `detail: <item id>` and `count: <new count>`. A repeat whose count did not land emits no `count` and puts the refusal word in `reason` beside the same `detail`, so the operator and any stream reader can tell a count that landed from the reason it did not. REQ-006 lists every refusal word the helper can return, including `source-invalid` and `item-unwritable`.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Keep the sink and narrow the event contract** | No file outside this skill changes; every emitted field is kept by the sink | A consumer matching only `fact-proposed` misses failed counts and must read the stop word | 8/10 |
| Widen `SINK_ALLOWLIST_KEYS` with `itemId` and `sightings` | The first planned event shape could stay | Changes a sink owned by `system-deep-loop` and affects every producer of that stream | 3/10 |
| Keep `reason: fact-proposed` and put the stop word in `detail` | Existing repeat filters keep matching | `detail` already carries the item id, and overloading it hides both values from readers | 4/10 |
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- The phase touches no shared sink, and a failed count stays visible in the event as a named refusal word.

**What it costs**:
- The base requirement's promise that every repeat row carries `reason: fact-proposed` no longer holds; only a landed count does. Mitigation: this record states the narrowed contract, REQ-006 lists the complete refusal word set, and no in-tree consumer depended on the old filter.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A future consumer keys repeat-skip rows on `reason === 'fact-proposed'` | L | This record and REQ-006 name the narrowed contract and the stop words |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The sink allowlist drops `itemId` and `sightings`, and this phase does not own that sink |
| 2 | **Beyond Local Maxima?** | PASS | Widening the sink and overloading `detail` were both weighed |
| 3 | **Sufficient?** | PASS | One event shape on existing keys, with the full refusal list in REQ-006 |
| 4 | **Fits Goal?** | PASS | The count and its skip reason reach the operator without breaking another skill's stream |
| 5 | **Open Horizons?** | PASS | A later loop-owned change could add dedicated keys without touching this helper |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `runtime/lib/runner.ts`: the repeat skip event keeps `detail` and `count` and uses the stop word as `reason` when a sighting fails
- `runtime/lib/needs-you.ts`: `recordProposalSighting` returns `source-invalid` for an out-of-shape source and `item-unwritable` for a failed lock or write
- `spec.md`: REQ-006 lists every refusal word the helper can return

**How to roll back**: revert the phase's fix round; the event shape itself is unchanged from the pre-fix implementation, so no consumer migration is needed.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->
