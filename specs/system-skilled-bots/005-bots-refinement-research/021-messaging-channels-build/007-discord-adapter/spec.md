---
title: "Feature Specification: Phase 7: discord-adapter"
description: "Discord is the most-asked-for channel with buttons and edit in place, reachable over the Gateway with no public URL, and at the same trust level as Telegram and Slack. This phase adds a Discord transport that resumes across relaunches so a crash loop cannot exhaust its daily identify limit."
trigger_phrases:
  - "discord adapter"
  - "discord gateway transport"
  - "discord identify cap"
  - "discord interaction ack"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: discord-adapter

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 17 |
| **Predecessor** | 006-prompt-escalation |
| **Successor** | 008-ntfy-notify |
| **Handoff Criteria** | A Discord button press is acknowledged within 3 seconds, a forced listener crash resumes instead of identifying again, and the identify counter stops the listener before the cap |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #9 (wave 4, effort M, risk Medium (identify cap and token reset, invalid-request ban)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: A Discord transport for DMs and mentions only, with buttons, edit in place and resume. Discord markdown and file upload arrive with phase 011.

**Dependencies**:
- 001-offline-send-classification: the cause-code classifier the REST sender reuses
- 002-channel-names-and-hygiene: the one channel-name list
- 003-per-chat-pacing: the per-chat interval the transport declares

**Deliverables**:
- `lib/channel-discord.ts`: Gateway with the DM and mention intents only, REST send and edit
- Type 6 acknowledgement before the item lock, then resolve, then edit by interaction token within 15 minutes or by bot-message edit after
- Persisted `session_id`, sequence and resume URL, and an identify counter that stops the listener before the 1,000-a-day cap
- A 401 treated as fatal: the listener stops instead of relaunching into a token reset
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is no Discord transport. Discord resets a bot token after 1,000 identify calls in 24 hours, and a listener job relaunches at most once a minute on both launchd and systemd, which allows 1,440 starts a day. A Discord listener that identifies fresh on every start and crash-loops would pass the cap in under 17 hours and lose its token. Discord also restricts an IP after 10,000 invalid requests in 10 minutes.

### Purpose
The operator can get prompts and answer them in Discord, and no crash loop can cost the bot its token.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'discord' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'discord'
(exit 1)
$ rg -n 'export const LISTEN_THROTTLE_SECONDS' lib/installer.ts
208:export const LISTEN_THROTTLE_SECONDS = 60;
$ rg -n 'RestartSec' lib/systemd-render.ts
240:    service.push(`RestartSec=${throttle ?? 10}`);
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No Discord name or file exists; the listener throttle is 60 seconds (installer.ts 208), and the systemd unit uses the same throttle as `RestartSec` (systemd-render.ts 240), so the identify-cap arithmetic holds on the Linux VM too.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `discord` to the one channel-name list from phase 002, at tier a.
- Connect to the Gateway with only the DM and mention intents, using Node's built-in WebSocket; send and edit over REST.
- Answer a button press with a type 6 `DEFERRED_UPDATE_MESSAGE` before taking the item lock, then resolve, then edit the message.
- Persist the session id, last sequence and resume URL in the channel's state folder, resume on start when they exist, count identifies per rolling 24 hours, and stop the listener with a health flag before the cap.
- Treat a 401 as fatal, count 401, 403 and 429 responses and back off well under the invalid-request limit, and use the phase 001 classifier and the phase 003 interval.

### Out of Scope
- Guild-wide message reading (the message content intent) - DMs and mentions carry content without it
- Markdown and file upload - phase 011
- A live connection to Discord - needs the operator's bot token; see operator actions in the parent spec

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-discord.ts` | Create | The transport |
| `runtime/lib/channel.ts` | Modify | The name, descriptor, capability row and tier |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel discord` stores the token through the secrets path |
| `runtime/lib/installer.ts`, `plist-render.ts`, `systemd-render.ts` | Modify | The Discord listener job |
| `runtime/tests/channel-discord.vitest.ts` | Create | Fake Gateway and REST server cases |
| `runtime/tests/channel-conformance.vitest.ts` | Modify | Discord in the conformance table |
| `skilled-bot-execution/references/messaging-channels.md`, `INSTALL-GUIDE.md` | Modify | Discord setup and limits |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | A button press is acknowledged with a type 6 response before the item lock is taken, and within 3 seconds under the fake server's clock. |
| REQ-002 | A listener restarted with a persisted session resumes and does not identify. |
| REQ-003 | The listener stops with a health flag before 1,000 identifies in 24 hours. |
| REQ-004 | A 401 stops the listener as fatal and does not retry. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-005 | The transport passes the channel conformance suite at tier a with buttons and edit. |
| REQ-006 | An edit after 15 minutes uses the bot-message edit instead of the interaction token. |
| REQ-007 | A send that fails before connect stays queued, through the phase 001 allowlist. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A forced listener crash resumes rather than identifying again: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t resume` exits 0.
- **SC-002**: A press is acknowledged within 3 seconds: `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t ack` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | The operator's Discord application and bot token | No live check | Fake Gateway and REST servers cover every requirement; the live smoke test waits for operator action OA-1. |
| Risk | A resume across a full process restart may be refused by Discord | Med | On an invalid session the transport identifies once and counts it; the counter still stops it before the cap. |
| Dependency | The bots logic build's listener exit rule for rejected credentials | A fatal 401 could relaunch every minute | Exit the way that rule defines when it is merged; until then exit with the code the installer treats as a deliberate stop. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The type 6 acknowledgement is sent before any disk write for the press.

### Security
- **NFR-S01**: The bot token is read from the secrets store and never written to the session file or logs.

### Reliability
- **NFR-R01**: A dropped socket resumes from the last sequence without losing a press.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No persisted session: the first start identifies once and records it.
- Maximum input: The counter at 899 identifies in 24 hours: one more start identifies; at the stop threshold the listener refuses and raises the health flag.
- Failure path: Gateway sends invalid session: one identify, counted, then normal service.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 15/25 | About 1,200 LOC over 12 files, tests included |
| Risk | 13/25 | Token reset and IP ban are external penalties |
| Research | 8/20 | Limits confirmed; full-restart resume UNKNOWN |
| **Total** | **36/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Can a session resume after a full process restart from a persisted session id, sequence and resume URL? UNKNOWN in the research; REQ-002 is tested against the fake server and the live answer waits for OA-1.
- Discord's per-route message rate is read from its rate-limit headers; the declared interval stays 0 until a source gives a per-chat figure.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
