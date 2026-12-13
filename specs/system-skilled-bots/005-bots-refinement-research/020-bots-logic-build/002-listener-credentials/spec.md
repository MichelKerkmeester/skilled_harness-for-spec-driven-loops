---
title: "Feature Specification: Phase 2: listener-credentials"
description: "A revoked Telegram or Slack token makes the listener retry forever, every 5 s or 2 s, logging each attempt while status still shows up. This phase makes a rejected credential terminal for both: the loop ends, one needs-you item is raised, and transient faults back off with the Signal listener's cap."
trigger_phrases:
  - "listener credentials"
  - "phase 2 listener credentials"
  - "revoked token listener loop"
  - "telegram slack credential rejected"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: listener-credentials

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 14 |
| **Predecessor** | 001-drain-grants-and-review-items |
| **Successor** | 003-definition-checks |
| **Handoff Criteria** | A rejected-token fixture ends both listen loops with one item, and the listen verb exits 0 after it |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research rank 3, in build wave 1; effort S-M, risk low.

**Scope Boundary**: The Telegram and Slack listen loops, a backoff shared with Signal, the one needs-you item and the listen verb's exit. Listener health in status and the job restart rule are phase 005.

**Dependencies**:
- None: wave 1. Phase 005 builds its listener health on the terminal state this phase adds.

**Deliverables**:
- A Telegram `getUpdates` 401 and a Slack `SLACK_REJECTED_ERRORS` code end the listen loop
- One needs-you item per rejection, naming the channel and the identity
- A capped backoff for transient faults in both listeners, shared with Signal
- The listen verb exits 0 after a rejection, so a kept-alive job can tell a deliberate stop from a crash
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Telegram maps every non-409 `getUpdates` status to `poll-failed`, logs it and sleeps `TELEGRAM_POLL_RETRY_MS` (5,000 ms) forever, though its probe already tells a 401 apart. Slack names its rejected-token codes in `SLACK_REJECTED_ERRORS`, yet its listen loop retries a failed `apps.connections.open` every `SLACK_RECONNECT_MS` (2,000 ms) without checking them. A revoked Slack app token alone can add about 43,000 log lines a day, and the operator hears nothing. Only Signal backs off, to `SIGNAL_RECONNECT_MAX_MS` (60,000 ms).

### Purpose
A revoked token surfaces as one needs-you item and a stopped listener, never as an endless quiet loop.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'TELEGRAM_POLL_RETRY_MS =|log\(.bots: telegram' .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts
69:export const TELEGRAM_POLL_RETRY_MS = 5_000;
940:      if (result.reason === 'poll-failed') log(`bots: telegram ${result.detail}`);
$ rg -n 'SLACK_RECONNECT_MS =|SLACK_REJECTED_ERRORS:' .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts
72:export const SLACK_RECONNECT_MS = 2_000;
75:export const SLACK_REJECTED_ERRORS: readonly string[] = Object.freeze(['invalid_auth', 'not_authed', 'account_inactive', 'token_revoked', 'token_expired']);
$ rg -n 'MAX_RECONNECT|RECONNECT_MAX|_MAX_MS' .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts
72:export const SIGNAL_RECONNECT_MAX_MS = 60_000;
864:      wait = Math.min(wait * 2, SIGNAL_RECONNECT_MAX_MS);
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The constants and the log line are the whole retry policy of the two listeners today.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- End the Telegram listen loop on a `getUpdates` 401: stop polling, raise one needs-you item, return from `start()`.
- End the Slack listen loop when `apps.connections.open` fails with a code in `SLACK_REJECTED_ERRORS`, the same way.
- Give both listeners Signal's capped exponential backoff for transient faults, from one helper the three listeners share (`$L/listener-backoff.ts`), logging the first failure of an episode and its recovery, not every attempt.
- Raise at most one open item per channel and identity for a rejection, so a restart with the same token adds none.
- Make the listen verb exit 0 with one stderr line naming the channel and the item id after a rejection.

### Out of Scope
- Listener health in status and the restart rule of the kept-alive job - phase 005, which reads the terminal state added here
- A live run against a real revoked token - an operator action (creating and revoking a token); fixtures stand in
- WhatsApp and the terminal channel - the research found the defect only in Telegram and Slack

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/channel-telegram.ts` | Modify | A 401 ends the loop and raises the item; transient faults back off |
| `$L/channel-slack.ts` | Modify | A rejected code ends the loop and raises the item; transient faults back off |
| `$L/listener-backoff.ts` | Create | The capped backoff the three listeners share; Signal moves onto it unchanged |
| `$L/channel-signal.ts` | Modify | Reads the shared backoff, with its 60 s cap kept |
| `$L/needs-you.ts` | Modify | The credential-rejected item kind, if no existing kind fits |
| `$B` | Modify | The listen verb exits 0 after a rejection with one stderr line |
| `$R/tests/listener-credentials.vitest.ts` | Create | Rejected-token fixtures for both listeners and the backoff cap |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A Telegram `getUpdates` 401 ends `start()` after one item is raised, with no further poll. | `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'telegram'` prints 0 failed |
| REQ-002 | A Slack `apps.connections.open` failure with a code in `SLACK_REJECTED_ERRORS` does the same. | `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'slack'` prints 0 failed |
| REQ-003 | A second rejection for the same channel and identity, open item still unanswered, raises no second item. | The restart case in the same file passes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | Transient faults wait from the base delay, doubling to a 60 s cap, and log once per episode plus once on recovery. | `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'backoff'` prints 0 failed |
| REQ-005 | The listen verb exits 0 after a rejection and prints one stderr line naming the channel and the item id. | `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t 'rejected'` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts` prints 0 failed, with one item raised per rejected-token fixture and no poll after it.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed, the Signal reconnect tests included.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The probe's existing 401 detection in channel-telegram.ts | Without it the loop cannot tell a revoked token from an outage | Reuse the probe's check rather than parse the status a second way. |
| Risk | A transient 401 during a Telegram incident stops a healthy listener | Low | The item tells the operator to restart the listener; Telegram documents 401 as an invalid token, not an outage. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None blocking. Whether the kept-alive job restarts after the exit 0 is decided in phase 005.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, rank 3
