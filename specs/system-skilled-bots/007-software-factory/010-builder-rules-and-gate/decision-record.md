---
title: "Decision Record: Phase 10: builder-rules-and-gate"
description: "The choices behind phase 10, with what was refused and the way back."
trigger_phrases:
  - "builder rules and gate decisions"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/010-builder-rules-and-gate"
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
# Decision Record: Phase 10: builder-rules-and-gate

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The gate comes from the base commit

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-001-context -->
### Context

The gate reads its config and starts from a file in the repository. A bot can change both in the same change the gate has to judge. A measurement on 2026-12-31 showed that a gate started from the changed tree runs a command the change added.

### Constraints

- The gate needs a git repository to see what changed
- The lock lets a run read only its own box, the system folders and Node
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: The program runs the gate of the base commit, from a folder outside the changed tree, with the config of the base commit named by `--config`.

**How it works**: The box holds the base `sk-code`, a small git repository with the base tree and the new tree laid over it. A base without a config gets an empty one, so the gate never looks in the change.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **The gate comes from the base commit** | A change cannot steer its own check | A copy of `sk-code`, 6.7 MB today, is written for each publish |
| Run the gate of the changed tree | No extra copy | A change can pass itself |
| Refuse every change to `sk-code` | Simple | The check of phase 009 may propose such changes through a person |

**Why this one**: A change cannot steer its own check.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A change cannot steer its own check.

**What it costs**:
- A copy of `sk-code`, 6.7 MB today, is written for each publish. The box is removed afterwards.

**Risks**:

| Risk | Mitigation |
|---|---|
| A change that improves the gate is judged by the old gate | That is wanted. The new gate counts from the next change on |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `publisher.ts` gets one step
- `capture.ts` exports its lock

**How to roll back**: Revert the commit of the gate step. Jobs that wait are then published without the gate, as today.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: One pair of files per kind of start

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The lead, open to change by the operator |

---

<!-- ANCHOR:adr-002-context -->
### Context

A bot has one kind of start, so a bot that works alone and in the factory needs two texts. The gallery refuses a parameter that a text does not use and asks for every required one, so both texts cannot share one `recipe.json`.

### Constraints

- The public copy leaves the factory texts out and must still pass its own gallery gate
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Each text has its own data file: `bot.txt` with `recipe.json` and `factory.txt` with `factory.json`.

**How it works**: `loadRecipe` takes the kind of start and reads that pair. A folder needs at least one whole pair, and the gate prints one line per folder.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **One pair of files per kind of start** | No check of the gallery gets weaker | A shared parameter stands in two files |
| One `recipe.json` for both texts | One file less | The check for unused parameters would have to go, or the public copy fails |
| Two folders per bot | No change in the script | 17 recipes would become 11 and not eight |

**Why this one**: No check of the gallery gets weaker.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- No check of the gallery gets weaker.

**What it costs**:
- A shared parameter stands in two files. The gate checks both.

**Risks**:

| Risk | Mitigation |
|---|---|
| Half a pair is left behind after an edit | The gallery gate fails on it |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `recipe-instantiate.cjs`, `setup.ts` and one rule in `public-export.mjs`

**How to roll back**: Revert the commit. Bots made from a pair are copies and keep working.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Memory on for each factory bot

### Metadata

| Field | Value |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-31 |
| **Deciders** | The operator (Q050 of the parent) |

---

<!-- ANCHOR:adr-003-context -->
### Context

The operator decided that each of the eight bots has its own memory (Q050 of the parent). The first plan kept it off, because these bots read text of other people.

### Constraints

- A fact comes back in every later run of that bot
- The answer still has to end with its result line
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: The six texts drop `memory: false` and get one rule on what may be proposed.

**How it works**: The runner already checks each proposal and asks a person. The state of the factory has its own root, so its facts stay apart from those of plain bots.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons |
|---|---|---|
| **Memory on for each factory bot** | A bot can keep what it learned about a repository | Facts wait for a person |
| Keep it off | No risk from planted text | The operator chose otherwise |
| Let the bot write its memory without a yes | No waiting items | A planted sentence would steer later runs |

**Why this one**: A bot can keep what it learned about a repository.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- A bot can keep what it learned about a repository.

**What it costs**:
- Facts wait for a person. `factory.cjs status` shows how many.

**Risks**:

| Risk | Mitigation |
|---|---|
| Nobody answers the waiting facts | The status line names the count and the command, and phase 017 puts it in the morning message |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- Six recipe texts and one field of the status

**How to roll back**: Put `memory: false` back in the text. Confirmed facts stay in their file and are no longer read.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->
