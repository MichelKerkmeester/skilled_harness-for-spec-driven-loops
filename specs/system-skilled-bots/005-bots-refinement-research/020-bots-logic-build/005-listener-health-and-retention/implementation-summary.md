---
title: "Implementation Summary: Phase 5: listener-health-and-retention"
description: "Each listener now writes a health file beside its lease, status reads up, degraded, credential-rejected or down, listener jobs restart only on a failed exit, and the status rebuild's retention pass caps job logs and removes old conversations."
trigger_phrases:
  - "listener health and retention summary"
  - "listener degraded credential-rejected status"
  - "agent log cap conversation retention"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/005-listener-health-and-retention"
    last_updated_at: "2026-12-13T02:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the review findings R1 to R10 and recorded the evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/status.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/status-index.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-005"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level2-verify | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-listener-health-and-retention |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base** | `bf660fbff54` (integration head with listener credentials and channel state retention) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The Telegram, Slack and Signal listener loops now write `listen-<channel>.health.json` beside the listen lease: the writing pid, the last result (`ok`, `failed` or `credential-rejected`), its time and the failures in a row. A failure and every change of result are written at once, and a run of successes at most once a minute. A write that fails never stops the listener and logs one line when the episode opens and one when it closes. `readListenerState` joins the lease and that file into four states. A live listener reads `degraded` at 3 failures in a row and `up` otherwise. It reads `credential-rejected` once the loop recorded a rejection, and that state outlives the lease, so a listener stopped on a revoked token no longer reads `down`. With no live lease it reads `down`. A live listener whose health file is missing, unreadable or written by another pid reads `up` with `healthStale: true`, never as a healthy heartbeat. The status row, `bots status` text, `bots channel list`, `/doctor:bots` and the screen's health page all carry the four states.

Listener jobs render `KeepAlive: {SuccessfulExit: false}` on launchd and `Restart=on-failure` on systemd, so the exit 0 of a rejected credential stays stopped and a crash still restarts. The Signal daemon, tunnel and intake jobs keep `KeepAlive` true. The systemd renderer refuses a `KeepAlive` shape it has no unit form for.

A running channel listener's 60-second tick now applies two bounds, at most every 5 minutes, and the status rebuild's retention pass applies the same two. Each plain `agent-logs/*.log` over 1 MiB is trimmed to its newest whole lines. It reads only the tail and truncates in place, so the job keeps appending to the same inode. Every conversation of the identity whose newest message is older than the new `channels.conversationDays` key in `bots/config.json` is removed, shell chats included, reusing the chat verb's prune with no bot named.

### Chosen values

