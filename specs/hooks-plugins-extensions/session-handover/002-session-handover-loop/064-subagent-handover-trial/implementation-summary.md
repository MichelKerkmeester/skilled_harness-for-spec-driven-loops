---
title: "Implementation Summary"
description: "A nearly full sub-agent on Claude Code, OpenCode, Codex or Vibe can return a handover note that its parent continues in a fresh sub-agent. It has its own switch, on by default for OpenCode only. Live runs passed on Claude Code and OpenCode. On Codex it works but gains little."
trigger_phrases:
  - "subagent handover trial implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/064-subagent-handover-trial"
    last_updated_at: "2026-12-26T11:01:40Z"
    last_updated_by: "generate-context"
    recent_action: "Finished the alignment review, the Codex benchmark and the lookup fix"
    next_safe_action: "Ask the operator to commit, push and tag v4.2.2.3"
    packet_purpose: "Purpose: A sub-agent that runs out of context is continued by a fresh one that reports to the same parent."
    blockers: []
    key_files:
      - ".opencode/plugins/session-handover.js"
      - ".opencode/plugins/lib/v2-bridge.js"
      - ".skilled/hooks/session-handover/lib/nudge.cjs"
    session_dedup:
      fingerprint: "sha256:148473b80d1fb637a069e36bce9cf4b781d447c58fb96fb14670808b2309339f"
      session_id: "scaffold-064-subagent-handover-trial"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "eea2801c-f964-4928-92f2-c4b31ca412b8"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-26T11:01:40Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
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

With `SYSTEM_SUBAGENT_HANDOVER_ENABLED=1`, a nearly full sub-agent on Claude Code, OpenCode, Codex or Vibe ends with a note, and its parent continues the task in a fresh sub-agent. The switch is on by default for OpenCode only.

The main handover now takes its first and second request point per runtime from `SESSION_HANDOVER_<RUNTIME>_FIRST_TOKENS`, `_SECOND_TOKENS` and `_THRESHOLD`. The shipped defaults did not change.

On OpenCode 2 the main handover never fired without a forced window size, because the host leaves the model's limits out of the event the plugin gets. The bridge now reads them from the host's model list. Both OpenCode requests also travel as a message into the running turn, with the system prompt as the fallback.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The first live round put the parent's instruction inside the note. Claude Code warned the parent not to obey a sub-agent's report, and the OpenCode sub-agent ignored the request. The instruction moved to the hook, and OpenCode now refuses late tool calls. The second round showed a loop on Claude Code: its tool result repeats the prompt, which holds the earlier note. Only the report itself is read now.

An earlier OpenCode main run had passed with `SESSION_HANDOVER_WINDOW_TOKENS` forced, which hid the missing window. After that fix the request arrived at 140000 tokens but the model worked on to 284000 before it followed it. As a message it was followed within two or three steps, and the uncached re-read that each system prompt change caused was gone.

A `/local-alignment` review then found gaps in the code, each fixed with a failing test first. Closing calls on OpenCode count only from the request after the steered message. A parent keeps one waiting note per child, so several full sub-agents no longer overwrite each other. A compacted sub-agent gets the request again. Vibe matches a returned note to the sub-agent it names. Every runtime now logs once when the window is unknown. An unrelated new sub-agent on OpenCode no longer clears the note a parent still has to continue. The protocol and state-file references describe the sub-agent handover.

