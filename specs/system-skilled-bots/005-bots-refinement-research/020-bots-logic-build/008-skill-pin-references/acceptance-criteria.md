---
title: "Acceptance Criteria: Phase 8: skill-pin-references"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "skill pin references acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/008-skill-pin-references"
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with observed evidence"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: skill-pin-references

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 008-skill-pin-references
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
| AC-001 | REQ-001 | Given skills: [{ref: sk-code/sk-code-review}], When the definition parses, Then the reference resolves and nothing is inlined | `npx vitest run --no-coverage tests/skills.vitest.ts -t 'reference'` prints 0 failed. Observed 2026-12-13: 9 passed, 12 skipped, no failure; the resolve case loads a 25,919-byte sk-code/sk-code-review body by reference while `loadSkills` returns no inlined body | Met | - |
| AC-002 | REQ-002 | Given an approved bot, When its referenced SKILL.md changes, Then the next unattended run is refused as definition-drifted | `npx vitest run --no-coverage tests/approval.vitest.ts -t 'reference'` prints 0 failed. Observed 2026-12-13: 7 passed, 6 skipped, no failure; a queued run after the SKILL.md edit refuses `definition-drifted` naming `.skilled/skills/sk-code/sk-code-review/SKILL.md`, and a deleted Skilled skill with a same-bytes proposal beside it, a swap to a link and an approval with no reference pins refuse too | Met | - |
| AC-003 | REQ-003 | Given a reference to ../x or a path outside .skilled/skills, When parsed, Then it is refused | `npx vitest run --no-coverage tests/skills.vitest.ts -t 'outside'` prints 0 failed. Observed 2026-12-13: 2 passed, 17 skipped, no failure; eleven bad paths, `../x`, `a/b/c` and `/etc/passwd` among them, refuse `skills-ref-outside` | Met | - |
| AC-004 | REQ-004 | Given a reference, When the prompt is built, Then it names the repository path and asks the child to read it | `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'reference'` prints 0 failed. Observed 2026-12-13: 2 passed, 35 skipped, no failure | Met | - |
| AC-005 | REQ-005 | Given the review recipes, When the recipe gate runs, Then they pass with sk-code-review pinned by reference | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed. Observed 2026-12-13 in the ten-file run: 510 passed (510), no failure, the recipe gate and the new review-recipe pin case included | Met | - |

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

Every criterion is Met with the evidence observed on 2026-12-13 in worktree 721-r020-008. The whole runtime suite is the coordinator's gate at merge time.
<!-- /ANCHOR:closure -->
