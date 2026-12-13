---
title: "Feature Specification: Phase 10: email-channel"
description: "Email reaches every operator, but its sender is easy to forge. This phase adds an answer-only email channel over IMAP IDLE and SMTP that trusts only the operator's own mail server's authentication verdict plus a per-prompt token."
trigger_phrases:
  - "email channel"
  - "imap idle"
  - "authentication results dkim"
  - "answer only email"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: email-channel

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
| **Phase** | 10 of 17 |
| **Predecessor** | 009-ntfy-answers |
| **Successor** | 011-degradation-ladder |
| **Handoff Criteria** | An emailed answer with an aligned `dkim=pass` from the operator's own authserv-id and a valid token resolves its prompt; a forged header or a missing token is refused |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #11 (wave 4, effort M, risk Not rated in the research; judged Medium because From can be spoofed (parent decision P002)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: An email transport for notices and numbered-reply answers. Email never starts a run or chats (tier c). The mail client library is behind an interface until the operator approves the dependency.

**Dependencies**:
- 002-channel-names-and-hygiene: the one channel-name list
- 005-channel-verb-policy: the tier c answer-only rule
- 006-prompt-escalation: holders, so email can sit beside a chat

**Deliverables**:
- `lib/channel-email.ts`: SMTP send and IMAP IDLE receive behind an injected mail client interface
- An answer parser that trusts only the topmost Authentication-Results from the operator's authserv-id with aligned `dkim=pass`
- A per-prompt token in each notice, required in the reply
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is no email channel. A From header proves nothing, and an Authentication-Results header "contains no integrity or validation mechanism of its own", so only the instance the operator's own server added can be trusted. An email answer path without that rule and a per-prompt token would let anyone who can send mail answer prompts.

### Purpose
The operator can answer a prompt by replying to an email, and a forged email cannot.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'imap|smtp|email' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'imap|smtp|email'
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No email, IMAP or SMTP code exists in the runtime or the CLI.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `email` to the one channel-name list at tier c (answer only).
- Send notices over SMTP with a per-prompt token and numbered choices.
- Receive over IMAP IDLE, re-issued every 29 minutes, through an injected client interface.
- Accept a reply only when the topmost Authentication-Results carries the operator's configured authserv-id with an aligned `dkim=pass`, and the body holds the prompt's token and a valid choice number.
- Let email hold a prompt beside a chat through phase 006.

### Out of Scope
- Adding a mail library to `package.json` - an install, so an operator approval (OA-3); until then the interface has a test fake only
- HTML mail and attachments - phase 011 covers rich parts

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-email.ts` | Create | Transport, mail client interface, answer parser |
| `runtime/lib/channel.ts` | Modify | Name, descriptor, tier c |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel email` |
| `runtime/lib/installer.ts` | Modify | The email listener job |
| `runtime/tests/channel-email.vitest.ts` | Create | Header trust, token and IDLE cases with a fake client |
| `runtime/tests/fixtures/email/` | Create | Raw messages: genuine, forged header, wrong authserv-id, no token |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | Email setup and the trust rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | A reply resolves its prompt only with the topmost Authentication-Results from the configured authserv-id showing aligned `dkim=pass`. |
| REQ-002 | A reply without the prompt's token, or with another prompt's token, is refused. |
| REQ-003 | Email never starts a run or chats. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | IDLE is re-issued every 29 minutes and a dropped connection reconnects. |
| REQ-005 | Email can hold a prompt beside a chat and receives the answered-via note. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A forged Authentication-Results below the operator's own is ignored: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t forged` exits 0.
- **SC-002**: A genuine reply with the token resolves once: `npx vitest run --no-coverage tests/channel-email.vitest.ts -t genuine` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | A mail client library | The transport cannot talk to a real server | An injected interface with a fake; the real binding lands after OA-3. |
| Risk | A mail server that does not strip forged Authentication-Results | High | Trust only the topmost instance with the operator's authserv-id, and require the token as a second factor. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A reply is answered within one IDLE wake under the fake client.

### Security
- **NFR-S01**: Mail credentials come from the secrets store; message bodies are not logged.

### Reliability
- **NFR-R01**: A reconnect after a drop re-reads unseen messages once.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A reply with no body text is refused with no answer.
- Maximum input: A thread of 50 replies: only the first valid one answers.
- Failure path: IMAP drops during IDLE: reconnect and re-read unseen.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 14/25 | About 1,000 LOC over 10 files, tests included |
| Risk | 14/25 | Spoofable sender, header trust |
| Research | 6/20 | RFCs confirmed; design inferred |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which mail library and which authserv-id? Operator decisions under OA-3; the interface and the config field do not depend on the answer.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
