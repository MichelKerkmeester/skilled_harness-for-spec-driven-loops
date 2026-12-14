---
title: "Feature Specification: Phase 1: offline-send-classification"
description: "Telegram, Slack and WhatsApp turn every thrown fetch into an uncertain send, so a laptop waking up or a Wi-Fi drop leaves each queued notice unknown and never retried. This phase classifies pre-connect failures by cause code, adds a send timeout, and makes WhatsApp back off on its throughput codes."
trigger_phrases:
  - "offline send classification"
  - "pre-connect error allowlist"
  - "send timeout abort signal"
  - "whatsapp throughput codes"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: offline-send-classification

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | In Review |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 17 |
| **Predecessor** | None |
| **Successor** | 002-channel-names-and-hygiene |
| **Handoff Criteria** | An offline send stays queued with its attempt count unchanged, a hung send ends unknown after the timeout, a recorded 130429 body backs off, and the runtime suite passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #1 (defects D1 and D5) and #6 (defect D8) (wave 1, effort S plus S, risk Low) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: The three cloud transports, Telegram, Slack and WhatsApp, and the drain's refusal path. Signal keeps its current rule and only moves to the shared cause-code helper. Per-chat pacing is phase 003 and per-part resume is phase 004.

**Dependencies**:
- None. The research lists none, and the Signal transport already holds the cause-code read this phase ports.

**Deliverables**:
- A shared cause-code reader used by all four network transports
- A pre-connect allowlist (`ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`, `ENETUNREACH`, `EHOSTUNREACH`) that returns a drain refusal when no chunk has landed
- A send timeout on every cloud send, ending `unknown`
- WhatsApp throttling classified by `error.code`, not HTTP status
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Telegram, Slack and WhatsApp keep only the message of a thrown fetch and mark every transport error `sentBeforeError: true`, so a refused connection or a failed DNS lookup becomes `unknown`, which nothing retries. Every sleep, wake or Wi-Fi drop therefore turns each queued notice on three transports into a manual check. No cloud send passes an abort signal, so a server that never answers holds the drain for an unknown time. WhatsApp reads the body's `error.code` only into a display string and classifies by HTTP status, so throughput codes go `failed` instead of backing off.

