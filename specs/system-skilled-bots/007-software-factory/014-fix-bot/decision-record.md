---
title: "Decision Record: Phase 14: fix-bot"
description: "The choices behind phase 14, with what was refused and the way back."
trigger_phrases:
  - "fix bot decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/014-fix-bot"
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
# Decision Record: Phase 14: fix-bot

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The postcheck starts built-in checks only

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

The runner starts a postcheck on the host, outside the sandbox of the bot. The gate can run commands that the repository names in its config, and the bot can change that config.

### Constraints

- The runner gives a postcheck 60 seconds
- Only exit 0 counts as passed
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: The postcheck names the built-in checks with `--only` and stops when the change touches `.skilled/skills/sk-code`.

**How it works**: Exits 2 and 4 become 0, and the text of the gate stays in the log. The bot runs the other checks inside its sandbox.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **The postcheck starts built-in checks only** | The bot cannot pass itself, and nothing it wrote is started outside its sandbox | The configured checks of a repository are proven by the word of the bot only |
| Run the whole gate as postcheck | Proves more | A change could start its own command on the host |
| Let the bot run the gate alone | No postcheck needed | Nobody checks whether it did |
| Use the gate box of phase 010 | Proves the most | It needs the factory, which the plain bot works without |

**Why this one**: The bot cannot pass itself, and nothing it wrote is started outside its sandbox.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- The bot cannot pass itself, and nothing it wrote is started outside its sandbox.

**What it costs**:
- The configured checks of a repository are proven by the word of the bot only. A person reads the repair before using it.

**Risks**:

| Risk | Mitigation |
|---|---|
| A new built-in check is not in the list | The recipe test compares the list with the required built-in ids of the gate |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- The head of `fix/bot.txt`

**How to roll back**: Remove the line `postcheck` from the text. The bot then works as `review-then-fix` does today.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->