| Setting | Value | Why |
|---------|-------|-----|
| Degraded threshold | 3 failures in a row (`LISTENER_DEGRADED_FAILURES`) | The proposed value; one or two blips are normal, three in a row with the 60 s backoff cap means minutes of failure |
| Agent log cap | 1 MiB (`AGENT_LOG_CAP_BYTES`) | The proposed value; a day of normal lines fits many times, a 2 s retry loop no longer fills a disk |
| Conversation default | 30 days (`DEFAULT_CHANNELS.conversationDays`), 0 keeps all | The proposed value; named in INSTALL-GUIDE, USER-GUIDE and the CLI help |
| Health heartbeat | 60 s between writes of a steady `ok` | Keeps a busy chat from writing once per message |

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/channel.ts` | Modified | Health file path, record reader, `readListenerState`, `createListenerHealthWriter` |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-signal.ts` | Modified | Report ok, failed and rejected to the health writer from each loop; a Slack socket counts as ok on its first frame and as failed when it closes before one |
| `.skilled/skills/system-skilled-bots/runtime/lib/status.ts` | Modified | The four-state listener row with `failures`, `lastPollAt` and `healthStale`, and its text line |
| `.skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts` | Modified | Listener `KeepAlive` as `{SuccessfulExit: false}` |
| `.skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts` | Modified | `Restart=on-failure` for that shape, refusal of any other dictionary |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modified | `agentLogFolder`, which `agentLogFile` now builds on, and the log cap with `trimAgentLog` and `trimAgentLogs`, moved here so a listener can run them |
| `.skilled/skills/system-skilled-bots/runtime/lib/status-index.ts` | Modified | `repoConfigFor`, the log and conversation legs of the retention plan and report; `applyRetention` takes the conversation age |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | `channels.conversationDays`, default 30, 0 allowed |
| `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts` | Modified | `pruneConversations` takes a null bot to cover every conversation of the identity; `pruneConversationsReport` carries on past a failed removal and keeps the ids removed |
| `.skilled/bin/bots.cjs` | Modified | `channel list` reads the four states through a pure approval read; the start probe's rejection writes the health record; the listen tick runs the retention sweep; the chat help names the retention |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts` | Modified | `peekApprovalIndex`: the index read with no folder, lock or expiry rewrite |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts` | Modified | `createRetentionSweeper`, the rate-limited log and conversation sweep a listener tick runs |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | `restart-rule-changed`: a listener job still on `KeepAlive` true reads needs-reinstall |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs`, `status_line.rs` | Modified | The header flag names credential-rejected, down and degraded listeners, styled as a failure in both rows |
| `.skilled/commands/doctor/bots.md`, `_routes.yaml`, `assets/doctor-bots-{auto,confirm}.yaml`, `assets/doctor-bots-presentation.txt` | Modified | The read-only listener leg and its per-state repair lines. The runtime mirror `.claude/commands/doctor/bots.md` is a link, so it follows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs` | Modified | The health page names degraded, credential-rejected and down listeners |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Modified | Doc comment of the listener state field only |
| `runtime/lib/README.md`, `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `ARCHITECTURE.md`, `feature-catalog/conversations/bot-conversations.md`, `feature-catalog/status/status-index.md`, `manual-testing-playbook/conversations/chat-delete-and-prune.md` | Modified | Replace "nothing expires on its own", name `channels.conversationDays`, the log cap and the restart rule |
| `runtime/tests/status.vitest.ts`, `status-index.vitest.ts`, `installer.vitest.ts`, `systemd-backend.vitest.ts`, `conversation.vitest.ts`, `listener-credentials.vitest.ts`, `repo-config.vitest.ts`, `command-assets.vitest.ts`, `cli-channel.vitest.ts`, `channel-queue.vitest.ts`, `fixtures/systemd/listen.service` | Modified | Cases per state, the restart rule, the cap, the retention, the config key and the doctor leg |
| `scratch/listener-renders.txt` | Created | The listener plist and unit before and after, with their diff |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `710-r020-005` on top of `bf660fbff54`. The baseline was taken from a detached copy of that commit, because a first baseline run in the build worktree picked up test edits mid-run and was discarded. Only the targeted test files ran, never the whole vitest suite, as the build brief requires; the coordinator runs the whole suite at merge.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The health file path lives in `channel.ts` beside `listenLeaseFile`, not in `state-root.ts` | The lease path and its reader already live there; "beside the lease" is literal. `state-root.ts` gained the agent log folder instead |
| `readListenerHealth` keeps its lease-only up or down meaning; `readListenerState` is new | `channel-setup.ts` asks "is a listener running" through it, and a degraded listener is still running |
| The health writer counts its own failures rather than reading the backoff | The backoff stays a pure wait calculator, and a poll conflict (another poller) counts as neither |
| Retention runs on the listener tick, at most every 5 minutes, and in the rebuild's pass; never on a plain status read | The listener is the process that runs all day and writes the log that grows; a status read applies no retention by the status module's rule |
| The tick prunes conversations only when the checkout config reads | An unreadable config may have set a longer age; the logs are trimmed regardless, since their cap is fixed |
| `/doctor:bots` reads `bots channel list --json`, and `channel list` reads approvals through `peekApprovalIndex` | The doctor route must write nothing; a locked read would create folders, take the lock and drop expired prompts that a later press still needs to see as expired |
| A disabled channel with no listener is not flagged down by the doctor | Its listener is not meant to run |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Baseline (`bf660fbff54`) | Final | Delta |
|-------|--------------------------|-------|-------|
| Targeted vitest, 16 files (status, status-index, installer, systemd-backend, conversation, listener-credentials, command-assets, repo-config, channel-transports, event-intake, import-closure, suite-shape, channel-queue, cli-chat, cli-channel, cli-setup) | 587 passed, 0 failed | 609 passed, 0 failed | +22 new tests, 0 failed |
| `channel-approval.vitest.ts` (reads the approval module the pure read sits in) | not run at base | 22 passed, 0 failed | none added |
| `npm run typecheck` | exit 0 | exit 0 | none |
| `cargo test --locked --no-fail-fast` | 1309 passed, 0 failed, 1 ignored | 1311 passed, 0 failed, 1 ignored | +2 tests |
| `cargo fmt --check` | - | exit 0 | - |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 | - |
| `route-validate.sh` | 32 routes, 11 warnings | 32 routes, 11 warnings | none |

Filtered runs: `cargo test --locked --lib header` 10 passed, `status.vitest.ts -t listener` 6 passed, `status-index.vitest.ts -t 'agent log'` 4 passed, `-t conversation` 4 passed, `-t retention` 14 passed, `listener-credentials.vitest.ts -t health` 2 passed, `cargo test --locked --lib health` 12 passed, all 0 failed.

After the last review round (R13 to R15): 13 targeted files (status-index, channel-discord, installer, status, listener-credentials, cli-channel, channel-queue, command-assets, import-closure, suite-shape, systemd-backend, conversation, repo-config) 465 passed, 0 failed; `/status.vitest.ts` alone 54 passed after its new case; typecheck exit 0; `cargo test --locked --no-fail-fast` 1311 passed, 0 failed, 1 ignored; fmt and clippy exit 0.