### Purpose
A send that never left the host stays queued and goes out on reconnect, a send that may have left ends `unknown` within a bounded time, and WhatsApp throttling backs off.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'sentBeforeError: true' lib/channel-telegram.ts lib/channel-slack.ts
lib/channel-slack.ts:898:      return { kind: 'transport-error', message, unsupported: false, retryable: false, sentBeforeError: true };
lib/channel-slack.ts:902:      return { kind: 'server-error', message, unsupported: false, retryable: false, sentBeforeError: true };
lib/channel-slack.ts:913:      return { kind: 'unreadable-response', message, unsupported: false, retryable: false, sentBeforeError: true };
lib/channel-telegram.ts:834:        sentBeforeError: true,
lib/channel-telegram.ts:853:        sentBeforeError: true,
$ rg -n "errorCodeOf\(error\) === 'ECONNREFUSED'" lib/channel-signal.ts
752:        if (!landed && errorCodeOf(error) === 'ECONNREFUSED') {
$ rg -n 'DRAIN_REFUSALS: ' lib/channel-queue.ts
480:export const DRAIN_REFUSALS: readonly string[] = ['channel-daemon-unreachable'];
$ rg -n 'AbortSignal.timeout' lib/channel-telegram.ts lib/channel-slack.ts lib/channel-whatsapp.ts
(exit 1)
$ rg -n 'const parts = \[error.code' lib/channel-whatsapp.ts
959:      const parts = [error.code, error.message]
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. Telegram and Slack set `sentBeforeError: true` on transport errors (lines 834, 853, 898); Signal already refuses only when nothing landed (line 752); the drain knows one refusal kind (line 480); no cloud send uses `AbortSignal.timeout`; WhatsApp keeps `error.code` only for display (line 959).
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move Signal's `errorCodeOf` into a shared helper that reads `code` from the error or its `cause`, and use it in the Telegram, Slack, WhatsApp and Signal fetch wrappers.
- Return a new drain refusal kind, added to `DRAIN_REFUSALS`, when the cause code is on the pre-connect allowlist and no chunk of the entry has landed, so the entry stays `queued` with its attempt count unchanged.
- Pass `AbortSignal.timeout(sendTimeoutMs)` on every Telegram, Slack and WhatsApp send and edit; a `TimeoutError` stays `unknown`.
- Keep WhatsApp's numeric `error.code` on the refused result and map `130429`, `80007` and `4` to rate-limited with back-off and `131056` to a back-off.
- Probe a local TLS server with a self-signed certificate and record its cause code; it stays off the allowlist.

### Out of Scope
- Per-chat spacing and the head-of-line block - phase 003, which also narrows the `131056` back-off to the one recipient
- Retrying a later chunk after an earlier one landed - phase 004 needs the per-part cursor for that
- Widening Signal's rule beyond `ECONNREFUSED` - Signal talks to a loopback daemon, and the research found no defect there

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-errors.ts` | Create | The shared cause-code reader and the pre-connect allowlist |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts` | Modify | Keep the cause code, return the offline refusal, pass the send timeout |
| `runtime/lib/channel-signal.ts` | Modify | Import the shared reader, no behaviour change |
| `runtime/lib/channel-whatsapp.ts` | Modify | Classify by `error.code` |
| `runtime/lib/channel-queue.ts` | Modify | The new refusal kind in `DRAIN_REFUSALS` |
| `runtime/tests/channel-transports.vitest.ts`, `channel-queue.vitest.ts` | Modify | Offline, hung, reset-after-body and WhatsApp code cases |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The offline and timeout rules |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-001 | A Telegram, Slack or WhatsApp send that fails with an allowlisted cause code before any chunk landed leaves the entry `queued` with its attempt count unchanged, and the drain stops its pass. | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t offline` exits 0 with an `ECONNREFUSED` case and an `ENOTFOUND` case per transport |
| REQ-002 | Every cloud send and edit carries a timeout, and a send that times out ends `unknown`, never `queued`. | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t timeout` exits 0 against a local server that never answers |
| REQ-003 | A cause code outside the allowlist, `UND_ERR_SOCKET` and a TLS failure included, still ends `unknown`, and the existing `socket hang up` fixtures stay green. | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t "socket hang up"` exits 0 unchanged |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-004 | WhatsApp classifies by the body's `error.code`: `130429`, `80007` and `4` are rate-limited and back off; `131056` backs off. | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t 130429` exits 0 with a recorded body |
| REQ-005 | The four network transports read the cause code through one shared helper. | `rg -n "function errorCodeOf" .skilled/skills/system-skilled-bots/runtime/lib` prints one line |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With the network off, a queued Telegram notice stays `queued` and goes out on the next drain once a fake server answers: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t offline` exits 0.
- **SC-002**: A hung test server ends the entry `unknown` after the timeout, and a recorded WhatsApp `130429` body sets a back-off: `npx vitest run --no-coverage tests/channel-transports.vitest.ts` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Node's fetch error shapes (`cause.code`) | A Node upgrade could move the code | The tests build the errors the way the research probe saw them on Node v26.13.0, and a probe test reads a real refused port. |
| Risk | An allowlisted code after a chunk landed would resend that chunk | Med | The refusal is returned only when no chunk of the entry landed, the rule Signal already uses. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- What cause code does a TLS handshake failure carry? T005 probes it; it stays `unknown` either way, because it is not on the allowlist.
- Which timeout fits a slow mobile link? The plan starts at 30 seconds per request and records the value in the channel reference.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Goal**: See `goal.md`
