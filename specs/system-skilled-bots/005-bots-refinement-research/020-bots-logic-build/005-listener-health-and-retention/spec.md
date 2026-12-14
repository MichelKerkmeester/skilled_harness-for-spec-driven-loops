---
title: "Feature Specification: Phase 5: listener-health-and-retention"
description: "Status knows only up or down for a listener, so one looping on a revoked token shows up, job logs under agent-logs are never trimmed, and chat transcripts are kept until someone runs a prune verb. This phase adds listener health, a log size cap and a default conversation retention, all applied by status and the existing retention pass."
trigger_phrases:
  - "listener health and retention"
  - "phase 5 listener health and retention"
  - "listener degraded status"
  - "agent log cap"
  - "conversation retention"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: listener-health-and-retention

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 14 |
| **Predecessor** | 004-runner-signal-handler |
| **Successor** | 006-skill-proposal-hygiene |
| **Handoff Criteria** | Status shows degraded and credential-rejected listeners, an oversized agent log is trimmed and an old conversation is pruned by a status read |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 6, 13, in build wave 2; effort M (rank 6) and S (rank 13), risk low.

**Scope Boundary**: Listener health beside the lease, the status row and the screen's health line, the kept-alive restart rule for listeners, the agent-log cap and the conversation retention default. Needs-you retention already exists and is untouched.

**Dependencies**:
- Wave 2: builds after the wave 1 merges; rank 6 needs 002's terminal credential state and its exit 0.

**Deliverables**:
- The last poll result and a consecutive-failure count written beside the listener lease
- A listener row of `up`, `degraded`, `credential-rejected` or `down`, flagged by `/doctor:bots` and the screen's health line
- Listener jobs kept alive only on failure (`KeepAlive: {SuccessfulExit: false}` on launchd, `Restart=on-failure` on systemd)
- Each `agent-logs` file capped by size by the status retention pass
- `channels.conversationDays` in `bots/config.json`, applied by the same pass
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The listener row is typed `state: 'up' | 'down'` (status.ts line 154) and read from the lease, so a listener in an auth loop shows `up`. Kept-alive listener jobs restart on a fixed 60 s throttle (`LISTEN_THROTTLE_SECONDS`), and one that loops never exits, so nothing flags it. `state-root.ts` line 663 is the only reference to `agent-logs`, and nothing trims those logs: a revoked Slack token alone can add about 43,000 lines a day. Chat transcripts are pruned only by `chat --prune`, which says "nothing expires on its own".

