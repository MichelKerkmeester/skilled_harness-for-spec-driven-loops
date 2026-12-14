---
title: "Feature Specification: Bots logic, reliability, security and Skilled integration build"
description: "The skilled integration research ranked 28 fixes to system-skilled-bots, most of them places where something fails without anyone hearing about it. This phased packet builds all 28 in four waves across fourteen phases, run by a bounded /deep:loop graph that builds, reviews and merges each phase."
trigger_phrases:
  - "bots logic build phase parent spec"
  - "bots logic build"
  - "skilled integration research build"
  - "bots reliability security integration fixes"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned the fourteen phases and the build loop graph"
    next_safe_action: "Run the loop: build 001, 002 and 003 in their own worktrees"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Bots logic, reliability, security and Skilled integration build

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-skilled-bots/005-bots-refinement-research |
| **Predecessor** | 016-skilled-integration-research |
| **Successor** | None |
| **Handoff Criteria** | `loop.cjs status` prints `"stop":"done"`: every phase is built, reviewed to 0 P0 and 0 P1, merged, and the final test-all item passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The core of system-skilled-bots is sound, but its edges fail silently. The drain re-runs a run that already spent its whole budget, a standing grant still approves actions for a run whose request tripped a `high` injection rule, a revoked Telegram or Slack token loops forever while status shows `up`, and a misspelt runtime key, a git-hook bot with the hook trigger off and a wrong `spec_folder` all pass the checker and then do nothing. Status cannot see a killed runner or a failing listener, logs and transcripts are never trimmed, the advisor sends everyday bots requests elsewhere, and bots cannot pin most Skilled skills. The research `016-skilled-integration-research/research/research.md` ranks 28 fixes for these, with evidence, effort, risk, dependencies and a four-wave build order.

### Purpose
Every one of the 28 ranked fixes lands, each phase built in its own worktree, reviewed until no P0 or P1 remains, and merged only when its suites pass in this checkout.

> **Phase-parent note:** This spec.md is the authored parent document, beside the operator decision record and the loop files (`goal.md`, `loop.md`). All detailed planning, task breakdowns and checklists live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Wave 1, stop silent harm (ranks 1, 2, 3, 5, 7, 8, 11): phases 001 to 003.
- Wave 2, status tells the truth (ranks 4, 6, 9, 13): phases 004 to 006.
- Wave 3, integration (ranks 10, 12, 14, 15, 16, 21, 25): phases 007 to 010.
- Wave 4, design work, each item after a short ADR (ranks 17, 18, 19, 20, 22, 23, 24, 26, 27, 28): phases 011 to 014.
- A `/deep:loop` graph (`goal.md`, `loop.md`) that builds, reviews and merges each phase in wave order.

### Out of Scope
- The research's eliminated alternatives: needs-you retention, at-least-once redelivery, overlap and DST scheduling fixes, grant expiry tampering, a separate forwarded-value schema check, a new executor-kind contract test, a memory search verb, metrics exporters and scorer weighting changes. None of them is a ranked recommendation.
- Changing any decision an earlier phase recorded: delivery stays at most once, the injection scan stays audit-only, grants stay one bot and one kind for at most 24 hours, manual runs still approve, child sessions stay barred from bot write verbs, and seen markers of unsigned sources are kept.
- The operator actions listed below, which the loop never performs.

