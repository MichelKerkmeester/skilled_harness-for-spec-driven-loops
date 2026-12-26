---
title: "Implementation Summary"
description: "A nearly full sub-agent on Claude Code, OpenCode, Codex or Vibe can return a handover note that its parent continues in a fresh sub-agent. It has its own switch, off by default. Live runs passed on Claude Code and OpenCode."
trigger_phrases:
  - "subagent handover trial implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/064-subagent-handover-trial"
    last_updated_at: "2026-12-26T08:30:00Z"
    last_updated_by: "claude"
    recent_action: "Built the sub-agent handover trial and passed its live runs"
    next_safe_action: "Operator decides whether to turn the trial on"
    packet_purpose: "Purpose: Continue a full sub-agent in a fresh one under the same parent."
    blockers: []
    key_files:
      - ".skilled/hooks/session-handover/lib/subagent-handover.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-064-subagent-handover-trial"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Whether to keep the trial on and extend it to the other runtimes."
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
| **Spec Folder** | 064-subagent-handover-trial |
| **Completed** | 2026-12-26 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

With `SYSTEM_SUBAGENT_HANDOVER_ENABLED=1`, a nearly full sub-agent on Claude Code, OpenCode, Codex or Vibe ends with a note, and its parent continues the task in a fresh sub-agent. The switch is off by default.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The first live round put the parent's instruction inside the note. Claude Code warned the parent not to obey a sub-agent's report, and the OpenCode sub-agent ignored the request. The instruction moved to the hook, and OpenCode now refuses late tool calls. The second round showed a loop on Claude Code: its tool result repeats the prompt, which holds the earlier note. Only the report itself is read now.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The note holds facts only | A parent should not obey its sub-agent, so the instruction comes from the hook the operator switched on. |
| The hook answers only for a sub-agent it asked | A sub-agent can quote a file that holds the note's first line. |
| A switch of its own, independent of the main handover | The operator asked for a separate feature flag. |
| Ask at 400000 tokens, or 85% of a smaller window | 404 recorded sub-agents passed 250000 tokens, and only 57 logs show a compaction, never before 457000. An earlier point would interrupt most of them for nothing. |
| Off by default | A parent model still decides whether to follow the instruction. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Round 1, one run per runtime, prompt mentioned handover | Claude Code correct with three sub-agents and a warning. OpenCode ignored the request |
| Round 2, two runs per runtime, neutral prompt | OpenCode 2 of 2 clean. Claude Code correct in both, one with the loop described above |
| Round 3 after the fix, neutral prompt | Claude Code 3 of 3 clean, one of them with a background sub-agent. OpenCode 1 of 1 clean |
| Left-out word found by lookup | Claude Code in round 1 by the third sub-agent. OpenCode by a direct call of the search |
| Same task with the switch off, two runs each | Claude Code $0.68 and 32 seconds, against $0.51 and $0.71 and 38 to 46 seconds with handover. OpenCode 54k fresh input tokens against 78k to 117k with handover |
| Estimate over 404 recorded Claude Code sub-agents that passed 250000 tokens | 41% less context re-read. Net cost between 9% lower and 6% higher, depending on how much a fresh sub-agent reads again |
| Live runs of the final code with the main handover off | Claude Code and OpenCode both correct, no file read twice |
| Sub-agent tests | PASS, 9 of 9 |
| Handover, flag, Vibe lifecycle, plugin and Pi suites | PASS, 766 of 766 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The live runs used a low token point and one simple task.** A real task near 250000 tokens has not been tried.
2. **A sub-agent in its own worktree has not been tried.** The instruction names the working directory, but no run covered it.
3. **The parent spends its own context on the note.**
4. **Codex and Vibe have no live run.** Their tests pass, but whether each runtime delivers the texts to a real sub-agent is unproven. The Vibe payloads in the tests follow the adapter's documented fields, since no recorded Vibe session used a sub-agent.
5. **Pi has nothing to hand over.** It has no sub-agent tool, and none of its last 400 sessions called one.
<!-- /ANCHOR:limitations -->

---
