---
title: "Feature Specification: Phase 15: web-push-pwa"
description: "A phone can get push notices from a small web app installed to its home screen, with no chat account and no store app. This phase adds a minimal web push app served by the host over HTTPS, sending a title and a link and taking answers through single-use tokens."
trigger_phrases:
  - "web push pwa"
  - "vapid push notice"
  - "home screen web app answers"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 15: web-push-pwa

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
| **Phase** | 15 of 17 |
| **Predecessor** | 014-imessage-host-mac |
| **Successor** | 016-teams-channel |
| **Handoff Criteria** | A push notice carries only a title and a link, an answer from the page with a valid single-use token resolves its prompt once, and a replayed token is refused |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #18 (wave 5, effort M, risk Not rated in the research; judged Medium, an operational risk (parent decision P002)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: A small installable page, its service worker, VAPID-signed encrypted push and a token-checked answer endpoint, all served by the host on loopback behind the existing HTTPS ingress. Answers only (tier d).

**Dependencies**:
- 002-channel-names-and-hygiene: the one channel-name list
- 005-channel-verb-policy: the tier d answer-only rule

**Deliverables**:
- A static page and service worker served by the host on a loopback port
- VAPID keys generated on the host and push payloads encrypted with `node:crypto`, no new package
- An answer endpoint that checks a single-use HMAC token bound to `itemId:choice`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is no web push channel. A home-screen web app can receive push on a phone without a chat account, but it needs an HTTPS address, and whether its notification action buttons work on iOS is UNKNOWN in the research. Like ntfy, it proves its sender only by a shared secret.

### Purpose
The operator's phone gets push notices from a page the host serves, and can answer from that page with nothing reusable in the notice.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'webpush|web-push|vapid' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'webpush|web-push|vapid'
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No web push, VAPID or push-subscription code exists in the runtime or the CLI.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `webpush` to the one channel-name list at tier d.
- Serve a minimal page and service worker on a loopback port; the operator exposes it through the existing named tunnel or TLS proxy.
- Generate VAPID keys on the host, store subscriptions in the channel's state folder, and send encrypted pushes carrying a title and a link.
- Render answer buttons on the page, posting `itemId:choice` with a single-use HMAC token; use notification action buttons only where the browser supports them.
- Pass every answer through the verb, roster and lock path.

### Out of Scope
- A native app or a direct APNs or FCM adapter - eliminated in the research: needs a native app and a signing identity
- Setting up the HTTPS hostname and installing the page on the phone - operator actions, OA-6

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-webpush.ts` | Create | Push sender, subscription store, answer endpoint |
| `runtime/lib/webpush-crypto.ts` | Create | VAPID signing and payload encryption with `node:crypto` |
| `runtime/assets/webpush/` | Create | The page, manifest and service worker |
| `runtime/lib/channel.ts` | Modify | Name, descriptor, tier d |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel webpush` |
| `runtime/lib/installer.ts` | Modify | The page server job on loopback |
| `runtime/tests/channel-webpush.vitest.ts` | Create | Crypto vectors, answer tokens, page server cases |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | Web push setup and the iOS caveat |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | A push payload carries a title and a link, never prompt text. |
| REQ-002 | An answer with a valid single-use token resolves its prompt once, and a replayed or forged token is refused. |
| REQ-003 | The page server binds loopback only. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | Payload encryption matches the published test vectors for web push message encryption. |
| REQ-005 | A web push answer passes the verb check (answer only) and the roster check. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A replayed answer token is refused: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t replay` exits 0.
- **SC-002**: Encryption matches the test vectors: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t vectors` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Operator action OA-6: an HTTPS hostname and the page on the phone's home screen | No live push | Crypto vectors and a fake push service cover every requirement. |
| Risk | Action buttons do not work on iOS | Med | The notice always carries a link to the page, where the answer buttons work. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Encrypting and signing one push takes under 20 ms.

### Security
- **NFR-S01**: VAPID private key and token key live in the secrets store; the page sets a strict content security policy.

### Reliability
- **NFR-R01**: An expired subscription (410) is removed and reported.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No subscriptions: the notice is queued as failed with a clear reason.
- Maximum input: Five devices subscribed: each gets one push.
- Failure path: The push service returns 410: the subscription is removed.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 14/25 | About 900 LOC over 10 files, tests included |
| Risk | 11/25 | Crypto written on `node:crypto`; exposure through existing ingress |
| Research | 7/20 | iOS action support UNKNOWN |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Do web push action buttons work on iOS? UNKNOWN; only a device test after OA-6 settles it, and the link to the page works either way.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