The whole vitest suite was not run here, by the build brief's rule; the coordinator's merge run is the authoritative whole-suite gate. No screen picture changed: the health page and the header draw new text only for a listener state no screenshot fixture holds, a header with only down listeners reads `listener down: ...` exactly as before, and every golden and snapshot test passed unchanged, so no screenshot was retaken.
<!-- /ANCHOR:verification -->

---

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | Under 50 ms added for 20 agent logs and 200 conversations | 5.4 to 8.2 ms over five runs of the log check and the 200-file prune scan | Pass |
| NFR-S01 | Trimmed bytes and pruned transcripts deleted, not copied | The trim truncates in place and keeps only the tail in memory; the prune reuses `removeConversation`'s unlink; the tests assert the old lines and files are gone | Pass |
| NFR-R01 | An unreadable health file shows up with a stale marker | `healthStale: true` and the text `(no current health file)`; tested with an unparsable file and another pid's record | Pass |

---

## State that grows, and its rule

| Path under the identity state root | Retention |
|------------------------------------|-----------|
| `runs` folders and index rows | Count bounds `runFoldersPerBot`, `indexRowsPerIdentity` (existing) |
| `needs-you` items | Closed items past `closedNeedsYouPerIdentity` (existing) |
| `requests/done` | `doneRequestsPerIdentity` (existing) |
| `channels/queue` final entries and `channels/seen` records | The listener tick's channel state sweep (existing, untouched) |
| `agent-logs/*.log` | Trimmed to 1 MiB by the rebuild's retention pass (new) |
| `conversations/*.jsonl` | Removed past `channels.conversationDays` by the same pass (new) |
| `channels/listen-<channel>.health.json` | One small file per channel, overwritten, never grows |

---

<!-- ANCHOR:seams -->
## Seams for the merge

- The chat `--prune` verb still calls `pruneConversations(..., botId, ...)`; the null form is the new retention call. A sibling that changes that signature must keep the null case.
- `RetentionPlan` and `RetentionReport` gained `agentLogs`, `conversations`, `agentLogsTrimmed` and `conversationsDeleted`. A sibling building a plan literal must add them.
- The listener status row gained `failures`, `lastPollAt` and `healthStale`. A sibling asserting the row with `toEqual` must include them.
- `planRetention` takes an optional seventh argument, the conversation days.
- The Discord listener, merged from the integration branch, reports to the same health writer: ok when its session goes live (READY or RESUMED), failed on a connect that closes before then, credential-rejected inside its stop on a rejected token, `halted` with `gateway-closed <code>` on a 4010 to 4014 close or a start that finds that flag, and a waiting record with `resumesAt` while it waits out the daily identify limit, alive.
- The Teams listener, merged from the integration branch, is a webhook server with no poll to fail: it writes an ok record once its port is open and a failed one when the port cannot be bound, so status reads it up rather than without a health file. Its listener job takes the failure-only restart rule like the others, and its installer test now says so.
<!-- /ANCHOR:seams -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The retention sweep needs a running channel listener.** A repository with no listener keeps its bounds through `bots status --rebuild` only. Several listeners of one identity each sweep, which is harmless.
2. **Installed listener jobs keep the old rule until reinstalled.** The install check now names them `needs-reinstall` with `restart-rule-changed`, and `bots schedule install` moves them to the new rule.
3. **The doctor's restart wording is inferred.** It tells the operator to disable then enable `listen:<channel>`, which reloads the job so `RunAtLoad` starts it; this was read from the installer, not run against launchd.
4. **A trim can lose lines in two short windows.** A line appended between the read and the truncate, or between the truncate and the rewrite, is lost whole; a stress run of the reviewer found every kept line whole. Two trims never overlap: each holds `<log>.trim.lock`, created exclusively with a token unique to the trim, and releases it only while it still holds that token. A lock older than 60 s is taken over by reading its token, renaming it aside and reading the moved file's token: only the token judged stale is taken over, so a file system that reuses inode numbers cannot fool it. A live lock moved by mistake is dropped rather than put back, because a put-back could land after its owner released and stay behind; that owner reads its token before it truncates and gives the log up, so that round neither trim cuts and the next sweep does.
5. **For the socket channels, `lastPollAt` is the last connect.** Slack and Signal write health on connect, on the first Slack frame and on a failure, not per message, so a hung but live socket still reads `up`.
6. **A message appended to an old conversation while it is pruned is lost with the file.** Conversation appends take no lock, so there is none to hold around the removal. The window is the moment between the age read and the unlink, for a conversation already past the age; a `bots chat` resuming such a conversation is the one way to meet it.

