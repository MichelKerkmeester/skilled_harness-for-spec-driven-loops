---
title: "Goal: Phase 1: offline-send-classification"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "offline send classification goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/001-offline-send-classification"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: offline-send-classification

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A send that never left the host stays queued and retries, and a send that may have left ends unknown within a bounded time.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Retry only an allowlist of pre-connect cause codes, and only when no chunk landed. Everything else stays `unknown`. |
| D2 | A timeout never retries: it cannot prove the message did not arrive. |
| D3 | WhatsApp throttling is classified by `error.code`, never by HTTP status. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t offline` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/channel-transports.vitest.ts` exits 0, including the timeout, `130429` and `socket hang up` cases.
- [x] `rg -n "function errorCodeOf" .skilled/skills/system-skilled-bots/runtime/lib` prints exactly one line.
- [x] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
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
| baseline | Done | BASE `0b276ed2397`: `npx vitest run --no-coverage` 1997 passed, 3 failed (load timeouts in queue-property, race, session-resume), 2000 tests in 107 files; `npm run typecheck` exit 0 |
| measured | Done | Re-run 2026-12-12 on `0b276ed2397`: no drift, every line number in spec.md matched |
| tls probe | Done | `fetch failed` with cause code `DEPTH_ZERO_SELF_SIGNED_CERT` on Node v26.13.0; off the allowlist, so it stays unknown |
| Build | Done | See implementation-summary.md |

### Deviations and findings

| Item | Note |
|------|------|
| `lib/README.md` row | Added one module row for the new `channel-errors.ts`; the file was not in the spec's list |
| Full suite exit | `npm run typecheck` exits 0. The full vitest run exits 1 on three load timeouts in files this phase does not touch, as the baseline on the base commit did (2010 of 2013 passed, baseline 1997 of 2000). Each timed-out file passes when run alone, so the criterion stayed open on the host's load, not on this change. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, which closed it |
| `131056` kind | Named `pair-rate-limited` so per-chat pacing can find it by kind |
<!-- /ANCHOR:log -->
