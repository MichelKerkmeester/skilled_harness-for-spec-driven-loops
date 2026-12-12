---
title: "Goal: Messaging channels build"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "messaging channels build goal"
  - "messaging channels build loop"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive and the loop decision"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Messaging channels build

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The bots send queue survives sleep and long messages, each channel may do only what its sender proof allows, and the operator can be reached on Discord, ntfy, email, Matrix, iMessage, web push, Teams and SMS.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Cap: at most 3 rounds. No-progress exit: stop, report every open item and finding as a follow-up in the parent spec.md, and leave unmerged branches in place. |
| D2 | Each build writes only its own worktree `*-r021-NNN`, never this checkout. Only the coordinator's merge items change this checkout, one at a time. |
| D3 | Opus executors only, at the effort the loop table names. No executor runs in a bypass or skip-permission mode. |
| D4 | The queue stays at-most-once: only an allowlist of pre-connect failures retries, and an uncertain or timed-out send stays unknown. |
| D5 | Operator actions (accounts, tokens, terms, installs, fees, hostnames) are never loop items. A phase that needs one builds against local fakes. |
| D6 | One always-on Linux VM hosts the bots: webhooks use its existing HTTPS ingress, no relay is built, and iMessage runs only on an operator's Mac. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-offline-send-classification | `001-offline-send-classification/goal.md` |
| 002-channel-names-and-hygiene | `002-channel-names-and-hygiene/goal.md` |
| 003-per-chat-pacing | `003-per-chat-pacing/goal.md` |
| 004-per-part-cursor | `004-per-part-cursor/goal.md` |
| 005-channel-verb-policy | `005-channel-verb-policy/goal.md` |
| 006-prompt-escalation | `006-prompt-escalation/goal.md` |
| 007-discord-adapter | `007-discord-adapter/goal.md` |
| 008-ntfy-notify | `008-ntfy-notify/goal.md` |
| 009-ntfy-answers | `009-ntfy-answers/goal.md` |
| 010-email-channel | `010-email-channel/goal.md` |
| 011-degradation-ladder | `011-degradation-ladder/goal.md` |
| 012-reconcile-dead-letter | `012-reconcile-dead-letter/goal.md` |
| 013-matrix-adapter | `013-matrix-adapter/goal.md` |
| 014-imessage-host-mac | `014-imessage-host-mac/goal.md` |
| 015-web-push-pwa | `015-web-push-pwa/goal.md` |
| 016-teams-channel | `016-teams-channel/goal.md` |
| 017-sms-channel | `017-sms-channel/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build` prints `"stop":"done"`.
- [ ] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` on branch `worktrees/679-bots-claude-code-dark-match`.
- [ ] `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings` exit 0 in `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
- [ ] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build --strict --recursive` prints `RESULT: PASSED` on every line.
- [ ] The one channel-name list in `.skilled/skills/system-skilled-bots/runtime/lib/channel.ts` names discord, ntfy, email, matrix, imessage, webpush, teams and sms.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Packet planned | Done | Seventeen phases and the loop table written 2026-12-12; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The loop has not started |
<!-- /ANCHOR:log -->
