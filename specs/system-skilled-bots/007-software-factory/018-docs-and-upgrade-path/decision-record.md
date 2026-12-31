---
title: "Decision Record: Phase 18: docs-and-upgrade-path"
description: "The choices behind phase 18, with what was refused and the way back."
trigger_phrases:
  - "docs and upgrade path decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/018-docs-and-upgrade-path"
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
# Decision Record: Phase 18: docs-and-upgrade-path

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: No alias for an old name

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

17 names go away. A program could still accept the old ones.

### Constraints

- A bot is a copy, so nothing looks up its recipe at run time
- A recipe name is typed only when a new bot is made
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: The old names are gone, and one table in the guide says what replaces them.

**How it works**: The gallery script refuses an unknown recipe as it does today.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **No alias for an old name** | One name for each bot, everywhere | A person with an old note has to look in the table |
| Accept old names and make the new bot | Old notes still work | The new bot differs from what the old name promised |
| Keep the old folders with a warning | Nothing breaks | 25 folders in place of eight |

**Why this one**: One name for each bot, everywhere.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- One name for each bot, everywhere.

**What it costs**:
- A person with an old note has to look in the table.

**Risks**:

| Risk | Mitigation |
|---|---|
| Nobody finds the table | The changelog and the gallery link to it |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- Documents only

**How to roll back**: Revert the commit of the documents.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->
