---
title: "Feature Specification: Messaging channels build: send-queue hardening, a per-channel verb policy and new channels"
description: "The bots runtime turns every send after a sleep into a manual check, loses the rest of a long message after a partial send, lets any linked chat start runs, and reaches only four chat platforms. Seventeen phases harden the send queue, gate each channel's verbs by sender trust, and add Discord, ntfy, email, Matrix, iMessage, web push, Teams and SMS."
trigger_phrases:
  - "messaging channels build phase parent spec"
  - "bots messaging channels build"
  - "send queue hardening and new channels"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned seventeen phases and the build loop from the messaging channels research"
    next_safe_action: "Run the loop: build 001, 002, 003 and 005 first"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Messaging channels build: send-queue hardening, a per-channel verb policy and new channels

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-skilled-bots/005-bots-refinement-research |
| **Predecessor** | 017-messaging-channels-research |
| **Successor** | None |
| **Handoff Criteria** | Every child passes `validate.sh --strict` and its acceptance criteria, every child branch is in this checkout, and the runtime vitest suite, the bots-tui `cargo test` and clippy are green here |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots runtime has a sound local-first channel layer with five transports, but its send queue misbehaves on an ordinary laptop day. A wake from sleep or a Wi-Fi drop turns every queued Telegram, Slack and WhatsApp notice into `unknown`, which nothing retries. A long message that fails after its first chunk never sends the rest, and a backed-off message can be overtaken in its chat. Every linked chat may both answer and start runs, which is safe only while every channel proves its sender well. A prompt sent to two chats shows working buttons in the second that do nothing. And the operator can be reached only through four chat platforms.

### Purpose
The send queue survives sleep and long messages, each channel may do only what its sender proof allows, and the operator can be reached and answer on eight more channels.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level besides the decision record, the loop goal and the loop table. All detailed planning, task breakdowns, checklists and acceptance criteria live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Every recommendation in the research's ranked table, ranks 1 to 19, in its five build waves: send-queue hardening (ranks 1, 2, 3, 6, 7, 13, 14), the channel-name list (rank 8), policy (ranks 4 and 5), reach (ranks 9, 10, 11) and the long tail (ranks 12, 15 to 19).
- One build loop over the seventeen phases: build each in its own worktree, review it, merge it, then test everything together.

