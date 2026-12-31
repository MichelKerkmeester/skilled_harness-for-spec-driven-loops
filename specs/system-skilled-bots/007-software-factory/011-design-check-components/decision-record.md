---
title: "Decision Record: Phase 11: design-check-components"
description: "The choices behind phase 11, with what was refused and the way back."
trigger_phrases:
  - "design check components decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/011-design-check-components"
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
# Decision Record: Phase 11: design-check-components

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The program checks the proof

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

A language model can name a rule that does not exist and sound sure. A list of overrides with invented permissions is worse than none.

### Constraints

- The program cannot judge what looks right, only whether a cited thing exists
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Each result names its proof, and the program checks that the sentence, file, line or design node exists.

**How it works**: A result whose proof fails becomes `unclear` and says what is missing.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **The program checks the proof** | A sure result always has something behind it that exists | More `unclear` results at the start |
| Trust the answer | No checking code | One invented rule makes the whole report useless |
| Find overrides with a parser only | Always the same result | It cannot tell a wrapper from a restyle or read a reason |

**Why this one**: A sure result always has something behind it that exists.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A sure result always has something behind it that exists.

**What it costs**:
- More `unclear` results at the start. Each one shows how to settle it.

**Risks**:

| Risk | Mitigation |
|---|---|
| A real sentence is cited for a case it does not cover | The report prints the sentence beside the override, so a person sees it |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `rules/components.ts`

**How to roll back**: Remove the check from the profile. The comparison of phase 008 does not use it.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Report only, with questions in the report

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-002-context -->
### Context

An open question holds every other bot of the same repository, and a codebase can have dozens of unclear overrides.

### Constraints

- The operator asked for a result per override, not for repairs
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: The check writes one report. It parks no question and opens no pull request.

**How it works**: Each `unclear` entry shows its question and the line that would allow it.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **Report only, with questions in the report** | The factory goes on while a person decides | A person has to open the report |
| Park a question for each | A person cannot miss it | The factory would stand still |
| Repair what is not allowed | Less work for a person | A wrong parent would become a wrong change |

**Why this one**: The factory goes on while a person decides.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- The factory goes on while a person decides.

**What it costs**:
- A person has to open the report.

**Risks**:

| Risk | Mitigation |
|---|---|
| Questions stay open for long | The morning message of phase 017 names them |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `parity-report.ts` and the recipe text

**How to roll back**: Nothing to undo in a repository, because the check changes none.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->
