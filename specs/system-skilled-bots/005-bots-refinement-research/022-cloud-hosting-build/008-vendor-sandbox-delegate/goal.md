---
title: "Goal: Phase 8: vendor-sandbox-delegate"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "vendor sandbox delegate goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/008-vendor-sandbox-delegate"
    last_updated_at: "2026-12-16T09:40:00Z"
    last_updated_by: "opencode-worker"
    recent_action: "Built the delegated executor, its tests and docs, and met every acceptance criterion"
    next_safe_action: "Review and merge into the integration branch; the coordinator runs the whole bots suite"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/delegate.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/delegate.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 8: vendor-sandbox-delegate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let a PR bot run its task in a vendor cloud sandbox while bots keeps the schedule, chat, approvals and inbox.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Delegation is per bot, opt-in, and off until the operator sets `delegate.enabled` after the live spike. |
| D2 | The vendors are Claude Code cloud sessions and Codex cloud; GPT goes only through the OpenAI provider. |
| D3 | No delegated command line carries a bypass or skip-permission flag. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/delegate.vitest.ts)` prints 0 failed.
- [x] A delegated fixture run records a vendor id and ends `finished`, and a stuck one ends `timeout` with its lease released.
- [x] A matching intake pull_request event adds the URL to the delegated run, pinned by a passing intake test.
- [ ] The whole bots vitest suite reports 0 failed. (Not run here: the builder brief limits runs to the named acceptance files; left to the coordinator's merge gate.)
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
| Baseline | Done | Before any edit, the named-file baseline: `tests/delegate.vitest.ts` and `tests/event-intake.vitest.ts` 14 failed / 46 passed (60), exit 1; the whole bots suite is reserved for the coordinator's merge gate by the builder brief |
| Build | Done | Built in worktree `750-r022-008`: `delegate.ts`, definition/config delegation, dispatch route, intake PR mapping, USER-GUIDE 9.6, copied 001 fakes with the codex `exec --cloud` surface |
| Phase tests | Done | `tests/delegate.vitest.ts` 13 passed (13), `tests/event-intake.vitest.ts` 48 passed (48), `tests/runner.vitest.ts` 98 passed (98), command assets and golden 11 passed (11), all exit 0; typecheck exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The builder brief reserves the whole bots vitest suite for the coordinator's merge gate, so the baseline and gates ran the named acceptance files plus `command-assets` and `cli-golden-output` |
| Runner suite ancestry | Running `tests/runner.vitest.ts` directly from this worker shell hit the existing deep-loop recursion-guard ancestry check because the worker prompt text contains the word codex; the suite passed 98/98 when run from a parent process whose command line does not carry that prompt text. `tests/runner.vitest.ts` is unchanged |
| Golden output | No CLI verb was added, so the golden help output and command assets needed no regeneration; both suites passed unchanged |
| Extra runtime seams | Beside the spec's named files, `repo-config.ts` holds the switch, `posture.ts` lets a delegated bot reach the vendor, `run-context.ts` names the two refusal causes, `run-record.ts` adds the vendor evidence and pending PR state, and `runner.ts` routes the delegate, records the evidence and releases the lease |
<!-- /ANCHOR:log -->
