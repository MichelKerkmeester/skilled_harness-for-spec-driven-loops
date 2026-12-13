---
title: "Goal: Phase 3: memory-proposal-sightings"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "memory proposal sightings goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings"
    last_updated_at: "2026-12-13T08:27:21Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: memory-proposal-sightings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator see how often, and from which last run and source, bots keep proposing a fact that already waits in an open memory proposal, without ever writing that fact unconfirmed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A sighting never promotes. Only an operator's `confirm` writes a fact to memory, after any number of sightings. |
| D2 | The count lives on the open item as `sightings`, `lastSightingRunId` and `lastSightingSource`, absent until the first repeat. Absent reads as one. |
| D3 | The count is written only under the item lock every answer takes, after a fresh read shows the item still open. A busy lock or a closed item skips the count and never raises a second item. |
| D4 | The source is the run's requesting source (`seed.source`), pattern-checked, not the definition's trigger kind. |
| D5 | The question, grant, options and expiry of the item never change, and a confirmed entry keeps naming the first run. |
| D6 | Builds use fakes only: the codex stub and a throwaway state root. No paid API, real credential, real message or real host. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/needs-you.vitest.ts tests/runner.vitest.ts tests/cli-run.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts)` prints 0 failed.
- [ ] Three stub runs naming one fact leave one item with `sightings` 3, pinned by a test that failed on the start commit.
- [ ] No memory file holds the fact until a confirm, pinned by a passing test.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] Every row of `acceptance-criteria.md` reads `Met`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-13 against HEAD `3dde91c9091` |
| Baseline | Pending | Recorded by T001 before any edit |
| Build | Pending | Built in this phase's own numbered worktree |

### Deviations and findings

| Item | Note |
|------|------|
| Research line drift | Research rank 10 cites `runner.ts:584-588`, `:2531-2535` and `:2545-2551`. At HEAD the match is `:585-588`, the skip branch `:2531-2536` and the item `:2545-2571`. The spec cites HEAD |
| Three fields, not two | The research names two item fields plus a trigger kind. This plan stores three: the count, the last run id and the last run's source |
<!-- /ANCHOR:log -->
