---
title: "Implementation Summary: Phase 14: imessage-host-mac"
description: "iMessage is now an answer-only channel for an operator's Mac. It reads the Messages database read-only and posts through osascript, refuses to run off a Mac or before the operator's terms review, and has no path that starts a run."
trigger_phrases:
  - "imessage host mac implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/014-imessage-host-mac"
    last_updated_at: "2026-12-13T05:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the gated, answer-only iMessage transport against a fixture database and a fake sender"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-imessage.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/installer.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "How does the operator set termsReviewed? bots channel setup imessage prints the terms caveat and records termsReviewed: true on the config entry after a typed yes."
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 014-imessage-host-mac |
| **Completed** | 2026-12-13 |
| **Status** | Complete |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An operator who chooses to can now answer prompts from iMessage on their own Mac, and nothing iMessage sends can start a run.

### The gate

`imessage` joins the one channel-name list at tier e, with `sendText`, `receiveText` and `numberedReply` and nothing else. The new `lib/channel-imessage.ts` asks one gate at every listen, every poll and every send: the platform must be `darwin` and the channel's config entry must hold `termsReviewed: true`. A refusal names both conditions, for example `iMessage runs only on macOS (darwin) with termsReviewed: true in its channel config; this host is linux, so the transport stays off`. `bots channel listen imessage` prints it as `bots: imessage-gate-refused: ...` and exits 4, a send returns it as a non-retryable error that posted nothing, and a running listener whose flag is cleared stops at its next poll. The config reader now keeps an optional boolean `termsReviewed` on any entry and refuses one that is not a boolean, and the three writers that rebuilt an entry (link, unlink, the setup config step) now keep its other fields, so a link never resets the review.

### The poller

The listener opens the Messages database read-only through `better-sqlite3`, loaded on first use, every two seconds. It reads every row after a cursor kept in `channels/imessage/cursor.json`, 500 rows a page, in row order. A first poll starts after the newest row, so nothing already in the database answers a prompt. It skips the operator's own posts, the bot's among them, every group chat and any row with no text, and reads text that newer systems keep only in the archived attributed string. A lock Messages holds is tried again on the next poll and the cursor stays put, so nothing is lost. A database that cannot be opened for another reason stops the listener with the health reason `imessage-database-unreadable` and a line naming Full Disk Access and the node binary.

### Who may answer

A linked handle's typed number goes to `answerFromChat`, the same reply grammar, roster check and per-item lock every channel uses. A line from it that starts with `@` or `/reset` calls `mayStartFromChat(..., CHANNEL_DESCRIPTORS.imessage, 'start')`, which tier e refuses before the roster is asked, and the handle is told `This imessage chat lacks the start verb, so no run was started.` The module imports no request queue, so no path in it can queue a run. Any other line from the linked handle is that person's own chat and gets no answer. A handle with no link is read and dropped with no reply and no record, because anyone may text the operator. The one exception is a six-digit code while a link code is pending, which goes to `pairChat`.

### The sender

A post runs `/usr/bin/osascript` by `execFile`, never a shell, with a fixed eight-line script as `-e` arguments, then the handle and the text as the script's two arguments. Quotes or AppleScript in a message are data the script reads, never code. A handle must be a `+` number or an email address and may not start with a hyphen, so osascript never reads it as an option. Each part waits on the pacer first (one second per handle, since Apple names no rate) and then runs under the 30 second send timeout. A timeout may have landed, so it ends `unknown`. A binary that could not run and a non-zero exit posted nothing. The per-part cursor is honoured: a resumed send posts only the parts that did not land.

### Setup and the job

