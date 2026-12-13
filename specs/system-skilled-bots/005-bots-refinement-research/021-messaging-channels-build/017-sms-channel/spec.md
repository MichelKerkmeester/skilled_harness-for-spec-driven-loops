---
title: "Feature Specification: Phase 17: sms-channel"
description: "SMS reaches any phone, but its sender can be spoofed and carriers reserve words such as STOP. This phase adds an answer-only SMS channel through Twilio whose webhook validates Twilio's signature and accepts only numbered answers after a link."
trigger_phrases:
  - "sms channel"
  - "twilio webhook signature"
  - "sms numbered answer"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 17: sms-channel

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
| **Phase** | 17 of 17 |
| **Predecessor** | 016-teams-channel |
| **Successor** | None |
| **Handoff Criteria** | An inbound SMS with a valid Twilio signature from a linked number answers a prompt by number; an invalid signature is refused; SMS never starts a run; reserved keywords are never used as answers |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 17** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #19 (SMS half, through Twilio) (wave 5, effort M plus fees, risk Not rated in the research; judged Medium: a spoofable handle and carrier rules (parent decision P002)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: An SMS transport through Twilio's API and a signed inbound webhook on loopback behind the VM's ingress, at tier e. Fees and carrier registration are the operator's.

**Dependencies**:
- 002-channel-names-and-hygiene: the one channel-name list
- 005-channel-verb-policy: the tier e rule

**Deliverables**:
- `lib/channel-sms.ts`: send through the Twilio REST API and a loopback webhook that checks `X-Twilio-Signature`
- Numbered answers only, never reserved carrier keywords
- Tier e behaviour: answer only after a link, never start or chat
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is no SMS channel. SMS needs a public webhook for inbound messages and a registered sender, costs money per message, and its sender number can be spoofed or recycled. Carriers also act on reserved words such as STOP, so an answer vocabulary built from words could unsubscribe the operator by accident.

### Purpose
The operator can answer a prompt by text message, and a spoofed or replayed message cannot do more than that.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'twilio|sms' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'twilio|sms'
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No SMS or Twilio code exists in the runtime or the CLI.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `sms` to the one channel-name list at tier e.
- Send through the Twilio REST API with credentials from the secrets store.
- Receive on a loopback webhook and validate `X-Twilio-Signature` over the public URL and the sorted form parameters.
- Accept only a choice number, never a word, so reserved keywords (STOP, START, HELP and the rest) are never answers.
- Answer only after a link, never start or chat, through phase 005's tier e rule.

### Out of Scope
- A self-hosted relay - parent decision P001
- A Twilio account, number and carrier registration with its fees - operator actions, OA-8

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-sms.ts` | Create | Sender, webhook, signature check |
| `runtime/lib/channel.ts` | Modify | Name, descriptor, tier e |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel sms` |
| `runtime/lib/installer.ts`, `plist-render.ts`, `systemd-render.ts` | Modify | The SMS webhook job on loopback |
| `runtime/tests/channel-sms.vitest.ts` | Create | Signature, keyword and tier e cases with a fake Twilio |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | SMS setup, fees and the keyword rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | An inbound request with a missing or wrong `X-Twilio-Signature` is refused with 403 and never reaches the shared path. |
| REQ-002 | SMS never starts a run or chats, before or after a link. |
| REQ-003 | The webhook binds loopback only. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | Only a choice number answers; STOP, START, HELP and other words are ignored by the answer parser. |
| REQ-005 | A numbered answer from a linked number resolves its prompt once through the roster and lock path. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A forged signature is refused: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t signature` exits 0.
- **SC-002**: SMS never starts a run: `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t "no start"` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Operator action OA-8: Twilio account, number, A2P 10DLC registration and fees | No live check | A fake Twilio covers every requirement. |
| Risk | A spoofed number answers a prompt | High | Tier e answers only after a host-started link, the signature proves Twilio sent the request, and the roster check still applies. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Signature validation takes under 2 ms.

### Security
- **NFR-S01**: The auth token lives in the secrets store; message bodies are not logged.

### Reliability
- **NFR-R01**: A duplicate webhook delivery with the same message id is handled once through `seen/`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: An empty body: ignored, no reply.
- Maximum input: A long multi-segment reply: only a leading choice number counts.
- Failure path: Twilio retries the same delivery: the second is dropped by message id.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 12/25 | About 800 LOC over 9 files, tests included |
| Risk | 13/25 | Spoofable sender, inbound webhook, carrier rules |
| Research | 8/20 | Fees and registration rules drift; not re-checked |
| **Total** | **33/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What are the current A2P 10DLC fees? Sources conflict; the operator reads Twilio's pricing page under OA-8 before registering.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
