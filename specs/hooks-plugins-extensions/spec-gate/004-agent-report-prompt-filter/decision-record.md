---
title: "Decision Record: Keep agent reports delivered as prompts out of the spec gate"
description: "Why the spec gate filters agent reports inside classifyIntent(), and the operator decisions behind this packet."
trigger_phrases:
  - "agent report prompt filter decision record"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter"
    last_updated_at: "2026-12-12T21:20:35Z"
    last_updated_by: "template-author"
    recent_action: "Initialized decision record template"
    next_safe_action: "Replace continuity placeholders"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-agent-report-prompt-filter"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Keep agent reports delivered as prompts out of the spec gate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Filter agent reports once, inside classifyIntent()
<!-- FILL: Write one ADR per decision with context, choice, consequences and the rejected option. GOOD: ADR-001: a `--keep` option, because the script already parses options. WEAK: We decided on an option. -->

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Deciders** | Operator (fix the source, autonomously), Claude (where the filter lives) |

---

<!-- ANCHOR:adr-001-context -->
### Context

Claude delivers a background agent's or command's completion to the `UserPromptSubmit` hooks as a `<task-notification>` user turn, and the spec gate read it as the operator's answer. Eight runtime adapters hand prompt text to the gate, and only some of them call `sanitizePromptForClassify()` first: OpenCode calls `classifyIntent()` directly.

### Constraints

- An operator's own typed text in the same turn must still be classified.
- A turn that is only a report must not change the gate state at all.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: strip `<task-notification>` blocks at the top of `classifyIntent()` through a new `operatorTextOf()`.

**How it works**: The core removes every such block before any parsing. A turn left empty returns the stored status with no question and no write, and any remaining text goes through the existing answer, rebind, classification and same-turn binding steps unchanged.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Filter in `classifyIntent()`** | One place covers all eight adapters, including OpenCode's direct call | The core learns one Claude wrapper name | 9/10 |
| Filter in `sanitizePromptForClassify()` | Sits beside the other input clean-up | Claude, Codex, Cursor, Devin and OpenCode never call it, so the Claude path that caused the binding stays open | 4/10 |
| Skip the prompt in the Claude adapter only | Smallest diff | Leaves the rule out of the core and out of reach of the core's tests | 5/10 |

**Why this one**: The core is the only function every runtime passes prompt text through, so a filter there cannot be skipped by an adapter.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A report can no longer answer an open gate, open the gate or bind a fresh session: three tests that failed now pass.
- A report-only turn leaves the gate state byte-for-byte unchanged.

**What it costs**:
- The core names Claude's wrapper string. Mitigation: the tests pin it, so a renamed wrapper fails loudly.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Another runtime delivers agent output as a prompt in a different wrapper | M | `../003-quoted-path-self-binding/` still limits same-turn binding to one existing folder, and a confirmed wrapper can be added to the same regular expression |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | A report bound this session to a folder that does not exist |
| 2 | **Beyond Local Maxima?** | PASS | Three placements compared above |
| 3 | **Sufficient?** | PASS | One function and one early return |
| 4 | **Fits Goal?** | PASS | Removes the source of the bogus binding |
| 5 | **Open Horizons?** | PASS | Another confirmed wrapper joins the same expression |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `spec-gate-core.mjs`: `operatorTextOf()` and its call at the top of `classifyIntent()`
- `spec-gate-core.test.mjs`: three agent-report cases

**How to roll back**: `git revert` the packet's commit. No gate state needs migrating.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions
<!-- FILL: Leave the table empty: a full-auto save fills it from captured operator answers. Hand-write a row only for an answer the capture missed, with the next free id, as the last row of this table and above any answer log. Carried by names a task id, a REQ, SC, AC or ADR id, a doc path, a phase folder, `PR #N` or a commit hash. GOOD: Q004 decides `Keep the archive for 30 days`, gives the stated reason and names REQ-002. WEAK: Q004 says `Discussed retention` and leaves the other cells empty. -->

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Reset this session's gate state, which pointed at the fixture folder specs/001-worktree-packet | While it stayed, the gate treated every write as covered and never asked where the fixes belonged | None | T002 |
| Q002 | Also fix the source of the bad binding: keep agent reports delivered as prompts out of the spec gate | Resetting the state alone would leave the next agent report free to bind the session again | None | ADR-001 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:4b281574-38bc-4b4b-92d5-5281c052dbd1:toolu_01A62bXRnE6YZ7PQskku3LE1:2 -->

Question:
```text
This session's spec-gate state is bound to specs/001-worktree-packet, a folder that doesn't exist. While that stays, the gate treats every write as covered and won't ask where the fixes above belong. Reset it?
```

Options:
```text
Reset it (Recommended)
Leave it
```

Answer:
```text
Reset it (Recommended)
```

### Q002
<!-- source: claude:4b281574-38bc-4b4b-92d5-5281c052dbd1:chat:toolu_01A62bXRnE6YZ7PQskku3LE1:2e0fa822-0d7e-4a06-b4e2-876d58dc454c -->

Question:
```text
This session's spec-gate state is bound to specs/001-worktree-packet, a folder that doesn't exist. While that stays, the gate treats every write as covered and won't ask where the fixes above belong. Reset it?
```

Options:
```text
Reset it (Recommended)
Leave it
```

Answer:
```text
Harden and fix source problem
Of question 3
```

<!-- /ANCHOR:operator-answers-verbatim -->

---