`bots channel setup imessage` walks platform, terms, config, probe, roster, the `listen:imessage` job and link. The platform step stops a non-Mac host before anything is written. The terms step prints three lines (terms UNKNOWN, posts go out as your Apple ID, Full Disk Access) and records `termsReviewed: true` only after a typed yes. The installer refuses `listen:imessage` under the systemd seams with `listen-platform-refused`, so it installs only as a launchd job. First run never offers iMessage.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-imessage.ts` | Created | The gate, the poller, the answer path, the osascript sender and the probe |
| `runtime/lib/channel.ts` | Modified | `imessage` in the name list, its capability row and tier e descriptor, `termsReviewed` on a config entry |
| `runtime/lib/channel-link.ts` | Modified | Link and unlink keep the rest of a config entry |
| `runtime/lib/channel-setup.ts` | Modified | The iMessage step table, the platform and terms steps, its probe and failure line, its removal line; the config step keeps the rest of an entry |
| `runtime/lib/installer.ts` | Modified | `listen:imessage` refused under systemd |
| `runtime/lib/first-run-setup.ts` | Modified | First run does not offer iMessage |
| `runtime/lib/delivery.ts` | Modified | `imessage` acknowledges a post |
| `.skilled/bin/bots.cjs` | Modified | The `listen` transport row, the usage line and a `refused` probe kind that exits 4 |
| `runtime/lib/README.md` | Modified | A module row and the setup edge |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 12 for iMessage, after the Discord, Teams and web push sections: the gate, the terms caveat, Full Disk Access, the live check; tier e names iMessage |
| `feature-catalog/operator-loop/messaging-channels.md`, `feature-catalog/scheduling/launchd-installer.md` | Modified | The listener channel lists name imessage |
| `runtime/tests/channel-imessage.vitest.ts` | Created | 19 cases over a fixture database and a fake sender |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | iMessage in the conformance matrix: four undeclared cases and one declared |
| `runtime/tests/channel.vitest.ts`, `channel-link.vitest.ts`, `import-closure.vitest.ts`, `installer.vitest.ts` | Modified | The one list, the interval and the tier name imessage; tier e refuses start and chat; its listener reaches no runner; the launchd-only job |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `715-r021-014` on branch `worktrees/715-r021-014`, fast-forwarded to the integration head `c236a8f2da6`, which holds siblings 001 to 005 and 008. Every test runs against a fixture database the test builds in a temp folder in the Messages shape (`handle`, `chat`, `message`, `chat_message_join`) and a recording sender in place of osascript. No command in this build opened, read or listed anything under the account's Messages folder, ran osascript, or launched any app. The one CLI run in the tests stops at the gate, before any database is opened. No terminal screen output changed, so no screenshots were retaken.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The gate is asked at every listen, poll and send, from the config as it reads now | Clearing the flag must stop the channel at once, and a drain on a host the gate refuses must post nothing |
| The terms review is recorded by a typed yes in setup | The operator reads the caveat and decides in one place; the config is never hand-edited, and setup prints all three risks before it asks |
| A handle with no link is dropped in silence | The bot posts as the operator's own Apple ID, so a stranger who texts the operator must never hear from it. Only a six-digit code while a link waits is answered |
| A linked handle's unaddressed line gets no answer | The linked handle is a person's own chat; only a line meant for a bot (`@` or `/reset`) is refused |
| The module has no run-queue import | Tier e already refuses the start, and with no enqueue path the rule cannot be lost by a later tier change |
| One second between posts to a handle | Apple publishes no rate. This is a judgment, and the descriptor comment says so |
| A first poll starts after the newest row | An old message must never answer a new prompt |
| The platform refusal for the job lives in the installer's preflight, not in `plist-render.ts` | The preflight knows which backend the seams are; the rendered launchd job has the same shape as every listener, so `plist-render.ts` needed no change |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `c236a8f2da6` | 14 files, 639 tests. The first run overlapped the first edit (3 failures naming `imessage`); a clean copy of `BASE` reran those two files at 40 passed, exit 0 |
| `tests/channel-imessage.vitest.ts` | PASS, 29 passed after the second re-check (19 at build, 23 after the first review, 27 after the first re-check) |
| `tests/channel-imessage.vitest.ts -t gate` | PASS, 4 passed |
| `tests/channel-imessage.vitest.ts -t "no start"` | PASS, 1 passed |
| `tests/channel-imessage.vitest.ts -t answer` | PASS, 3 passed |
| `tests/channel-imessage.vitest.ts -t injection` | PASS, 2 passed |
| `tests/channel-imessage.vitest.ts -t "not linked"` | PASS, 1 passed |
| `tests/channel-imessage.vitest.ts -t poll` | PASS, 8 passed |
| `tests/channel-imessage.vitest.ts -t "I/O guard"` | PASS, 1 passed |
| Each fix for R2, R3, R4, R5, R6 reverted in turn | The file fails 1, 1, 3, 1 and 1 tests, so each new case catches its defect |
| `tests/channel-imessage.vitest.ts -t fixture` | PASS, 1 passed |
| `tests/channel.vitest.ts -t "one list"` | PASS, 3 passed |
| `tests/installer.vitest.ts -t imessage` | PASS, 1 passed |
| The 15 targeted files, final state | PASS, 669 passed (baseline 639 plus 30 new), exit 0 |
| `npm run typecheck` | PASS, exit 0 |
| `rg -n "Library/Messages" .skilled/skills/system-skilled-bots/runtime/tests` | Prints nothing, exit 1 |
| Comment hygiene and secrets greps on the code diff | Both print nothing |
| `validate.sh --strict` on this folder | RESULT: PASSED |

### Review fixes

The review in `review/review.md` found four P1 and seven P2 items, all closed in this pass:

- **No silent real I/O.** The transport takes no default database and no default sender. Only `bots.cjs` names the real ones, through `realIMessageDatabasePath` and `realOsascriptSender`, and both throw `imessage-real-io-refused-under-test` when `VITEST`, `SKILLED_BOTS_TEST` or `NODE_ENV=test` is set. The opener checks the account's path again at open. Every channel test world sets `SKILLED_BOTS_TEST`, so a CLI child is refused too.
- **`--` before the arguments.** The script reads the handle and text from the end, so the separator is harmless either way.
- **A bare number only.** `NUMBERED_ANSWERS_ONLY` holds `imessage`, so a yes or no prompt asks for 1 or 2 and the out-of-range hint names the host. `yes`, `1st`, `1.5` and `1 sec` are chat. A number dated before the prompt it would answer is chat too.
- **iMessage rows only.** The poll reads `m.service = 'iMessage'`, so a forwarded SMS row never reaches a prompt.
- **The exact code only.** A stranger's line is compared to the pending code in constant time; any other six digits get silence, no record and no spent attempt. A handle that fails the handle pattern is never linked.
- **Clearer logs.** A wedged row is logged once, rows whose text cannot be read are counted, and `SQLITE_ERROR` reads as a schema change, not missing access. Setup asks for one terminal post first, so the macOS automation prompt is answered while the operator is there.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
### Re-check fixes

The re-check found one P1 and four P2 items, all closed:

- **Temp-only databases under a test runner.** The open-time check was an exact match on one path, which a symlink, a relative path, `//`, `/./`, another letter case or a moved `HOME` slipped past. Now, under any test marker, the opener makes the path absolute, resolves its parent folder and any existing file through every symlink, and refuses before the open anything that does not land inside the system temp folder. A refusal is thrown, never folded into a health flag.
- **Every spawned CLI child carries the marker,** through `isolatedEnv`.
- **Wrong codes count again.** A wrong six-digit guess spends one of the pending code's five attempts, silently and with no record per stranger, so after five guesses from anyone the code is gone.
- **A refused Messages I/O skips only iMessage** in `channel drain` and `channel send`; its entries stay queued with `no transport`.
- **A late reply answers only a prompt this handle was sent before it,** read from the handle's own holder entry with a minute of clock skew.

