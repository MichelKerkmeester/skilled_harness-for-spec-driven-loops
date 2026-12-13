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
    recent_action: "Built the phase and recorded the evidence"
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

The status rebuild's retention pass, the one `bots status --rebuild` and the first build run, now trims each plain `agent-logs/*.log` over 1 MiB to its newest whole lines. It reads only the tail and truncates in place, so the job keeps appending to the same inode. The same pass removes every conversation whose newest message is older than the new `channels.conversationDays` key in `bots/config.json`, reusing the chat verb's prune with no bot named.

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
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-signal.ts` | Modified | Report ok, failed and rejected to the health writer from each loop |
| `.skilled/skills/system-skilled-bots/runtime/lib/status.ts` | Modified | The four-state listener row with `failures`, `lastPollAt` and `healthStale`, and its text line |
| `.skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts` | Modified | Listener `KeepAlive` as `{SuccessfulExit: false}` |
| `.skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts` | Modified | `Restart=on-failure` for that shape, refusal of any other dictionary |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modified | `agentLogFolder`, which `agentLogFile` now builds on |
| `.skilled/skills/system-skilled-bots/runtime/lib/status-index.ts` | Modified | `repoConfigFor`, `trimAgentLog`, the log and conversation legs of the retention plan and report |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | `channels.conversationDays`, default 30, 0 allowed |
| `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts` | Modified | `pruneConversations` takes a null bot to cover every conversation of the identity |
| `.skilled/bin/bots.cjs` | Modified | `channel list` reads the four states; the chat help names the retention |
| `.skilled/commands/doctor/bots.md`, `_routes.yaml`, `assets/doctor-bots-{auto,confirm}.yaml`, `assets/doctor-bots-presentation.txt` | Modified | The read-only listener leg and its per-state repair lines. The runtime mirror `.claude/commands/doctor/bots.md` is a link, so it follows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs` | Modified | The health page names degraded, credential-rejected and down listeners |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | Modified | Doc comment of the listener state field only |
| `runtime/lib/README.md`, `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `ARCHITECTURE.md`, `feature-catalog/conversations/bot-conversations.md`, `feature-catalog/status/status-index.md`, `manual-testing-playbook/conversations/chat-delete-and-prune.md` | Modified | Replace "nothing expires on its own", name `channels.conversationDays`, the log cap and the restart rule |
| `runtime/tests/status.vitest.ts`, `status-index.vitest.ts`, `installer.vitest.ts`, `systemd-backend.vitest.ts`, `conversation.vitest.ts`, `listener-credentials.vitest.ts`, `repo-config.vitest.ts`, `command-assets.vitest.ts`, `cli-channel.vitest.ts`, `fixtures/systemd/listen.service` | Modified | Cases per state, the restart rule, the cap, the retention, the config key and the doctor leg |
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
| Retention runs in the rebuild's pass, not on a plain status read | The status module's existing rule is that a read applies no retention; the spec's decision D3 names the existing pass |
| The log cap applies only where the identity's config reads | It rides the same plan, and the pass already skips an identity whose checkout cannot be read |
| `/doctor:bots` reads `bots channel list --json`, not `bots status --json` | Status may build the index and run retention on a first read, and the doctor route must write nothing |
| A disabled channel with no listener is not flagged down by the doctor | Its listener is not meant to run |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Baseline (`bf660fbff54`) | Final | Delta |
|-------|--------------------------|-------|-------|
| Targeted vitest, 16 files (status, status-index, installer, systemd-backend, conversation, listener-credentials, command-assets, repo-config, channel-transports, event-intake, import-closure, suite-shape, channel-queue, cli-chat, cli-channel, cli-setup) | 587 passed, 0 failed | 603 passed, 0 failed | +16 new tests, 0 failed |
| `npm run typecheck` | exit 0 | exit 0 | none |
| `cargo test --locked --no-fail-fast` | 1309 passed, 0 failed, 1 ignored | 1310 passed, 0 failed, 1 ignored | +1 test |
| `cargo fmt --check` | - | exit 0 | - |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 | - |
| `route-validate.sh` | 32 routes, 11 warnings | 32 routes, 11 warnings | none |

Filtered runs: `status.vitest.ts -t listener` 6 passed, `status-index.vitest.ts -t 'agent log'` 4 passed, `-t conversation` 4 passed, `-t retention` 14 passed, `listener-credentials.vitest.ts -t health` 2 passed, `cargo test --locked --lib health` 12 passed, all 0 failed.

The whole vitest suite was not run here, by the build brief's rule; the coordinator's merge run is the authoritative whole-suite gate. No screen picture changed: the health page draws a new line only for a listener state no screenshot fixture holds, and every snapshot test passed unchanged, so no screenshot was retaken.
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
<!-- /ANCHOR:seams -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Retention runs on a rebuild only.** A plain status read applies no retention by the status module's design, so logs and transcripts are trimmed when `bots status --rebuild` runs or the index is first built. A routine that runs the rebuild on a schedule would make it periodic; none is installed by this phase.
2. **Installed listener jobs keep the old rule until reinstalled.** The new `KeepAlive` and `Restart` lines reach a job on its next `bots schedule install`.
3. **The header flag still names only down listeners.** `components/header.rs` was outside this phase's file list; the health page names all three states.
4. **The doctor's restart wording is inferred.** It tells the operator to disable then enable `listen:<channel>`, which reloads the job so `RunAtLoad` starts it; this was read from the installer, not run against launchd.
5. **A line appended between the trim's read and its truncate is lost.** The accepted cost of trimming a file a job holds open.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| The health path in `state-root.ts` | In `channel.ts` beside the lease path | The lease path lives there |
| Whole vitest suite (T001, T010, CHK-021) | Targeted 16 files plus typecheck | The build brief forbids whole-suite runs in a builder worktree; the coordinator runs it at merge |
| Baselines recorded in a build worktree | Taken from a detached copy of the base commit | The first in-place run read edited tests and was discarded |
| `.skilled/bin/bots.cjs` not listed | `channel list` reads the four states, help text updated | The doctor needs a read-only source of listener state |
