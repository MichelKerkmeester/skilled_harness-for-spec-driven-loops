---
title: "Acceptance Criteria: Phase 4: docs-and-release"
description: "The criteria this phase must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "docs and release acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/004-docs-and-release"
    last_updated_at: "2026-12-24T05:40:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Landed on main with green workflows"
    next_safe_action: "After tag v4.2.2.2, refresh the manifest and close"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-docs-and-release"
      parent_session_id: null
    completion_pct: 80
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: docs-and-release

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-docs-and-release
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the corrected documents, When the tree is searched for the old counts and the prefix rule, Then no line about this file or its canary is left | `scratch/search-after.txt`: 40 lines, none about this file or its canary. They describe the byte limits of the bots, history lookup and compaction, and phrases in a retrieval fixture | Met | - | 799925cf88f |
| AC-002 | REQ-002 | Given a reader who updates a project, When they read the note, Then it names the shorter file, the retired sections, the marker and the behavior changes | `v4.2.2.2.md` read against B1 to B13 of the ledger: each has a line. It also names the size, the six retired sections and the marker | Met | - | 799925cf88f |
| AC-003 | REQ-003 | Given the final commit, When the suites and workflows run, Then all pass | Local gates passed, see `goal.md`. `ci-report.cjs` on the pushed commit: 23 runs, 23 passed, among them `Rule Canary Sync`, `sk-code Script Tests` and `Advisory Checks` | Met | - | 90ca8a180d0 |
| AC-004 | REQ-004 | Given the release tag, When the manifest check runs, Then it exits 0 | `agents-md-manifest.cjs --check` after `v4.2.2.2` is tagged | Unmet | - | - |
| AC-005 | REQ-005 | Given the release steps, When somebody prepares the next release, Then the refresh is one of them | The command stands in section 8 of `sk-create-changelog/SKILL.md` and in the publish step of `create-changelog.yaml` | Met | - | 799925cf88f |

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

The documents are done. AC-004 waits for the release tag, which is the operator's to publish.
<!-- /ANCHOR:closure -->
