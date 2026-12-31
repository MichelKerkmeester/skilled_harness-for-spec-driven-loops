---
title: "Decision Record: Phase 17: project-manager-bot"
description: "The choices behind phase 17, with what was refused and the way back."
trigger_phrases:
  - "project manager bot decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/017-project-manager-bot"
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
# Decision Record: Phase 17: project-manager-bot

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The program collects and the bot sums up

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

The bot has to know about pull requests, builds, numbers and other bots. It runs in a sandbox and reads text of other people.

### Constraints

- A bot run may not call commands that write
- A GitHub login in the bot could be misused by planted text
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: A precheck on the host collects all facts in one file, and the bot reads only that file.

**How it works**: The program also finds what is stuck and double, and it adds the commands. The bot chooses the order and writes the words.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **The program collects and the bot sums up** | Every number in the message can be traced to the file | One new module and one command |
| Give the bot `gh` and the list command | Less code | A planted order would meet a login |
| Send the facts without a bot | No model | A long list again, without an order |

**Why this one**: Every number in the message can be traced to the file.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- Every number in the message can be traced to the file.

**What it costs**:
- One new module and one command.

**Risks**:

| Risk | Mitigation |
|---|---|
| A source changes its form | The source is then named as not read, never as empty |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `brief.ts` and `bots.cjs`

**How to roll back**: Disable the bot. Nothing else uses the command.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: It proposes and starts nothing

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-002-context -->
### Context

The operator asked for a bot that acts as an orchestrator. Today a run may not start another bot, on purpose.

### Constraints

- A ticket can hold a planted order
- The feeder already starts the bots of the factory
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: The bot names the next steps with their commands, and the operator starts them.

**How it works**: The recipe is read-only, and the words that write are refused in a run.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **It proposes and starts nothing** | A wrong message costs a minute and no run | The operator still types the command or says yes elsewhere |
| Let it start approved bots | Less to do for the operator | It breaks a safety rule and doubles the feeder |

**Why this one**: A wrong message costs a minute and no run.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- A wrong message costs a minute and no run.

**What it costs**:
- The operator still types the command or says yes elsewhere.

**Risks**:

| Risk | Mitigation |
|---|---|
| The operator wants more | A later phase can add it, with a decision on that safety rule |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- The recipe text only

**How to roll back**: Nothing to undo.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->
