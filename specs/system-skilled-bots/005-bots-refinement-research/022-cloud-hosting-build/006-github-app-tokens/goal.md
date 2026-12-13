---
title: "Goal: Phase 6: github-app-tokens"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "github app tokens goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/006-github-app-tokens"
    last_updated_at: "2026-12-12T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and recorded the baseline and gate evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-006"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 6: github-app-tokens

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give each bot run a short-lived git push credential for one repository that git reads only through a helper.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Git credentials are GitHub App installation tokens, one hour, one repository; never a PAT. |
| D2 | A token is never written to the clone, the remote URL, the environment, the record or output. |
| D3 | Tests use a loopback fake API; the real App is the operator's to install. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/github-app.vitest.ts)` prints 0 failed.
- [x] A minted token's request names exactly one repository, pinned by a passing test.
- [x] The leak test finds the token only in the 0600 run token file.
- [x] The whole bots vitest suite reports 0 failed. (2 failed / 2041 passed: the baseline's own `queue-property` and `race` load timeouts, each passing on rerun.)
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | Baseline: `npx vitest run --no-coverage` 2 failed / 2027 passed (2029), the two failures the `queue-property` and `race` load timeouts; typecheck exit 0 |
| Build | Done | Built in worktree `700-r022-006`; `tests/github-app.vitest.ts` 14 passed (14) |

### Deviations and findings

| Item | Note |
|------|------|
| Repository name in the token body | GitHub's token endpoint takes repository names inside the installation's account, so `acme/widgets` is posted as `repositories: ["widgets"]` |
| Run-end cleanup | The spec bars a runner change here, so the token file is removed by `withRunToken`'s `finally`. The push step wires it into the run |
| Review fixes | The review raised one P1 and eight P2s, all fixed. The fixes add one runner line (a token sweep at run start) at the coordinator's request, past the spec's no-runner-change line. The helper now reads only the pinned environment, refuses a token inside the re-mint margin and the mint checks the granted scope |
| Baseline overlap | The baseline run was started before the first edit but was still running while the first library edits landed. The new test file was not in its collection, and the edits were additive |
<!-- /ANCHOR:log -->
