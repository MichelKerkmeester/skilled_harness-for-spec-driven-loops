---
title: "Feature Specification: Phase 63: handover-default-on-every-runtime"
description: "Session handover is on by default for Codex and Vibe too, and Vibe now nudges at the same token count as Claude Code. Live hops on Pi and OpenCode ran with no switch set."
trigger_phrases:
  - "handover default on every runtime"
  - "vibe handover threshold same as claude code"
  - "codex handover on by default"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 63: handover-default-on-every-runtime

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 63 of 63 |
| **Predecessor** | 062-killer-test-timing |
| **Successor** | None |
| **Handoff Criteria** | Every runtime resolves session handover as on with no switch set, the affected suites pass and this packet validates strict. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 63** of the session handover loop specification.

**Scope Boundary**: the default of the `session-handover` concern per runtime, the window Vibe's fill is measured against, and the docs that state either one.

**Dependencies**:
- `.skilled/hooks/shared/hook-flags.cjs` and its shell twin, which resolve every switch.
- `.skilled/hooks/session-handover/lib/context-usage.cjs`, which holds the shared token ceiling from phase 59.

**Deliverables**:
- Codex and Vibe added to the runtimes that hand over with no switch set.
- One nudge point for Claude Code and Vibe on a 1M-token model.
- Live hop evidence for Pi and OpenCode, and the reason there is none for Codex and Vibe.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Handover shipped off on Codex and Vibe, so a session there never handed over unless its owner found the switch. Vibe also measured its fill against its own compaction point of 400000 tokens. With the shipped settings it nudged at 280000 tokens where Claude Code nudges at 350000.

### Purpose
A session on any of the five runtimes hands over without setup, at the same settings as Claude Code.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
2026-12-26T08:13:58.372Z prepare loopId=22618 status=pending sessionId=ses_d4e968cacffe0ZRpFxU5m1igT1
2026-12-26T08:14:07.399Z killer-signal targetPid=22777 signal=SIGTERM
2026-12-26T08:14:07.602Z relaunch loopId=22618 reason=ready
```
These are the relaunch log lines of the OpenCode hop, which ran with an empty flags file and no enable switch.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Turn the concern on by default for `codex` and `vibe` in both flag resolvers.
- Measure Vibe against the model's window under the shared ceiling, with the compaction point as the fallback.
- Bring the tests and the docs in line with the new defaults.
- Run live hops on Pi and OpenCode with Muse Ember 1.1 at high effort.
- Read the part rows OpenCode 2.6.7 stores assistant turns in, a gap the live hop showed.

### Out of Scope
- A live Vibe hop - the Vibe allowance is used up.
- The threshold and ceiling values themselves - they stay as phase 59 set them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/shared/hook-flags.cjs`, `hook-flags.sh` | Modify | Codex and Vibe join the default-on runtimes. |
| `.skilled/hooks/session-handover/lib/context-usage.cjs`, `lib/nudge.cjs`, `vibe/handover-parts.mjs` | Modify | Vibe's window choice and the last nudge ratio it needs. |
| `.skilled/hooks/shared/session-readers/opencode.mjs`, `.skilled/hooks/decision-capture/bin/sweep-opencode.mjs` | Modify | Read `session_part` rows when a message holds no content. |
| Handover, flag, reader, sweep and Vibe lifecycle tests | Modify | New defaults, plus no-settings Vibe and part-row cases. |
| Hook, runtime, skill, catalog and playbook docs | Modify | State the new defaults and Vibe's window. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Handover is on for all five runtimes with no switch set, and every off switch still wins. | `node --test .skilled/hooks/shared/hook-flags.test.cjs` prints 41 pass and 0 fail. |
| REQ-002 | Vibe first nudges where a 1M-token Claude Code session does. | The no-settings case in `vibe-adapters.test.cjs` stays quiet at 349999 tokens and nudges at 350000. |
| REQ-003 | Vibe never nudges too late to write a note. | `resolveVibeWindow` returns the compaction point when the last nudge would land above 95% of it. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | Pi and OpenCode complete a live hop with no enable switch set. | The note closes and the new session states the line count, heading, code word and side word. |
| REQ-007 | A history lookup reads the assistant turns of an OpenCode 2.6.7 session. | The `session_part` case in `opencode.test.mjs` passes. |
| REQ-005 | The docs state the new defaults. | A search for the old wording finds no handover line. |
| REQ-006 | This packet validates strict. | `validate.sh` with `--strict` prints RESULT: PASSED. |
| REQ-008 | A Codex sub-agent never hands off its parent. | The sub-agent case in `codex-adapters.test.cjs` passes, and it failed before the guard. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A Vibe or Codex session under `skilled-loop` gets its nudge with no switch set.
- **SC-002**: A 1M-token Vibe session and a 1M-token Claude Code session nudge at the same token count under the same settings.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A raised token ceiling puts Vibe's last nudge past its compaction point | Vibe would compact before it writes a note | The window falls back to the compaction point |
| Risk | No live hop ran on the installed Codex and Vibe versions | A runtime change could break a hop that the tests pass | The open question below names the check |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- A live hop on Codex 0.180.0 and on Vibe 3.2.8 is still open. Both wait for usage allowance.
<!-- /ANCHOR:questions -->

---
