---
title: "Acceptance Criteria: Phase 19: app-folder"
description: "The criteria that decide whether phase 19 may close."
trigger_phrases:
  - "app folder acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/019-app-folder"
    last_updated_at: "2026-12-27T18:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Planned the phase"
    next_safe_action: "Start with T001"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "49c669f9-9746-49e6-8bb3-4ed7a704b666"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 19: app-folder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 019-app-folder
**Level:** 2
**Status:** Complete
**Date:** 2026-12-27
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given the table of `spec.md`, When the three folders are listed, Then each file stands in its place and git tracks nothing under `runtime/` | `git ls-files .skilled/skills/system-skilled-bots/runtime` counts 0, and `ls` of the three folders matches the table | Met | - | 2160da8cb65 |
| AC-002 | REQ-002 | Given the final state, When both whole suites run on macOS and Linux, Then no test fails and none is lost | App: 2,004 passed on each. Engine: macOS 6,697 passed and 19 skipped, Linux 6,681 passed and 35 skipped, 6,716 in all beside 6,715 before. 0 failed | Met | - | 3dd84f3da0c |
| AC-003 | REQ-003 | Given a state of v4.2.2.2, When the drill updates and goes back, Then every row passes | `upgrade-drill.cjs --from v4.2.2.2` printed `RESULT: PASS` | Met | - | 3dd84f3da0c |
| AC-004 | REQ-004 | Given the new layout, When the image is built and checked, Then the check passes | `docker/check-image.sh` exited 0 | Met | - | 3dd84f3da0c |
| AC-005 | REQ-005 | Given the repository without `specs/`, old changelogs and the redirect list, When it is searched for the old places, Then nothing leads there | `git grep` leaves the layout list of the upgrade drill, the hint about the two old folders and a path inside the image | Met | - | 2160da8cb65 |
| AC-006 | REQ-006 | Given a host with packages and a screen at the old place, When a command runs after the update, Then it names `bots setup`, and after that a bot runs | `scratch/host-update.md`, steps 3 to 9 | Met | - | 3dd84f3da0c |
| AC-007 | REQ-007 | Given the finished skill, When the hub check and the document checks run, Then they exit 0 | `parent-skill-check.cjs` exits 0, `validate_document.py` exits 0 on the changed guides, `component-pages.py --check` and `check-readme-shape.py` print `issues 0` | Met | - | 2160da8cb65 |
| AC-008 | REQ-008 | Given the landing commit, When git lists it with rename detection, Then the moved files are renames | `git show -M --summary aa7d17a3119` lists 1,114 renames | Met | - | aa7d17a3119 |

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

**Closeable:** Yes

Every criterion is met.
<!-- /ANCHOR:closure -->
