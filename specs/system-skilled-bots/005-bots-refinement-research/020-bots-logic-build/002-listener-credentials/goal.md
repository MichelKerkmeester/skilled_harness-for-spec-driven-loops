---
title: "Goal: Phase 2: listener-credentials"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "listener credentials goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/002-listener-credentials"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and logged the evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-002"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: listener-credentials

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Turn a revoked Telegram or Slack token into one needs-you item and a stopped listener instead of an endless retry loop.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A rejected credential is terminal: no retry, one item, exit 0 from the listen verb. |
| D2 | Transient faults back off with one shared helper capped at 60 s, as Signal does today. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t telegram` prints 0 failed with a 401 fixture that raises one item and polls no more.
- [x] `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t slack` prints 0 failed with a token_revoked fixture that raises one item.
- [x] `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t backoff` prints 0 failed with waits capped at 60 s.
- [x] `npx vitest run --no-coverage` in the bots runtime prints 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991` |
| Suite baseline | Done | Whole-suite baseline on base `0b276ed2397`: `Tests  2 failed | 1998 passed (2000)`, the two failures `queue-property` and `race` timing out under a load average near 20 |
| Phase built | Done | Telegram 2, Slack 2, backoff 3 and restart 1 passed, 0 failed; `cli-channel -t rejected` 1 passed; typecheck exit 0 |
| Whole suite after | Reported | First run `Tests  3 failed | 2004 passed (2007)`, all load timeouts in untouched files |
| Review fixes | Done | Stamp, contract, Signal connect and exit-1 test; whole suite `Tests  2009 passed (2009)`, 0 failed |

### Deviations and findings

| Item | Note |
|------|------|
| Probe rejection | The start probe's rejection now raises or reuses the notice and exits 0, not 1, so a kept-alive restart is not a crash loop. The parity build's `contracts/refusals.md` section 3.10 is updated in the same change, with section 3.23 recording the reclass |
| No new item kind | The existing `failure-notice` kind fits (holds no bot, `dismiss` only), with bot id `listen:<channel>` |
| Whole-suite gate | 0 failed in the final run |
<!-- /ANCHOR:log -->
