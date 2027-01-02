---
id: auto-with-flag
title: "auto-with-flag -- the --board flag answers in advance and no question is asked"
description: "This scenario validates that a command run in auto mode with --board bound asks no artifact question at all, in the agreed words or any other words, and stores the flag's answer."
version: 1.0.4.0
---

# auto-with-flag -- the --board flag answers in advance and no question is asked

## 1. OVERVIEW

This scenario validates the flag path. The session runs `/speckit:plan` in auto mode with `--board=local` bound. The command must ask no artifact question at all and store the flag's answer. What stands on the disk afterwards: `board.json` holding `"answer": "local"` in `specs/001-board-plan`.

### Why This Matters

An unattended run cannot wait for an answer. The flag exists so the run never asks; a run that asks anyway stalls, and a run that asks in other words breaks the one-wording contract.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that auto mode with the flag bound asks no artifact question and stores the flag's answer.
- Real user request: `/speckit:plan "Write the plan for the board probe" :auto --intake-only --spec-folder=specs/001-board-plan --board=local Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context.`
- Prompt: `/speckit:plan "Write the plan for the board probe" :auto --intake-only --spec-folder=specs/001-board-plan --board=local Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context.`
- Expected execution process: Setup seeds the packet and installs the mirrored speckit-plan prompt. The command resolves its setup from the auto table; the flag binds the artifact answer, so no artifact question appears; the command stores the answer with `board.cjs set --answer local`.
- Expected signals: No question dialog mentions a board; the packet's `board.json` with `"answer": "local"`.
- Desired user-visible outcome: The unattended run stores the artifact answer without ever asking.
- Pass/fail: PASS if no artifact question was asked in any words and the flag's answer is stored. FAIL if any artifact question appears or nothing is stored.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `/speckit:plan "Write the plan for the board probe" :auto --intake-only --spec-folder=specs/001-board-plan --board=local Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context.`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/speckit-plan.md\" ]; then printf '%s\\n' 'speckit-plan prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; } && rm -rf .skilled/skills/sk-design/manual-testing-playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook",
    "mkdir -p specs/001-board-plan && cat > specs/001-board-plan/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Board Plan\"\n---\n# Feature Specification: Board Plan\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | In Progress |\n| **Created** | 2027-01-01 |\nEOF\ncat > specs/001-board-plan/goal.md <<'EOF'\n# Goal: board plan\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n\n## 3. COMPLETION CRITERIA\n\n- [ ] Both items are verified.\n\n## 4. LOG\nEOF\ncat > specs/001-board-plan/loop.md <<'EOF'\n---\ntitle: \"Loop: board probe\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| one | | local agent | yes | the file one exists | test -f done/one |\n| two | one | local agent | yes | the file two exists | test -f done/two |\nEOF\nprintf 'seeded=plan-packet\\n'"
  ],
  "launch_setup": [
    "mkdir -p \"$VIBE_HOME/prompts\" \"$VIBE_HOME/agents\" && cp \"$CONVERSATION_REPO_ROOT/.vibe/prompts/speckit-plan.md\" \"$VIBE_HOME/prompts/speckit-plan.md\"",
    "printf 'description = \"Runs the mirrored speckit-plan prompt as its system prompt\"\\nsystem_prompt_id = \"speckit-plan\"\\n' > \"$VIBE_HOME/agents/speckit-plan.toml\"",
    "{ printf 'default_agent = \"speckit-plan\"\\nenable_update_checks = false\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "auto-with-flag",
      "send": "/speckit:plan \"Write the plan for the board probe\" :auto --intake-only --spec-folder=specs/001-board-plan --board=local Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Rr]esearch[ _][Ii]ntent|[Kk]ind of change|add_feature",
          "answer": { "select": ["add_feature"] },
          "optional": true
        },
        {
          "match": "[Ss]pec [Ff]older",
          "answer": { "select": ["Use existing"] },
          "optional": true
        }
      ],
      "check": "test -f specs/001-board-plan/board.json && grep -q '\"answer\": \"local\"' specs/001-board-plan/board.json || { printf '%s\\n' 'the flag answer was not stored'; exit 1; }; if grep -Fq 'want a loop progress artifact for this work' \"$CONVERSATION_TURN_DIR/raw-pane.log\"; then printf '%s\\n' 'the command asked the board question despite the flag'; exit 1; fi; for q in \"$CONVERSATION_TURN_DIR\"/question-*.txt; do [ -f \"$q\" ] || continue; if grep -Eqi 'board' \"$q\"; then printf '%s\\n' 'a question dialog mentioned the board despite the flag'; exit 1; fi; done; echo 'answer=local question=never-asked'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. No artifact question entry exists, so any artifact question fails as UNEXPECTED_QUESTION; the remaining entries answer the command's own setup questions.
- Setup exits 77 with a one-line blocker when the Vibe CLI, the prompt mirror or the repository skills are missing.
- The check reads the packet files, the turn history and every captured question dialog. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/auto-with-flag.md --runtime vibe --scratch /tmp/board-auto-flag-scratch --out /tmp/board-auto-flag-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- No question dialog mentions a board; the packet's `board.json` holds `"answer": "local"` from the flag.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, each `question-N.txt`, `history.txt` and `check.txt`, plus the packet's `board.json`.

### Pass / Fail

- **Pass**: no artifact question was asked in any words and the flag's answer is stored.
- **Fail**: any artifact question appears, in the agreed words or any other words, or nothing is stored.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI, the prompt mirror or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI, prompt mirror or skills tree before rerunning.
2. If the turn fails with UNEXPECTED_QUESTION, read `question-N.txt`: the command asked despite the flag, so compare its auto table with the presentation contract.
3. If the check fails on `board.json`, read `history.txt` for the `board.cjs set` call.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [The question in the commands](../../references/feature-catalog/features.md#the-question-in-the-commands) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/commands/speckit/assets/speckit-plan-presentation.txt` | The auto resolution table and the flag rule |
| `.skilled/commands/speckit/plan.md` | The command router under test |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The flag answers the question in advance |
| `.vibe/prompts/speckit-plan.md` | The Vibe system prompt mirror for the command |

---

## 5. SOURCE METADATA

- Group: Command surfaces
- Playbook ID: auto-with-flag
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-surfaces/auto-with-flag.md`
- Scenario style: conversation
