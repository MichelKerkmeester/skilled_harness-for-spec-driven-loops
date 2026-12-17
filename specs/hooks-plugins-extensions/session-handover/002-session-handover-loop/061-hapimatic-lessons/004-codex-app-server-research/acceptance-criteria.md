---
title: "Acceptance Criteria: Phase 4: codex-app-server-research"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "codex app server research acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/004-codex-app-server-research"
    last_updated_at: "2026-12-17T06:35:50Z"
    last_updated_by: "pi"
    recent_action: "Closed the research packet with findings and a Drop verdict"
    next_safe_action: "None; the packet is closed and no build child follows the Drop verdict"
    blockers: []
    key_files:
      - "spec.md"
      - "research.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2026-12-17-004-codex-app-server-research"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "No. codex exec --json plus codex exec resume covers session continuity, structured events, approvals, cancellation and token usage, and app-server adds only capabilities the unattended fan-out does not need."
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: codex-app-server-research

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-codex-app-server-research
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
| AC-001 | REQ-001 | Given the planned research packet, When `research.md` is read, Then it names the question and method and records findings on session continuity, structured events and approvals | research.md:14, research.md:22 and research.md:30 hold the Question, Method and Findings headings; research.md:16 and research.md:32 name session continuity, structured events and approvals; the findings table at research.md:38 records all five needs with evidence | Met | - |
| AC-002 | REQ-002 | Given the research has run, When `research.md` is read, Then it ends with one build or drop verdict and recommends build only when `codex exec` falls short and the experimental `codex app-server` status permits it | research.md:48 is the single verdict line, Verdict: Drop, naming the experimental status and the exec coverage across all five needs | Met | - |
| AC-003 | REQ-003 | Given the packet closes, When the scoped diff is checked, Then no code file changed and `research.md` is the only added deliverable | tasks.md:49 records the observed git status, the five packet documents written and the refreshed graph-metadata.json; no runtime, skill, hook or test path appears and research.md is the only new deliverable | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Pending` | Not yet built or not yet verified. Blocks closure. |
| `Unmet` | Checked and not satisfied. Blocks closure. |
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

All three criteria are Met and the research ends with a Drop verdict, so the packet may close.
<!-- /ANCHOR:closure -->
