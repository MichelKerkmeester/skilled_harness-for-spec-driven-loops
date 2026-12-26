---
title: "Implementation Summary"
description: "Session handover is on by default for Codex and Vibe too, and Vibe now nudges at the same token count as Claude Code. Live hops on Pi and OpenCode ran with no switch set."
trigger_phrases:
  - "handover default on every runtime implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/063-handover-default-on-every-runtime"
    last_updated_at: "2026-12-26T08:30:00Z"
    last_updated_by: "claude"
    recent_action: "Turned handover on by default for Codex and Vibe and aligned the Vibe nudge point"
    next_safe_action: "Run a live hop on Codex and Vibe once they have allowance"
    packet_purpose: "Purpose: Hand over on every runtime without setup, at the Claude Code thresholds."
    blockers: []
    key_files:
      - ".skilled/hooks/shared/hook-flags.cjs"
      - ".skilled/hooks/session-handover/lib/context-usage.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-063-handover-default-on-every-runtime"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "A live hop on Codex 0.180.0 and on Vibe 3.2.8 is still open."
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 063-handover-default-on-every-runtime |
| **Completed** | 2026-12-26 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A session on Claude Code, Codex, OpenCode, Pi or Vibe now hands over with no switch set. Vibe nudges at the same token count as Claude Code, because it is measured against the model's window under the shared ceiling and no longer against its own compaction point.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/shared/hook-flags.cjs`, `hook-flags.sh` | Modified | Codex and Vibe on by default |
| `.skilled/hooks/session-handover/lib/context-usage.cjs`, `lib/nudge.cjs`, `vibe/handover-parts.mjs` | Modified | Vibe's window choice |
| Handover, flag and Vibe lifecycle tests | Modified | New defaults and the no-settings Vibe case |
| `.skilled/hooks/shared/session-readers/opencode.mjs`, `.skilled/hooks/decision-capture/bin/sweep-opencode.mjs` | Modified | Read OpenCode part rows |
| Hook, runtime, skill, catalog and playbook docs | Modified | State the new defaults |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The tests ran first. The live hops then ran in tmux with an empty flags file and no enable switch, so each one proves the default. Pi and OpenCode used Muse Ember 1.1 at high effort through `opencode-go`. The Codex run stopped on the account's usage limit before its first turn.

The OpenCode run showed a second gap. OpenCode 2.6.7 leaves a message's own content empty and keeps the turn in `session_part` rows, so a history lookup returned only the operator's messages. The session reader and the decision sweep now read those rows.

A check of sub-agents found a third gap. A Codex sub-agent reports its parent's session id, so a full sub-agent would have been told to hand off its parent. The Codex nudge, prompt seed and compact pointer now stay quiet for a payload with an `agent_id`, as the Claude Code nudge already did.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Measure Vibe against the model window | The shared ceiling then gives one nudge point for Claude Code and Vibe under any setting. |
| Fall back to the compaction point above 95% | Writing the note takes tokens, so a nudge right before compaction comes too late. |
| Keep a named list of default-on runtimes | A runtime added later stays off until its adapter is proven. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Vibe adapter, usage and nudge tests | PASS, 160 of 160 |
| Flag resolver tests | PASS, 41 of 41 |
| Handover CLI tests | PASS, 210 of 210 |
| Codex adapter tests with the sub-agent case | PASS, 35 of 35, and the new case failed before the guard |
| Conformance and withdraw tests | PASS, in the run of 86 before the sub-agent case |
| Claude, goal, history and killer tests | PASS, 179 of 179 |
| Core, shell, sub-agent guard and OpenCode plugin tests | PASS, 350 of 350 |
| Wrapper tests | PASS, 221 of 221 |
| Vibe lifecycle tests | PASS, 59 of 59 after two tests set their switch to off outright |
| OpenCode goal handover and Pi extension tests | PASS, 11 of 11 and 70 of 70 |
| Live hop on Pi 1.12.0 | PASS. The hop finished in 35 seconds and the new session gave all four answers. The scorer prints 4/5, because Pi renames its process and the scorer then misses the stop signal, which `relaunch.log` holds |
| Live hop on OpenCode 2.6.7 | PASS, 5/5 in 60 seconds, scored after the reader fix below |
| Live hop on Codex 0.180.0 | NOT RUN, the account hit its usage limit before the first turn |
| Live hop on Vibe 3.2.8 | NOT RUN, no Vibe allowance |
| Nudge points on two recorded Vibe sessions | 350000 and 375000 tokens with the shipped settings |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The note quotes the operator's first message as typed.** The live hops planted a fake database password in that message, and it reached the note in the `operator_instruction` field. A history lookup redacts the same text. Notes stay on the machine and are gitignored.
2. **The trigger index is not rebuilt.** Another session has uncommitted packets in this tree, and a rebuild would index them too.
3. **Codex and Vibe have no live hop on the installed versions.** Vibe last passed live hops in packets 045, 046 and 047.
4. **Codex nudges earlier in absolute tokens.** Its model window is 258400 tokens, so 0.70 is about 180900 tokens.
5. **A sub-agent never gets its own hop.** It relies on its runtime's own compaction. 57 recorded Claude Code sub-agents compacted and went on under the same agent id.
<!-- /ANCHOR:limitations -->

---
