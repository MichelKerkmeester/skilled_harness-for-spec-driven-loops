---
title: "Decision Record: Phase 16: deep-loop-and-follow-ups"
description: "The choices behind phase 16, with what was refused and the way back."
trigger_phrases:
  - "deep loop and follow ups decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/016-deep-loop-and-follow-ups"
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
# Decision Record: Phase 16: deep-loop-and-follow-ups

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: One reader for notes and threads

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

`meeting-tickets` uses `bots tickets`, which knows each file by its content but reads the top folder only. `forgotten-promises` finds files by their time in all subfolders.

### Constraints

- Mail exports come in folders
- A time stamp changes when a file is copied
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: `follow-ups` uses `bots tickets` for everything, and that reader learns to walk subfolders.

**How it works**: A name may hold a slash. A source counts only when the program itself listed it as pending, and each path is checked to stay inside the folder.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **One reader for notes and threads** | Each file is read once, and one program decides what is new | A small change in a reader that works |
| Keep both readers in one precheck | No code change | Two answers to what is new, so a file is read twice or never |
| Tell people to put all files in one folder | No code change | Names clash, and exports are made in folders |

**Why this one**: Each file is read once, and one program decides what is new.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- Each file is read once, and one program decides what is new.

**What it costs**:
- A small change in a reader that works.

**Risks**:

| Risk | Mitigation |
|---|---|
| An existing `meeting-tickets` bot now reads subfolders too | The changelog says so, and nothing is posted without a yes |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `ticket-proposals.ts`

**How to roll back**: Revert the commit. Files in subfolders are then ignored again.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: The hand-off recipe becomes an example

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-002-context -->
### Context

`artifact-hand-off` shows how one bot starts from the file of another. It does nothing useful as it stands.

### Constraints

- The pattern itself is worth keeping
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: The guide gets the pattern with its text, and the recipe folder goes.

**How it works**: The example is a whole bot text that passes the definition checker.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **The hand-off recipe becomes an example** | Eight folders with a job each | An example in a guide is not checked by the gallery gate |
| Keep the recipe | No work | A ninth folder that nobody starts |
| Drop it without a trace | The least text | The pattern would be lost |

**Why this one**: Eight folders with a job each.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- Eight folders with a job each.

**What it costs**:
- An example in a guide is not checked by the gallery gate.

**Risks**:

| Risk | Mitigation |
|---|---|
| The example goes stale | The guide check of this phase runs the definition checker on it once |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `USER-GUIDE.md`

**How to roll back**: Restore the folder from git.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->
