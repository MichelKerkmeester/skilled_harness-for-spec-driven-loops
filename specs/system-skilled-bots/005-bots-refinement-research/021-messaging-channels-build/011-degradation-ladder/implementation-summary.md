---
title: "Implementation Summary: Phase 11: degradation-ladder"
description: "Every rich part now carries a mandatory fallback, the drain sends each part on the best rung of its ladder and records the form on the part receipt, Telegram renders Markdown in its HTML parse mode with a plain retry, Telegram and Slack upload files, and every adapter declares one thread model."
trigger_phrases:
  - "degradation ladder implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/011-degradation-ladder"
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the ladder, dialects, uploads and thread models"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-format.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Which Telegram parse mode? HTML, the dialect the research named, whose only reserved characters are the three an HTML escape covers."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 011-degradation-ladder |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `4507185e285` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The new `lib/channel-format.ts` owns the ladder. A buttons part walks `buttons`, `numbered`, `code`. The `buttons` rung needs the channel to declare buttons, the prompt to fit `BUTTON_COUNT_MAX` and every drawn label to fit `BUTTON_LABEL_MAX`. The `numbered` rung needs a channel a chat can type back on, and `code` is left for a channel that receives nothing, where the fallback ends with `Answer it on the host: bots answer <item> <your answer>`. A Markdown part walks `markdown`, `plain`, and a file part walks `upload`, `link`. The existing `promptForm` in the queue and `takesTypedReply` in the approval index now read the buttons rung, so the button-count cap and the label cap are rungs of the one ladder, not a second rule. Each of the two keeps its old answer for every input.

The queue entry gains an optional `rich` field: the kind, a mandatory fallback text and, on a file part, the resolved path. `enqueueChannel` refuses a rich part with no fallback or a blank one (`queue-fallback-missing`), a buttons part with no item (`queue-rich-invalid`) and a file outside the state root or a root the caller passes (`queue-file-refused`, after every symbolic link is resolved). Each part gains an optional `form` that names the rung it went out on. The drain walks the ladder for a fresh message, keeps the planned rung for a resumed one, and records the form as each part lands. A rich rung the platform refuses outright goes out once more in the same pass as its fallback. Outright means nothing landed, no retry is due and the transport was reached. The fallback is cut fresh by the transport and its parts follow any landed ones. A send that may have landed, a rate limit and an offline send keep their old paths. A part with no `form` reads as plain, so an entry written before this phase drains as it did.

Delivery queues a parked run's buttons prompt with its text form as the fallback, and an escalation target that draws buttons carries the same fallback through the approval index. The rewrite of an answered prompt reads the form its last part landed in, so a prompt that fell to its text form is rewritten from that text.

Telegram renders a Markdown part chunk by chunk in its HTML parse mode, escaping `&`, `<` and `>`. A chunk the provider refuses with a 400 goes out once more as stripped plain text, and only that part's form reads `plain`. Slack renders Markdown to mrkdwn before its cut. Discord passes Markdown through as written. Every other channel sends the fallback. Telegram uploads a file with `sendDocument` (50 MB cap) and Slack with `files.getUploadURLExternal`, a raw POST of the bytes, then `files.completeUploadExternal` (1 GB cap). Each transport re-checks the path against its allowed roots before it reads a byte, and both now declare `file`. Every other channel sends a file part's fallback, its link or host path.

