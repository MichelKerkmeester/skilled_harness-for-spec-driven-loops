---
title: "Acceptance Criteria: Phase 3: definition-checks"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "definition checks acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/003-definition-checks"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with observed evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: definition-checks

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-definition-checks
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
| AC-001 | REQ-001 | Given runtime with reasoning_effort: high, When the definition parses, Then it is refused as unknown-key runtime.reasoning_effort with the hint reasoningEffort | `npx vitest run --no-coverage tests/definition.vitest.ts -t 'unknown-key'` prints 0 failed. Observed: 2 passed, 29 skipped, exit 0; detail `runtime.reasoning_effort; did you mean reasoningEffort?` | Met | - |
| AC-002 | REQ-002 | Given a git-hook bot and gitHookTrigger false, When the checker runs, Then it prints trigger.git-hook-disabled; with true it passes | `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'git-hook-disabled'` prints 0 failed. Observed: 2 passed, 72 skipped, exit 0 | Met | - |
| AC-003 | REQ-003 | Given spec_folder naming a folder with no spec.md, When the checker runs, Then it prints spec-folder-missing | `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'spec-folder'` prints 0 failed. Observed: 3 passed, 71 skipped, exit 0 | Met | - |
| AC-004 | REQ-003 | Given spec_folder /etc, ../x or a value holding a control character, When the definition parses, Then it is refused | `npx vitest run --no-coverage tests/definition.vitest.ts -t 'spec-folder'` prints 0 failed. Observed: 2 passed, 29 skipped, exit 0 | Met | - |
| AC-005 | REQ-004 | Given the bot template, When read, Then its runtime comment names model, reasoningEffort and serviceTier | `rg -n 'go to the executor as written' $K/assets/bot-template.txt` prints nothing. Observed: no output, rg exit 1; line 28 names model, reasoningEffort and serviceTier | Met | - |
| AC-006 | REQ-005 | Given every shipped recipe, When the recipe gate runs, Then none fails | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed. Observed: 24 passed (24), exit 0 | Met | - |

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

Every criterion is Met with the output observed in the build worktree on 2026-12-12.
<!-- /ANCHOR:closure -->
