---
title: "Goal: Phase 1: pr-pushed-status-line"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pr pushed status line goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/001-pr-pushed-status-line"
    last_updated_at: "2026-12-13T08:27:17Z"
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
# Goal: Phase 1: pr-pushed-status-line

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Tell the operator the branch landed whenever a bot's pull request step fails after its push.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The words are made in one place, `pullRequestLine`, and every surface reuses it. |
| D2 | The marker reads ` (branch pushed)` between `pr-<state>` and the colon, and it follows the record's `pushed` field, never the reason. |
| D3 | The record schema, the pull request step and the CLI golden output do not change. |
| D4 | Tests use fakes only: hand-built evidence, a temp state root, a bare local remote and the loopback GitHub fake. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/pull-request.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts)` prints 0 failed, with a case pinning `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed`.
- [ ] `bots runs show <run-id> --json` on a pushed, failed record carries `run.pullRequestLine`, pinned by a passing case.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/cli-golden-output.vitest.ts)` prints 0 failed with no golden update.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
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
| Failing cases on HEAD | Pending | Recorded by T002 to T005: each new case fails on HEAD before the code edit |
| Build | Pending | Built in its own numbered worktree off `worktrees/679-bots-claude-code-dark-match` |

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research filed rank 3 under 020/014. It is built here, and 020/014 keeps only the screen that reads the new JSON keys |
| Run detail | `runDetail` copied no pull request evidence at HEAD, so `bots runs show` JSON lacked even the raw `pushed` the research assumed it carried |
<!-- /ANCHOR:log -->
