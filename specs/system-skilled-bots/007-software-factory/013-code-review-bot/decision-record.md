---
title: "Decision Record: Phase 13: code-review-bot"
description: "The choices behind phase 13, with what was refused and the way back."
trigger_phrases:
  - "code review bot decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/013-code-review-bot"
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
# Decision Record: Phase 13: code-review-bot

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: A pair of files per start

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

The commit start and the ClickUp start need different triggers and different set-up commands. The first plan hoped to fill the trigger from a parameter.

### Constraints

- `VALUE_PATTERN` allows letters, digits and a few signs, but no brace, colon or quote
- That rule keeps a value from adding lines to a bot, so it stays
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: The recipe holds a third pair, `clickup.txt` with `clickup.json`, chosen with `--start clickup`.

**How it works**: Phase 010 already lets a folder hold more than one pair. This phase adds one name to the list of starts.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **A pair of files per start** | One recipe covers all three starts, and no check gets weaker | Two more files in the folder |
| Allow braces in a value | No third pair | A value could then write any field of a bot |
| Drop the ClickUp start | Fewer files | The operator would lose a start that works today |

**Why this one**: One recipe covers all three starts, and no check gets weaker.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- One recipe covers all three starts, and no check gets weaker.

**What it costs**:
- Two more files in the folder.

**Risks**:

| Risk | Mitigation |
|---|---|
| The two plain texts drift apart | The recipe test asks both for the same skill, severities and data sentence |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `recipe-instantiate.cjs` and the folder `code-review`

**How to roll back**: Revert the commit. Bots made from it are copies and keep working.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->