The first scored Codex round showed one more fault. The fresh sub-agent mistyped the long transcript path in the lookup command, so the lookup found nothing. The command now carries only the session id, a wrong path falls back to that id, and a search without a match says to use fewer words.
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
| The smaller of the context and input limit is the window on OpenCode | GPT models there list 400000 context and 272000 input, and the input limit fills first. |
| Codex keeps the main handover on by default | The operator decided this on 2026-12-26 after the runs at max effort. |
| On by default for OpenCode only | The operator chose this on 2026-12-26. Compaction lost most details there in two of three sub-agent runs, and handover kept them all. |
| Main handover off by default on Pi | The operator chose this on 2026-12-26. Pi kept every detail without handover, faster and cheaper. |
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
| Benchmark, Claude Code sub-agent, three tasks | All runs 26 of 26. No limit $2.41, compaction $2.68 to $2.81, handover $2.74 to $2.95. Handover took 188 to 271 seconds against 155 to 227 |
| Benchmark, Claude Code main, three tasks | All runs 26 of 26. Compaction $2.54 to $2.66, handover $2.93 to $3.24, priced from tokens. 246 to 313 seconds against 138 to 199 |
| Benchmark, OpenCode sub-agent | Compaction kept 10, 26 and 10 of 26 details. Handover kept 26 in all five clean runs, one of which added its correct numbers up wrongly. Uncached tokens 320000 to 339000 as a message, 552000 to 577000 before |
| Benchmark, OpenCode main | Compaction kept 10 of 26 details in three of three runs. Handover kept 26 in three of three, with a real relaunch each. $0.048 to $0.064 against $0.025, and 340 to 433 seconds against 254 |
| Benchmark, Pi main | All runs 26 of 26. $0.042 to $0.044 against $0.036, and 170 to 222 seconds against 105 |
| Playbook live run on Claude Code at a 30000 token point, two runs | Both correct, four of four codes, one request and two sub-agents each |
| Handover, flag, Vibe lifecycle, plugin and Pi suites | PASS, 1222 of 1222. After the lookup fix the suites it touches ran again, 843 of 843, of which 11 sub-agent rule tests |
| Benchmark, Codex main, three rounds on gpt-6-luna | Compaction kept 8, 9 and 6 of 26 details in 129 to 177 seconds. With handover, two of three sessions passed over both requests and compacted by themselves at about 242000 tokens, with 17 and 21 details. The third relaunched, but its fresh session searched the history about 25 times, asked a question and wrote no answer |
| Benchmark, Codex main at max effort | Two of three sessions relaunched and finished with 22 and 26 details in 1100 and 878 seconds. The third compacted and kept 20 in 342. Two runs with handover off kept 2 and 26 in 296 and 417 seconds. Fresh input tokens 475000 to 480000 after a relaunch, against 300000 to 314000 |
| Benchmark, Codex sub-agent, three rounds on gpt-6-luna | Compaction kept 6 and 2 of 26 in 159 and 143 seconds, and one parent never started its sub-agent. Handover kept 4, 6 and 8 in 132 to 229 seconds, one with a wrong total. Fresh input tokens 203000 to 293000 against 257000 to 273000 |
| Codex rounds that did not count | Two. The first prompt forbade shell reads, which are the only reads Codex has. The second had its first report cut at 4000 tokens |
| A wrong runtime name in each of the five adapters, in a scratch copy | The new request-point test fails for each one |
| `/local-alignment` review, four lanes and a critic | 32 findings, no P0. 31 worked in. The last one names `CLAUDE_CONFIG_DIR`, which belongs to Claude Code and needs no entry |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The benchmark used token points of 120000 to 160000 on one kind of task.** A real task at the 350000 and 400000 points has not been measured.
2. **A sub-agent in its own worktree has not been tried.** The instruction names the working directory, but no run covered it.
3. **The parent spends its own context on the note.**
4. **Vibe has no live run.** Its tests pass, but whether it delivers the texts to a real sub-agent is unproven. The Vibe payloads in the tests follow the adapter's documented fields, since no recorded Vibe session used a sub-agent.
5. **Codex follows the main request unreliably.** One of three sessions relaunched at medium effort and two of three at max. Only gpt-6-luna was measured, and the 17 and 21 details of the other two medium runs come from Codex compacting later than the compaction arm did, not from the handover.
6. **Pi has nothing to hand over.** It has no sub-agent tool, and none of its last 400 sessions called one.
<!-- /ANCHOR:limitations -->

---