### Recommendations Left Out
None. All 28 ranked recommendations are planned; the synthesis marks none of them eliminated or rejected.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `runtime/lib/request-drain.ts`, `runner.ts`, `approval.ts`, `memory.ts` | Modify | 001, 004, 011 | Drain routing, grant and memory guards, runner signal handler, misfire and stuck guards |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-signal.ts`, `listener-backoff.ts` | Modify, Create | 002, 005 | Terminal credential state, shared backoff, listener health |
| `runtime/lib/definition.ts`, `skills.ts`, `scripts/bot-check.cjs`, `scripts/recipe-instantiate.cjs` | Modify | 003, 008, 009 | Definition refusals, skill references, the author loop |
| `runtime/lib/status.ts`, `status-index.ts`, `installer.ts`, the job renderers | Modify | 005 | Four-state listener row, log cap, conversation retention, restart on failure |
| `runtime/lib/skill-proposal.ts`, `answer.ts` | Modify | 006, 012 | Proposal hygiene, grant targets |
| `system-skilled-advisor/runtime/lib/scorer/projection.ts`, `command-metadata.json`, recipes | Modify, Create | 007 | Metadata-generated bots bridges, worktree recipes, a deep review recipe |
| `.skilled/bin/bots.cjs`, `mode-registry.json` | Modify | 010 | CLI machine contract and the read-only status allowlist |
| `runtime/lib/state-root.ts`, `secret-matcher.ts`, `secrets.ts`, `channel-approval.ts` | Modify | 012 | Grant history, encoded secret matching, stranger cooldown |
| `runtime/lib/dispatch.ts`, `.skilled/scripts/git-hooks/post-rewrite` | Modify | 013 | Goal slice, validate postcheck, rewrite leg, commit trailer |
| `runtime/bots-tui/src/` | Modify | 005, 010, 014 | Health line, exit readers, revoke and run-detail views |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-drain-grants-and-review-items/ | Wave 1, ranks 1, 2, 8, 11: no budget retries, no grants over high warnings, memory room and duplicate checks, visible drift approval (S x4) | Pending |
| 2 | 002-listener-credentials/ | Wave 1, rank 3: a rejected Telegram or Slack credential is terminal with one item, shared capped backoff (S-M) | Pending |
| 3 | 003-definition-checks/ | Wave 1, ranks 5, 7: unknown runtime keys, git-hook-disabled, spec-folder-missing (S x2) | Pending |
| 4 | 004-runner-signal-handler/ | Wave 2, rank 4: SIGTERM and SIGHUP handler, runner-killed record, lease release (M, medium risk) | Pending |
| 5 | 005-listener-health-and-retention/ | Wave 2, ranks 6, 13: four-state listener row, restart on failure, agent-log cap, conversation retention (M, S) | Pending |
| 6 | 006-skill-proposal-hygiene/ | Wave 2, rank 9: placeholder refusal, run reference, install location by ADR (S, M) | Pending |
| 7 | 007-advisor-routing-and-recipes/ | Wave 3, ranks 10, 21, 25: metadata-generated bots bridges, worktree recipes, scheduled deep review recipe (S-M, S, S) | Pending |
| 8 | 008-skill-pin-references/ | Wave 3, rank 12: digest-pinned skill references that may name a hub mode (M) | Pending |
| 9 | 009-author-loop/ | Wave 3, rank 14: every refusal per file, checker --bot and --json, recipe post-check (M) | Pending |
| 10 | 010-cli-contracts-and-status-reads/ | Wave 3, ranks 15, 16: usage refusal object, internal-error exit, per-verb help, --json writes, status allowlist (S-M x2) | Pending |
| 11 | 011-schedule-and-queue-guards/ | Wave 4, ranks 17, 23, 24: misfire policy, stale-sidecar race, stuck-loop judge (M, S, M) | Pending |
| 12 | 012-grants-and-secrets/ | Wave 4, ranks 19, 20, 27: grant targets and history, same-user secrets model with encoded matching, stranger cooldown (M, M, S) | Pending |
| 13 | 013-spec-kit-and-git-integration/ | Wave 4, ranks 18, 22, 26: goal slice and validate postcheck, post-rewrite leg, bot commit trailer (M, M, S) | Pending |
| 14 | 014-screen-grants-and-runs/ | Wave 4, rank 28: grant revoke, run-detail view, folded expired group on the one-screen layout (M) | Pending |

### Phase Transition Rules

- Each phase is built in its own worktree named `*-r020-NNN`, branched from this checkout's HEAD after the merges it waits on; a build never writes this checkout.
- A phase is reviewed until its `review/review.md` ends with `COUNTS p0=0 p1=0`; the review file carries frontmatter like any packet document.
- Only a merge item writes this checkout, one at a time, and only when the phase's suites pass here.
- Each phase passes `validate.sh --strict` in its worktree before review, and the parent passes it recursively at the end.
- The loop's `goal.md` and `loop.md` hold the order; `loop.cjs next --packet <this folder>` names the ready work.

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-drain-grants-and-review-items | 004-runner-signal-handler | Wave 1 merged: the routing table that 004 and 011 extend exists | `merge-001` to `merge-003` are verified in `loop-state.jsonl` |
| 002-listener-credentials | 005-listener-health-and-retention | A rejected credential is a terminal state and the listen verb exits 0 | 002's acceptance rows are Met and the runtime suite prints 0 failed |
| 003-definition-checks | 009-author-loop | The unknown-key, git-hook-disabled and spec-folder-missing refusals exist to collect | 003's acceptance rows are Met |
| 006-skill-proposal-hygiene | 007-advisor-routing-and-recipes | Wave 2 merged | `merge-004` to `merge-006` are verified |
| 010-cli-contracts-and-status-reads | 014-screen-grants-and-runs | Wave 3 merged and the --json and exit contract the screen reads exists | `merge-007` to `merge-010` are verified and `gate-019-screen` passes |
| 014-screen-grants-and-runs | None | Every merge is verified | `test-all` passes |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:operator-actions -->
## OPERATOR ACTIONS

These need the operator: a machine, a secret, a terms acceptance or spend. None is a loop item. Each dependent phase says what it stubs or skips until the action is done.

| Action | Unblocks | Until then |
|--------|----------|------------|
| Provision the one always-on Linux VM that is the hosting target | A live check of 004's runner-killed record under a systemd stop and of 005's `Restart=on-failure` listener job | 004 and 005 test the rendered units and a spawned runner locally; the live check is skipped and named in their summaries |
| Create a Telegram bot token and a Slack app token for testing, then revoke them | A live run of 002's terminal credential path and 005's `credential-rejected` row | Rejected-token fixtures stand in |
| Approve the spend for a sandbox probe of the Codex and Cursor executors (Codex on the GPT provider only, no bypass or skip-permission mode) | Settling 012's UNKNOWN: whether those sandboxes deny reads of the state root or network egress | 012's secrets page marks the answer UNKNOWN and names the probe |
| Approve the spend for one manual run of a small-iteration scheduled deep review bot | Settling 007's open question: whether a full `/deep:review` fits in one bot child under the 3,600 s ceiling | The recipe ships with the ceiling stated and no claim that a full review fits |
| Move existing stored secret values into the keychain backend | 012's keychain preference for values stored before it | 012 prefers the keychain for new values only |
| Optionally reinstall a long-running bot's schedule mid-run on macOS | A live confirmation that a launchd bootout reaches 004's handler | 004's spawn-and-signal test stands in |
<!-- /ANCHOR:operator-actions -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- The research's seven open questions are each owned by a phase: rank 20's sandbox defaults (012, operator probe), rank 22's rebase behavior (013, scratch repository test), rank 4's bootout signal (004, spawn test), rank 23's race frequency (011, two-claimer test), rank 25's review fit (007, operator run), rank 15's exit-code readers (010, survey first) and rank 10's probe result (007, golden prompts).
- Phase 014 waits on the one-screen redesign's screen phases (019: 002, 004, 005 and 006). When they will be Complete is UNKNOWN; the `gate-019-screen` loop item checks it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md, acceptance-criteria.md and goal.md
- **Loop**: See `goal.md` (the Loop decision) and `loop.md` (the graph)
- **Operator and planning decisions**: See `decision-record.md`
- **Source research**: See `../016-skilled-integration-research/research/research.md`
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
