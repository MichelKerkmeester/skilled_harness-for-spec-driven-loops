---
title: "Goal: Phase 15: web-push-pwa"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "web push pwa goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa"
    last_updated_at: "2026-12-13T04:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the web push channel"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-015"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 15: web-push-pwa

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator's phone gets push notices from a page the host serves, and can answer from that page with nothing reusable in the notice.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Push payloads carry a title and a link only; answers need a single-use token. |
| D2 | No new package: VAPID and encryption use `node:crypto`, checked against published vectors. |
| D3 | The page server binds loopback; exposure is through the existing HTTPS ingress. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-webpush.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the vectors, replay and loopback cases.
- [x] `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with webpush listed.
- [x] `npm run typecheck` exits 0 and every affected test file passes in `.skilled/skills/system-skilled-bots/runtime`; the whole suite is the coordinator's gate at merge.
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
| Baseline | Done | BASE `8a897d1341d`. Targeted baseline (the builder brief gates on affected files, not the whole suite): 16 files, 714 passed of 714, exit 0, run 2026-12-13 before the first change to an existing file |
| Measured behavior re-run | Done | The measured commands re-ran 2026-12-13 on BASE with `git grep`: no `webpush`, `web-push` or `vapid` in `lib/channel.ts`, `lib/delivery.ts` or `bin/bots.cjs`, and no such file in `lib`, both exit 1. No drift |
| Build | Done | Crypto, transport, page, setup, CLI row, port reservation, docs and tests; see `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Whole-suite gate | The builder brief replaces the plan's whole-suite run with the affected files plus typecheck; the coordinator runs the whole suite at merge |
| Notification action buttons | Not used: a payload of a title and a link only (D1) cannot carry a token, so the answer buttons live on the page the link opens |
| Answers burn per item | The first answer burns every token of the item on every device, a stricter reading of single-use than one token at a time |
<!-- /ANCHOR:log -->