| Check | Result |
|-------|--------|
| The five named files: iMessage, conformance, channel, link, cli-channel | PASS, 159 passed, exit 0 |
| The 13 files that call `isolatedEnv` directly | PASS, 589 passed, exit 0 |
| `npm run typecheck` | PASS, exit 0 |

### Second re-check fixes

The second re-check was clean of P0 and P1 and named three P2 items, all closed because keeping the account's Messages out of every test is this child's point:

- **The open is the checked file.** Under a test marker the opener opens the path it resolved, not the string it was handed, then reads the file SQLite reports for the main database and refuses it unless its device and inode match the file the check found, before any other read. A `-wal`, `-shm` or `-journal` file beside the fixture that is a symlink is refused before and after the open.
- **The Library is out whatever TMPDIR says.** Under a test marker a path in the home folder's Library is refused, the home folder itself is refused unless it sits inside the temp folder, and a temp folder inside that Library is refused. The home folder is read from the account record and from HOME.
- **One marker for every spawned child.** `TEST_MARKER_ENV` in `tests/support.ts` is spread into `isolatedEnv`, the runner and channel worlds, and every hand-built CLI environment in `status`, `cli-ui`, `secrets` and `workflow`.

| Check | Result |
|-------|--------|
| iMessage, conformance, channel, link, cli-channel, status, cli-ui, secrets, workflow, installer, cli-run, cli-chat, import-closure | PASS, 592 passed, exit 0 |
| `npm run typecheck` | PASS, exit 0 |

### Catch-up cost

