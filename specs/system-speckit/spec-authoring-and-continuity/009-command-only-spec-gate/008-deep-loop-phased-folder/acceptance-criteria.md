---
title: "Acceptance Criteria: Phase 8: deep-loop-phased-folder"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "deep loop phased folder acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/008-deep-loop-phased-folder"
    last_updated_at: "2026-12-17T19:19:22Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Met every criterion with evidence observed this session"
    next_safe_action: "None. Every criterion is Met"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-deep-loop-phased-folder"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: deep-loop-phased-folder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** 009-command-only-spec-gate/008-deep-loop-phased-folder
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a phase parent, a phase child of another kind, a track root, a missing path under a track and a plain packet, When `phased-folder.cjs resolve --mode research --candidate <path>` runs, Then it prints `create-child`, `create-sibling`, `create-parent`, `create-parent` and `refuse` with exit 2 | `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs:224` `decide()`, `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts:84` to `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts:136`. Run on real packets 009, 009/007, the track root, `999-nope` and `001-goal-parent-single-limit` printed those five decisions. The unit test `uses a phase child already named for this mode` covers `use` | Met | - | - |
| AC-002 | REQ-002 | Given a temp repo holding only a track, When `resolve --apply` and then `followups --apply` run, Then the created folders equal the paths `resolve` and `followups` printed | `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts:208`. `phased-folder.vitest.ts` case `creates the parent and run child it printed, then appends a follow-up` passes against the real `create.sh` | Met | - | - |
| AC-003 | REQ-003 | Given the three workflow YAMLs, When read, Then each starts with `step_enforce_phased_folder`, which halts unless `resolve` prints `use` and skips only a fan-out lineage | `.skilled/commands/deep/assets/deep-research.yaml:250`, `.skilled/commands/deep/assets/deep-review.yaml:233`, `.skilled/commands/deep/assets/deep-loop.yaml:5`. `rg -c phased-folder.cjs` prints 3 for each YAML and all three parse with `yaml.safe_load`. The step is the first workflow step for research and review and the first step of `phase_prepare` for loop | Met | - | - |
| AC-004 | REQ-004 | Given the three setup presentations, When read, Then every folder option is phased and the answer goes through `resolve --apply` before `spec_folder` binds | `.skilled/commands/deep/assets/deep-research-presentation.txt:93`, `.skilled/commands/deep/assets/deep-review-presentation.txt:88`, `.skilled/commands/deep/assets/deep-loop-presentation.txt:16`. `rg -c phased-folder.cjs` prints 5, 5 and 2. The options are A existing phase parent, B new phase parent in a track, C related phase child | Met | - | - |
| AC-005 | REQ-005 | Given a phase parent, When `followups` runs with one to four `--phase` values, Then it plans consecutive children, and with five it exits 64 and creates nothing | `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs:376` `followups()`, `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts:173`, `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts:189`. Unit cases `plans consecutive children and names the goal binding step` and `exits 64 and creates nothing for more than four phases or a non-parent` pass. A live run with five values printed `at most 4 follow-up phases per call`, exit 64 | Met | - | - |
| AC-006 | REQ-006 | Given the three workflows, When completion runs, Then `step_scaffold_followup_phases` calls `followups` with the conclusion's phases or records that none is needed | `.skilled/commands/deep/assets/deep-research.yaml:2216`, `.skilled/commands/deep/assets/deep-review.yaml:2752`, `.skilled/commands/deep/assets/deep-loop.yaml:207`. The step sits before `step_update_config_status` in research and review and at the end of `phase_close` in loop. `check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2` | Met | - | - |
| AC-007 | REQ-007 | Given a plain packet that already holds this mode's run state, When `resolve` runs, Then it prints `use` so the run resumes or extends | `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs:126` `hasRunState()`, `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts:143`, `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts:151`. Unit case `keeps an older run in a plain packet resumable` passes, and `resumes a phase parent's own run only on an explicit resume` covers the `--resume` path | Met | - | - |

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is Met with evidence observed on the working tree over `fd046819e7e`, and Verified-At waits for the commit that carries it.
<!-- /ANCHOR:closure -->
