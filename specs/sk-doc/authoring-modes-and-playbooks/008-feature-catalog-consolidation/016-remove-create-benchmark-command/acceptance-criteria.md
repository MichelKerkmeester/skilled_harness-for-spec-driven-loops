---
title: "Acceptance Criteria: Phase 16: remove-create-benchmark-command"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "remove create benchmark command acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/016-remove-create-benchmark-command"
    last_updated_at: "2027-01-02T10:03:09Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-016-remove-create-benchmark-command"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 16: remove-create-benchmark-command

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 016-remove-create-benchmark-command
**Level:** 2
**Status:** Implemented and tested, landing open
**Date:** 2027-01-02
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the command is deleted, When `ls .skilled/commands/create/benchmark.md` runs, Then it prints that the file does not exist and no runtime copy stands in `.claude`, `.codex`, `.pi` or `.vibe` | `ls` printed "No such file or directory" and `git status --short` listed the five deletions, both observed in this worktree on 2027-01-02 | Met | - | uncommitted worktree, 2027-01-02 |
| AC-002 | REQ-002 | Given the benchmark work moves into the playbook command, When the argument hint and the asset folder are read, Then the operation `benchmark` keeps the options of the old command and the two assets carry the new names | `git show HEAD:.skilled/commands/create/benchmark.md` printed the old hint, `grep` printed the new hint with the same options after the `benchmark` token, and `ls .skilled/commands/create/assets/ \| grep -i benchmark` printed the two renamed assets, all on 2027-01-02 | Met | - | uncommitted worktree, 2027-01-02 |
| AC-003 | REQ-003 | Given two modes share one command, When `mode-registry.json` and `command-attach.ts` are read, Then the benchmark mode names `/create:manual-testing-playbook` and the small-edit gate keys on the mode | The python3 json read printed both modes with the command `/create:manual-testing-playbook`, and sed printed `SMALL_EDIT_GATED_MODES` with the comment that the gate keys on the mode, both on 2027-01-02 | Met | - | uncommitted worktree, 2027-01-02 |
| AC-004 | REQ-004 | Given the naming files are updated, When the name search runs, Then the command READMEs and the agent file name the owner and no current file outside old records and fixtures offers `/create:benchmark` | `grep` printed the unified hint in `.skilled/commands/README.txt` and `.skilled/commands/create/README.txt`, lines 200 and 289 of `.skilled/agents/markdown.md`, and `grep -rln "/create:benchmark" .skilled README.md` printed only changelog, fixture and z_benchmark paths, all on 2027-01-02 | Met | - | uncommitted worktree, 2027-01-02 |
| AC-005 | REQ-005 | Given the generated routing files are rebuilt, When the rebuild runs, Then no compiled manifest, routing baseline or trigger index names `/create:benchmark` as a live command | The rebuild ran on 2027-01-02 on the final code state and covered the command bridges, the advisor build, the agent and prompt mirrors of five runtimes, the compiled route manifests of sk-doc, sk-design and system-deep-loop, the skill graph, the routing baseline, the parent metadata and the trigger index, and the routing baseline lost no prompt | Met | - | uncommitted worktree, 2027-01-02 |
| AC-006 | REQ-006 | Given the edits are finished, When the lead runs the one test stage and sk-git finish lands the work, Then every suite is green and the phase ships on main after v4.2.3.0 | The one test stage ran green on 2027-01-02 on the final code state: 35 light gates exit 0, the advisor suites passed 3423 tests in 190 files, hooks passed 546, doctor passed 7 suites, the sk-doc script tests passed and the board tests passed 148. The landing on main through sk-git finish stays open, and `tasks.md` T011 holds it | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it. The edits of this phase are uncommitted in the worktree, so a Met row names the working tree and the date its evidence was observed instead of a commit sha.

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

AC-006 is unmet: the one test stage ran green on 2027-01-02, but the work has not landed on main through sk-git finish. AC-005 is met by the rebuild of 2027-01-02.
<!-- /ANCHOR:closure -->
