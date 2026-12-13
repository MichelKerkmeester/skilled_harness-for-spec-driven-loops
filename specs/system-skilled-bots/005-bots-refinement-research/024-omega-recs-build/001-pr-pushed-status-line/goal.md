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
    last_updated_at: "2026-12-13T09:46:06Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Executed the phase and met every completion criterion"
    next_safe_action: "Commit the phase; the conductor owns the commit"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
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

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/pull-request.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts)` prints 0 failed, with a case pinning `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed`.
- [x] `bots runs show <run-id> --json` on a pushed, failed record carries `run.pullRequestLine`, pinned by a passing case.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/cli-golden-output.vitest.ts)` prints 0 failed with no golden update.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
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
| Baseline | Done | T001, before any edit: `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts tests/cli-golden-output.vitest.ts)` printed `Test Files 4 passed (4)`, `Tests 51 passed (51)`, exit 0 |
| Failing cases on HEAD | Done | T002 to T005 wrote the cases first and each fails on HEAD. The pinned 422 case and five table rows receive `pr-failed: ...` where `pr-failed (branch pushed): ...` is expected. The run message case finds no such line in the body. Both run detail cases fail on the missing keys, `pullRequest` reading `undefined`, and on the missing `pr` line. The `bots runs show` case prints no `pr` line. The three targeted files print `Tests 10 failed | 59 passed (69)`, exit 1. The other nine failures are the new cases. Of the baseline's 50 tests in these three files, the pinned 422 case is the only one that now fails, and it fails on its changed expectation |
| Build | Done | Built in its own numbered worktree off `worktrees/679-bots-claude-code-dark-match`: `pullRequestLine` marks a pushed branch, and `RunDetail` carries the evidence and the line |
| Phase 3 verification | Done | T009 printed `Test Files 4 passed (4)`, `Tests 70 passed (70)`, exit 0, against the 51-test baseline. T010 printed `Tests 1 passed (1)`, exit 0, with no golden move. T011 exited 0. T012's two scans printed nothing. `validate.sh --strict` printed `RESULT: PASSED`, and `check-completion.sh --strict` printed `RESULT: READY FOR COMPLETION` at 23/23 items and 6/6 criteria |

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research filed rank 3 under 020/014. It is built here, and 020/014 keeps only the screen that reads the new JSON keys |
| Run detail | `runDetail` copied no pull request evidence at HEAD, so `bots runs show` JSON lacked even the raw `pushed` the research assumed it carried |
<!-- /ANCHOR:log -->
