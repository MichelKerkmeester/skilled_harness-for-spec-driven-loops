---
title: "Goal: Phase 17: sms-channel"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "sms channel goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/017-sms-channel"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-017"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 17: sms-channel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator can answer a prompt by text message, and a spoofed or replayed message cannot do more than that.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Tier e: answer only after a link, never start or chat. |
| D2 | Answers are choice numbers only, so carrier keywords never answer. |
| D3 | The webhook binds loopback behind the VM's ingress; no relay is built. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-sms.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the signature, keyword and no start cases.
- [x] `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with sms listed.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| Baseline | Done | `BASE` = `8a897d1341d`. Targeted files only, per the coordinator brief: 16 files, 714 passed, exit 0 |
| Measured lines re-checked | Done | measured 2026-12-13 on `8a897d1341d`: both searches exit 1, no drift |
| Build | Done | `lib/channel-sms.ts`, `sms` at tier e in the one list, setup, the `listen:sms` job, the reference section |
| Gate | Done | typecheck exit 0; 17 targeted files 740 passed, exit 0 (+26 on the gated files) |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | Not run in the worktree: the coordinator brief bars it and runs it once on the integration branch at merge |
| Yes or no prompts | A text yes is no answer here, so a yes or no prompt sent by SMS asks for 1 or 2 (`NUMBERED_ANSWERS_ONLY` in `channel.ts`, read by `delivery.ts`) |
| Replies to strangers | No reply to an unlinked number except the link confirmation, so a forged sender cannot make the host text a number of its choosing |
<!-- /ANCHOR:log -->
