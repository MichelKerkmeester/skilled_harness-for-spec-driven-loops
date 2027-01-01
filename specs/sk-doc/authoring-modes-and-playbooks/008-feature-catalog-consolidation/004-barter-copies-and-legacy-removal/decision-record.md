---
title: "Decision Record: Phase 4: barter-copies-and-legacy-removal"
description: "Why one older gate failure of Product Owner does not block this phase."
trigger_phrases:
  - "004-barter-copies-and-legacy-removal gate waiver"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/004-barter-copies-and-legacy-removal"
    last_updated_at: "2027-01-01T10:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase"
    next_safe_action: "None, the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "feature-catalog-close"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 4: barter-copies-and-legacy-removal

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Close the phase with one older Product Owner gate failure

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2027-01-01 |

### Context

One of the 18 Product Owner gates fails on eight section pointers. It failed on the same eight before the vendor sync. The pointers name section 6 and 7 of the `SKILL.md` in `sk-product-owner/`, and those sections exist. The checker reads the `SKILL.md` of the hub instead, which ends at section 5.

### Decision

AC-002 is waived for this gate. The sync adds no failure, and the repair belongs to the checker in Skilled, outside this phase.

### Consequences

The gate stays red in Product Owner until the checker resolves `SKILL.md` from the packet that holds the reference.
<!-- /ANCHOR:adr-001 -->