### Purpose
Status and /doctor:bots tell the truth about listeners, and logs and transcripts stop growing without bound.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "'up' \| 'down'|up \| down" .skilled/skills/system-skilled-bots/runtime/lib/status.ts
154:  state: 'up' | 'down';
$ rg -n 'agent-logs' .skilled/skills/system-skilled-bots/runtime/lib .skilled/bin/bots.cjs
.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:663:  return join(identityStatePaths(stateRoot, identity).base, 'agent-logs', `${segmentOrThrow('label', label)}.log`);
$ rg -n 'ThrottleInterval|RestartSec|KeepAlive' .skilled/skills/system-skilled-bots/runtime/lib/installer.ts .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts
.skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:217:  const keptAlive = job.KeepAlive === true;
.skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:221:  const throttle = typeof job.ThrottleInterval === 'number' ? job.ThrottleInterval : null;
.skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:235:  // launchd waits ThrottleInterval before it starts a queue job again. A path unit would restart the
.skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:240:    service.push(`RestartSec=${throttle ?? 10}`);
$ rg -n 'conversationDays|pruneConversations' .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts
(no output, exit 1)
$ rg -n 'THROTTLE_SECONDS = ' .skilled/skills/system-skilled-bots/runtime/lib/installer.ts
205:export const DRAIN_THROTTLE_SECONDS = 60;
208:export const LISTEN_THROTTLE_SECONDS = 60;
211:export const SERVICE_THROTTLE_SECONDS = 60;
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. No retention setting for conversations exists today, and the throttle constants are the only restart policy.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write the last poll result, its time and a consecutive-failure count beside each listener's lease on every poll or connect.
- Extend the listener row to `up`, `degraded` (3 or more consecutive failures, proposed), `credential-rejected` (002's terminal state) and `down`, and flag the last three in `/doctor:bots` and the screen's health line.
- Render listener jobs so a deliberate exit 0 stays stopped and a crash restarts: `KeepAlive: {SuccessfulExit: false}` on launchd and `Restart=on-failure` on systemd.
- Cap each `agent-logs` file by size in the status retention pass, keeping its newest bytes (cap proposed at 1 MiB, recorded in the design note).
- Add `channels.conversationDays` (default proposed at 30, 0 meaning keep all) and prune older conversations in the same pass, reusing the prune verb's function.

### Out of Scope
- Needs-you retention - refuted by the research: closed items are already pruned past closedNeedsYouPerIdentity
- Seen-marker retention - kept by design as the replay defence of unsigned sources
- Metrics exporters - eliminated by the research; bots is a local CLI

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-signal.ts` | Modify | Write the poll result and failure count beside the lease |
| `$L/state-root.ts` | Modify | The listener health file path |
| `$L/status.ts` | Modify | The four-state listener row |
| `$L/installer.ts`, `$L/plist-render.ts`, `$L/systemd-render.ts` | Modify | Restart listener jobs on failure only |
| `$L/status-index.ts`, `$L/repo-config.ts`, `$L/conversation.ts` | Modify | The agent-log cap and the conversation retention in the retention pass |
| `.skilled/commands/doctor/bots.md` and its runtime mirrors | Modify | /doctor:bots flags unhealthy listeners |
| `$C/src/state/health.rs` | Modify | The health line names degraded and credential-rejected listeners |
| `$R/tests/status.vitest.ts`, `status-index.vitest.ts`, `installer.vitest.ts`, `systemd-backend.vitest.ts`, `conversation.vitest.ts` | Modify | Cases for each state, the cap, the restart rule and the retention |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The listener row reports `degraded` after the failure threshold, `credential-rejected` after a rejection, `down` with no live lease, and `up` otherwise. |
| REQ-002 | A listener that exits 0 is not restarted, and one that exits nonzero is, on both launchd and systemd renders. |
| REQ-003 | The status retention pass trims an agent log over its cap to its newest bytes and leaves smaller logs untouched. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The retention pass deletes conversations whose newest message is older than `channels.conversationDays`, and 0 keeps all. |
| REQ-005 | `/doctor:bots` and the screen's health line name each listener that is degraded, credential-rejected or down. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/status.vitest.ts -t 'listener'` prints 0 failed with a degraded and a credential-rejected case.
- **SC-002**: `npx vitest run --no-coverage` in `$R` and `cargo test --locked` in `$C` report 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 002's terminal credential state and exit 0 | Without it credential-rejected has no source and a stopped listener is restarted | Build after the 002 merge. |
| Risk | Trimming a log another process is writing corrupts its tail | Low | Trim by copy-truncate of whole lines; launchd and systemd append, so a lost partial line is the worst case. |
| Risk | A default retention deletes a transcript an operator wanted | Med | The default is named in the template and the change note, and 0 keeps all. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The retention pass adds under 50 ms to a status read with 20 agent logs and 200 conversations, measured once and recorded.

### Security
- **NFR-S01**: Trimmed bytes and pruned transcripts are deleted, not copied elsewhere.

### Reliability
- **NFR-R01**: A health file that cannot be read shows the listener as up with a stale marker, never as healthy without one.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No listener installed: the row list is empty and doctor prints nothing about listeners.
- Maximum input: A 2 GB agent log is trimmed to the cap in one pass without reading it whole.
- Failure path: An unwritable health file: the listener keeps running and logs one line per episode.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 16/25 | About 500 LOC over 12 files, one in the crate |
| Risk | 10/25 | Job restart semantics change on two backends |
| Research | 6/20 | Heartbeat-age health is a known pattern |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which failure threshold marks degraded, and which log cap? Proposed 3 failures and 1 MiB; the build records the values it chose in implementation-summary.md.
- Which conversation default? Proposed 30 days, matching the 24-hour grant bound's spirit of short-lived state; the operator can override it per repository.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 6, 13
