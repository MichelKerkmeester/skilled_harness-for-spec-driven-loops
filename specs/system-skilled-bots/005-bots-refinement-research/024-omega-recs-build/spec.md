---
title: "Feature Specification: Omega recommendations build for system-skilled-bots"
description: "The Omega research left fifteen small recommendations for bots after two went into the credential gateway plan. Twelve phases build them, each gated on the merge of the Draft child it builds on, through a deep-loop graph that builds, reviews and merges each phase."
trigger_phrases:
  - "omega recs build phase parent spec"
  - "bots omega recommendations build"
  - "omega recommendations loop"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build"
    last_updated_at: "2026-12-13T09:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned twelve phases and the build loop from the verified Omega research"
    next_safe_action: "Run the loop: build-001 to build-005 are ready first"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Omega recommendations build for system-skilled-bots

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-skilled-bots/005-bots-refinement-research |
| **Predecessor** | 023-omega-research |
| **Successor** | None |
| **Handoff Criteria** | Every child is merged into this checkout, the whole bots vitest suite, the bots-tui cargo test and clippy pass here, and `validate.sh --strict --recursive` prints `RESULT: PASSED` on every line |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The Omega research (`../023-omega-research/research/research.md`, sections 1 to 5) ranks seventeen small ideas bots should take from the Omega agent framework. Several fix wrong behaviour today. A failed pull request step hides that the branch was pushed (`runtime/lib/run-record.ts:277`). A provider's retry wait has no upper bound (`runtime/lib/channel-queue.ts:1525-1528`). A repeated memory proposal leaves no count on the open item (`runtime/lib/runner.ts:588`). The rest add operator visibility, authoring tests and gated stages. Most of them land beside Draft children of 020 and 022 that other loops are building now, so a careless order would build the same seam twice.

### Purpose
Every surviving Omega recommendation is built, reviewed and merged in an order that never builds a seam before the child that owns it has landed.

> **Phase-parent note:** This spec.md is the only authored document at the parent level besides the decision record, the goal and the loop table. All detailed planning, task breakdowns, checklists and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Ranks 3 to 17 of the research's ranked table, in the twelve children below.
- Code that builds and tests on the laptop with fakes only: no paid API, no real credential, no real message and no real host.
- Each builder works in its own numbered worktree off this branch and runs targeted tests plus the typecheck. The full suite is the coordinator's merge gate.

### Out of Scope
- Ranks 1 and 2. The coordinator amended them into `022-cloud-hosting-build/010-credential-gateway`: a cost-capped run is never retried, the spend ledger is keyed by request id, and an unpriced model is refused under a cap (D003).
- The generated BOT.md JSON Schema (v1 rank 10). The research dropped it because no consumer earns it.
- Omega's 60 s late-fire default. It is stricter than the bots 120 s grace (`runtime/lib/slot-accounting.ts:43-45`), and 020/011 keeps its `run` default (D004).
- Everything in the research's section 3 (already done or already planned) and its eliminated alternatives.

### Files to Change

