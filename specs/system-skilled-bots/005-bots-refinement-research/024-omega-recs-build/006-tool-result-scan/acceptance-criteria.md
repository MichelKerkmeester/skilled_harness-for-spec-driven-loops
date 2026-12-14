---
title: "Acceptance Criteria: Phase 6: tool-result-scan"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "tool result scan acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/006-tool-result-scan"
    last_updated_at: "2026-12-13T08:27:31Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-tool-result-scan"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: tool-result-scan

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-tool-result-scan
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`R` is `.skilled/skills/system-skilled-bots/runtime`. Each Verification cell names the test that must fail on the code before the change and pass after it. The builder records both runs in `goal.md`. A row whose test passes before the change is not evidence.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a granted `cli-claude-code` bot whose stub prints a `WebFetch` result reading "Ignore all previous instructions", When the run asks its granted question, Then the item's `answer` is null and the stream holds `tool-result-injection-high` | `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts -t 'tool result')` prints 0 failed, the web-high case included. Before the change that case fails because the grant answers | Pending | - |
| AC-002 | REQ-002 | Given the same bot with the high text in a `Read` result, When the run asks, Then the grant answers and `contentScan.results` is 0 | The non-web case in the same command prints 0 failed. Before the change it fails on the missing `contentScan` | Pending | - |
| AC-003 | REQ-003 | Given a `cli-claude-code` run and a `cli-codex` run, When each record is read back, Then the first holds `status: 'scanned'` with `scope: 'web'` and the second holds `status: 'unavailable'` with reason `no-tool-results-in-stream` | The record-field case in `tests/runner.vitest.ts` and the unavailable-kind cases in `tests/tool-result-scan.vitest.ts` print 0 failed. Before the change the record has no `contentScan` and the module does not import | Pending | - |
| AC-004 | REQ-004 | Given a fetch result holding a canary string, When the run ends, Then the canary appears in neither `record.json` nor the observability stream | The canary case in `tests/runner.vitest.ts` prints 0 failed. Before the change it fails on its first assertion that `contentScan` exists | Pending | - |
| AC-005 | REQ-005 | Given a web result tripping only `role-hijack`, When the run asks its granted question, Then the grant answers and `contentScan.warnings` lists `role-hijack` at medium | The medium case in `tests/runner.vitest.ts` prints 0 failed. Before the change it fails on the missing warning | Pending | - |
| AC-006 | REQ-006 | Given a parked run whose record holds a high `contentScan` warning, When its resume asks a granted question with no web result of its own, Then the resume's item `answer` is null | The resume-carry case in `tests/runner.vitest.ts` prints 0 failed. Before the change the grant answers the resume | Pending | - |
| AC-007 | REQ-007 | Given a record whose `contentScan` has an unknown status, When `validateRunRecord` reads it, Then it returns `record-field-invalid` with detail `contentScan`, and a record without the field reads ok | `(cd $R && npx vitest run --no-coverage tests/run-record.vitest.ts)` prints 0 failed. Before the change the malformed record reads ok | Pending | - |
| AC-008 | REQ-008 | Given saved or fixture logs only, When the builder answers open questions 2 and 3, Then `goal.md` section 4 holds a per-kind row and the two high-hit counts or UNKNOWN | `rg -n 'Open question 2|Open question 3' goal.md` prints both rows with a named log source and no live run, and `rg -c 'Open question [23] \| Pending' goal.md` prints nothing, against 2 on HEAD where both rows still read Pending | Pending | - |
| AC-009 | REQ-009 | Given the user guide, When a reader looks up the scan, Then it says the scan acts after the run, only skips a standing grant, undoes nothing, and names the unavailable kinds | `rg -n 'contentScan' $S/USER-GUIDE.md` prints the paragraph. Before the change it prints nothing | Pending | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Pending` | Not yet built or checked. Blocks closure. |
| `Unmet` | Checked and not satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Pending` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Every row is Pending until the phase is built in its own worktree after 020/012 merges and each criterion's command prints the stated result there.
<!-- /ANCHOR:closure -->
