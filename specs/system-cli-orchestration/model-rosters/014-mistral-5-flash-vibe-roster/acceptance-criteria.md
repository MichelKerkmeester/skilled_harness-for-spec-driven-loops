---
title: "Acceptance Criteria: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "mistral 5 flash vibe roster acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/model-rosters/014-mistral-5-flash-vibe-roster"
    last_updated_at: "2026-12-18T06:29:05Z"
    last_updated_by: "claude-opus-session"
    recent_action: "Marked every criterion Met with observed evidence"
    next_safe_action: "Commit and finish the worktree to main through sk-git"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-014-mistral-5-flash-vibe-roster"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** 014-mistral-5-flash-vibe-roster
**Level:** 2
**Status:** Complete
**Date:** 2026-12-18
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the dispatch hook, When a Vibe command names `--model mistral-5-flash`, `mistral-5-0-flash` or `mistral-5-flash --thinking high`, Then the first passes and the other two are refused | `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` printed `pass 59` and `fail 0`. Cases at `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs:872`, `:882` and `:891` | Met | - | 8b1c14dfd6b |
| AC-002 | REQ-002 | Given a cli-mistral-vibe lineage, When it names `mistral-5-flash` or `mistral-5-0-flash`, Then the first parses and the second throws `not in the enforced allowlist: deepseek-flash, mistral-5-flash` | `npx vitest run tests/unit/executor-config.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/combo-matrix.vitest.ts` printed `3 passed` files and `367 passed` tests. Cases at `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-config.vitest.ts:98` and `:1099` | Met | - | 8b1c14dfd6b |
| AC-003 | REQ-003 | Given vibe 3.2.4 and a fresh `VIBE_HOME` holding the repository config, When `vibe -p` runs with `--model mistral-5-flash`, Then `export.json` records a finished run on the alias at `thinking` `max` | `scratch/evidence/export-mistral-5-flash-smoke.json` records `exit_code` 0, `outcome` `finished`, `active_model` `mistral-5-flash` and the row at `thinking` `max`. The row is `.vibe/config.toml:25` | Met | - | 8b1c14dfd6b |
| AC-004 | REQ-004 | Given the providers reference, When the parity test reads its TOML model-rows block, Then the aliases equal `VIBE_ROSTER_ALIASES` | The test `the Vibe roster aliases are the alias rows in the providers reference` passed inside the AC-001 run. The test is `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs:900` and the block `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/providers-and-models.md:90` | Met | - | 8b1c14dfd6b |
| AC-005 | REQ-005 | Given cli-mistral-vibe outside `changelog/`, When searched for the single-alias wording, Then nothing matches | `rg -n "Exactly one alias\|single-alias" .skilled/skills/system-cli-orchestration/cli-mistral-vibe --glob '!changelog/**'` printed nothing. The two-alias wording is at `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md:3` | Met | - | 8b1c14dfd6b |
| AC-006 | REQ-006 | Given the two new changelogs and the derived metadata, When the validators run, Then the changelogs report 0 issues and every freshness check matches `main` | `validate_document.py` printed `Total issues: 0` twice. Root metadata, leaf manifest and derived freshness printed `checked=14` with 0 failed or stale. `ci-hub-vocabulary-source.cjs` fails with output identical to `main`. Entries at `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/changelog/v1.0.3.0.md:1` and `.skilled/skills/system-deep-loop/changelog/v2.3.5.0.md:1` | Met | - | 8b1c14dfd6b |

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

Every criterion is Met with evidence observed in this session or recorded in the packet scratch folder.
<!-- /ANCHOR:closure -->