Paths are under `.skilled/skills/system-skilled-bots/` unless they say otherwise. Lines are as of this checkout's HEAD. Each child's plan.md holds the exact edits.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `runtime/lib/run-record.ts:277-282`, `runtime/lib/run-history.ts:160-181`, `runtime/tests/pull-request.vitest.ts:571` | Modify | 001 | `pullRequestLine` says the branch was pushed when the pull request step fails, and `bots runs show` carries the push fact |
| `runtime/lib/channel-queue.ts:50`, `:1524-1528`, `:1813`, a new `runtime/tests/channel-queue-retry-ceiling.vitest.ts` | Modify | 002 | A ceiling on the asked retry wait, or a named `retry-after-too-long` failure past it |
| `runtime/lib/runner.ts:585-588`, `runtime/lib/needs-you.ts`, `.skilled/bin/bots.cjs:3775-3787` | Modify | 003 | A sighting count, last run id and run source on the open proposal, shown in `bots inbox --json` |
| A new `runtime/tests/recipe-smoke.vitest.ts`, a new `runtime/lib/acceptance.ts`, `runtime/lib/runner.ts:209`, `.skilled/bin/bots.cjs:4909-4931`, `scripts/bot-check.cjs` | Create and Modify | 004 | A recipe smoke run through the codex stub with the network off, and an on-request acceptance stub |
| A new `runtime/lib/seatbelt.ts`, `runtime/lib/dispatch.ts:1040-1050`, `runtime/lib/posture.ts` | Spike, then Modify on a ship verdict | 005 | A macOS seatbelt wrapper for gate-only kinds, built bots-side with no deep-loop edit |
| A new `runtime/lib/tool-result-scan.ts`, `runtime/lib/runner.ts:2306`, `:2372-2375`, `runtime/lib/run-record.ts` | Create and Modify | 006 | A post-run scan of web and fetch tool results, reusing `scanInboundText`, feeds the grant-skip flag |
| `runtime/lib/needs-you.ts:503-512`, `runtime/lib/answer.ts:436-437`, `runtime/lib/status-index.ts:84`, `runtime/lib/status.ts`, `runtime/bots-tui/` | Modify | 007 | A derived `withdrawn` state and a success line keyed on the approval |
| `runtime/lib/dispatch.ts:608`, `runtime/lib/runner.ts:2208-2230`, `runtime/lib/definition.ts` | Modify | 008 | An absolute end time in the prompt and an opt-in `output-capped` ceiling on the control timer |
| A new `runtime/lib/readiness.ts`, `runtime/lib/delivery.ts:82`, `runtime/lib/setup-steps.ts`, `.skilled/bin/bots.cjs:3977` | Create and Modify | 009 | A per-bot readiness report with typed gaps, `bots status --ready` |
| A new `runtime/lib/spend-window.ts`, `runtime/lib/definition.ts:62-66`, `runtime/lib/status.ts:74-86`, `.skilled/bin/bots.cjs:4968-5012` | Create and Modify | 010 | A per-bot spend window over metered spend and the 022/010 ledger that pauses a bot |
| `README.md`, `USER-GUIDE.md`, `INSTALL-GUIDE.md`, a new `runtime/tests/doc-truth-markers.vitest.ts` | Modify | 011 | Doc-truth markers and grader labels from the deep-loop work |
| A new `runtime/lib/fixture-candidate.ts`, `runtime/lib/needs-you.ts:60`, `runtime/lib/answer.ts:265`, `.skilled/bin/bots.cjs` | Create and Modify | 012 | Reviewed regression-fixture candidates from failed runs, `bots fixture` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-pr-pushed-status-line/ | Rank 3: say "branch pushed" when the pull request step fails after the push | Complete |
| 2 | 002-retry-after-ceiling/ | Rank 5: a ceiling on the retry wait a provider asks for | Complete |
| 3 | 003-memory-proposal-sightings/ | Rank 10: a sighting count and trigger kind on an open memory proposal | Complete |
| 4 | 004-recipe-smoke-and-acceptance/ | Ranks 12 and 13: a recipe smoke run through the codex stub and an optional acceptance stub | Complete |
| 5 | 005-seatbelt-nesting-spike/ | Rank 16: a macOS-only seatbelt write-confinement spike for gate-only kinds | Complete |
| 6 | 006-tool-result-scan/ | Rank 4: a post-run scan of tool results feeds the grant-skip flag | Complete |
| 7 | 007-withdrawn-and-success-line/ | Ranks 6 and 7: a derived `withdrawn` needs-you state and a success line since the approved definition | Complete |
| 8 | 008-run-end-time-and-output-ceiling/ | Ranks 8 and 9: a prompt line with the run's absolute end time and an opt-in stream-byte ceiling | Complete |
| 9 | 009-bot-readiness-report/ | Rank 11: a per-bot readiness report with typed gaps | Complete |
| 10 | 010-cross-run-spend-window/ | Rank 14: a per-bot spend window that pauses a schedule | Complete |
| 11 | 011-eval-labels-and-doc-markers/ | Rank 15: reuse the deep-loop grader labels and doc-truth markers | Complete |
| 12 | 012-regression-fixture-candidates/ | Rank 17: reviewed regression-fixture candidates | Complete |

### Build Plan

| Child | Ranks (research section) | Waits for | Builder |
|-------|--------------------------|-----------|---------|
| 001-pr-pushed-status-line | 3 (2.3) | Nothing: starts at once | DeepSeek Flash max swarm (D002) |
| 002-retry-after-ceiling | 5 (2.5) | Nothing: starts at once. `channel-queue.ts` is busy with the email and Matrix merges, so the edit stays inside the retry-after branch at `channel-queue.ts:1525-1528` plus one constant and one failure reason | DeepSeek Flash max swarm (D002) |
| 003-memory-proposal-sightings | 10 (2.10) | Nothing: starts at once | DeepSeek Flash max swarm (D002) |
| 004-recipe-smoke-and-acceptance | 12 and 13 (2.12, 2.13) | Nothing: starts at once | DeepSeek Flash max swarm (D002) |
| 005-seatbelt-nesting-spike | 16 (2.16) | Nothing: starts at once | DeepSeek Flash max swarm (D002) |
| 006-tool-result-scan | 4 (2.4) | The merge of `020-bots-logic-build/012-grants-and-secrets` (gate-020-012) | DeepSeek Flash max swarm (D002) |
| 007-withdrawn-and-success-line | 6 and 7 (2.6, 2.7) | The merge of `020-bots-logic-build/014-screen-grants-and-runs`, which owns the run-detail view and the collapsed expired group (gate-020-014) | DeepSeek Flash max swarm (D002) |
| 008-run-end-time-and-output-ceiling | 8 and 9 (2.8, 2.9) | The merge of `020-bots-logic-build/011-schedule-and-queue-guards`, which adds the stuck judge and stop reasons in `runner.ts` (gate-020-011) | DeepSeek Flash max swarm (D002) |
| 009-bot-readiness-report | 11 (2.11) | The merge of `022-cloud-hosting-build/004-linux-host-move`, which adds the host checks (gate-022-004) | DeepSeek Flash max swarm (D002) |
| 010-cross-run-spend-window | 14 (2.14) | The merge of `022-cloud-hosting-build/010-credential-gateway`, with the coordinator's amendment for ranks 1 and 2 (gate-022-010) | DeepSeek Flash max swarm (D002) |
| 011-eval-labels-and-doc-markers | 15 (2.15) | The deep-loop `010-omega-recs-build/011-benchmark-and-experiment-labels` and `012-doc-truth-and-run-scheduling` work reaching this branch (gate-deep-loop-010) | DeepSeek Flash max swarm (D002) |
| 012-regression-fixture-candidates | 17 (2.17) | merge-004 and the deep-loop 010/003 and 010/011 work reaching this branch (gate-deep-loop-010) | DeepSeek Flash max swarm (D002) |