Every descriptor declares one `threadModel`: Slack `native-thread`, Telegram `forum-topic`, every other channel `none`. The queue's list of threaded channels is derived from it, so the model decides where a delivery target names a thread.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-format.ts` | Created | The ladder, the Markdown renderers and strip, the file check |
| `runtime/lib/channel.ts` | Modified | `markdown` and `filePath` on the intent, the form on `SendCursor.landed`, `ThreadModel` on the descriptor, `file` for Telegram and Slack |
| `runtime/lib/channel-queue.ts` | Modified | The `rich` field, the enqueue checks, the ladder walk, the outright-refusal fallback, the part form, `promptSent`, threaded channels from the descriptors |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts` | Modified | Markdown in the dialect, the Telegram plain retry, file uploads through an injected `upload` call, `fileRoots` |
| `runtime/lib/channel-approval.ts` | Modified | `takesTypedReply` reads the ladder, an escalation target's fallback, the rewrite from the form that went out |
| `runtime/lib/delivery.ts` | Modified | A buttons prompt carries its text form as the fallback |
| `runtime/lib/README.md` | Modified | The module row |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | The ladder table and the thread table |
| `runtime/tests/channel-format.vitest.ts` | Created | 14 cases: dialects, two fast-check properties, the ladder walk, the file check, Telegram's parse mode end to end |
| `runtime/tests/channel-queue.vitest.ts`, `channel-transports.vitest.ts`, `channel-approval.vitest.ts`, `channel-conformance.vitest.ts` | Modified | 7, 8, 1 and 2 new cases, plus the file cells of the conformance matrix |
| `runtime/tests/channel-support.ts`, `channel.vitest.ts` | Modified | The fake platform answers uploads, the design matrix and the capability row say `file` for Telegram and Slack |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was fast-forwarded to `4507185e285` (already there), and 14 targeted test files and the type check ran before the first edit. The format module and the queue came first, then the two transports, then delivery and the approval index, each checked with its targeted file. No provider was contacted: every case runs against scripted fetches, the shared fake platform or the fake transport.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Telegram uses the HTML parse mode, not MarkdownV2 | The research named `telegram-html`. HTML reserves three characters and MarkdownV2 eighteen, so an escaping slip is far less likely, and every tag the renderer emits wraps text it rendered itself, so its output is well formed for any input. A property test checks that over 500 random inputs |
| Each Telegram chunk is rendered on its own | A tag never spans two messages, and the visible text of a chunk is never longer than its source, so the byte cut still holds |
| The drain falls back only on an outright refusal | A send that may have landed must never post again, which the at-most-once rule requires. A rate limit and an offline send already retry the rich form later |
| The fallback is posted whole after any landed parts | Re-cutting the fallback at the landed prefix could pass the chunk cap. Posting it whole may repeat a long prompt's body in the rare case where an early part landed and the buttons were refused, but nothing is lost and the rewrite of the answered prompt rebuilds the same last message |
| A resumed message keeps the rung its parts planned | A message that fell to its fallback finishes as the fallback, and never mixes forms across parts |
| A YES or NO prompt on a text channel records `numbered` | Its fallback reads `Reply YES or NO.`, and a typed 1 or 2 answers it too, so the numbered rung is the honest name for what a chat may send back. The wording is unchanged |
| Upload calls are injected apart from the JSON fetch | The JSON fetch's body type stays a string, so no existing test fake changes. Slack's first upload step is form-encoded, as its method requires |
| A file part is checked at enqueue and again in the transport | The queue refuses a path outside the allowed roots before it is stored, and the transport re-resolves the path, so a symbolic link swapped in later is still refused |
| No caller emits Markdown or file parts yet | The queue, drain and transports take them, but run notices stay plain text. Turning a run's message into Markdown changes how every notice reads, which is a product choice this phase does not make |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, 14 targeted files on `4507185e285` | 552 passed, exit 0. `npm run typecheck` exit 0 |
| Final, the same 14 files plus `channel-format.vitest.ts` | 584 passed, exit 0, no failure. Delta +32 over the 552 baseline, all new cases: 14 in `channel-format`, 7 in `channel-queue`, 8 in `channel-transports`, 1 in `channel-approval`, 2 in `channel-conformance` (its two file cells moved from refused to declared, net 0) |
| AC filters | `channel-queue -t fallback` 7 passed, `channel-transports -t ladder` 8 passed, `channel-format -t telegram` 7 passed, `channel-transports -t file` 6 passed, `-t "file path"` 1 passed, `channel-conformance -t thread` 8 passed, `channel-format -t property` 2 passed, all exit 0. A filter also matches its describe name, so `fallback` and `ladder` count every case of the new describe blocks |
| Property test fails on a broken escape | With the `<` escape removed, `-t property` failed after 8 runs. Restored and green |
| NFR-P01, one 4,000-character render | 0.25 ms for a mixed message. The worst inputs tried, 4,000 characters of lone `*`, `_` or `[` markers, took 0.6 to 1.4 ms after a linear-scan fix (17 ms before) |
| `npm run typecheck` | exit 0 |
| `quality-gate.cjs` on the eight changed code files | `NO_BLOCKER_FOUND`, 0 findings |
| Comment hygiene and the secret-literal pattern on the diff, new files included | no match, exit 1 |
| Whole suite | Not run here. The builder brief keeps it for the coordinator's merge gate |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED, after `repair-derived.cjs --apply` re-derived the graph metadata |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live check.** Telegram's parse mode, `sendDocument` and Slack's upload steps are checked against scripted fakes only. The request shapes follow the providers' documents, and a field a provider adds or renames is untested until a live send.
2. **No producer of Markdown or file parts.** The pipeline takes them, but no run, reply or CLI verb emits one yet, so in use today only the buttons ladder runs.
3. **Signal and WhatsApp send files as links.** signal-cli and WhatsApp can carry attachments, but this phase keeps them on the link rung as the spec says.
4. **The Markdown subset.** Bold, italic, strike, inline code, fenced code, links and headings. Lists, quotes and tables pass through as text in each dialect.

### Seams for the merge

- **Numbered-answers-only channels (iMessage and SMS, both in review).** Read from their branches: each adds `NUMBERED_ANSWERS_ONLY` to `channel.ts`, passes it as a third argument to `choiceBlock` in `delivery.ts`, and reads it in the reply grammar's M20 lines in `channel-approval.ts`. That folds into this ladder as the wording rule of the `numbered` rung, not a new rung or a parallel path: both channels declare no buttons and receive text, so `promptRung` sends them on `numbered`, the YES or NO line of their prompt reads `Reply 1 for YES or 2 for NO`, and their receipts read `numbered`. Neither branch touches `promptForm` or `takesTypedReply`, so nothing there clashes. At the merge, keep their `choiceBlock(item, form, NUMBERED_ANSWERS_ONLY[entry.channel] === true)` line and pass the same third argument to the `choiceBlock(item, 'text')` call that builds this phase's fallback on the next line, so a future channel that both draws buttons and takes only numbers gets a numbered fallback too. In the `channel-approval.ts` import line, keep `NUMBERED_ANSWERS_ONLY` and drop `BUTTON_COUNT_MAX`, `BUTTON_LABEL_MAX` and `drawnButtonLabels`, which this phase no longer uses there.
- **New descriptors must declare `threadModel`.** `ChannelDescriptor.threadModel` is required, so a sibling's new descriptor row fails the type check until it names one (iMessage, SMS and Matrix would take `none`, or `native-thread` for Matrix threads if that sibling posts in them). The conformance suite's `THREAD_DESIGN` table needs the same row, or the `thread` case fails.
- **Capability rows.** Telegram and Slack now declare `file`. The design matrix in `channel-support.ts` and the counts in `channel-conformance.vitest.ts` read 45 cases, 25 undeclared and 20 declared. A sibling that adds a channel adds five cases on top of these counts.
- **Markdown dialects.** A new channel with a dialect adds one row to `MARKDOWN_DIALECT` in `channel-format.ts`. Matrix would take HTML. Every channel with no row sends the plain fallback.
- **Likely conflicts.** `channel.ts` (descriptor rows, capability rows), `channel-queue.ts` (the drain's send block, now one `runSend`), `channel-approval.ts` (`takesTypedReply`, `readEscalationTarget`), `delivery.ts` (the prompt text block), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows and counts), `messaging-channels.md` (two new subsections under section 1 and the version line).
<!-- /ANCHOR:limitations -->
