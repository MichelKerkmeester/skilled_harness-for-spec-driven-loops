---
title: "Acceptance Criteria: Citation and Evidence Integrity"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "citation and evidence integrity acceptance criteria"
  - "evidence sidecar acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/005-citation-and-evidence-integrity"
    last_updated_at: "2026-12-14T06:55:00Z"
    last_updated_by: "code"
    recent_action: "Marked every criterion Met with ticked-task evidence"
    next_safe_action: "None; the packet is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-005-citation-and-evidence-integrity"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Citation and Evidence Integrity

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/005-citation-and-evidence-integrity
**Level:** 2
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Every `npx vitest` and `npm` command runs from `.skilled/skills/system-deep-loop/runtime`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given an artifact dir with no `evidence/` folder and delta rows without the new fields, When verify, the fan-out merge and the research reducer run, Then they return the same results as before this phase, and the whole runtime suite shows no failure beyond the T001 baseline. | `npm test` in the runtime folder printed 4628 passed, 19 skipped and 1 failed against T001's 4182 passed and 3 failed; the single failure is phase 007's load-sensitive timing case in `run-cost-budget.vitest.ts`, disclosed on T027, and no failure traces to this phase. Test sites: `spec.md:86` (the T001 baseline) and `tasks.md:96` (T027). T001, T027, CHK-021. | Met | - |
| AC-002 | REQ-002 | Given a finding row whose citation quotes text that sits on line 40 while its ref names line 3, an import line, When the capture step runs, Then that citation reads `quote_not_found`, a matching citation reads `bound` with an `excerptSha256`, and after the cited file is edited the verify of the following iteration returns a `citation_drift` warning with `ok: true` and the dashboard lists both citations. Given a URL citation with a snapshot holding a planted key, Then the sidecar holds the hash and no snapshot text. | `npx vitest run --no-coverage` on `record-iteration-evidence`, `verify-iteration` and `deep-research-reduce-state` printed `Test Files 3 passed (3)` and `Tests 198 passed (198)`. Test sites: `tests/unit/record-iteration-evidence.vitest.ts:95`, `tests/unit/record-iteration-evidence.vitest.ts:352` and `tests/unit/verify-iteration.vitest.ts:1006`. T005 to T008, CHK-030. | Met | - |
| AC-003 | REQ-003 | Given the code changes, When a reader opens the prompt pack, `state-jsonl.md`, the deep-research `SKILL.md` rule 7, the scripts README or either workflow asset, Then each names the sidecar or the fields it relies on, and the `.opencode` command link still resolves to the source. | `rg -n 'record-iteration-evidence'` printed one line in each workflow asset, and `sync-runtime-mirrors.cjs --check` printed `PASS: 279 mirrors across 10 trees are in sync`. Test sites: `deep-research/SKILL.md:207` and `state-jsonl.md:424`. T019 to T025, CHK-041. | Met | - |
| AC-004 | REQ-004 | Given an accepted iteration 1 with a sidecar seal, When its narrative is edited and the verify of iteration 2 runs, Then verify warns `evidence_seal_mismatch` and still returns `ok: true`. Given a single-executor review run of two iterations, When the iteration 1 delta is edited, Then the verify of iteration 2 re-checks the iteration 1 sidecar and warns `evidence_seal_mismatch`. When the fan-out merge reads a lineage whose pass seal no longer derives, Then every finding only that pass reported carries the untrust reason `evidence_seal_mismatch:<n>`. Given unchanged files, Then the capture step derives the same binding twice. Given a narrative holding a planted `ghp_` token and a redactor present, When the capture step runs, Then the file on disk no longer holds the token and `seal.files.narrative` is the sha256 of the masked file. | `npx vitest run --no-coverage` on `record-iteration-evidence`, `verify-iteration` and `fanout-merge-lineage-trust` printed `Test Files 3 passed (3)` and `Tests 112 passed (112)`. Test sites: `tests/unit/record-iteration-evidence.vitest.ts:521`, `tests/unit/verify-iteration.vitest.ts:1032` and `tests/unit/fanout-merge-lineage-trust.vitest.ts:264`. T009 to T011, T030. | Met | - |
| AC-005 | REQ-005 | Given finding rows declaring `execution` with and without a shell call in the pass log, one row writing `trustTier: strong` itself and one old row with no `oracleKind`, When capture and reduce run, Then they read `medium`, `weak`, the runner's tier and `unspecified` with `unrated`, and the registry `evidenceIntegrity.findings` list orders findings strong, medium, weak, unrated. Given a review finding whose sidecar tier is `medium` and a `deep_review.claim_adjudication` row for its findingId with `verifierRelation: cross-executor` and `checkStatus: confirmed` written after capture, When the review reducer or `mergeReviewRegistries` reads it, Then it reads `strong`, and the sidecar still holds `medium`. | `npx vitest run --no-coverage` on `record-iteration-evidence`, `deep-research-reduce-state`, `deep-review-state-reducer` and `fanout-merge` printed `Test Files 4 passed (4)` and `Tests 328 passed (328)`. Test sites: `tests/unit/record-iteration-evidence.vitest.ts:799`, `tests/unit/deep-research-reduce-state.vitest.ts:2783`, `tests/unit/deep-review-state-reducer.vitest.ts:2427` and `tests/unit/fanout-merge.vitest.ts:1509`. T014 to T016. | Met | - |
| AC-006 | REQ-006 | Given a claude stream-json log and an opencode JSON log that read one of two cited files, When the capture step runs, Then `unreadCitations` names the other file. Given the same pass with a shell `rg` call, Then the miss is `uncertain`. Given a `dsh-json` log, a codex `text` log or a native run, Then `readCoverage.status` is `unsupported` with the log format and no citation is flagged. Given a fan-out lineage iteration, When the capture step runs, Then `readCoverage` is `{status: "deferred", logFormat}`, and When the fan-out merge reads the lineage after the run, Then it computes the unread citations from `logs/fanout-lineage.out` and reports them in the merged output. | `npx vitest run --no-coverage` on `record-iteration-evidence`, `fanout-salvage`, `fanout-pass-evidence` and `fanout-merge-lineage-trust` printed `Test Files 4 passed (4)` and `Tests 82 passed (82)`. Test sites: `tests/unit/record-iteration-evidence.vitest.ts:655` and `tests/unit/fanout-merge-lineage-trust.vitest.ts:136`. T011 to T013, CHK-023. | Met | - |
| AC-007 | REQ-007 | Given a delta iteration row with `evidenceUse: {"benchmarkGold": true}`, When reduce runs, Then the registry lists the iteration under `contaminatedIterations` and the dashboard prints a warning line. Given `evidenceUse: "yes"`, Then verify warns `evidence_use_malformed`. Given no field, Then nothing is listed and nothing warns. | `npx vitest run --no-coverage` on `record-iteration-evidence`, `verify-iteration` and `deep-research-reduce-state` printed `Test Files 3 passed (3)` and `Tests 198 passed (198)`. Test sites: `tests/unit/record-iteration-evidence.vitest.ts:873`, `tests/unit/verify-iteration.vitest.ts:1158` and `tests/unit/deep-research-reduce-state.vitest.ts:2824`. T017, T018. | Met | - |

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

Every criterion is Met with evidence that traces to a ticked task. The one suite failure surfaced at closeout is a load-sensitive timing case in phase 007's `run-cost-budget.vitest.ts`, disclosed on T027 and in AC-001, and no failure traces to this phase.
<!-- /ANCHOR:closure -->
