---
title: "Acceptance Criteria: Deep-loop setup always asks for a max iteration limit"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "always ask max iterations acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/008-always-ask-max-iterations"
    last_updated_at: "2026-12-19T01:52:25Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-always-ask-max-iterations"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Deep-loop setup always asks for a max iteration limit

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `008-always-ask-max-iterations`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the research and review Default Resolution Tables, When the `maxIterations` row is read, Then its Default cell reads `none`, its Tier-2 cell reads `Y` and the Tier 3 rule names `maxIterations` | `rg -n '^\| .maxIterations' .skilled/commands/deep/assets/deep-research-presentation.txt .skilled/commands/deep/assets/deep-review-presentation.txt` Evidence: .skilled/commands/deep/assets/deep-research-presentation.txt:127, .skilled/commands/deep/assets/deep-review-presentation.txt:147 | Met | - | 35d7ef7f7e8 |
| AC-002 | REQ-002 | Given no flag, marker, matrix value, `--extend` or explicit resume, When setup runs, Then Q3 is asked with no default option and no parse branch falls back to 10 or 7 | `rg -n 'Defaults: maxIterations=\|if not set via flag\|or default 10\|or default 7' .skilled/commands/deep/assets/*.txt` prints nothing Evidence: .skilled/commands/deep/assets/deep-research-presentation.txt:246, .skilled/commands/deep/assets/deep-review-presentation.txt:296 | Met | - | 35d7ef7f7e8 |
| AC-003 | REQ-003 | Given a new `/deep:loop` with no `--max-iterations`, When setup runs, Then the prompt asks the round cap, the draft step writes `Round cap: at most <N> rounds`, and `:auto` without a question tool shows the fail-fast display | `rg -n 'round_cap\|Round cap' .skilled/commands/deep/loop.md .skilled/commands/deep/assets/deep-loop-presentation.txt .skilled/commands/deep/assets/deep-loop.yaml` Evidence: .skilled/commands/deep/assets/deep-loop-presentation.txt:17, .skilled/commands/deep/assets/deep-loop.yaml:47 | Met | - | 35d7ef7f7e8 |
| AC-004 | REQ-004 | Given `--depth-mode=expansive`, When Q3 is asked or `--max-iterations=seed` is passed, Then the seed option binds `max_iterations_source = default`, and `seed` without expansive depth is a usage error | `rg -n 'max-iterations=seed' .skilled/commands/deep/assets/deep-research-presentation.txt .skilled/commands/deep/assets/deep-review-presentation.txt` Evidence: .skilled/commands/deep/assets/deep-research-presentation.txt:172, .skilled/commands/deep/assets/deep-review-presentation.txt:195 | Met | - | 35d7ef7f7e8 |
| AC-005 | REQ-005 | Given an advisor offer, When option A is composed, Then it always carries `--max-iterations=<N>` or `--max-iterations=seed` | `rg -n 'Nothing beyond the topic' .skilled/commands/deep/assets/deep-research-presentation.txt .skilled/commands/deep/assets/deep-review-presentation.txt` Evidence: .skilled/commands/deep/assets/deep-research-presentation.txt:51, .skilled/commands/deep/assets/deep-review-presentation.txt:51 | Met | - | 35d7ef7f7e8 |
| AC-006 | REQ-006 | Given the deep-research and deep-review skill docs, When searched, Then no sentence says the cap is left at its default, and the compiled contracts match a fresh compile with the deep-loop contract tests passing | `rg -n 'left at its default\|A defaulted .--max-iterations' .skilled/skills/system-deep-loop --glob '!**/changelog/**'` prints nothing (changelog entries record shipped history and keep their wording); runtime vitest for the compile and stop-decision contracts Evidence: .skilled/skills/system-deep-loop/deep-research/SKILL.md:91, .skilled/skills/system-deep-loop/deep-review/SKILL.md:219 | Met | - | 35d7ef7f7e8 |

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

Every criterion is met, with evidence observed at the commit in its row.
<!-- /ANCHOR:closure -->
