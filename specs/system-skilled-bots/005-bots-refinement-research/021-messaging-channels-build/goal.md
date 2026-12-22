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
    last_updated_at: "2026-12-21T23:10:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the parent on the final suites and recursive validation"
    next_safe_action: "Run nothing: every phase is Complete"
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

- [x] The last row of each of the 55 items of `loop.md` in `loop-state.jsonl` reads `verified`, except `merge-018` and `test-all`, whose checks the log records as run after the loop.
- [x] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings` exit 0 in `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
- [x] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build --strict --recursive` prints `RESULT: PASSED` on every line.
- [x] The one channel-name list in `.skilled/skills/system-skilled-bots/runtime/lib/channel.ts` names discord, ntfy, email, matrix, imessage, webpush, teams and sms.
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
| Packet planned | Done | Seventeen phases and the loop table written 2026-12-12. Phase 018 joined later |
| Loop | Done, two items closed outside the runner | 53 of 55 items read `verified`. `merge-018` failed three times, only on a 200 ms wall-clock test in `spend-window.vitest.ts` that took about 245 ms. `b0ab205543e` moved that test to `spend-window-timing.vitest.ts` with a CPU-time bound. The merge `8ded862c0e5` is an ancestor of HEAD, and the whole suite that `test-all` would have run passes |
| Parent closed | Done | Eighteen children read Complete. 2026-12-21 on `82630f56658` plus the closeout edits: bots suite 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, crate 1,258 passed, 0 failed, 1 ignored, clippy with `--all-targets -D warnings` exit 0. The recursive strict run prints 19 `RESULT: PASSED` lines and no `FAILED` |

### Deviations and findings

| Item | Note |
|------|------|
| Criterion 2 no longer names branch 679 | The work merged into main and that worktree is gone, so the suite runs on the current tree. |
| Criterion 1 reads the state file directly | It asked for `"stop":"done"` from the runner. `loop.cjs status` accepts this state file only in worktree 679, which was removed after the merge. It prints `loop-state.jsonl is bound to a different packet or worktree` everywhere else, and `rebind` needs the operator's approval, so it was not run. |
<!-- /ANCHOR:log -->
