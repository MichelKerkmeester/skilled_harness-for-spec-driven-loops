---
title: "Goal: Phase 16: teams-channel"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "teams channel goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/016-teams-channel"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-016"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 16: teams-channel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** An operator who works in Teams can get prompts and answer them there, and only Microsoft-signed calls reach the bot.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The webhook binds loopback; exposure is the VM's existing HTTPS ingress, and no relay is built. |
| D2 | Every inbound token is checked for issuer, audience, expiry and signature. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-teams.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the forged, loopback and card cases.
- [x] `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0 with Teams in the table.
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
| Baseline | Done | baseline on `BASE` = `8a897d1341d` (integration head with 001 to 005 and 008): 19 targeted test files 732 passed, exit 0. `npm run typecheck` exit 0. The builder brief forbids the whole suite in a build worktree |
| Measured behavior | Done | measured: re-run 2026-12-13 on `BASE`, no drift. Both Teams searches exit 1, `WHATSAPP_LOCAL_URL` still at `plist-render.ts:49` |
| Build | Done | `channel-teams.ts`, `teams` at tier b in the one list, setup steps, the CLI listen row, the reserved port 8790, the step sheet and the reference section |
| Final gates | Done | Batch A, the 19 baseline files: 740 passed (+8), exit 0. Batch B, `channel-teams` (12 new) plus 7 files that import the changed modules: 276 passed, exit 0. `npm run typecheck` exit 0 |
| Integration merge | Done | Merged the integration branch at `984bec24ab4`, which had moved past `f7653c053ec` with Discord and prompt escalation. Both sides kept: Discord then Teams in every channel list, the typed-number rule beside the button-count rule, Teams as reference section 10 and the failure table as 11, sixteen setup steps. Reserved ports stay 8080, 8787 and 8790, because SMS and web push are not on the integration branch yet |
| Review fixes | Done | Review clean at p0=0 p1=0. The eight P2 items are closed (see `tasks.md` fix addendum). Batch A 740 passed, exit 0. Batch B 285 passed (+9 Teams cases), exit 0. `npm run typecheck` exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The third completion criterion names the whole suite. The builder brief keeps it for the coordinator's merge gate, so it waits for that merge |
| Listen port | The coordinator assigned the webhook listeners one port each, so Teams binds `127.0.0.1:8790` and the installer reserves it against intake jobs |
| `systemd-render.ts` | Named in the spec's file list but unchanged: the `listen:<channel>` job is rendered from the channel list with no per-channel code |
| Typed numbered replies | After review, Teams declares numbered replies, so a typed number answers a card prompt as well as a press does. The shared rule now lets a typed reply answer a buttons prompt on a channel that declares numbered replies, and Teams is the only channel that declares both |
<!-- /ANCHOR:log -->
