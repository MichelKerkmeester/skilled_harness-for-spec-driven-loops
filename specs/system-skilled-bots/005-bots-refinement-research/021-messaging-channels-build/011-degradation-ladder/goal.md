---
title: "Goal: Phase 11: degradation-ladder"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "degradation ladder goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/011-degradation-ladder"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the ten review findings and reran the gates"
    next_safe_action: "Coordinator reviews and merges into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 11: degradation-ladder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Rich output reaches every channel in the best form that channel can show, and the receipt says which.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Every rich part carries a mandatory fallback text. |
| D2 | A rejected rich form retries once as its fallback; it is never lost. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-format.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t ladder` exits 0.
- [x] `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | baseline on `BASE` = `4507185e285` (integration head, already the worktree's HEAD): 14 targeted test files 552 passed, exit 0. `npm run typecheck` exit 0. The builder brief forbids the whole suite in a build worktree |
| Measured behavior | Done | measured: re-run 2026-12-13 on `BASE`. `parse_mode` still absent from `channel-telegram.ts` (exit 1). Line drift in `channel.ts`: `ChannelIntentKind` 55 to 70, the capability type 114 to 201, `CAPABILITY_KEYS` 150 to 235, `INTENT_CAPABILITY` 217 to 457. `file` was still false for every transport |
| Build | Done | `channel-format.ts`, the `rich` field and part `form` in the queue, the ladder walk and outright-refusal fallback in the drain, Telegram HTML parse mode with a plain retry, Telegram and Slack uploads, `threadModel` on every descriptor |
| Final gates | Done | the 14 baseline files plus `channel-format.vitest.ts`, 584 passed, exit 0, no failure. Delta +32 over the 552 baseline, all new cases: 14 in `channel-format`, 7 in `channel-queue`, 8 in `channel-transports`, 1 in `channel-approval`, 2 in `channel-conformance` (its two file cells moved from refused to declared, net 0) |
| Review fixes | Done | ten findings fixed. 18 targeted files 685 passed, exit 0, in groups of 451 and 234, `channel-setup` included. `npm run typecheck` exit 0 |
| Merge with the integration branch | Done | branch head `018b7a49cbb` merged, five conflicts resolved keeping both sides. 19 targeted files, `channel-imessage` added: 489 passed (16 files, exit 0) and 234 passed (3 files, exit 0), 723 in all. `npm run typecheck` exit 0 |
| Second merge | Done | branch head `66e511a86bb` (ntfy answer buttons) merged, three conflicts resolved keeping both sides. 19 targeted files: 509 passed (16 files, exit 0) and 234 passed (3 files, exit 0), 743 in all. `npm run typecheck` exit 0 |
| Re-check fixes | Done | attachments folder links and hard links refused, the upload link queued from every path that ends an upload unknown, Teams form refusal needs the Bot Connector's error code. 19 files: 511 and 234 passed, 745 in all, both exit 0. `npm run typecheck` exit 0 |
| Third merge | Done | branch head `40d322e8696` (SMS, reconcile and dead letters) merged, eight conflicts resolved keeping both sides. 20 files: 561 and 249 passed, 810 in all, both exit 0, after one load timeout in `channel-link` that passed on rerun. `npm run typecheck` exit 0 |
| File-part resend | Done | a resent file part queues its fallback text naming the link and no upload. channel-queue, cli-channel, channel, channel-transports, command-assets and channel-link: 294 passed, 6 files, exit 0. The new test fails with the old resend text. `npm run typecheck` exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The fourth completion criterion and T010 name the whole suite. The builder brief keeps it for the coordinator's merge gate, so it waits for that merge |
| Telegram dialect | HTML parse mode rather than MarkdownV2, the dialect the research named, with three reserved characters instead of eighteen |
| Signal and WhatsApp transports | Named in the spec's file list but unchanged: the drain sends them the fallback text on the `numbered`, `plain` and `link` rungs, and their thread model lives in the descriptor in `channel.ts` |
| Producers | No run, reply or CLI verb emits a Markdown or file part yet. Only the buttons ladder runs in use today |
| D2 after the review | An entry with a landed part no longer falls back when a later part is refused: it ends `failed` with its landed parts on record, so the chat never shows content twice. An upload that may have landed ends `unknown` and its link follows as a separate message. Both follow the coordinator's review fix list |
| Discord and Teams | Not in the spec's file list. Each now names the one answer that refuses a form, because the fallback fires only on a listed answer and both draw buttons |
<!-- /ANCHOR:log -->
