---
title: "Decision Record: Phase 8: design-perfection"
description: "Why the phase closes after nine review rounds although the last one still found two serious faults."
trigger_phrases:
  - "design perfection decision record"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/008-design-perfection"
    last_updated_at: "2026-12-23T08:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Recorded the operator's answer on the landing"
    next_safe_action: "Operator reviews the security of the permissions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-008-design-perfection"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 8: design-perfection

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The phase closes with the repairs of round 9 not reviewed

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-23 |
| **Deciders** | The operator. The answers are Q012 and Q013 in `../decision-record.md` |

---

<!-- ANCHOR:adr-001-context -->
### Context

AC-023 asks for a last review round without a P0 and without a P1. None of the eight planned rounds gave that. The operator then asked for one more round, and it found two P1. Both were repaired. The full gate found a third fault, in the factory, which was repaired too. No reviewer has read these three repairs.

### Constraints

- The operator set the cap of 8 rounds and allowed one round more
- Nothing lands while the final gate is red
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: land when the final gate is green, without another review round.

**How it works**: AC-023 is waived. The three repairs rest on tests that failed before them. Two of them make a bot ask more often. The third opens a new connection for each request to GitHub.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

The scores are the judgment of the lead and not a measurement.

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Land when green** | The work is in use sooner and the repairs are small | A fault in them would be found later | 8/10 |
| One more review first | Other eyes read the repairs | A new finding means another repair and another full gate | 6/10 |
| Do not land yet | Nothing changes on `main` | The branch falls further behind `main` | 3/10 |

**Why this one**: the repairs only take answers away from the pass, so a fault in them would most likely ask too often.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- The live view, the new card and the permissions reach `main`

**What it costs**:
- The rule of AC-023 was not reached. Mitigation: the round reports name each finding and its repair

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The pass still answers a question it should not | M | It is off until someone gives it, it ends after one hour or 20 answers, and a person can still review the permissions |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | AC-023 could not be met without another round |
| 2 | **Beyond Local Maxima?** | PASS | Another review and no landing were offered to the operator |
| 3 | **Sufficient?** | PASS | One waived row and this record |
| 4 | **Fits Goal?** | PASS | D6 of `../goal.md` asks for built, reviewed and green |
| 5 | **Open Horizons?** | PASS | A later review can still read the three repairs |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `acceptance-criteria.md`: AC-023 is `Waived`
- `scratch/rounds/round-9.md`: the extra round

**How to roll back**: set AC-023 to `Unmet`, run another review round and record its result.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

The answers for the whole packet stand in `../decision-record.md`.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q013 | Land when the final gate is green, without a review of the repairs of round 9 | Not stated. | None | ADR-001 |
<!-- /ANCHOR:operator-decisions -->
