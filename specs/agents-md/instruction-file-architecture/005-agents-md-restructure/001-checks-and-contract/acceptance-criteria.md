---
title: "Acceptance Criteria: Phase 1: checks-and-contract"
description: "The criteria this phase must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "checks and contract acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/001-checks-and-contract"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Start Setup in tasks.md after the operator approves the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-checks-and-contract"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: checks-and-contract

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-checks-and-contract
**Level:** 2
**Status:** Draft
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the corrected name and a refreshed history, When the three doctor suites run, Then each reports 0 skipped and 0 failed | `node --test .skilled/commands/doctor/scripts/tests/agents-md-check.test.cjs`, `agents-md-embed.test.cjs` and `agents-md-manifest.test.cjs` | Unmet | - | - |
| AC-002 | REQ-002 | Given a project holding the previous release text and a manifest that no longer lists one of its sections, When embed applies, Then the section is gone from the file and named as retired in the ledger | The new embed test, by name | Unmet | - | - |
| AC-003 | REQ-003 | Given the same section with one edited line, When embed applies, Then the edited section stands in the repository block | The new embed test, by name | Unmet | - | - |
| AC-004 | REQ-004 | Given an adapted file, When the check runs, Then A1 is `adapted` and PASS, and a removed pin or a file above 32,768 bytes makes the run exit non-zero | The new check tests, by name | Unmet | - | - |
| AC-005 | REQ-005 | Given an adapted file, When embed runs, Then it exits non-zero, the file hash is unchanged and the message names `git merge-file` | The new embed test, by name | Unmet | - | - |
| AC-006 | REQ-006 | Given a copy of the repository without one required clause, When the canary runs, Then it exits 1 and names the clause | `check-rule-copies.test.sh` and the search in T021 | Unmet | - | - |
| AC-007 | REQ-007 | Given the changed scripts, When the contract suite runs, Then it passes | `node --test .skilled/commands/doctor/scripts/tests/doctor-agents-md-contract.test.cjs` | Unmet | - | - |
| AC-008 | REQ-008 | Given the finished phase, When the guarded file is compared with the start commit, Then there is no difference | `git diff --stat b3690e5e316 -- AGENTS.md` | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

The phase is planned and no criterion has been checked yet.
<!-- /ANCHOR:closure -->
