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
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the ten review findings and reran the gates"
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

### After the review

The review in `review/review.md` found four P1 and six P2 issues, and a follow-up commit fixes all ten. The fallback now fires only when a transport says so. A send error gains `formRefused`, set only from each transport's own list of answers that prove nothing posted: on Telegram a 400 whose description names the markup, the keyboard or the length, and any refused upload; on Slack codes such as `invalid_blocks`, `invalid_arguments`, `too_many_attachments`, `msg_too_long` and `missing_scope`; on Discord a 400 with code 50035; on Teams a readable 400. Slack's `internal_error`, `fatal_error`, `request_timeout`, `service_unavailable` and every code the transport does not know now read as sends that may have landed. A 5xx, a timeout, a reset and a rate limit never take the fallback either. Only an entry none of whose parts landed falls back, and the fallback is written as posting before it posts.

A file part must now lie in the identity's attachments folder, `<identity>/channels/attachments/`, or in a caller root outside the state root, so the secret vault is never sent. The path itself may not be a link. The transport opens it once without following a link, checks that the opened file is the one it checked, and checks the cap on that descriptor. An upload gets the send timeout plus one second per 256 KiB. A Slack failure before the share sends the link at once. A Telegram upload or a Slack share that may have landed ends `unknown` and is never uploaded again, and its link follows as a message of its own, keyed `uploadlink-<key>`, that says the file may already be in the chat. Text past Telegram's 1,024-character caption follows as messages, and a Slack file receipt is the share's message ts. The shipped Slack manifest grants `files:write`. The Telegram renderer no longer puts code inside another span or a link inside a link, which Telegram's nesting rules forbid.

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
| `assets/channels/slack-app-manifest.yaml`, `assets/channels/README.md` | Modified | The `files:write` bot scope |
| `runtime/tests/channel-setup.vitest.ts` | Modified | The two upload methods map to `files:write` |
| `runtime/lib/channel-discord.ts`, `channel-teams.ts`, `channel-ntfy.ts` | Modified | Each names the one answer that refuses a form, so a buttons part there still falls back |
| `runtime/tests/channel-discord.vitest.ts`, `channel-teams.vitest.ts`, `channel-ntfy.vitest.ts` | Modified | Only the listed answer sets `formRefused` |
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
| The drain falls back only on an answer a transport lists as a refusal of the form | A send that may have landed must never post again, which the at-most-once rule requires. A final-looking answer is not proof: Slack documents that an internal error may have done part of the work. Each transport therefore names the answers that prove nothing posted, and anything off that list reads as may-have-landed |
| No fallback once a part landed | Posting the fallback after landed parts would show the chat the same content twice. The entry ends `failed` with the landed parts on record instead. This narrows D2 for the multi-part case, which the coordinator accepted in the review fix list |
| An upload that may have landed gets its link as a separate message | Uploading again could post the file twice, and ending `unknown` with nothing more would lose it. A new message with the link and a line saying the file may already be there keeps both rules. The upload timeout is scaled to the file's size rather than capped, so a large file on a slow link is not cut off at 30 seconds |
| A resumed message keeps the rung its parts planned | A message that fell to its fallback finishes as the fallback, and never mixes forms across parts |
| A YES or NO prompt on a text channel records `numbered` | Its fallback reads `Reply YES or NO.`, and a typed 1 or 2 answers it too, so the numbered rung is the honest name for what a chat may send back. The wording is unchanged |
| Upload calls are injected apart from the JSON fetch | The JSON fetch's body type stays a string, so no existing test fake changes. Slack's first upload step is form-encoded, as its method requires |
| A file part comes only from the attachments folder or a caller root outside the state root | The state root holds the secret vault, so a root that covers it can send a token. The queue checks at enqueue, and the transport checks again and reads through one descriptor, so a link swapped in later is refused |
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
| After the review fixes, 18 targeted files | The 15 files above plus `channel-setup`, `channel-link` and `approval-ladder`, run in two groups with a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`: 15 files 451 passed, exit 0, and `channel-transports`, `cli-channel`, `runner` 234 passed, exit 0. 685 in all, no failure. `channel-setup`'s scope test, red in the review, now passes. `npm run typecheck` exit 0 |
| After the merge with the integration branch | 19 targeted files with `channel-imessage` added: 489 passed (16 files, exit 0) and 234 passed (3 files, exit 0), 723 in all. `npm run typecheck` exit 0 |
| After the second merge, ntfy answer buttons included | The same 19 files: 509 passed (16 files, exit 0) and 234 passed (3 files, exit 0), 743 in all. `npm run typecheck` exit 0 |
| After the re-check fixes | The same 19 files, fresh logs: 511 passed (16 files, exit 0) and 234 passed (3 files, exit 0), 745 in all. `npm run typecheck` exit 0 |
| After the third merge, SMS and reconcile included | 20 files with `channel-sms` added: 561 passed (17 files, exit 0) and 249 passed (3 files, exit 0), 810 in all. A first run of the 17 lost one `channel-link` roster-lock case to a lock timeout between two child processes under load; that file passed alone (17 of 17) and the whole group passed on the rerun. `npm run typecheck` exit 0 |
| After the file-part resend fix | `channel-queue`, `cli-channel`, `channel`, `channel-transports`, `command-assets` (the reconcile and dead-letter files) and `channel-link`: 294 passed, 6 files, exit 0. With the old resend text restored, the new case failed, then the fix was put back. `npm run typecheck` exit 0 |
| `quality-gate.cjs --worktree` on the fix | `NO_BLOCKER_FOUND`, 0 findings |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED, after `repair-derived.cjs --apply` re-derived the graph metadata |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live check.** Telegram's parse mode, `sendDocument` and Slack's upload steps are checked against scripted fakes only. The request shapes follow the providers' documents, and a field a provider adds or renames is untested until a live send.
2. **No producer of Markdown or file parts.** The pipeline takes them, but no run, reply or CLI verb emits one yet, so in use today only the buttons ladder runs.
3. **Signal and WhatsApp send files as links.** signal-cli and WhatsApp can carry attachments, but this phase keeps them on the link rung as the spec says.
4. **The Markdown subset.** Bold, italic, strike, inline code, fenced code, links and headings. Lists, quotes and tables pass through as text in each dialect.

### After the re-check

The re-check found no P0 or P1 and three P2 items, each fixed in a follow-up commit. The attachments folder counts only when no folder from the state root down to it is a symbolic link, so a folder linked to the vault no longer passes, and a file with a second hard link is refused, by `lstat` at the check and by `fstat` on the opened descriptor. An entry that ends `unknown` while its file was uploading queues its `uploadlink-<key>` from every path that ends it: the send's own outcome, the start-of-drain sweep of an entry a stopped drain left posting, and a part found mid-send. The link is a new message, never a second upload, so at-most-once holds. Teams names a 400 a form refusal only when its JSON body carries the Bot Connector's error code, so a proxy's HTML 400 never takes the fallback.

### Seams for the merge

The integration branch with iMessage was merged into this worktree after the review fixes. The five conflicts were resolved keeping both sides: `channel-approval.ts` imports `promptSent` and `NUMBERED_ANSWERS_ONLY` and drops the button caps it no longer reads, `delivery.ts` passes the numbers-only argument to both `choiceBlock` calls, the iMessage descriptor declares `threadModel: 'none'`, and the conformance counts read 50 cases, 29 undeclared and 21 declared. SMS has not landed yet and folds in the same way. A second merge brought ntfy answer buttons: the approval index keeps the branch's `readChannelConfig` import, the conformance counts read 28 undeclared and 22 declared, ntfy names a 400 its one form refusal, and the ladder test now expects buttons on ntfy with `code` as its fallback rung. A third merge, after the re-check fixes, brought SMS and the reconcile and dead-letter build. Each part now records both its `form` and the `postedIn` target the reconcile reads, the drain computes that target once and passes the same thread to the intent, and a fallback's part carries it too. Slack keeps its upload calls beside the history reads, which share the form-encoded call. The SMS descriptor declares `threadModel: 'none'`, and the conformance counts read 55 cases, 32 undeclared and 23 declared. A resend of a dead letter queues the entry without its rich part. For a file part it now queues the fallback text, the one that names the link, rather than the caption alone, so a resend never re-uploads and never loses the file. The typed yes and at-most-once are unchanged.

- **Numbered-answers-only channels (iMessage and SMS, both in review).** Read from their branches: each adds `NUMBERED_ANSWERS_ONLY` to `channel.ts`, passes it as a third argument to `choiceBlock` in `delivery.ts`, and reads it in the reply grammar's M20 lines in `channel-approval.ts`. That folds into this ladder as the wording rule of the `numbered` rung, not a new rung or a parallel path: both channels declare no buttons and receive text, so `promptRung` sends them on `numbered`, the YES or NO line of their prompt reads `Reply 1 for YES or 2 for NO`, and their receipts read `numbered`. Neither branch touches `promptForm` or `takesTypedReply`, so nothing there clashes. At the merge, keep their `choiceBlock(item, form, NUMBERED_ANSWERS_ONLY[entry.channel] === true)` line and pass the same third argument to the `choiceBlock(item, 'text')` call that builds this phase's fallback on the next line, so a future channel that both draws buttons and takes only numbers gets a numbered fallback too. In the `channel-approval.ts` import line, keep `NUMBERED_ANSWERS_ONLY` and drop `BUTTON_COUNT_MAX`, `BUTTON_LABEL_MAX` and `drawnButtonLabels`, which this phase no longer uses there.
- **New descriptors must declare `threadModel`.** `ChannelDescriptor.threadModel` is required, so a sibling's new descriptor row fails the type check until it names one (iMessage, SMS and Matrix would take `none`, or `native-thread` for Matrix threads if that sibling posts in them). The conformance suite's `THREAD_DESIGN` table needs the same row, or the `thread` case fails.
- **Capability rows.** Telegram and Slack now declare `file`. The design matrix in `channel-support.ts` and the counts in `channel-conformance.vitest.ts` read 45 cases, 25 undeclared and 20 declared. A sibling that adds a channel adds five cases on top of these counts.
- **Markdown dialects.** A new channel with a dialect adds one row to `MARKDOWN_DIALECT` in `channel-format.ts`. Matrix would take HTML. Every channel with no row sends the plain fallback.
- **Likely conflicts.** `channel.ts` (descriptor rows, capability rows), `channel-queue.ts` (the drain's send block, now one `runSend`), `channel-approval.ts` (`takesTypedReply`, `readEscalationTarget`), `delivery.ts` (the prompt text block), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows and counts), `messaging-channels.md` (two new subsections under section 1 and the version line).
<!-- /ANCHOR:limitations -->
