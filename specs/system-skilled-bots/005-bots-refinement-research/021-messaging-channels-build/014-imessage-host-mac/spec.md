---
title: "Feature Specification: Phase 14: imessage-host-mac"
description: "iMessage has no bot API; a Mac can read its own message database and send through Messages. This phase adds a macOS-only, answer-only iMessage transport that stays off until the operator has reviewed Apple's terms, and never runs on the Linux host."
trigger_phrases:
  - "imessage host mac"
  - "imessage chat db"
  - "imessage answer only"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: imessage-host-mac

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
| **Phase** | 14 of 17 |
| **Predecessor** | 013-matrix-adapter |
| **Successor** | 015-web-push-pwa |
| **Handoff Criteria** | On a Mac with the operator's terms flag set, a numbered reply from a linked handle answers a prompt; on Linux or without the flag the transport refuses to start; nothing ever starts a run from iMessage |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #17 (wave 5, effort M, risk Not rated in the research; judged High: no public API, Full Disk Access, the bot sends as the operator, terms UNKNOWN (parent decision P002)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: A transport that reads a copy-safe view of `chat.db` and sends through Messages on a Mac. It is gated twice: by platform and by an explicit operator flag. It never runs on the always-on Linux VM.

**Dependencies**:
- 002-channel-names-and-hygiene: the one channel-name list
- 005-channel-verb-policy: the tier e rule

**Deliverables**:
- `lib/channel-imessage.ts`: read-only polling of `chat.db` and sends through `osascript`
- A start gate: `darwin` plus `imessage.termsReviewed: true` in the channel config
- Tier e behaviour: answer only after a link, never start or chat
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is no iMessage channel and no public API for one. A Mac can read its Messages database with Full Disk Access and send through the Messages app, but the bot then sends as the operator's own Apple ID, a handle can be spoofed or recycled, and whether Apple's terms allow the automation is UNKNOWN. The operator's hosting target is a Linux VM, where none of this exists.

### Purpose
An operator who chooses to can answer prompts from iMessage on their own Mac, and nothing iMessage sends can start a run.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'imessage|chat\.db' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'imessage|chat\.db'
(exit 1)
$ rg -n 'better-sqlite3' package.json
15:    "better-sqlite3": "^12.11.1",
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No iMessage code exists; `better-sqlite3` is already a runtime dependency (package.json line 15), so reading `chat.db` needs no new package.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `imessage` to the one channel-name list at tier e.
- Refuse to start unless the platform is `darwin` and the channel config holds `termsReviewed: true`, with a message naming both conditions.
- Poll `chat.db` read-only through `better-sqlite3` for new messages from linked handles, keeping the last row id.
- Send notices and numbered choices through `osascript` with the text passed as an argument, never interpolated into the script.
- Answer only after a link, never start or chat, through phase 005's tier e rule.

### Out of Scope
- Running on the Linux VM - iMessage exists only on Apple hardware; the gate refuses it
- Reviewing Apple's terms - an operator decision, OA-5

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-imessage.ts` | Create | The gated transport |
| `runtime/lib/channel.ts` | Modify | Name, descriptor, tier e |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel imessage` with the gate |
| `runtime/lib/installer.ts`, `plist-render.ts` | Modify | A launchd job only |
| `runtime/tests/channel-imessage.vitest.ts` | Create | A fixture database built in the test, a stubbed `osascript` |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The gate, the terms caveat and Full Disk Access |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | The transport refuses to start on any platform other than `darwin`, and on `darwin` without `termsReviewed: true`. |
| REQ-002 | iMessage never starts a run or chats, before or after a link. |
| REQ-003 | The tests never open the real `chat.db`; they build a fixture database in a temp folder. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | A numbered reply from a linked handle answers a prompt through the roster and lock path. |
| REQ-005 | Message text reaches `osascript` only as an argument, so quotes or AppleScript in a message cannot run. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The gate refuses on Linux and without the flag: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t gate` exits 0.
- **SC-002**: iMessage never starts a run: `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t "no start"` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Operator action OA-5: terms review, a Mac with Messages and Full Disk Access | The transport never starts | It is built and tested against fixtures; it stays off until the operator sets the flag on a Mac. |
| Risk | A recycled or spoofed handle answers a prompt | High | Tier e: answer only after a host-started link code, never start; the roster check still applies. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One poll over a fixture database with 10,000 messages takes under 100 ms.

### Security
- **NFR-S01**: The database is opened read-only, and no message text is logged.

### Reliability
- **NFR-R01**: A locked database is retried on the next poll; nothing is lost because the last row id is kept.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No new rows: the poll returns with no work.
- Maximum input: Thousands of new rows after a long sleep: handled in row order, answers only for open prompts.
- Failure path: The database is missing or unreadable: the listener stops with a health flag naming Full Disk Access.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 12/25 | About 800 LOC over 8 files, tests included |
| Risk | 15/25 | No public API, terms unknown, sends as the operator |
| Research | 8/20 | Design inferred; facts not re-checked |
| **Total** | **35/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Is iMessage automation allowed under Apple's terms? UNKNOWN; the operator decides under OA-5, and the transport stays off until then.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
