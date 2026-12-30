---
title: "Tasks: Phase 13: chats-not-kept"
description: "Ordered build tasks for the chats.notKept feature flag and the per-chat switch that keeps chat text only while the chat is open."
trigger_phrases:
  - "chats not kept tasks"
  - "phase 13 chats not kept tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept"
    last_updated_at: "2026-12-30T07:46:26Z"
    last_updated_by: "spec-writer"
    recent_action: "Amended the spec with the two operator answers"
    next_safe_action: "Wait for the operator's yes to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "013-chats-not-kept"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions:
      - "Does a not kept chat remember its lines while it is open. Yes, and they are gone after one quiet hour or on closing"
      - "Is the session file of the AI tool deleted. Yes for Pi and Claude Code, the other three tools keep theirs and the screen says so"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: chats-not-kept

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

`B` is `.skilled/skills/system-skilled-bots` and `C` is `.skilled/skills/system-skilled-bots/backend`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the feature flag does not exist yet (`$B/backend/lib/repo-config.ts`). Verify: `rg -n "notKept" .skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` prints nothing and exits 1.
- [ ] T002 Confirm the cleanup functions to reuse exist (`$B/backend/lib/conversation.ts`). Verify: `rg -n "export function removeConversation|function clearKeptBlocks" .skilled/skills/system-skilled-bots/backend/lib/conversation.ts` prints 2 lines.
- [ ] T003 Record the baseline suites on macOS and Linux (`$C`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test` exits 0 on macOS and on Linux.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add the `chats.notKept` boolean flag, default false, and refuse unknown keys in the block (`$B/backend/lib/repo-config.ts`). Note that turning the flag on asks for a new approval of the bots of that repository because the approval covers `bots/config.json` through `configDigest`. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/repo-config.vitest.ts` exits 0.
- [ ] T005 Add the `chatNotKept` and `chatOpen` folders to the identity state paths (`$B/backend/lib/state-root.ts`). Verify: `rg -n "chatNotKept|chatOpen" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints 4 lines or more.
- [ ] T006 Add the per-conversation switch read, write and remove helpers, the `/not-kept` command parser beside `resetCommand`, the `notKept` and `notKeptAvailable` payload fields and the append and title gates. Keep an existing switch active when the flag is off (`$B/backend/lib/conversation.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/conversation.vitest.ts` exits 0.
- [ ] T007 Keep the question, options, answer and approved action of an approval item. Clear the `prompt`, `basePrompt` and `earlier` copies when the question closes and say on screen that an open question keeps them until then (`$B/backend/lib/needs-you.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/needs-you.vitest.ts` exits 0.
- [ ] T008 Add `chat --not-kept on`, `off` and the bare report form, the flag-off refusal for a kept chat, the allowed off switch for a not kept chat with the flag off, the child-run refusal, the CLI visible line and the append gates at both human append sites (`.skilled/bin/bots.cjs`). Verify: `rg -n -- "--not-kept" .skilled/bin/bots.cjs` prints 6 or more lines.
- [ ] T009 Write the line of a not kept chat to the open file and not to the conversation (`$B/backend/lib/channel-terminal.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cli-chat.vitest.ts` exits 0.
- [ ] T010 Render the prompt from the open file at dispatch, write the reply there only while its message stands, hand the reply back in every case, clear the request prompt after it and add the `notKept` request key (`$B/backend/lib/request-drain.ts`, `$B/backend/lib/request-record.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-open.vitest.ts tests/request-record.vitest.ts` exits 0.
- [ ] T011 Add the new backend test suite for the flag and its new approval, the per-conversation switch, the gate, the cleanup grep, the queue, the memory refusal, the approval prompt clearing at close and the open-question notice. Cover the flag off with a not kept chat kept not kept (`$B/backend/tests/chat-not-kept.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-not-kept.vitest.ts` exits 0.
- [ ] T012 Remove the run text evidence after the run record, refuse the memory proposal with the `memory-proposal-not-kept` cause (`$B/backend/lib/runner.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/runner.vitest.ts` exits 0.
- [ ] T013 Remove a terminal send queue entry of a not kept chat, post the not kept line once when the switch is set and as the answer to a bare `/not-kept`, and post the one-time provider and messenger sentence on switch on. Do not add the line to every message or question notice (`$B/backend/lib/channel-queue.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/channel-queue.vitest.ts` exits 0.
- [ ] T014 Handle `/not-kept on`, `/not-kept off` and a bare `/not-kept` from an approver like `/reset` in the seven channel transports. Keep the off switch working with the flag off (`$B/backend/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-signal.ts`, `channel-whatsapp.ts`, `channel-discord.ts`, `channel-teams.ts`, `channel-matrix.ts`). Verify: `rg -l "notKeptCommand" .skilled/skills/system-skilled-bots/backend/lib/channel-*.ts | wc -l` prints 7.
- [ ] T015 Read the new payload fields and build and run the `chat --not-kept` and `chat --close` verbs (`$B/app/src/model.rs`, `$B/app/src/cli/argv.rs`, `$B/app/src/cli/write.rs`). Verify: `rg -n "not_kept" .skilled/skills/system-skilled-bots/app/src/model.rs .skilled/skills/system-skilled-bots/app/src/cli/argv.rs` prints 2 lines or more.
- [ ] T016 Store the not kept state, draw the always visible marker and add the command menu entry. Keep the off entry for a not kept chat with the flag off and hide the choice for other chats (`$B/app/src/state/chat.rs`, `$B/app/src/layout/chat.rs`, `$B/app/src/screens/bot_page.rs`, `$B/app/src/state/palette.rs`). Verify: `rg -n "not kept" .skilled/skills/system-skilled-bots/app/src/layout/chat.rs` prints 1 line or more.
- [ ] T017 Document the flag and the new approval it asks for, the CLI, the app, the chat command, the state visibility in the app and on the command line, the messenger line once on switch set and on bare `/not-kept`, the memory while open, the quiet hour, closing, the limit of the sweep, the deleted and kept tool sessions, the flag-off behavior and the places that cannot be removed (`$B/USER-GUIDE.md`). Verify: `rg -n "not-kept|not kept" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints 4 lines or more.
- [ ] T018 Update the feature catalog entries (`$B/feature-catalog/conversations/bot-conversations.md`, `$B/feature-catalog/feature-catalog.md`). Verify: `rg -n "not kept" .skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-conversations.md` prints 1 line or more.
- [ ] T019 Add the manual scenario under the next free BOT number and its index row (`$B/manual-testing-playbook/conversations/chat-not-kept.md`, `$B/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -l "not kept" .skilled/skills/system-skilled-bots/manual-testing-playbook/conversations` prints the file path.
- [ ] T020 Add the changelog entry to the changelog file of the next version in `$B/changelog/`. Verify: `rg -l "not kept" .skilled/skills/system-skilled-bots/changelog` prints a file path.
- [ ] T026 Add the open file with mode 0600, its lock, its bounds and the secret check on every line (`$B/backend/lib/conversation.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-open.vitest.ts -t "open file holds the lines within the kept bounds"` exits 0.
- [ ] T027 Check the quiet hour at every read, hold it for a working run or a parked question and remove an expired or unreadable file (`$B/backend/lib/conversation.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-open.vitest.ts -t "an expired file is never read and is removed"` exits 0.
- [ ] T028 Add the sweep and call it at the start of the commands that drain, deliver, list or chat, the app's reads among them (`$B/backend/lib/chat-sweep.ts`, `.skilled/bin/bots.cjs`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-open.vitest.ts -t "a command start sweeps expired files"` exits 0.
- [ ] T029 Remove the open file on `/reset`, `--reset`, `--delete`, `--close` and switching back, finish a waiting or running message without a new open file and close the shown chats on a clean app quit (`$B/backend/lib/conversation.ts`, `.skilled/bin/bots.cjs`, `$B/app/src/app.rs`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-open.vitest.ts -t "each form of closing removes the lines"` exits 0 and `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib quit_closes_not_kept_chats` exits 0.
- [ ] T030 Leave `chat-open` out of the backup and the restore (`$B/backend/lib/state-root.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/host-backup.vitest.ts -t "a backup holds no open chat file"` exits 0.
- [ ] T031 Write the pending session mark and delete the Pi or Claude Code session by its exact id after the run (`$B/backend/lib/runner.ts`, `$B/backend/lib/dispatch.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-session-delete.vitest.ts -t "deletes the session of a not kept run"` exits 0.
- [ ] T032 Keep the session of a parked question until its job has ended, record `session-delete-failed` and try again in the sweep (`$B/backend/lib/runner.ts`, `$B/backend/lib/chat-sweep.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-session-delete.vitest.ts -t "a parked question keeps its session until the job ended"` and `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-session-delete.vitest.ts -t "a failed deletion is recorded and tried again"` exit 0.
- [ ] T033 Prove that a foreign session, a look-alike name and the target of a symbolic link stay (`$B/backend/tests/chat-session-delete.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-session-delete.vitest.ts -t "never touches a foreign session"` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T021 Run the targeted backend tests on macOS and Linux (`$C/tests`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/repo-config.vitest.ts tests/conversation.vitest.ts tests/cli-chat.vitest.ts tests/chat-not-kept.vitest.ts tests/chat-open.vitest.ts tests/chat-session-delete.vitest.ts tests/host-backup.vitest.ts tests/request-record.vitest.ts tests/runner.vitest.ts tests/channel-queue.vitest.ts tests/channel.vitest.ts tests/needs-you.vitest.ts` exits 0 on both systems.
- [ ] T022 Run the app tests (`$B/app`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` exits 0.
- [ ] T023 Run the whole backend suite on macOS and Linux (`$C`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test` exits 0 on both systems.
- [ ] T024 Run the manual scenario on macOS and Linux (`$B/manual-testing-playbook/conversations/chat-not-kept.md`). Verify: after the chat is closed `rg -n "<unique phrase>" "$STATE_ROOT" .skilled/skills/.state/system-skilled-bots` exits 1 with no output.
- [ ] T025 Check the documents agree (`specs/system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The strict validation of this packet prints `RESULT: PASSED` and the acceptance rows are met.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The feature flag is absent today. Command: `rg -n "notKept" .skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` exits 1.
- [ ] CHK-002 [P0] The operator has said yes to the build. The questions of `spec.md` are answered. Command: `rg -n "^## 10. OPEN QUESTIONS" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept/spec.md` prints 1 line.
- [ ] CHK-003 [P1] A Linux test host or runner is available. Command: `uname -s` prints `Linux` on that host.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The backend type check passes. Command: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck` exits 0.
- [ ] CHK-011 [P0] The app compiles in test mode. Command: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib --no-run` exits 0.
- [ ] CHK-012 [P1] The switch file is owner-only and holds no chat text and the open file is owner-only. Command: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-open.vitest.ts` exits 0.
- [ ] CHK-013 [P1] Code comments carry no phase id or requirement id. Command: `rg -n "REQ-0|Phase 13" .skilled/skills/system-skilled-bots/backend/lib .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/app/src` exits 1.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] The targeted backend tests pass on macOS and Linux. Command: `cd .skilled/skills/system-skilled-bots/backend && npm test` exits 0 on both.
- [ ] CHK-021 [P0] The manual scenario passes under the next free BOT number and names the feature. Command: `rg -l "not kept" .skilled/skills/system-skilled-bots/manual-testing-playbook/conversations` prints the file path.
- [ ] CHK-022 [P1] The grep proof finds no phrase after the chat is closed. Command: `rg -n "<unique phrase>" "$STATE_ROOT" .skilled/skills/.state/system-skilled-bots` exits 1.
- [ ] CHK-023 [P1] The switch-during-a-run, close-while-waiting, flag-off and switch-back cases pass. Command: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/conversation.vitest.ts tests/chat-not-kept.vitest.ts tests/chat-open.vitest.ts` exits 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet adds a feature and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret reaches a screen or a model. Command: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/conversation.vitest.ts` exits 0 and the secret refusal tests are among them.
- [ ] CHK-031 [P0] The conversation id is checked as a safe segment before the switch path is built. Command: `rg -n "isSafeSegment" .skilled/skills/system-skilled-bots/backend/lib/conversation.ts` prints 1 line or more.
- [ ] CHK-032 [P1] The switch file does not loosen an approval or a sandbox. Command: `rg -n "notKept" .skilled/skills/system-skilled-bots/backend/lib/approval.ts .skilled/skills/system-skilled-bots/backend/lib/seatbelt.ts` exits 1.
- [ ] CHK-033 [P0] Only the session of a not kept run is deleted. Command: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/chat-session-delete.vitest.ts` exits 0 and the foreign session test is among them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The spec, the plan and the user guide name the same flag and command. Command: `rg -n "chats.notKept|--not-kept" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept/spec.md .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints lines in both files.
- [ ] CHK-041 [P1] The feature catalog and the playbook name the removed places. Command: `rg -n "not kept" .skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-conversations.md .skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-not-kept.md` prints lines in both files.
- [ ] CHK-042 [P2] The changelog entry of the next version exists and names the feature. Command: `rg -l "not kept" .skilled/skills/system-skilled-bots/changelog` prints a file path.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp test files live under `scratch/` only. Command: `git status --porcelain specs/system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept` lists no stray file.
- [ ] CHK-051 [P1] No temporary output stays after the build. Command: `ls specs/system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept/scratch` shows no new output.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 0/9 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
