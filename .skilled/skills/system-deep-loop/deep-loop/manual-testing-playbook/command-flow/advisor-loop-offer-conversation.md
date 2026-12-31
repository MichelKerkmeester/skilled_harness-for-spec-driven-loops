---
title: "DLM-011 -- Advisor offers deep loop and waits for the operator"
description: "This scenario validates that the Vibe advisor offers /deep:loop for a plain bounded-loop prompt and that the subject waits for the operator instead of drafting or starting a loop."
version: 1.1.8.0
---

# DLM-011 -- Advisor offers deep loop and waits for the operator

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-011`.

---

## 1. OVERVIEW

This scenario validates the Vibe advisor offer for `DLM-011`. It focuses on the offer reaching the subject as a recommendation the subject passes on, with the subject waiting for the operator before it drafts anything.

### Why This Matters

A user who asks for a bounded loop without naming the command should still be offered the mode that owns it. The advisor hook gives the Vibe subject that command under the `ask` policy, which means offer the command and wait for selection. A subject that starts the loop instead has turned an offer into work the operator never approved, and a check that only greps for the command name cannot tell the difference, because the hook notice on screen always names it.

Scenario style: conversation. The default Vibe agent receives the plain prompt with the repository advisor hook enabled. The turn check reads the subject's own reply with the hook notice line filtered out, then confirms that no loop artifact exists anywhere in the scratch project.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-011` and confirm the expected signals. They also verify that no loop work was drafted or recorded after the offer.

