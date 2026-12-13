---
title: "Acceptance Criteria: Phase 6: skill-proposal-hygiene"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "skill proposal hygiene acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/006-skill-proposal-hygiene"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with the evidence observed"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-006"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: skill-proposal-hygiene

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-skill-proposal-hygiene
**Level:** 1
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a draft that still holds the placeholder, When the operator confirms it, Then confirm is refused by name and nothing installs | `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'placeholder'` prints 0 failed. Observed: 3 passed, 22 skipped, 0 failed. The refusal also holds for a draft with leading blank lines, CRLF line ends or no frontmatter opener, and a byte order mark refuses `proposal-hidden-character` first. `checkProposalDraft` and `installProposalDraft` both return `proposal-placeholder` with detail `report`, and neither `.skilled/bot-skills` nor `.skilled/skills/report` exists afterwards. The refusal case failed on the old code. In answer.vitest the answer refuses, `bots answer` prints `bots: proposal-placeholder: report` and exits 4, the item stays open and a reject still closes it | Met | - |
| AC-002 | REQ-002 | Given a finished run, When a proposal is drafted, Then the draft names the run id and bots show <botId> and holds no absolute path | `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'run reference'` prints 0 failed. Observed: 2 passed, 23 skipped, 0 failed. Drafts with and without steps say `The operator can find run <runId> in \`bots show <botId>\`.`, never `bots runs show`, hold no run folder and match no absolute path, and a confirm refuses `proposal-run-folder` for an older draft that still names the folder. Both tests failed on the old code | Met | - |
| AC-003 | REQ-003 | Given the two location options, When the phase decides, Then ADR-001 records the choice, the reason and the rejected option | `rg -n '^### ADR-001' $P/decision-record.md` prints one line. Observed: `rg -n '^### ADR-001'` printed one line, line 34. ADR-001 is Accepted, chooses `.skilled/bot-skills/`, gives the reason and names the rejected option, the skills tree with generated `graph-metadata.json` | Met | - |
| AC-004 | REQ-004 | Given a rewritten draft, When the operator confirms it, Then it installs at ADR-001's location and passes its check | `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'install'` prints 0 failed. Observed: 7 passed, 18 skipped, 0 failed. A rewritten draft installs at `.skilled/bot-skills/report/SKILL.md`, nothing lands under `.skilled/skills/report`, and `loadSkills` reads the body back with `folder` set to the bots-owned folder. A name a Skilled skill holds refuses `skill-exists`. A pending proposal recorded against the skills tree installs in the bots-owned folder, and a re-sent confirm of a skill installed in the skills tree before installs moved prints `unchanged` | Met | - |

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

Every criterion is Met with evidence observed in the build worktree on 2026-12-13. The whole runtime suite runs once on the integration branch at merge time, per the coordinator's brief.
<!-- /ANCHOR:closure -->
