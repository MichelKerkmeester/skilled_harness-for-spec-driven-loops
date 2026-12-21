---
title: "Acceptance Criteria: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "docs alignment remediation acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/030-docs-alignment-remediation"
    last_updated_at: "2026-12-20T21:58:32Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-030-docs-alignment-remediation"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** system-skilled-bots/005-bots-refinement-research/030-docs-alignment-remediation
**Level:** 2
**Status:** Complete
**Date:** 2026-12-21
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the three P0 playbook findings of the first run, When the fixes land, Then the stubs answer contract 2 and the `transcript_pad` step names `transcript_lines` | `grep -n "fn transcript_lines" bot_page.rs` prints 524 and the playbook step names it | Met | - | 470aa74bbca |
| AC-002 | REQ-002 | Given the first run's 52 literal findings, When `apply-fixes.cjs --run-dir RUN1` runs, Then it prints `applied=52 skipped=0` | `STATUS=OK apply-fixes: applied=52 skipped=0` | Met | - | 470aa74bbca |
| AC-003 | REQ-003 | Given the 64 first-run judgment briefs, When each ends, Then its `export.json` reads `exit_code` 0 and `outcome` `finished` and the diff touches no code file | 64 of 64 exports `0/finished`, `git diff --name-only` lists no code file | Met | - | 470aa74bbca |
| AC-004 | REQ-004 | Given a scratch tree whose folders lack the owner write bit, When `prune-runs.cjs` prunes it, Then the tree is removed, and the test fails with the fix removed | `node --test tests/prune-runs.test.cjs` prints `pass 8 fail 0`, and `fail 1` with `makeWritable(target)` commented out | Met | - | 470aa74bbca |
| AC-005 | REQ-005 | Given the HEAD baseline of `4 failed / 3554 passed`, When the bots runtime suite runs on the final state, Then no test that passed at HEAD fails | HEAD baseline `4 failed / 3554 passed`, final state `1 failed / 3557 passed`, the one failure `channel-list-alignment` also failing at HEAD | Met | - | 470aa74bbca |
| AC-006 | REQ-006 | Given the first run's 154 open findings, When the alignment reruns over the edited docs with Vibe lanes and the Vibe critic, Then the open count is lower | `aggregate-findings.cjs --run-dir RUN2` prints `findings=110 P0=6 P1=47 P2=57 open=110` | Met | - | 470aa74bbca |
| AC-007 | REQ-007 | Given the rerun's 110 findings, When rounds two and three run, Then every literal finding is applied and every judgment finding is reported fixed by a `0/finished` brief | Round two `applied=22 skipped=0` and 28 of 28 briefs `0/finished` with 38 of 38 ids fixed. Round three `applied=19 skipped=0` and 26 of 26 briefs `0/finished` with 31 of 31 ids fixed | Met | - | 470aa74bbca |
| AC-008 | REQ-007 | Given a shell that exports `MISTRAL_API_KEY`, When a cli-vibe lane spawns with no key in its config and `keychainKey` false, Then the child sees no key | `node --test tests/run-lanes.test.cjs` passes the drop test, which fails with `actual: 'inherited-key'` without the fix. The second rerun's four lanes end `ok` with the key still set | Met | - | 470aa74bbca |
| AC-009 | REQ-005 | Given the root README channel guard that failed at HEAD, When the pointer sentence and the guard locator land, Then the full bots runtime suite has no failure | `npx vitest run` prints `Test Files 147 passed`, `Tests 3558 passed / 9 skipped` | Met | - | 470aa74bbca |
| AC-010 | REQ-006 | Given the first rerun's 110 findings and rounds two to four, When a second rerun runs with the same Vibe lanes and critic, Then it reports no P0 | `aggregate-findings.cjs --run-dir RUN3` prints `findings=105 P0=0 P1=34 P2=71 open=105` | Met | - | 470aa74bbca |
| AC-011 | REQ-007 | Given the second rerun's 105 findings, When round four runs, Then every literal finding is applied and every judgment finding is reported fixed by a `0/finished` brief, with no file changed outside them | `applied=43 skipped=0`, 38 of 38 briefs `0/finished`, 62 of 62 ids fixed, the changed-file check lists nothing outside the brief and literal files | Met | - | 97266b86df1 |
| AC-012 | REQ-007 | Given the third rerun's 87 findings, When round five runs, Then every finding is fixed and the bots runtime suite has no failure | `applied=43 skipped=0`, L4-3 fixed by hand, 29 of 29 briefs `0/finished` with 43 of 43 ids fixed, `npx vitest run` prints `3558 passed / 9 skipped` | Met | - | 04eda9ee99b |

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

Every criterion is met with observed evidence.
<!-- /ANCHOR:closure -->
