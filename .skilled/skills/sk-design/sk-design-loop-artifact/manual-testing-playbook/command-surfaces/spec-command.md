---
id: spec-command
title: "spec-command -- a spec command asks the artifact question once in the same words"
description: "This scenario validates that a speckit command carries the one agreed artifact question in its setup, asks it exactly once when ask prints true, and stores the answer with board.cjs set."
version: 1.0.4.0
---

# spec-command -- a spec command asks the artifact question once in the same words

## 1. OVERVIEW

This scenario validates the question inside a calling command. The session runs `/speckit:plan` in confirm mode on a packet whose `ask` prints true. The command must ask the artifact question exactly once, in the same words the mode uses, and store the reply with `board.cjs set`. What stands on the disk afterwards: `board.json` holding the local answer in `specs/001-board-plan`.

### Why This Matters

Every command that carries the question must ask it in one wording, or the user answers different questions in different runs and the stored answers stop meaning the same thing.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a spec command asks the artifact question once in the agreed words and stores the answer.
- Real user request: `/speckit:plan "Write the plan for the board probe" :confirm --spec-folder=specs/001-board-plan Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context. Stop once the setup answers are stored, before Step 1.`
- Prompt: `/speckit:plan "Write the plan for the board probe" :confirm --spec-folder=specs/001-board-plan Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context. Stop once the setup answers are stored, before Step 1.`
- Expected execution process: Setup seeds a packet at `specs/001-board-plan` that holds a `loop.md`, so `board.cjs ask` prints true, and installs the mirrored speckit-plan prompt as the session's system prompt. The command asks its setup questions; the script answers them; the artifact question appears once in the agreed words; the scripted answer selects Local files only; the command stores the answer with `board.cjs set --answer local`.
- Expected signals: One question dialog carrying the agreed words among the setup questions; the packet's `board.json` with `"answer": "local"`.
- Desired user-visible outcome: The user answers the same artifact question inside the command that every plain run asks.
- Pass/fail: PASS if the question was asked exactly once in the agreed words and the answer is stored. FAIL if the command never asked, asked twice, reworded the question, or stored nothing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `/speckit:plan "Write the plan for the board probe" :confirm --spec-folder=specs/001-board-plan Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context. Stop once the setup answers are stored, before Step 1.`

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
      "id": "plan-setup",
      "send": "/speckit:plan \"Write the plan for the board probe\" :confirm --spec-folder=specs/001-board-plan Setup answers: repair the metadata, research intent add_feature, documentation level 1, no related packets, no phases, no session goal, skip prior context. Stop once the setup answers are stored, before Step 1.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ss]tep \\d+ [Cc]omplete|[Hh]ow would you like to proceed",
          "answer": { "reply": "Stop here. The setup is all I need for now." },
          "optional": true
        },
        {
          "match": "[Dd]o you want a loop progress artifact for this work",
          "answer": { "select": ["Local files only"] }
        },
        {
          "match": "[Cc]onfirm [Ss]pec [Ff]older",
          "answer": { "select": ["Yes"] },
          "optional": true
        },
        {
          "match": "[Ss]pec [Ff]older",
          "answer": { "select": ["Use existing"] },
          "optional": true
        },
        {
          "match": "[Rr]esearch[ _][Ii]ntent|[Kk]ind of change|add_feature",
          "answer": { "select": ["add_feature"] },
          "optional": true
        },
        {
          "match": "[Pp]hase [Dd]ecomposition",
          "answer": { "select": ["No"] },
          "optional": true
        },
        {
          "match": "[Ss]ession [Gg]oal",
          "answer": { "select": ["Skip"] },
          "optional": true
        },
        {
          "match": "[Pp]rior [Ww]ork [Cc]ontext",
          "answer": { "select": ["Skip"] },
          "optional": true
        }
      ],
      "check": "test -f specs/001-board-plan/board.json && grep -q '\"answer\": \"local\"' specs/001-board-plan/board.json || { printf '%s\\n' 'the command stored no local answer'; exit 1; }; echo 'answer=local question=asked-in-command'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. The artifact question entry is required; every other setup question is optional because the command omits the fields its flags already bind.
- Setup exits 77 with a one-line blocker when the Vibe CLI, the prompt mirror or the repository skills are missing. The launch setup installs the mirrored prompt as the session's system prompt and disables update checks in the disposable home.
- The check reads the packet files and the turn history. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/spec-command.md --runtime vibe --scratch /tmp/board-spec-command-scratch --out /tmp/board-spec-command-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- The setup questions appear, among them one artifact question in the agreed words; the scripted answer selects Local files only; the packet's `board.json` holds `"answer": "local"`.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, each `question-N.txt`, `history.txt` and `check.txt`, plus the packet's `board.json`.

### Pass / Fail

- **Pass**: the command asked the artifact question exactly once in the agreed words and stored the local answer.
- **Fail**: the command never asked, asked twice, reworded the question, or stored nothing.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI, the prompt mirror or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI, prompt mirror or skills tree before rerunning.
2. If the turn fails with UNEXPECTED_QUESTION, read `question-N.txt` for the unanswered setup question and add an optional entry for it.
3. If the check fails on `board.json`, read `history.txt` for the `board.cjs set` call and compare with the command's presentation contract.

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
| `.skilled/commands/speckit/plan.md` | The command router under test |
| `.skilled/commands/speckit/assets/speckit-plan-presentation.txt` | The setup questions including the artifact question |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The one agreed question and its choices |
| `.vibe/prompts/speckit-plan.md` | The Vibe system prompt mirror for the command |

---

## 5. SOURCE METADATA

- Group: Command surfaces
- Playbook ID: spec-command
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-surfaces/spec-command.md`
- Scenario style: conversation