A catch-up test over 10,000 strangers' rows hit its 120 s timeout in a full suite run. Timed apart, the fixture insert took 100 ms and the poll 2,373 ms, so the cost was the transport's, and it matters in real use: every one of the operator's ordinary conversations is a stranger's row. The poll read a seen record, the whole links file and the links lock for every stranger's row; it now reads the links once per page and drops a stranger's row that cannot be a link code before any file is read (629 ms). Its chat-style lookup was a subquery per row, which scans the whole join table per row where `message_id` has no index of its own; the page's styles now come from one ranged query per page (14 ms). A snapshot that is out of date only sends a row down the full path, which reads the current state again. The snapshot is the set of `links.json` keys, looked up with the same key `resolveLink` uses, so the two cannot disagree about a link.

| Check | Result |
|-------|--------|
| Catch-up poll over 10,000 strangers' rows | 2,373 ms before, 629 ms with the link snapshot, 14 ms with the per-page styles query |
| `fixture.addMany(10_000)` | about 100 ms before and after, already one transaction |
| `-t "takes thousands"` alone | PASS, 1.3 s |
| Snapshot cases: mid-page link, page boundary at rows 500 and 501, chat joins | PASS, 3 tests; removing the re-read after a link fails the mid-page case |
| `channel-imessage`, `channel-conformance`, `channel-link` | PASS, 127 passed, exit 0 |
| `channel-imessage.vitest.ts` plus `channel-conformance.vitest.ts` | PASS, 109 passed, exit 0 |
| `npm run typecheck` | PASS, exit 0 |

## Known Limitations

1. **No live check ran, by design.** Operator action OA-5 holds it: read Apple's terms, sign in to Messages on the Mac, grant Full Disk Access to the node binary, run `bots channel setup imessage`, link a second handle and answer a parked prompt with `1`. Four facts wait on that run and are INFERRED until then: the AppleScript `send ... to participant ... of account whose service type = iMessage` form; the archived attributed string layout the text fallback reads; chat style 43 meaning a group; and macOS asking once for permission to control Messages.
2. **The whole suite was not run here.** The builder brief keeps the whole vitest suite for the coordinator's merge gate, so this build ran the 15 files that touch or import the changed modules.
3. **NFR-P01 is measured on an idle poll.** An idle poll over 10,000 rows takes under 100 ms. A poll that takes 10,000 new rows from strangers runs in the same test with no time bound, because it writes nothing per row.
4. **The receipt id is the transport's own.** Messages returns no id for a post, so a receipt carries `imessage-<16 hex>`. Nothing reads it back.
5. **Strangers can spend a pending link code.** Five wrong guesses from anyone drop the code, so the operator starts a new link. That is a nuisance, and it is the price of a bounded guess count with no record kept per stranger.
6. **The temp-folder check stats before it decides.** Under a test marker it resolves the folder of whatever path it is handed and stats the account's home folder, so a test naming a path elsewhere has that folder looked up, never a database opened there. `better-sqlite3` has no flag to refuse a symlink at open, so the swap check runs just after the open, before any read. Every test in this child names only paths under the temp folder or a missing folder beside it.

### Seams for the merge

- **Shared lines siblings also touch:** `CHANNEL_NAMES`, the capability matrix and descriptor rows in `lib/channel.ts`; `CHANNEL_ACKNOWLEDGES` in `lib/delivery.ts`; `LISTEN_TRANSPORTS` and the usage line in `bots.cjs`; the channel condition, `createProbe`, the `ProbeAnswer` union and `removalLines` in `lib/channel-setup.ts`; the matrix, conversation, edit-target and `conformanceTransport` rows in `tests/channel-support.ts`; the case counts in `tests/channel-conformance.vitest.ts`; the one-list string and tier map in `tests/channel.vitest.ts`; the filter in `tests/channel-link.vitest.ts`; `LISTENER_ENTRIES` in `tests/import-closure.vitest.ts`; the section numbering of `messaging-channels.md`.
- **A new kind for every transport's probe:** `bots.cjs` now reads a probe kind `refused` as exit 4 with `bots: <reason>: <detail>`. Another transport may reuse it for a gate of its own.
- **Config entries keep unknown-to-the-writer fields:** link, unlink and the setup config step spread the old entry. A sibling that adds a field to an entry inherits this.
- **First run skips iMessage by name.** A sibling that also wants to stay out of first run can extend that one filter in `first-run-setup.ts`.
<!-- /ANCHOR:limitations -->
