---
title: "Acceptance Criteria: Phase 13: spec-kit-and-git-integration"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "spec kit and git integration acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/013-spec-kit-and-git-integration"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with evidence"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-013"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 13: spec-kit-and-git-integration

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-spec-kit-and-git-integration
**Level:** 1
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given this phase, When its decision record is read, Then ADR-001 to ADR-003 exist and ADR-002 quotes the rebase result | `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3; ADR-002 quotes the scratch rebase trace | Met | - |
| AC-002 | REQ-002 | Given a bot bound to a packet with a goal, When its prompt is built, Then it holds the goal slice within the budget | `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'goal slice'`: 4 passed, 0 failed, a no-goal case included | Met | - |
| AC-003 | REQ-003 | Given the postcheck on and a run that broke a spec doc, When the run ends, Then it fails as postcheck-failed | `npx vitest run --no-coverage tests/postcheck.vitest.ts -t 'validate'`: 7 passed, 0 failed, mixed phase-parent output included | Met | - |
| AC-004 | REQ-004 | Given a git-hook bot and an amend, When the hooks run, Then one live request remains, for the new SHA | `bash $R/tests/post-rewrite-leg.test.sh`: 38 passed, 0 failed, exit 0 (29/9 on the base hook) | Met | - |
| AC-005 | REQ-005 | Given a bot run that commits, When the commit is read, Then it carries Skilled-Bot: <id> run <runId> and the commit-msg hook accepted it | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'trailer'`: 2 passed, 0 failed; real commit-msg hook accepts it (prepare-commit-msg.test.sh row 18c, PASS=100) | Met | - |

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

Every criterion is Met with the evidence named in its row, observed on the final state of the build worktree on 2026-12-13.
<!-- /ANCHOR:closure -->
