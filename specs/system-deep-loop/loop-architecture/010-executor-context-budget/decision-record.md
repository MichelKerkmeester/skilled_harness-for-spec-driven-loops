---
title: "Decision Record: Executor context budget for system-deep-loop dispatch"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "010-executor-context-budget operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/010-executor-context-budget"
    last_updated_at: "2026-12-21T05:52:50.813Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Executor context budget for system-deep-loop dispatch

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Keep native agent loops in scope of the context budget work. | Not stated. | none | spec.md scope |
| Q002 | Measure only where usage exists, since not every runtime has usage left to measure live. | Not stated. | none | plan.md measurement step |
| Q003 | Build the per-step usage script and take the baseline from the Vibe exports already measured, measuring other runtimes when their usage returns. | Not stated. | none | plan.md, usage script |
| Q004 | Land the budget packet on Skilled main and push it. | Not stated. | none | implementation-summary.md (landed on Skilled main as 71f4d9c8f07..d8fa2c3e485) |
| Q005 | Fix the Vibe trailing newline, investigate the small OpenCode skip saving, and keep the repo guard plugins loaded under the OpenCode skip while dropping its subagents and MCP stays acceptable. | Not stated. | None | tasks.md Phase 6, implementation-summary.md limitations 6 and 7, scripts/lib/context-budget.cjs applyConfigToml |
| Q006 | Investigate why the OpenCode skip saves so little before choosing how the skip should work. | Not stated. | None | implementation-summary.md limitation 7 |
| Q007 | cli-opencode skipProjectContext sets both project and Claude instruction disable switches and points OPENCODE_CONFIG_DIR at a per-run folder that links the global config and every global and repo plugin. | Not stated. | claude:f4a66635-9730-45e7-b7ac-5568eae33a77:toolu_01TgXkoH3tckvnn5DBN6vtxK:0 | T037, T038, T039, T040 |
| Q008 | Run the alignment battery on the full scope of the two context-budget commits. | Not stated. | none | implementation-summary.md verification |
| Q009 | Run the alignment review lanes and the critic on the vibe-deepseek CLI route rather than native agents. | Not stated. | none | implementation-summary.md verification |
| Q010 | Fix the duplicate plugin link, the fan-out and dispatch temp-folder leak and the in-scope doc gaps now, leaving the changelog and root README findings to the operator. | Not stated. | none | tasks.md, implementation-summary.md limitations |
| Q011 | A dispatched @markdown agent creates the v4.2.2.1 release note through /create:changelog. | Not stated. | none | implementation-summary.md |
| Q012 | DEEP_LOOP_CONTEXT_BUDGET becomes the repo default, read from the process environment then hook-flags.env, resolved by a script at setup and documented so doctor:env lists and saves it. | Not stated. | none | implementation-summary.md |
| Q013 | /deep:loop keeps each executor's own defaults, and the boundary is documented in the hub SKILL.md, the /deep:loop doc and the changelog, with the follow-up recorded in the packet. | Not stated. | none | implementation-summary.md |
| Q014 | Take up the recorded follow-up and give /deep:loop items a context budget. | Not stated. | None | T052 |
| Q015 | Launch OpenCode, Pi and Vibe loop items through quota-failover-run.cjs and correct the docs, with no new runner; Codex and Claude Code items keep their defaults. | Not stated. | Q013 | T052 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_012augzUiHC2Xiza86ByPir4:0 -->

Question:
```text
Context-budget plan for every system-deep-loop executor (Vibe, codex, claude, opencode, pi): step one measures input tokens per step on one fixed research brief and one fixed review brief. Then: a contextBudget setting on executor config translated per CLI (compaction threshold, tool output cap, skip project context), the same in quota failover, read/log rules in iteration prompts (grep first, at most 80 lines per read, gate output to a log), a handoff file on failover instead of a bare rerun, and iterations reading a reducer summary plus the last few state rows. The measured cause: whole-file reads re-sent every step, 50 to 84 percent of input. It edits the Skilled skill in its own packet. Start it?
```

Options:
```text
Start, measure first (Recommended)
Measure only
Hold until loop ends
```

Answer:
```text
What about when you use native agents for loops
```

### Q002
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_01WKKfyaMy3amuWnnBT7c3FR:0 -->