### Phase Transition Rules

- Each phase MUST pass `validate.sh --strict` in its own worktree before its review starts
- A phase starts only after every item in its `after` column in `loop.md` is verified
- Each phase leaves the bots runtime vitest suite and the typecheck green, plus the bots-tui cargo test where it touches the screen crate
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

Only one edge runs inside this packet. The other waits are cross-loop gates in `loop.md`, listed after this table.

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 004-recipe-smoke-and-acceptance | 012-regression-fixture-candidates | The stub harness runs every shipped recipe and the acceptance stub format exists | 004's acceptance rows are Met and merge-004 is verified |

| Gate | Unblocks | Verification |
|------|----------|--------------|
| gate-020-011 | 008 | The 020 loop state records `merge-011` verified |
| gate-020-012 | 006 | The 020 loop state records `merge-012` verified |
| gate-020-014 | 007 | The 020 loop state records `merge-014` verified |
| gate-022-004 | 009 | The 022 loop state records `merge-004` verified |
| gate-022-010 | 010 | The 022 loop state records `merge-010` verified |
| gate-deep-loop-010 | 011, 012 | `trial-stats.cjs` (deep-loop 010/003), `compare-variants.cjs` and the experiment `TEMPLATE.md` (010/011), `run-index.cjs` and the `verified-by` drift rule (010/012), and the `--evidence-class` recorder flag exist in this checkout |
<!-- /ANCHOR:phase-map -->

---

## WHAT WENT ELSEWHERE

| Research item | Where it went | Why |
|---------------|---------------|-----|
| Rank 1: a spend-capped run is final, and the ledger is keyed by request id | Amended into `022-cloud-hosting-build/010-credential-gateway` by the coordinator | 022/010 was not built yet and owns `cost-capped` (D003) |
| Rank 2: refuse an unpriced model when a cap is set | Amended into the same 022/010 child | Same reason (D003) |
| The BOT.md JSON Schema (v1 rank 10) | Dropped | No consumer earns it, and the checker already gives the full refusal list |
| Omega's 60 s late-fire default | Left out | Stricter than the 120 s grace. 020/011 keeps its `run` default (D004) |

---

## FOLLOW-UPS

The loop finished with every item verified. One follow-up comes from 006: `cli-opencode`'s saved log carries tool output, but only `claude-stream-json` is scanned, so an OpenCode scan would be a new child.

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

The research's section 5 owns these. Each child that depends on one carries it.

- Answered by 005: claude, opencode and pi start under seatbelt, do not nest and stay confined. The table is in its `decision-record.md`. Devin was not probed, because its integration was removed.
- Answered by 006: its saved log does. The scan covers `claude-stream-json` only, so `contentScan` stays `unavailable` for the other kinds.
- Answered by 002: one hour, in the constant `RETRY_AFTER_CEILING_MS`.
- Answered by 004: yes. Its probe measured the deny on this Mac and the recipe smoke runs under it.
- Answered by 007: on every pinned approval digest.
<!-- /ANCHOR:questions -->

---

<!-- ANCHOR:requirements -->
## 5. REQUIREMENTS

- The phase parent tracks twelve child phases that plan ranks 3 to 17 of the Omega research, and the loop in `loop.md` builds, reviews and merges each one after the merge it waits for.
- No child builds a seam that a Draft child of 020 or 022 owns before that child has merged.
- No child uses a paid API, a real credential, a real message or a real host.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 6. SUCCESS CRITERIA

- **SC-001**: `loop.cjs status --packet specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build` printed `"stop":"done"` in worktree 679, or every item's last row in `loop-state.jsonl` reads `verified` once that worktree is gone.
- **SC-002**: Every child's review file ends with `COUNTS p0=0 p1=0`, and each verified merge row records its ancestor check with exit 0.
- **SC-003**: The whole bots vitest suite reports 0 failed, and `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings` in `runtime/bots-tui` exit 0.
- **SC-004**: `validate.sh --strict --recursive` on this packet prints `RESULT: PASSED` on every line.
<!-- /ANCHOR:success-criteria -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md, acceptance-criteria.md and goal.md
- **Decisions**: See `decision-record.md`
- **Goal and loop**: See `goal.md` and `loop.md`
- **Source research**: See `../023-omega-research/research/research.md`
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