### Out of Scope
- A default conversation retention, the third clause of rank 7: the bots logic build (020) owns it as `channels.conversationDays` from the skilled integration research, rank 13.
- A self-hosted relay (research section 10a, option B), which is not a ranked row: the always-on Linux VM already has HTTPS ingress, so no relay is built (decision P001).
- Group-chat rules from research section 9 (refuse pairing from a group, a mention-only flag), which are not ranked rows and stay for a later packet.
- A per-actor or per-bot role split, which waits for an operator answer on whether teams are in scope.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `runtime/lib/channel.ts` | Modify | 002 to 017 | The one name list, descriptor fields (seen window, interval, tier, thread model), new channels |
| `runtime/lib/channel-queue.ts` | Modify | 001 to 004, 011, 012 | Offline refusal, retention, head-of-line gate, part cursor, ladder, reconcile |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts`, `channel-signal.ts` | Modify | 001 to 004, 011, 012 | Cause codes, timeouts, pacing, parts, formats, files |
| `runtime/lib/channel-approval.ts`, `channel-link.ts`, `conversation.ts` | Modify | 002, 005, 006, 009 | Dead-press reply, verb policy, holders, answer tokens |
| `runtime/lib/channel-discord.ts`, `channel-ntfy.ts`, `channel-email.ts`, `channel-matrix.ts`, `channel-imessage.ts`, `channel-webpush.ts`, `channel-teams.ts`, `channel-sms.ts` | Create | 007 to 017 | The new transports |
| `runtime/lib/installer.ts`, `plist-render.ts`, `systemd-render.ts`, `channel-setup.ts`; `.skilled/bin/bots.cjs` | Modify | 002, 006 to 017 | Listener jobs, setup verbs, the tunnel warning, the dead-letter verbs |
| `runtime/tests/` | Modify, Create | every phase | One test file per new transport, cases per fix |
| `skilled-bot-execution/references/messaging-channels.md`, `INSTALL-GUIDE.md` | Modify | every phase | The channel reference and setup steps |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-offline-send-classification/ | Offline-safe send classification by cause code, a send timeout, WhatsApp throttling by error code (rec #1 (defects D1 and D5) and #6 (defect D8); wave 1; S plus S) | Complete |
| 2 | 002-channel-names-and-hygiene/ | One channel-name list, queue and `seen/` retention, a reply for a dead press and for attachments, a quick-tunnel warning (rec #8, #7, #5 step one, #13 (defect D6) and #14; wave 1; five times S) | Complete |
| 3 | 003-per-chat-pacing/ | Per-chat send interval, spaced chunks, one head per chat in the drain (rec #2 (defect D4); wave 2; S-M) | Complete |
| 4 | 004-per-part-cursor/ | Queue entry schema v2 with a per-part cursor and receipts; resume at the failed part (rec #3 (defect D2); wave 2; M) | Complete |
| 5 | 005-channel-verb-policy/ | A trust tier per channel and default verbs: answer, start, chat (rec #4; wave 3; S) | Complete |
| 6 | 006-prompt-escalation/ | One prompt held by several chats, opt-in escalation, answered-via note (rec #5 step two; wave 3; M) | Complete |
| 7 | 007-discord-adapter/ | Discord over the Gateway: type 6 ack, resume across relaunches, identify counter (rec #9; wave 4; M) | Complete |
| 8 | 008-ntfy-notify/ | ntfy send-only notices: title and link, deny-all server (rec #10 first step (notify-only); wave 4; S) | Complete |
| 9 | 009-ntfy-answers/ | ntfy answer buttons through single-use tokens on a write-only reply topic (rec #10 second step (answer buttons); wave 4; M) | Complete |
| 10 | 010-email-channel/ | Answer-only email over IMAP IDLE and SMTP with a DKIM trust rule and a token (rec #11; wave 4; M) | Complete |
| 11 | 011-degradation-ladder/ | Mandatory fallback per rich part, Markdown dialects, file send, thread model (rec #12; wave 5; M-L) | Complete |
| 12 | 012-reconcile-dead-letter/ | Reconcile hook for unknown sends and a dead-letter view with resend and dismiss (rec #15; wave 5; M) | Complete |
| 13 | 013-matrix-adapter/ | Matrix for unencrypted rooms with an idempotent transaction id (rec #16; wave 5; M, L with end-to-end encryption) | Complete |
| 14 | 014-imessage-host-mac/ | Answer-only iMessage on an operator's Mac, gated on platform and a terms flag (rec #17; wave 5; M) | Complete |
| 15 | 015-web-push-pwa/ | A home-screen web push page with VAPID on `node:crypto` and token answers (rec #18; wave 5; M) | Complete |
| 16 | 016-teams-channel/ | Teams with a loopback webhook, Bot Framework token checks and Adaptive Cards (rec #19 (Microsoft Teams half); wave 5; L) | Complete |
| 17 | 017-sms-channel/ | Answer-only SMS through Twilio with a signed loopback webhook (rec #19 (SMS half, through Twilio); wave 5; M plus fees) | Complete |
| 18 | 018-channel-list-alignment/ | Every hand-written channel list aligned with the channel registry, listener health from every listener, and a drift guard test (channel-list audit, not a ranked row; after phases 010 to 013 and 017; M) | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh --strict` in its own worktree before its review starts
- A phase starts only after every phase it depends on is merged into this checkout (the handoff table below and the `after` column of `loop.md`)
- Each merge leaves the runtime vitest suite and the type check green in this checkout
- Parent spec tracks aggregate progress via this map
- Run `validate.sh --recursive` on the parent to validate all phases as an integrated unit

### Phase Handoff Criteria

Phases 001, 002, 003 and 005 depend on nothing and can start at once. Every other phase starts after the phases below.

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-offline-send-classification, 003-per-chat-pacing | 004-per-part-cursor | Each listed phase is merged into this checkout and its suites pass here | `merge-001`, `merge-003` verified in `loop-state.jsonl` |
| 002-channel-names-and-hygiene, 005-channel-verb-policy | 006-prompt-escalation | Each listed phase is merged into this checkout and its suites pass here | `merge-002`, `merge-005` verified in `loop-state.jsonl` |
| 001-offline-send-classification, 002-channel-names-and-hygiene, 003-per-chat-pacing | 007-discord-adapter | Each listed phase is merged into this checkout and its suites pass here | `merge-001`, `merge-002`, `merge-003` verified in `loop-state.jsonl` |
| 001-offline-send-classification, 002-channel-names-and-hygiene | 008-ntfy-notify | Each listed phase is merged into this checkout and its suites pass here | `merge-001`, `merge-002` verified in `loop-state.jsonl` |
| 005-channel-verb-policy, 006-prompt-escalation, 008-ntfy-notify | 009-ntfy-answers | Each listed phase is merged into this checkout and its suites pass here | `merge-005`, `merge-006`, `merge-008` verified in `loop-state.jsonl` |
| 002-channel-names-and-hygiene, 005-channel-verb-policy, 006-prompt-escalation | 010-email-channel | Each listed phase is merged into this checkout and its suites pass here | `merge-002`, `merge-005`, `merge-006` verified in `loop-state.jsonl` |
| 004-per-part-cursor | 011-degradation-ladder | Each listed phase is merged into this checkout and its suites pass here | `merge-004` verified in `loop-state.jsonl` |
| 004-per-part-cursor | 012-reconcile-dead-letter | Each listed phase is merged into this checkout and its suites pass here | `merge-004` verified in `loop-state.jsonl` |
| 001-offline-send-classification, 002-channel-names-and-hygiene, 003-per-chat-pacing | 013-matrix-adapter | Each listed phase is merged into this checkout and its suites pass here | `merge-001`, `merge-002`, `merge-003` verified in `loop-state.jsonl` |
| 002-channel-names-and-hygiene, 005-channel-verb-policy | 014-imessage-host-mac | Each listed phase is merged into this checkout and its suites pass here | `merge-002`, `merge-005` verified in `loop-state.jsonl` |
| 002-channel-names-and-hygiene, 005-channel-verb-policy | 015-web-push-pwa | Each listed phase is merged into this checkout and its suites pass here | `merge-002`, `merge-005` verified in `loop-state.jsonl` |
| 002-channel-names-and-hygiene, 005-channel-verb-policy | 016-teams-channel | Each listed phase is merged into this checkout and its suites pass here | `merge-002`, `merge-005` verified in `loop-state.jsonl` |
| 002-channel-names-and-hygiene, 005-channel-verb-policy | 017-sms-channel | Each listed phase is merged into this checkout and its suites pass here | `merge-002`, `merge-005` verified in `loop-state.jsonl` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:operator-actions -->
## OPERATOR ACTIONS

