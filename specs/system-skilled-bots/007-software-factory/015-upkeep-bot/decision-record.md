---
title: "Decision Record: Phase 15: upkeep-bot"
description: "The choices behind phase 15, with what was refused and the way back."
trigger_phrases:
  - "upkeep bot decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/015-upkeep-bot"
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
# Decision Record: Phase 15: upkeep-bot

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The kind of the work decides the guard

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

The program closes the rule files when the bot has the rule `standards`. With one bot for both kinds of work that rule is gone, and the guard with it.

### Constraints

- The guard has to hold for a run that was claimed before the change
- A plain chore must not get more rights than today
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: The guard and the ending go by the kind of the work item, which the program sets itself.

**How it works**: An item of a check already has the kind `standards`. `ruleFilesOf` and `ruleOf` read that kind.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **The kind of the work decides the guard** | The name or rule of a bot cannot switch a guard off | Every place that asks for the old rule changes |
| Keep two bots | No change in code | Two approvals and two settings for one job |
| Close the rule files for every upkeep item | The simplest guard | A plain chore in a repository without its own rules would be refused for files it may change today |

**Why this one**: The name or rule of a bot cannot switch a guard off.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- The name or rule of a bot cannot switch a guard off.

**What it costs**:
- Every place that asks for the old rule changes. The type check names them.

**Risks**:

| Risk | Mitigation |
|---|---|
| A new kind of work is added without a guard | The guard test runs over all kinds the feeder can make |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `publisher.ts`, `feeder.ts`, `person-verbs.ts` and `profile.ts`

**How to roll back**: Revert the commits of this phase and put the two old entries back in the profile.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: An old profile is refused

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-002-context -->
### Context

A profile can still name the rule `standards`. The factory has run live only in its probe.

### Constraints

- A profile is written by a person and pinned by an approval
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: The profile is refused with the new form in the message.

**How it works**: The parser knows the old word only for that message.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **An old profile is refused** | What a person approved is what runs | The owner of an older set-up changes one entry by hand |
| Convert it on reading | Nobody has to act | The approved text and what runs would differ |
| Accept both forms | Nothing breaks | Two ways to say one thing, for good |

**Why this one**: What a person approved is what runs.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- What a person approved is what runs.

**What it costs**:
- The owner of an older set-up changes one entry by hand.

**Risks**:

| Risk | Mitigation |
|---|---|
| The factory stands still until then | The message shows the entry to write |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `profile.ts`

**How to roll back**: Nothing to undo. The profile file is not touched.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->