Question:
```text
With native agents in scope: the prompt read rules and the reducer-summary input apply to native loops. The per-CLI budget flags don't, because native subagents inherit the parent session's settings. Start the context-budget packet in Skilled with that scope?
```

Options:
```text
Start, native included (Recommended)
Measure only
Hold until loop ends
```

Answer:
```text
We dont have usage for each runtime
```

### Q003
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_019uwKfwLocPrJ4v1nb9nK73:0 -->

Question:
```text
There's no usage left to measure every runtime live. So: build the per-step usage script anyway, take the baseline from the Vibe exports already measured today (b119, fcx, fes, lv, vr8), then make all the changes, with native covered by the prompt and summary rules. Other runtimes get measured whenever their usage comes back. Start the Skilled packet on that basis?
```

Options:
```text
Start, Vibe baseline (Recommended)
Changes only, no script
Hold
```

Answer:
```text
Start, Vibe baseline (Recommended)
```

### Q004
<!-- source: claude:ba209267-9fb2-43ce-9307-7a9510f75776:toolu_01UjvPNdX2SoGvfiVxALbm63:0 -->

Question:
```text
The executor context-budget packet is built and checked in its own Skilled clone: 8 commits, budget flags on every external CLI and every deep-loop mode, read rules and summary input for native agents too. I reran the tests (72 of 72 dispatch tests plus 185 others pass), and the strict validate says PASSED. How should it go into Skilled?
```

Options:
```text
Land on main, no push (Recommended)
Land and push
Hold in the clone
```

Answer:
```text
Land and push
```

### Q005
<!-- source: claude:f4a66635-9730-45e7-b7ac-5568eae33a77:toolu_01WNSAmvVS8tc4wDw1Juut51:1 -->

Question:
```text
Which code fixes from the context-budget review should I make next? Each would go through tests and validation before any commit.
```

Options:
```text
Warn on OpenCode skip (Recommended)
Keep Vibe trailing newline
Look into OpenCode's small saving
No code fixes
```

Answer:
```text
Keep Vibe trailing newline, Look into OpenCode's small saving, "opencode skip cants skip repo guard plugins, subagents and mcp is fine tho"
```

### Q006
<!-- source: claude:f4a66635-9730-45e7-b7ac-5568eae33a77:toolu_01TgXkoH3tckvnn5DBN6vtxK:0 -->

Question:
```text
OpenCode has no switch that skips only AGENTS.md: OPENCODE_DISABLE_PROJECT_CONFIG also drops the repo guard plugins. Restoring them needs OPENCODE_CONFIG_DIR, which replaces the global ~/.config/opencode (your provider deny policies and global plugins), so every run would need its own folder linking both back. The skip saves only about 2k tokens on OpenCode. How should skipProjectContext work on cli-opencode?
```

Options:
```text
Report it not supported (Recommended)
Build a per-run config folder
Investigate the saving first
```

Answer:
```text
Investigate the saving first
```

### Q007
<!-- source: claude:f4a66635-9730-45e7-b7ac-5568eae33a77:toolu_01XymnnVYXPYXczkZpp435J5:0 -->

Question:
```text
Investigation result: OpenCode's skip saved only ~2k tokens because OpenCode then loads ~/.claude/CLAUDE.md (the same rules) instead of AGENTS.md. Turning that off as well, plus a per-run OPENCODE_CONFIG_DIR folder that links your global opencode.jsonc and all 23 global and repo plugins, measured 12,119 prompt tokens against 20,035 on the default budget (-40%), with every guard plugin loaded and no warnings. How should cli-opencode's skipProjectContext work?
```

Options:
```text
Build the per-run folder (Recommended)
Report it not supported
```

Answer:
```text
Build the per-run folder (Recommended)
```

### Q008
<!-- source: claude:4e11c9c8-c14a-4ea7-9a6b-9d278e7a93eb:toolu_01UtJQPHHjzPZEk4N3M8hHPH:0 -->

Question:
```text
Alignment scope for the two context-budget commits (e7a60d55fe8..a4f5637586b): 12 files, 9 surfaces fire, 46 battery rows. Run the battery on this scope?
```

Options:
```text
Approve (Recommended)
Narrow surfaces
Cancel
```

Answer:
```text
Approve (Recommended)
```