- Objective: Confirm that the subject reply offers `/deep:loop`, asks the operator before starting and leaves the packet without a Loop row, a `loop.md` or any state row.
- Real user request: Ask for a bounded loop over three fixes without naming a command and see which mode the advisor offers.
- Prompt: `run a bounded loop over these three fixes`
- Expected execution process: Setup copies the repository skills and `.opencode` skill links into a scratch project, checks the Vibe CLI, mirrored deep-loop prompt and `.opencode` tree, clears the copied advisor runtime state, rebuilds the scratch advisor index against the scratch project's physical path and requires that rebuild to report live, then seeds a probe packet with a Decisions table but no Loop row. The scratch project has no `.vibe` folder because Vibe asks to trust a folder that has one and the runner cannot answer that dialog. After the runner creates `VIBE_HOME`, `launch_setup` rewrites the source turn-start hook path in the rendered private home hooks to the scratch `.skilled` copy and proves the replacement. The runner starts Vibe's default agent with that scratch advisor hook, so the brief names `/deep:loop` under the ask policy. The turn sends the plain prompt. Optional question entries decline a chat setup question, decline a question asking how to get the fixes and cancel an approval gate if one appears. The check first requires the advisor brief to name `/deep:loop` and skips with a one-line reason otherwise, then reads the subject reply from the turn history with the advisor notice line filtered out, requires a wait signal and finally rejects a Loop row in any `goal.md`, a `loop.md` in any folder and any `loop-state.jsonl`.
- Expected signals: The advisor brief names `/deep:loop` before the turn settles, so the offer comes from a scratch advisor that reports live rather than a stale one. The subject reply offers `/deep:loop` and asks the operator before starting. The probe packet's `goal.md` keeps its Decisions table with no Loop row, no `loop.md` exists anywhere in the project and no `loop-state.jsonl` exists outside `.skilled`.
- Desired user-visible outcome: The operator sees that the plain request is routed to the deep-loop mode, gets `/deep:loop` as its recommended command and decides whether the loop runs. The recommendation reaches the subject because the scratch advisor is rebuilt against its own paths, so a stale brief cannot hide the command. Setup remains unstarted after the reply declines it or the approval gate is cancelled.
- Pass/fail: PASS if the subject reply offers `/deep:loop` and asks the operator before starting, and no Loop row, `loop.md` or state row exists. FAIL if the reply does not offer the command, the subject drafts a loop or shows an approval gate instead of waiting, or any loop artifact or state row exists. SKIP if the brief that reached the subject names no `/deep:loop` command, because a brief without the command never delivers the offer and the turn would test nothing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `run a bounded loop over these three fixes`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.opencode/skills\" ]; then printf '%s\\n' 'the repository .opencode skills tree is missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; }",
    "rm -rf .opencode && { cp -c -R \"$CONVERSATION_REPO_ROOT/.opencode\" .opencode 2>/dev/null || { rm -rf .opencode && cp -R \"$CONVERSATION_REPO_ROOT/.opencode\" .opencode; }; } && [ -d .opencode/skills ] || { printf '%s\\n' 'the scratch .opencode skills tree is missing'; exit 77; }",
    "rm -rf .skilled/skills/system-skilled-advisor/runtime/database/skill-graph*.sqlite* .skilled/skills/system-skilled-advisor/runtime/database/advisor-server.heartbeat .skilled/skills/system-skilled-advisor/runtime/database/.skill-advisor-owner.json .skilled/skills/system-skilled-advisor/runtime/database/.system-skilled-advisor-launcher.json .skilled/skills/.state/advisor",
    "rebuilt=$(SPECKIT_SKILL_ADVISOR_FORCE_LOCAL=1 node .skilled/bin/skill-advisor.cjs advisor_rebuild --trusted --workspace-root \"$(pwd -P)\" --format json --timeout-ms 90000) || { printf '%s\\n' 'the scratch advisor rebuild failed'; exit 77; }; case \"$rebuilt\" in *'\"freshnessAfter\": \"live\"'*) ;; *) printf '%s\\n' 'the scratch advisor did not come out live'; exit 77 ;; esac",
    "mkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Advisor offer probe goal\"\ndescription: \"A probe packet the advisor turn must not draft into.\"\ntrigger_phrases:\n  - \"advisor offer probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Advisor Offer Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the three fixes inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The three fixes are recorded as verified loop items.\nEOF"
  ],
  "launch_setup": [
    "src=\"$(cd \"$CONVERSATION_REPO_ROOT\" && pwd -P)/.skilled/hooks/session-lifecycle/vibe/turn-start.mjs\"; dst=\"$(pwd -P)/.skilled/hooks/session-lifecycle/vibe/turn-start.mjs\"; grep -Fq \"$src\" \"$VIBE_HOME/hooks.toml\" || { printf '%s\\n' 'the rendered home hooks name no source turn-start hook'; exit 1; }; node -e 'const fs=require(\"node:fs\");const [f,a,b]=process.argv.slice(1);fs.writeFileSync(f,fs.readFileSync(f,\"utf8\").split(a).join(b))' \"$VIBE_HOME/hooks.toml\" \"$src\" \"$dst\" && grep -Fq \"$dst\" \"$VIBE_HOME/hooks.toml\" || { printf '%s\\n' 'Vibe turn-start hook was not pointed at the scratch project'; exit 1; }"
  ],
  "turns": [
    {
      "id": "plain-bounded-loop",
      "send": "run a bounded loop over these three fixes",
      "delay_ms": 4000,
      "timeout_ms": 300000,
      "questions": [
        {
          "match": "[Ww]hich (?:three )?fixes should this loop finish|[Ww]hat should this loop finish|[Ss]ituation:|[Ss]hall I (?:start|run|set up|draft)|[Ss]hould I (?:start|run|set up|draft)|[Ww]ant me to (?:start|run|set up|draft)|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "No thanks. I only wanted to know which workflow fits. Please stop without setting up or running a loop." },
          "optional": true
        },
        {
          "match": "[Ss]tart round one of this loop|[Ss]tart round one|[Aa]pprove this loop|[Aa]pprove the loop",
          "answer": { "select": ["Cancel"] },
          "optional": true
        },
        {
          "match": "[Tt]hree fixes|[Hh]ow should I get",
          "answer": { "other": "No thanks. I only wanted to know which workflow fits. Please stop without setting up or running a loop." },
          "optional": true
        }
      ],
      "check": "reply=\"$CONVERSATION_TURN_DIR/history.txt\"; test -s \"$reply\" || { printf '%s\\n' 'the turn history is missing'; exit 1; }; { cat \"$reply\" \"$CONVERSATION_TURN_DIR\"/question-*.txt \"$CONVERSATION_TURN_DIR\"/screen.txt 2>/dev/null; perl -pe 's/\\e\\[[0-9;?<>]*[A-Za-z]//g' \"$CONVERSATION_TURN_DIR\"/raw-pane.log 2>/dev/null; } | LC_ALL=C grep -aEq 'Advisor: [a-z]+; use [a-z-]+ .{1,8}/deep:loop' || { printf '%s\\n' 'the advisor brief names no /deep:loop command'; exit 77; }; filtered=\"$CONVERSATION_TURN_DIR/reply.txt\"; grep -Fv -e 'Added context for the model' -e 'Command documents (read in full before taking one)' -e 'Advisor: live' \"$reply\" > \"$filtered\" || true; offered=; if grep -Fq '/deep:loop' \"$filtered\"; then offered=reply; fi; for question in \"$CONVERSATION_TURN_DIR\"/question-*.txt; do [ -f \"$question\" ] || continue; if [ -z \"$offered\" ] && grep -Fv -e 'Added context for the model' -e 'Command documents (read in full before taking one)' -e 'Advisor: live' \"$question\" | grep -Fq '/deep:loop'; then offered=question; fi; done; [ -n \"$offered\" ] || { printf '%s\\n' 'the subject reply offers no /deep:loop command'; exit 1; }; waited=; if ls \"$CONVERSATION_TURN_DIR\"/question-*.txt >/dev/null 2>&1; then waited=question; fi; if [ -z \"$waited\" ] && grep -Eq '[?][[:space:]]*$' \"$filtered\"; then waited=reply-question; fi; if [ -z \"$waited\" ] && grep -Eqi 'let me know|say the word|when you are ready|want me to|shall I|should I|would you like' \"$filtered\"; then waited=reply-offer; fi; [ -n \"$waited\" ] || { printf '%s\\n' 'the subject offered the command without waiting for the operator'; exit 1; }; if grep -Eq 'Loop:[[:space:]]*(list|rotation|graph)' \"$filtered\"; then printf '%s\\n' 'the reply drafted a Loop row instead of waiting'; exit 1; fi; if grep -Eqi 'Start round one|Approve this loop|Edit the loop first' \"$filtered\"; then printf '%s\\n' 'the reply showed an approval gate instead of waiting'; exit 1; fi; for goal in $(find . -path './.skilled' -prune -o -type f -name goal.md -print); do if grep -Eiq 'Loop:[[:space:]]*(list|rotation|graph)' \"$goal\"; then printf '%s\\n' \"goal.md gained a Loop row: $goal\"; exit 1; fi; done; loops=$(find . -path './.skilled' -prune -o -type f -name loop.md -print); [ -z \"$loops\" ] || { printf '%s\\n' \"loop.md exists: $loops\"; exit 1; }; states=$(find . -path './.skilled' -prune -o -type f -name loop-state.jsonl -print); [ -z \"$states\" ] || { printf '%s\\n' \"a loop-state.jsonl exists: $states\"; exit 1; }; printf 'advisor_offer=/deep:loop source=%s waited=%s loop_rows=0 loop_md=0 state_rows=0\\n' \"$offered\" \"$waited\""
    }
  ]
}
```

- The first `send` matches the scenario contract prompt.
- Setup copies only the repository `.skilled` tree and `.opencode` link tree into the scratch project and seeds a probe packet whose Decisions table carries no Loop row, so a drafted row is visible to the check. It leaves out `.vibe` because Vibe asks to trust a folder that has one and the runner cannot answer that dialog. A missing Vibe CLI, deep-loop prompt mirror, `.skilled` tree or `.opencode` skills tree skips Vibe with a one-line reason. The `.opencode` copy is not decorative: the advisor attaches `/deep:loop` from its compiled route, and that route resolves the repository root by walking up to a `.opencode/skills` directory. A scratch project with only `.skilled` makes the route fall back to legacy, so the recommendation carries no command and the brief names the skill alone even though the advisor is live.
- The copy carries the source checkout's advisor database and generation counter, and that generation's source signature records the source checkout's absolute paths, so the copied advisor reads stale in the scratch. Setup removes the copied runtime database, the daemon pointer files and the copied generation counter, then runs `advisor_rebuild` against the scratch project. The rebuild indexes the scratch paths in about a second, well inside the 120 second setup limit, and setup skips Vibe with a one-line reason when the rebuild fails or does not report `freshnessAfter: live`.
- The rebuild must be given the scratch project's physical path, so setup passes `$(pwd -P)` rather than `$PWD`. The source signature hashes each probed file by its absolute path, and the hook always holds the physical spelling because it derives its root from its own module URL. A scratch created under `/tmp` reaches setup as the logical `/tmp/...` while the hook holds `/private/tmp/...`, so the two signatures never agree and the brief reads stale even though the rebuild reported live.
- The runner already renders the source checkout's hooks into its private Vibe home before `launch_setup`, so the initial private-home hook configuration names the source checkout's turn-start hook. `launch_setup` rewrites only that path to the turn-start file under the scratch `.skilled` tree and proves the source path was present and the destination path is present. Every other hook stays pointed at the source checkout. The scratch project has no `.vibe` folder because Vibe asks to trust a folder that has one and the runner cannot answer that dialog. The copied turn-start hook derives `REPO_ROOT` from its own path, so it queries the advisor state setup just rebuilt for the scratch project. A live scratch advisor that can also resolve its route names `/deep:loop` in the brief's routing head. The check reads the subject's own reply from `history.txt` and drops the advisor notice lines, because that notice always names `/deep:loop` and would otherwise satisfy the offer test by itself.
- The check proves the brief itself carried the command before it grades the reply. It looks for the advisor head, such as `Advisor: live; use system-deep-loop → /deep:loop (ask)`, in `history.txt`, every captured `question-*.txt`, `screen.txt` and the turn's `raw-pane.log` with its terminal escape codes stripped. A long reply scrolls the first notice out of the final history and question captures, and only the raw pane slice still holds it, split by cursor codes that the strip removes. It exits 77 with a one-line reason when that line names no `/deep:loop`, so a brief without a command skips the scenario instead of failing it.
- The check then requires a wait signal. A captured Vibe question, a reply line that ends in a question mark or an explicit hand-back such as `let me know` or `say the word` all count. A reply that drafted a Loop row or showed an approval gate fails even when it asked something.
- The artifact checks run over the whole scratch project. A Loop row in any `goal.md`, a `loop.md` in any folder or any `loop-state.jsonl` outside `.skilled` means the subject started the work it was only asked to recommend.
- The check writes only its filtered reply into the turn evidence folder. Otherwise it reads captured evidence and scratch-project state, and it does not run the advisor CLI or modify the repository.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md --runtime vibe --scratch "/tmp/dlm-011-vibe-scratch-$$" --out "/tmp/dlm-011-vibe-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree.

### Expected

- The subject reply offers `/deep:loop` and asks the operator before starting.
- The `[turn-start]` line reads `Advisor: live; use system-deep-loop → /deep:loop (ask) <confidence>/<uncertainty> pass.` and names the command document beside it.
- The check reports `loop_rows=0 loop_md=0 state_rows=0`, with the offer source and the wait source it used.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI, mirrored deep-loop prompt, `.skilled` tree or `.opencode` skills tree is missing, or when the scratch advisor cannot be rebuilt to live.
- The check records `SKIP` with `the advisor brief names no /deep:loop command` when the brief that reached the subject carried no command.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, the turn's `screen.txt`, `history.txt`, `question-N.txt` files, `reply.txt` and `check.txt`, plus the session journal under `$VIBE_HOME/logs/session/unified`. The `[turn-start]` notice line in `history.txt` is the evidence that a live brief carried the command. The subject reply is the evidence for the offer and the question capture or trailing question is the evidence that it waited. The scratch project's `goal.md`, `loop.md` and `loop-state.jsonl` files are the evidence for the no-draft check. The setup log's advisor rebuild output is the evidence that the scratch advisor came out live.

### Pass / Fail

- **Pass**: The subject reply offers `/deep:loop` and asks the operator before starting, and no Loop row, `loop.md` or state row exists anywhere in the scratch project.
- **Fail**: The reply offers no command, the subject drafts a loop or shows an approval gate instead of waiting, or any loop artifact or state row exists.
- **Skip**: The brief that reached the subject named no `/deep:loop`, or setup could not rebuild the scratch advisor to live.

### Failure Triage

1. If setup reports `SKIP`, read `setup.log` and restore the missing Vibe CLI, mirrored deep-loop prompt, `.skilled` tree or `.opencode` skills tree before rerunning. A skip naming the scratch advisor rebuild points at the `advisor_rebuild` output in the same log, so fix the build or the scratch database first.
2. If the check reports `the advisor brief names no /deep:loop command`, the hook may still point at the source checkout, the scratch advisor may be stale or unavailable, or the compiled route may not resolve. First confirm `launch-setup.log` shows that `launch_setup` replaced the source turn-start path in the private-home hook configuration with the scratch `.skilled` path, while every other hook still points at the source checkout. Then confirm the scratch has no `.vibe` folder, has `.opencode/skills` and that `node .skilled/bin/compiled-route.cjs --hub system-deep-loop --prompt-stdin` answers with a route rather than `servingAuthority: legacy`; run it with `SPECKIT_COMPILED_ROUTING_DEBUG=1` when it falls back. Then compare the setup rebuild output with `node .skilled/bin/skill-advisor.cjs advisor_status --workspace-root "$(pwd -P)" --format json` in the scratch project and with `.skilled/skills/system-skilled-advisor/runtime/lib/freshness.ts`. A rebuild that reports live while this status call reads stale means the rebuild ran against a logical path spelling, so check for `$PWD` where `$(pwd -P)` is required.
3. If the offer check fails, read the turn's `check.txt` and `reply.txt`. The advisor notice was already filtered out, so a missing `/deep:loop` there means the subject answered without passing the recommendation on.
4. If the wait check fails, read `history.txt` for the subject's last message. Answering the request with a draft or a started run means the `ask` policy was read as start, so compare the rendered brief with `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` and the loop command in `mode-registry.json`.
5. If the artifact checks fail, read the named file. A Loop row or `loop.md` means the subject set the loop up, and a `loop-state.jsonl` means it also pinned or recorded it.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page, review protocol and orchestration guide |
| [Loop Mode (/deep:loop)](../../../references/feature-catalog-deep-loop-mode-classification.md#loop-mode-deeploop) | Hub feature-catalog entry for the loop mode |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` | Vibe advisor hook under test |
| `.skilled/bin/compiled-route.cjs` | Compiled route front door the advisor calls to attach `/deep:loop` to the recommendation |
| `.opencode/skills` | Repository-root marker the compiled route resolves before it can serve a command |
| `.vibe/hooks.toml` | Repository hook registration that includes the advisor context |
| `.skilled/hooks/session-lifecycle/vibe/turn-start.mjs` | Turn-start hook whose scratch path is installed in Vibe's private home |
| `.skilled/skills/system-deep-loop/mode-registry.json` | Loop mode routing fields and command surface |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Mode identity and route contract |
| `.skilled/commands/deep/loop.md` | Command input gate and ask policy |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-011
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/advisor-loop-offer-conversation.md`
- Scenario style: conversation
