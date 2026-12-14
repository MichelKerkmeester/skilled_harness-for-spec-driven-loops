---
title: "Feature Specification: Phase 16: teams-channel"
description: "Microsoft Teams reaches operators who live in Microsoft 365, but it delivers only to a hosted endpoint. This phase adds a Teams transport whose inbound endpoint runs on loopback behind the VM's existing HTTPS ingress, validates every Bot Framework token, and answers with Adaptive Cards."
trigger_phrases:
  - "teams channel"
  - "bot framework webhook"
  - "adaptive card answers"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 16: teams-channel

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 16 of 17 |
| **Predecessor** | 015-web-push-pwa |
| **Successor** | 017-sms-channel |
| **Handoff Criteria** | An inbound Teams activity with a valid Bot Framework token reaches the shared path, an invalid or missing token is refused, and an Adaptive Card answer resolves its prompt once |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #19 (Microsoft Teams half) (wave 5, effort L, risk Not rated in the research; L effort (parent decision P002)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: A Teams transport with a loopback webhook, token validation, proactive sends and Adaptive Card answers, at tier b. The webhook sits behind the VM's named tunnel or TLS proxy; no relay is built (parent decision P001).

**Dependencies**:
- 002-channel-names-and-hygiene: the one channel-name list
- 005-channel-verb-policy: the tier b rule

**Deliverables**:
- `lib/channel-teams.ts`: a loopback webhook, Bot Framework JWT validation against the published signing keys, proactive send and update
- Adaptive Card prompts with a numbered-reply fallback
- `teams` in the channel-name list at tier b
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is no Teams channel. Teams delivers messages only to a hosted HTTPS endpoint registered with an Azure bot, so it cannot use the outbound-only pattern the other chat channels use. Every inbound call must be checked against Microsoft's signing keys, or anyone who finds the endpoint could post answers.

### Purpose
An operator who works in Teams can get prompts and answer them there, and only Microsoft-signed calls reach the bot.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'teams|botframework' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'teams|botframework'
(exit 1)
$ rg -n 'WHATSAPP_LOCAL_URL =' lib
lib/plist-render.ts:49:export const WHATSAPP_LOCAL_URL = 'http://127.0.0.1:8787';
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No Teams or Bot Framework code exists; the WhatsApp webhook already listens on loopback at `http://127.0.0.1:8787` (plist-render.ts 49), the pattern this phase follows on its own port.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `teams` to the one channel-name list at tier b.
- Listen on a loopback port for Bot Framework activities and validate each bearer token: issuer, audience (the app id), expiry and signature against the cached published keys.
- Send and update proactively with the service URL and conversation reference captured at link time.
- Render prompts as Adaptive Cards with a numbered-reply fallback through the phase 011 ladder when merged, or plain numbered text before.
- Document the ingress: the endpoint is exposed by the VM's named tunnel or TLS proxy, set up by the operator.

### Out of Scope
- A self-hosted relay - parent decision P001: the always-on VM already has ingress
- Azure tenant, bot registration and app upload - operator actions, OA-7

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-teams.ts` | Create | Webhook, token validation, sender |
| `runtime/lib/channel.ts` | Modify | Name, descriptor, tier b |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel teams` |
| `runtime/lib/installer.ts`, `plist-render.ts`, `systemd-render.ts` | Modify | The Teams webhook job on loopback |
| `runtime/tests/channel-teams.vitest.ts` | Create | Signed and forged activities with a local key set, card answers |
| `runtime/tests/channel-conformance.vitest.ts` | Modify | Teams in the table |
| `skilled-bot-execution/references/messaging-channels.md`, `INSTALL-GUIDE.md` | Modify | Teams setup, ingress and the Azure steps |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | An activity whose token fails issuer, audience, expiry or signature is refused with 401 and never reaches the shared path. |
| REQ-002 | The webhook binds loopback only. |
| REQ-003 | An Adaptive Card answer from a linked user resolves its prompt once through the roster and lock path. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | Signing keys are cached and refreshed on an unknown key id, with at most one refresh per minute. |
| REQ-005 | The transport passes the conformance suite at tier b. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A forged activity is refused: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t forged` exits 0.
- **SC-002**: A card answer resolves once: `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t card` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Operator action OA-7: Azure tenant, single-tenant bot registration, app upload, secrets | No live check | A local key set signs test tokens; every requirement is covered without Azure. |
| Risk | A token check gap lets a forged call answer | High | Every claim is checked, a table test forges each one, and the roster check still applies. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Token validation with a cached key takes under 5 ms.

### Security
- **NFR-S01**: The app secret lives in the secrets store; activity bodies are not logged.

### Reliability
- **NFR-R01**: A key-set fetch failure keeps the cached keys and refuses unknown key ids.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: An activity with no Authorization header: 401.
- Maximum input: A burst of 50 activities: each is validated and handled once.
- Failure path: The key set endpoint is down: cached keys keep working; unknown key ids are refused.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 16/25 | About 1,300 LOC over 12 files, tests included |
| Risk | 14/25 | Inbound webhook with token validation |
| Research | 7/20 | Teams facts from iteration 5, not re-checked |
| **Total** | **37/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does the operator want Teams at all, given the Azure tenant and possible spend? An operator decision under OA-7; the build is not blocked by it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
