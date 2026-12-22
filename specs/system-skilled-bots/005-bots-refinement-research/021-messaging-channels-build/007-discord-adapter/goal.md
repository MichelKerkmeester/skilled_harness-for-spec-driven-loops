---
title: "Goal: Phase 7: discord-adapter"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "discord adapter goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/007-discord-adapter"
    last_updated_at: "2026-12-22T00:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Ticked the open criteria on the closeout runs"
    next_safe_action: "None: the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-007"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 7: discord-adapter

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator can get prompts and answer them in Discord, and no crash loop can cost the bot its token.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | DM and mention intents only; never the message content intent. |
| D2 | Acknowledge with type 6 before the item lock; resume across relaunches; stop before 1,000 identifies a day. |
| D3 | No live Discord call in the build; the live smoke waits for the operator's token. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-discord.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the ack, resume, identify cap and 401 cases.
- [x] `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0 with Discord in the table.
- [x] `rg -n "discord" .skilled/skills/system-skilled-bots/runtime/lib/channel.ts` prints the name list entry.
- [x] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, typecheck exit 0.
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
| baseline | Done | BASE `bf660fbff54`, the integration head after a fast-forward. The builder brief gates on targeted files, so the baseline is the targeted set: 19 files 683 passed of 683, exit 0, plus `tests/channel-transports.vitest.ts` 98 passed of 98, exit 0; `npm run typecheck` exit 0 |
| measured | Done | Re-run 2026-12-13 against BASE: the three `discord` searches and the `lib` listing exit 1, `RestartSec` still at systemd-render.ts 240; drift: `LISTEN_THROTTLE_SECONDS` moved from installer.ts 208 to 210, value still 60 |
| Build | Done | Transport, name list row, setup table, listen row, halt line, docs and tests; see implementation-summary.md |
| Final gates | Done | Targeted files and typecheck from the final state; numbers in implementation-summary.md and tasks.md. The whole suite, left to the coordinator by the builder brief, passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files |
| Review fixes | Done | Merged the integration branch (per-part cursor) as `a12bc2ebb51`, then fixed F1 to F8: bounded close wait, the cursor in `send`, the 25-button cap, failed-event replay, early press ack, the gateway-closed flag, the 14.5-minute edit case and the per-process guard note. 10 files 379 passed and 5 files 180 passed, typecheck exit 0 |
| Re-check fixes | Done | F9: the replay hold survives the resumed event, and the fake Gateway replays before it. F10: late events from an abandoned socket are shown to be ignored |

### Deviations and findings

| Item | Note |
|------|------|
| Whole-suite criterion | The fourth completion criterion and T012 name the whole runtime suite. The builder brief left it to the coordinator, and the whole run of 2026-12-21 closed it |
| No installer change | The listen label, plist and systemd unit derive from the one name list; a test pins `listen:discord` on both backends instead |
<!-- /ANCHOR:log -->