These are never loop items. Each dependent phase builds and passes its checks against local fakes, and only its live check waits for the action.

| ID | Action | Unblocks | Until then |
|----|--------|----------|------------|
| OA-1 | Create a Discord application and bot, open a DM or invite it to a server, and enter its token through `bots setup channel discord` | 007 live smoke | 007 runs against a fake Gateway and REST server |
| OA-2 | Pick an ntfy server: install one on the VM with `auth-default-access: deny-all`, or use an ntfy.sh account; create a user and an access token and enter it; install the phone app and subscribe; set the reply topic to anonymous write-only | 008 and 009 live checks | Both run against a fake ntfy server |
| OA-3 | Provide a mailbox with IMAP and SMTP access and an app password, name the mail server's authserv-id, and approve a mail library for the runtime's `package.json` | 010 real client binding and live check | 010 runs behind a mail client interface with a fake |
| OA-4 | Provide a Matrix bot account and access token, and say whether encrypted rooms are needed (that would need a crypto library approval) | 013 live check; an encryption follow-up | 013 runs against a fake homeserver and refuses encrypted rooms |
| OA-5 | Read Apple's terms and decide on iMessage automation; on a Mac, sign in to Messages, grant Full Disk Access to the node binary, and set `termsReviewed: true` | 014 on a Mac | 014 is built and tested on fixtures and refuses to start |
| OA-6 | Give the web push page an HTTPS hostname through the VM's named tunnel or TLS proxy (a DNS record), and install the page to the phone's home screen | 015 live push | 015 runs against encryption vectors and a fake push service |
| OA-7 | Create an Azure tenant and a single-tenant Azure Bot registration (may cost money), upload the Teams app package, enter the app id and secret, and give the webhook an HTTPS hostname | 016 live check | 016 runs against a local key set and a fake Bot Framework |
| OA-8 | Open a Twilio account, buy a number, register the A2P 10DLC brand and campaign (fees), enter the credentials, and give the webhook an HTTPS hostname | 017 live check | 017 runs against a fake Twilio |
| OA-9 | Optional: send a five-chunk message to an operator-owned Telegram or Slack test chat and log each status | Sizes 003's gain | 003 is built from the providers' documented limits |
| OA-10 | Answer whether per-actor roles (owner versus member, per bot) are in scope | A later packet | 005 keeps one roster role |
<!-- /ANCHOR:operator-actions -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Does a back-to-back multi-chunk send draw 429s, and from which chunk? Settled only by OA-9; phase 003 does not wait for it.
- Can a Discord session resume after a full process restart? UNKNOWN; phase 007 tests it against a fake server and the live answer waits for OA-1.
- Do Matrix clients default direct messages to encryption, and do web push action buttons work on iOS? Both UNKNOWN; phases 013 and 015 ship a safe fallback either way.
- Is iMessage automation allowed under Apple's terms? UNKNOWN until OA-5; phase 014 stays off until then.
<!-- /ANCHOR:questions -->

---

<!-- ANCHOR:follow-ups -->
## FOLLOW-UPS

None. `merge-018` stopped the loop on a wall-clock test that was later fixed, and the goal log records how it and `test-all` were closed.
<!-- /ANCHOR:follow-ups -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md, goal.md, and acceptance-criteria.md at Level 2
- **Decisions**: See `decision-record.md`
- **Loop**: See `goal.md` and `loop.md`
- **Source research**: See `../017-messaging-channels-research/research/research.md`
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
