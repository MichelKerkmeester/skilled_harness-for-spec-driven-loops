---
title: "subagent-handover -- Sub-agent handover"
description: "This scenario checks that a nearly full sub-agent returns a note and that its parent continues the task in a fresh sub-agent."
trigger_phrases:
  - "sub-agent handover"
  - "subagent handover scenario"
version: 1.0.2.0
---

# subagent-handover -- Sub-agent handover

This document captures the scenario contract, the commands, the checks and the source anchors.

---

## 1. OVERVIEW

A sub-agent that fills its window cannot restart without losing its parent. With the switch on, it ends with a note and its parent starts a fresh sub-agent on that note. The first part checks the rules without a model. The second part is one live run on Claude Code.

### Why This Matters

Without this feature the sub-agent depends on compaction, which can drop exact values. On OpenCode it kept 10 of 26 details in two of three measured runs.

---

## 2. SCENARIO CONTRACT

- Feature ID: subagent-handover
- Objective: confirm that the feature is on by default for OpenCode only, asks once at the token point, continues in a fresh sub-agent and stops after five continuations
- Real user request: a user gives a sub-agent more reading than fits in one window and still wants every detail back.
- Prompt: `Start one general-purpose sub-agent. It must read a.txt, b.txt, c.txt and d.txt one after another and report the code in each file. Then give me the four codes.`
- Expected execution process: run the suite first. Then make four text files with one code each in a new scratch folder outside the repository, and run the live command there.
- Expected signals: the suite prints `fail 0`. The live run logs one `subagent-handover` line per asked sub-agent, with its `fill`, and answers with all four codes.
- Desired user-visible outcome: the operator gets all four codes, although the first sub-agent did not finish.
- Pass/fail: PASS if the suite passes, a second sub-agent ran and all four codes are right. FAIL if a code is wrong or missing, or the parent finishes the reading itself. SKIP the live part when Claude Code is missing, not signed in or out of usage, and name that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Start one general-purpose sub-agent. It must read a.txt, b.txt, c.txt and d.txt one after another and report the code in each file. Then give me the four codes.`

### Commands

1. Run the rules without a model, from the repository root:
   ```bash
   env -u AI_SESSION_CHILD node --test .skilled/hooks/session-handover/tests/subagent-handover.test.cjs
   ```
2. Make the files. Each one holds about 6000 tokens of filler and one code:
   ```bash
   repo=$PWD; work=$(mktemp -d); state=$(mktemp -d); cp -R .claude "$work/.claude"; ln -s "$repo/.skilled" "$work/.skilled"
   for f in a b c d; do { yes "filler line for file $f" | head -1000; echo "code-$f: $(openssl rand -hex 4)"; } > "$work/$f.txt"; done
   ```
3. Run the prompt with a low token point and the main handover off. The empty flag file and the unset lines keep your own handover settings out of the run:
   ```bash
   : > "$state/empty.env"
   (
     cd "$work"
     for v in $(awk 'BEGIN{for(k in ENVIRON) print k}' | grep -E '^(SKILLED_LOOP_|SESSION_HANDOVER_|SUBAGENT_HANDOVER|SYSTEM_(SESSION|SUBAGENT)_HANDOVER|AI_SESSION_CHILD|CLAUDECODE$|CLAUDE_CODE_SESSION)'); do unset "$v"; done
     XDG_RUNTIME_DIR="$state" HOOK_FLAGS_CONFIG="$state/empty.env" SYSTEM_SESSION_HANDOVER_CLAUDE_ENABLED=0 \
       SYSTEM_SUBAGENT_HANDOVER_ENABLED=1 SUBAGENT_HANDOVER_TOKENS=30000 \
       claude -p --model sonnet --permission-mode bypassPermissions "<the prompt above>" < /dev/null
   )
   ```
   A sub-agent started at about 22000 tokens here and reached about 36000 after two files, so 30000 asks it halfway. When your sub-agent starts above 30000, set a point about 8000 above its start.
4. Compare the answer with the files and count the requests:
   ```bash
   grep -h '^code-' "$work"/*.txt; grep -c ' subagent-handover ' "$state/skilled-relaunch/relaunch.log"
   ```

### Expected

The suite covers the default, the single request, the parent's instruction and the last continuation. In the live run, the first sub-agent returns a note that opens with `Handover note: this sub-agent ran out of context and the task is unfinished.` The parent then starts a new sub-agent, whose task holds `[subagent-handover] continuation 1`.

### Evidence

Keep the suite summary, the live answer, the four `code-` lines and the request count.

### Pass / Fail

- **Pass**: `fail 0`, at least one request logged, a second sub-agent and four right codes.
- **Fail**: a wrong or missing code, no second sub-agent after a note, or a sixth continuation.

### Failure Triage

1. No request logged: the point is above what the sub-agent read. Lower it.
2. A `subagent-handover-window-unknown` line: the window is unknown, so only the token point counts. This is expected without `autoCompactWindow`.
3. Many continuations in a row: the point is below the fill a sub-agent starts with. Raise it.


---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root playbook and scenario index |
| [session-handover-loop](../../references/feature-catalog-context-preservation-session-handover.md#session-handover-loop) | Feature contract for the handover |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/hooks/session-handover/lib/subagent-handover.cjs` | Token point, request, note check and parent instruction |
| `.skilled/hooks/session-handover/claude/handover-context-nudge.mjs` | Claude Code side of the request |
| `.opencode/plugins/session-handover.js` | OpenCode side, with the closing calls |
| `.skilled/hooks/session-handover/bin/subagent-history.mjs` | Redacted search of the earlier sub-agent |
| `.skilled/hooks/session-handover/tests/subagent-handover.test.cjs` | Automated checks |

Provenance: .skilled/hooks/session-handover/tests/subagent-handover.test.cjs

---

## 5. SOURCE METADATA

- Group: Plugins And Hooks
- Playbook ID: subagent-handover
- Canonical root source: manual-testing-playbook.md
- Feature file path: plugins-and-hooks/subagent-handover.md
