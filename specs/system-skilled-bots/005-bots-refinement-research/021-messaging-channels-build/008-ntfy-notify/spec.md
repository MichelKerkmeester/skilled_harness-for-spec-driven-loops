---
title: "Feature Specification: Phase 8: ntfy-notify"
description: "The operator has no way to be reached on the phone without a chat-platform account. This phase adds ntfy as a send-only delivery target that posts a minimal title and a deep link, never prompt text, to a private topic on a deny-all server."
trigger_phrases:
  - "ntfy notify"
  - "ntfy delivery target"
  - "phone push notify only"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: ntfy-notify

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 17 |
| **Predecessor** | 007-discord-adapter |
| **Successor** | 009-ntfy-answers |
| **Handoff Criteria** | A delivery to `ntfy` posts a title and a deep link with the access token in the header and no prompt text, and refuses a server that is not deny-all |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #10 first step (notify-only) (wave 4, effort S, risk Medium (a topic leak exposes prompt text)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: Send-only delivery: no inbound, no buttons. Answer buttons are phase 009.

**Dependencies**:
- 001-offline-send-classification: the offline refusal for a notice that never left
- 002-channel-names-and-hygiene: the one channel-name list

**Deliverables**:
- `lib/channel-ntfy.ts`: one authenticated POST per notice to a private topic
- `ntfy` in the channel-name list at tier d with only `sendText`
- A body that carries a title and a deep link, never the prompt text
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The runtime reaches the operator only through chat platforms, so an operator with no Telegram, Slack, Signal or WhatsApp account gets nothing on the phone. ntfy is self-hostable and needs no account on a chat platform, but its default lets everyone read and write any topic, so a careless notice would leak prompt text.

### Purpose
The operator's phone gets a short notice with a link, from a private topic, with nothing in the notice worth leaking.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'ntfy' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'ntfy'
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No ntfy name or file exists in the runtime or the CLI.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `ntfy` to the one channel-name list at tier d with only the `sendText` capability, and as a delivery target.
- POST a title and a deep link to the configured topic with an access token from the secrets store in the `Authorization` header.
- Check the server's access setting once at setup and refuse a server whose anonymous default allows reading.
- Document that iOS delivery from a self-hosted server goes through the ntfy.sh upstream carrying only "New message".

### Out of Scope
- Answer buttons - phase 009
- Running or installing an ntfy server - an operator action, OA-2 in the parent spec

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-ntfy.ts` | Create | The send-only transport |
| `runtime/lib/channel.ts`, `runtime/lib/delivery.ts` | Modify | Name, descriptor, tier d, delivery target |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel ntfy` with the deny-all check |
| `runtime/tests/channel-ntfy.vitest.ts` | Create | Fake ntfy server cases |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | ntfy setup and the iOS note |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-001 | A notice to `ntfy` sends a title and a deep link and no prompt text. | `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t "no prompt text"` exits 0 and asserts the body against the prompt |
| REQ-002 | The access token goes only in the `Authorization` header, never in the body, the URL or a log line. | `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t token` exits 0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-003 | Setup refuses a server whose anonymous default allows reading. | `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t ntfy` exits 0 with a deny-all and an open fake server |
| REQ-004 | A pre-connect failure leaves the notice queued, through the phase 001 allowlist. | `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t offline` exits 0 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A notice carries no prompt text: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t "no prompt text"` exits 0.
- **SC-002**: Setup refuses an open server: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t ntfy` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Operator action OA-2: an ntfy server or account, a user and a token | No live check | A fake ntfy server covers every requirement. |
| Risk | A topic leak exposes what the notice says | Med | The notice carries only a title and a link, and the server must be deny-all. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Self-host on the VM or use ntfy.sh? An operator choice (OA-2); the transport takes a base URL either way.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Goal**: See `goal.md`
