---
title: "Decision Record: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "009-readme-user-value-pass operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/document-standards/009-readme-user-value-pass"
    last_updated_at: "2026-12-19T08:58:34.155Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Allow four classes of code-token change in modified READMEs

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-19 |
| **Deciders** | Implementing agent, recorded for operator review |

---

<!-- ANCHOR:adr-001-context -->
### Context

AC-004 asked that no modified README add or drop a code token or number. Three other criteria make that impossible to meet as written. Repairing a link (AC-003) changes the path token. Clearing a semicolon (AC-005) moves the boundary of any backtick span on the same line, so the token check sees a new token. The commit hook raises each README version number on every commit. Some openings also name the command a reader runs, such as `/create:goal` or `/doctor:git standards`.
<!-- /ANCHOR:adr-001-context -->

<!-- ANCHOR:adr-001-decision -->
### Decision

AC-004 is superseded by AC-007. Headings and anchors must stay the same, and every token or number difference must fall in one of four classes: an opening that names a command or option, a repaired path, a semicolon fix or a version bump.
<!-- /ANCHOR:adr-001-decision -->

<!-- ANCHOR:adr-001-consequences -->
### Consequences

Inbound links stay safe because headings and anchors are still checked exactly. The token check now needs a reader to sort each difference into a class. Across the 71 changed versions every difference was sorted, and none falls outside the four classes.
<!-- /ANCHOR:adr-001-consequences -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Keep originals in git and accept one guarded README on the score

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-19 |
| **Deciders** | Implementing agent, recorded for operator review |

---

<!-- ANCHOR:adr-002-context -->
### Context

T003 planned a copy of each original README in `scratch/originals/`. Each edit pass was committed whole instead, so the parent commit holds every original. T016 asks every hook row in the user-value score to move off 0. The score counts phrases such as "you can" or "use it when". The `env-secret-guard` README already opens with its value, keeping API keys away from the model, but uses none of those phrases. The guard refuses any agent edit to its own folder, and its message says a person can make the change or start the session with `SYSTEM_ENV_SECRET_GUARD_DISABLED=1`.
<!-- /ANCHOR:adr-002-context -->

<!-- ANCHOR:adr-002-decision -->
### Decision

The structure check reads originals from `7c562e88bc6^` and `a9f25e36b63^`. The `env-secret-guard` row stays at 0 on the phrase score. The guard is not bypassed, and the drafted sentence is handed to the operator.
<!-- /ANCHOR:adr-002-decision -->

<!-- ANCHOR:adr-002-consequences -->
### Consequences

Git holds the originals, so no copy can go stale. One hook row reads 0 on a phrase proxy while its opening meets the actual goal. The operator can add the drafted sentence: "Key names alone are safe to show, so you can confirm a file declares the variables your app needs without ever exposing a secret value."
<!-- /ANCHOR:adr-002-consequences -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Recorded automatically: Hook READMEs (Recommended), Key mode READMEs, Voice hard blockers, Also parent hub readme’s | The audit found every hook README, several mode READMEs and the parent hubs open with internals and no use case, so all four groups get the same user-value pass. | None | REQ-001 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:a93bd16a-30e5-4978-930a-6933870f9829:toolu_012uSPQM9ng52uEDTuH1EUxS:0 -->

Question:
```text
Which README improvements should I do next? The audit found that all 27 hook READMEs lack a use-case opening and hold most of the 31 live broken links, and that several mode READMEs open with internals.
```

Options:
```text
Hook READMEs (Recommended)
Key mode READMEs
Voice hard blockers
Nothing now
```

Answer:
```text
Hook READMEs (Recommended), Key mode READMEs, Voice hard blockers, Also parent hub readme’s
```

<!-- /ANCHOR:operator-answers-verbatim -->
