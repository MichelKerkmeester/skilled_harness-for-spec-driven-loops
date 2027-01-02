---
title: "Acceptance Criteria: Phase 22: loop-progress-artifact-name"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "loop progress artifact name acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/022-loop-progress-artifact-name"
    last_updated_at: "2027-01-02T10:10:29Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "None. The phase is complete and landed on main in commit c421955f251"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-022-loop-progress-artifact-name"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 22: loop-progress-artifact-name

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 022-loop-progress-artifact-name
**Level:** 2
**Status:** Complete
**Date:** 2027-01-02
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the docs are renamed, When the mode docs, the hub, the commands, the README and the three other skills are read, Then they say "loop progress artifact" where they said "progress board", and the printed question is `Do you want a loop progress artifact for this work?` | The greps of tasks T002 to T005 printed the renamed files, and grep printed board.cjs line 317 with the new question and board.test.cjs line 277 asserting it, all on 2027-01-02 | Met | - | c421955f251:6cc90338f6ea |
| AC-002 | REQ-002 | Given the keyword is added, When `mode-registry.json` is read, Then "loop progress artifact" stands beside every old keyword of `sk-design-loop-artifact` | The python3 json read printed the aliases with both "progress board" and "loop progress artifact" on 2027-01-02 | Met | - | c421955f251:521978614092 |
| AC-003 | REQ-003 | Given the rename is done, When the identifiers are read, Then `/design:board`, `board.cjs`, `board.html`, `--board`, every file and folder name, the view named Board and the typed prompts stay exactly as they are | The json read printed the command `/design:board`, board.cjs still stands at its path and printed the new question at line 317, and `.skilled/commands/speckit/handoff.md` still carries the `Board:` line at line 131, all on 2027-01-02 | Met | - | c421955f251:7b9a9b86ee81 |
| AC-004 | REQ-004 | Given the generated routing files are rebuilt, When the rebuild and the routing check run, Then no generated file keeps the old prose as current, and "make a loop progress artifact for this packet" returns `/design:board` | The rebuild ran on 2027-01-02 on the final code state and covered the command bridges, the advisor build, the agent and prompt mirrors of five runtimes, the compiled route manifests of sk-doc, sk-design and system-deep-loop, the skill graph, the routing baseline, the parent metadata and the trigger index, and the routing baseline lost no prompt. The routing check returns `/design:board` for "make a loop progress artifact for this packet" | Met | - | c421955f251:e11b28b84afd |
| AC-005 | REQ-005 | Given the edits are finished, When the lead runs the one test stage and sk-git finish lands the work, Then every suite is green and the phase ships on main after v4.2.3.0 | The one test stage ran green on 2027-01-02 on the final code state: 35 light gates exit 0, the advisor suites passed 3423 tests in 190 files, hooks passed 546, doctor passed 7 suites, the sk-doc script tests passed and the board tests passed 148. The 35 light gates were run again on the committed state and all 35 exit 0. sk-git finish landed the work on main in commit `c421955f251` on 2027-01-02, after v4.2.3.0. CI on main passed all 25 runs on `c421955f251` | Met | - | c421955f251:b088fd796402 |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it. The edits of this phase landed on main in commit `c421955f251` on 2027-01-02, and a Met row names that commit and the date its evidence was observed.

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

Every criterion is met. AC-005 is met by the one test stage of 2027-01-02, by the 35 light gates that exit 0 on the committed state and by the landing on main in commit `c421955f251`. CI on main passed all 25 runs on `c421955f251`.
<!-- /ANCHOR:closure -->