<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| The health path in `state-root.ts` | In `channel.ts` beside the lease path | The lease path lives there |
| Whole vitest suite (T001, T010, CHK-021) | Targeted 16 files plus typecheck | The build brief forbids whole-suite runs in a builder worktree; the coordinator runs it at merge |
| Baselines recorded in a build worktree | Taken from a detached copy of the base commit | The first in-place run read edited tests and was discarded |
| Review: put a mismatched moved lock back | The moved lock is dropped and its owner aborts before the cut | A put-back can land after the owner released and leave a lock behind, the leftover the review observed; dropping it plus the owner's token check leaves none and cuts nothing twice |
| `.skilled/bin/bots.cjs` not listed | `channel list` reads the four states, help text updated | The doctor needs a read-only source of listener state |

---

## Review fixes

| Finding | Fix | Proof |
|---------|-----|-------|
| R1 (P0) start probe rejection wrote no health | The probe's `rejected` branch writes the `credential-rejected` record before the exit | New `cli-channel.vitest.ts` case failed before (`listener: "down"`), passes after |
| R2 (P1) doctor leg wrote state | `channel list` reads approvals through `peekApprovalIndex`: no folder, no lock, no rewrite | New `cli-channel.vitest.ts` case compares the whole state tree byte for byte; it failed before (rewritten `approvals.json`, new `queue` and `seen` folders) |
| R3 (P1) header flagged only down | The header flag and its failure style name credential-rejected, down and degraded | New `header.rs` unit test; goldens unchanged |
| R4 (P1) retention only on rebuild | `createRetentionSweeper` on the listener tick, at most every 5 minutes | Two `channel-queue.vitest.ts` cases: trim, prune, the interval, 0 days and an unreadable config |
| R5 (P2) old installs never told | `restart-rule-changed` drift reason for a listener with `KeepAlive` true | New `installer.vitest.ts` case |
| R6 (P2) second loss window, unchecked write | Both windows named in the comment; a short rewrite throws | Code read; the trim tests pass |
| R7 (P2) `applyRetention` skipped conversations | It takes the conversation age | Typecheck; documented on the function |
| R8 (P2) Slack socket drops read `up` | ok on the first frame, failed on a close before one | New `listener-credentials.vitest.ts` case: streak 1, 2, 3, then 0 |
| R9 (P2) shell chats unmentioned | INSTALL-GUIDE, USER-GUIDE, ARCHITECTURE and the catalog say shell conversations are included | Doc read |
| R11 (P1) overlapping trims lost the kept tail | Each trim holds an exclusive lock file beside the log, takes over one older than 60 s, and re-reads the size under the lock, skipping a log already under the cap | New `status-index.vitest.ts` case runs a second trim inside the first for 20 rounds; it failed before (round 0 kept 0 bytes) and passes after. A second case covers a held lock and a stale one |
| R12 (P2) stale-lock takeover not atomic, release by path | The takeover renames the lock aside and compares its inode with the one judged stale, giving a live lock back; the release checks the trim's token | Two new `status-index.vitest.ts` cases, driven through test hooks at the exact race points; both failed before (the takeover returned true, the release removed the other trim's lock) and pass after |
| R13 (P2) takeover told locks apart by inode | The takeover compares the moved file's token with the token it judged stale; a mismatched lock is dropped, not put back; a trim re-reads its own token before it truncates and gives the log up when it is gone | Two `status-index.vitest.ts` cases: a same-inode token swap at the takeover, and a lock taken between the size read and the cut. Both failed on the previous code (each trimmed, `expected true to be false`) and pass after. A two-process probe on a throwaway folder, 40 rounds (30 from a dead lock): one trim per round, every kept log 262143 bytes, 0 lock or aside files left |
| R14 (P2) Discord halts wrote no listener health | The fatal close and the start-time `gateway-closed` check write `halted` with the reason; status, `channel list`, the doctor leg and the TUI read the new state, with the developer-portal repair | The `channel-discord.vitest.ts` fatal-close case plants an earlier credential-rejected record and now reads `halted`, `gateway-closed 4014`; a new `status.vitest.ts` case covers the text. Both Discord assertions failed on the previous code |
| R15 (P2) identify-cap halt exited 0 and stayed down | The listener stays alive, writes a degraded record with `resumesAt`, waits in steps of at most 60 s so a stop is heard, then identifies again | A fake-clock `channel-discord.vitest.ts` case: no identify during the wait, the waiting record names the flag's `clearsAt`, one identify after it clears, `halted()` null. The listen-verb case now stays up until its stop and prints no stopped line. Both failed on the previous code |
| Conversation append race (P2) | Recorded as known limitation 6: appends take no lock to hold | None; no code change |
| R10 (P2) removed ids lost on a failure | `pruneConversationsReport` carries on and keeps the ids; both retention paths read it | Conversation and status-index tests pass |
