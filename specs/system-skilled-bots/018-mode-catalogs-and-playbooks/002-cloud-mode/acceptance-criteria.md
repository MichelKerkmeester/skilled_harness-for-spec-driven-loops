---
title: "Acceptance Criteria: Phase 2: cloud-mode"
description: "The cloud mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "cloud mode acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/002-cloud-mode"
    last_updated_at: "2026-12-30T19:27:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-cloud-mode"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: cloud-mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 018-mode-catalogs-and-playbooks/002-cloud-mode
**Level:** 2
**Status:** Complete
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the last commit of this phase, When the check of REQ-001 runs, Then this holds: `find .skilled/skills/system-skilled-bots/skilled-bot-cloud/feature-catalog -mindepth 2 -name '*.md' \| wc -l` prints at least 7, and `find .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook -mindepth 2 -name '*.md' \| wc -l` prints at least 16. A worker that drops a planned page because the code or an existing page speaks against it records the reason in `goal.md` section 4 | 7 feature pages and 16 scenarios stand | Met | - | d309694f8e4 |
| AC-002 | REQ-002 | Given the last commit of this phase, When the check of REQ-002 runs, Then this holds: Each new command block ran on the server with `cloud-fake-ssh.cjs`, `cloud-fake-docker.cjs` and `cloud-fake-claude.cjs` and printed what its page expects | `scratch/runs.md` and `scratch/review.md`: BOT-230 to BOT-237 PASS, run by the writer and again by the reviewer | Met | - | d309694f8e4 |
| AC-003 | REQ-003 | Given the last commit of this phase, When the check of REQ-003 runs, Then this holds: Each claim of a new page agrees with the code, checked by a second fresh run and by the lead | `scratch/review.md` named one P1 and one P2 point. The lead repaired both and three points of its own read | Met | - | d309694f8e4 |
| AC-004 | REQ-004 | Given the last commit of this phase, When the check of REQ-004 runs, Then this holds: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0 | The three checks of the row, run on the final tree | Met | - | d309694f8e4 |
| AC-005 | REQ-005 | Given the last commit of this phase, When the check of REQ-005 runs, Then this holds: `python3 specs/system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules/scratch/count.py` prints 0 lost and 0 double, and every new id lies between BOT-230 and BOT-259 | The count script, run on the final tree | Met | - | d309694f8e4 |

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

Every row is met.
<!-- /ANCHOR:closure -->