### Q009
<!-- source: claude:4e11c9c8-c14a-4ea7-9a6b-9d278e7a93eb:toolu_01HZBZiNXWBinUy9UzpN7Uci:0 -->

Question:
```text
Battery: 32 pass, 3 fail (two root README.md rows that look pre-existing, plus OPENCODE_CONFIG_DIR missing from .env.example). Which executor should run the 3 review lanes (A code+CI, B skill docs, C READMEs/changelogs/env) and the critic?
```

Options:
```text
vibe-deepseek CLI (Recommended)
Native preset
Battery only
Cancel
```

Answer:
```text
vibe-deepseek CLI (Recommended)
```

### Q010
<!-- source: claude:4e11c9c8-c14a-4ea7-9a6b-9d278e7a93eb:toolu_017p1qaN58fVuy25UGVyfVcv:0 -->

Question:
```text
The alignment run on the two context-budget commits found a P1: the plugin folder can link the guard plugin twice when a worktree session sets OPENCODE_CONFIG_DIR, which risks 'Duplicate plugin ID'. It also found doc gaps and a temp-folder leak. What should I fix now, in packet 010-executor-context-budget?
```

Options:
```text
P1 + leak + docs (Recommended)
P1 only
P1 + docs, no leak fix
Nothing now
```

Answer:
```text
P1 + leak + docs (Recommended)
```

### Q011
<!-- source: claude:2883ba25-89d8-4f96-9502-6782853ba3aa:toolu_01EbhZ5JqrAXshbsZ9A6iaU1:0 -->

Question:
```text
My context-budget entry went into the tagged v4.2.2.0 note and is already pushed (9de7ecf7435). I've reverted it locally, not committed yet. /create:changelog hard-blocks unless it runs as the @markdown agent, and your memory rule says no Agent-tool workers unless you ask. How should the v4.2.2.1 note get created?
```

Options:
```text
Dispatch @markdown (Recommended)
You restart with @markdown
Revert only, note later
```

Answer:
```text
Dispatch @markdown (Recommended)
```

### Q012
<!-- source: claude:2883ba25-89d8-4f96-9502-6782853ba3aa:toolu_01SNgKxJWk6sM6sbechrjsD6:0 -->

Question:
```text
How should repo users adjust the deep-loop context budget? Today they can only pass --context-budget per run or edit the vendored config template, which an update overwrites. doctor:env saves preferences to .skilled/hooks/hook-flags.env, which the deep-loop scripts never read.
```

Options:
```text
Env default via doctor:env (Recommended)
Per-control env vars
Docs only
```

Answer:
```text
Env default via doctor:env (Recommended)
```

### Q013
<!-- source: claude:2883ba25-89d8-4f96-9502-6782853ba3aa:toolu_01SNgKxJWk6sM6sbechrjsD6:1 -->

Question:
```text
/deep:loop dispatches each item's executor itself, by composing the CLI call, so it never goes through the runtime command builder that applies the budget. How should the budget relate to /deep:loop?
```

Options:
```text
Document the boundary (Recommended)
Integrate now
```

Answer:
```text
Document the boundary (Recommended)
```

### Q014
<!-- source: claude:807e9a16-ca02-4d83-ab77-3b487274dce4:toolu_01V1xVENuAXQ5RJm34K2UVvS:0 -->

Question:
```text
Packet 010 (executor context budget) is finished and pushed (origin/main = bedcde614db, tree clean). What should this session work on next?
```

Options:
```text
Budget into /deep:loop (Recommended)
Something else
Nothing for now
```

Answer:
```text
Budget into /deep:loop (Recommended)
```

### Q015
<!-- source: claude:807e9a16-ca02-4d83-ab77-3b487274dce4:toolu_014AdNF75SB3xjVktKm8vUHk:1 -->

Question:
```text
How should a context budget reach /deep:loop items? I found that quota-failover-run.cjs, the existing wrapper for OpenCode, Pi and Vibe calls, already applies DEEP_LOOP_CONTEXT_BUDGET. So the current docs, which say no loop item ever gets a budget, are wrong for items launched through it.
```

Options:
```text
Use the existing wrapper (Recommended)
New runner for all five CLIs
Only correct the docs
```

Answer:
```text
Use the existing wrapper (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
