---
title: "Decision Record: Phase 12: design-check-review"
description: "The choices behind phase 12, with what was refused and the way back."
trigger_phrases:
  - "design check review decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/012-design-check-review"
    last_updated_at: "2026-12-31T16:50:04Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the decisions of this phase"
    next_safe_action: "Wait for the yes of the operator to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "a2d90f15-09ca-4375-8a9e-9159f5c81f81"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 12: design-check-review

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: A filter outside the lock

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

The capture lock opens one port of this machine. A live site needs outside hosts, and branch code runs in the same lock.

### Constraints

- The lock works by address and port, so it cannot name a host
- macOS and Linux use two different locks
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: The browser reaches named hosts through a small filter on a local port that runs outside the lock.

**How it works**: The filter accepts a connection only for a host of `design.live.hosts` on port 443. The lock of both systems stays as it is.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **A filter outside the lock** | No rule of the lock changes, so branch code gets no new way out | One more small program part to test |
| Open the network in the lock for a live check | Less code | Nothing would hold the page to the named hosts |
| Fetch the page first and show the copy | No network for the browser | Pages that load their content by script would be empty |

**Why this one**: No rule of the lock changes, so branch code gets no new way out.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- No rule of the lock changes, so branch code gets no new way out.

**What it costs**:
- One more small program part to test.

**Risks**:

| Risk | Mitigation |
|---|---|
| The browser goes around the proxy for some requests | The lock refuses them, because only the local port is open |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `capture.ts`

**How to roll back**: Remove `design.live` from the profile. Then no filter starts.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: At most ten findings, each marked

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-002-context -->
### Context

A model can list endless small remarks, and a taste reads like a fact.

### Constraints

- The operator asked for one short report
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: A report holds at most ten findings, the most important first, each marked as measured or as a judgment.

**How it works**: The parser refuses an eleventh finding. A judgment has to name the visual reference it follows.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **At most ten findings, each marked** | The report can be read in one go | Smaller remarks are left out |
| No limit | Nothing is lost | Nobody reads it |
| Measured findings only | No taste at all | Clarity and hierarchy cannot be measured |

**Why this one**: The report can be read in one go.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- The report can be read in one go.

**What it costs**:
- Smaller remarks are left out. The report says that it holds the ten most important ones.

**Risks**:

| Risk | Mitigation |
|---|---|
| The bot drops the one finding that mattered | The live proof asks the operator what was missing |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `rules/design-review.ts` and the recipe text

**How to roll back**: Change the limit in one constant.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->
