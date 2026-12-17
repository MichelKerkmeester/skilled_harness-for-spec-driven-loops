---
title: "Acceptance Criteria: Phase 3: rate-limit-signal-research"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "rate limit signal research acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research"
    last_updated_at: "2026-12-17T09:44:18Z"
    last_updated_by: "pi"
    recent_action: "Closed the research packet with findings and a Drop verdict"
    next_safe_action: "None; the packet is closed and no build child follows the Drop verdict"
    blockers: []
    key_files:
      - "spec.md"
      - "research.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2026-12-17-003-rate-limit-signal-research"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Yes on every runtime. A wrapper or plugin can read a machine-readable rate-limit signal, but only pi and opencode expose it at hook or plugin level; claude, codex and vibe expose it only through wrapper or API surfaces."
      - "Drop the defer-the-hop grace: the old session and the next hop share the same account limit, and the hook-level signal is not uniform across the five runtimes."
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: rate-limit-signal-research

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-rate-limit-signal-research
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the research packet is executed, When `research.md` is read, Then it records the question, the method and a per-runtime table with one row for each of claude, codex, opencode, pi and vibe. | research.md:15 names the question, research.md:19 the method and research.md:28-32 the per-runtime table with one row each for claude, codex, opencode, pi and vibe | Met | - |
| AC-002 | REQ-002 | Given the packet is research only, When it closes, Then no code file is created or modified and `research.md` is the only new deliverable. | No code file was created or modified; the packet tree holds only Markdown, JSON and scratch/.gitkeep, research.md is the only new deliverable, and tasks.md:113 records the scoped git status | Met | - |
| AC-003 | REQ-003 | Given the per-runtime table, When research completes, Then `research.md` states a build or drop verdict that weighs whether a defer-the-hop grace is worth it given the old session is equally rate-limited. | research.md:40 states `Verdict: Drop the defer-the-hop grace.` and research.md:42-44 weigh the shared account limit and Hapimatic's reset-message turn | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Pending` | Planned or in progress and not yet verified. Blocks closure until it becomes `Met`, `Waived` or `Superseded`. |
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Pending` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

All three criteria are Met and the research records a Drop verdict, so the packet may close.
<!-- /ANCHOR:closure -->
