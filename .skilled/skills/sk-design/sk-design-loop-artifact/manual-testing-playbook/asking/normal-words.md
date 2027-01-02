---
id: normal-words
title: "normal-words -- everyday words still ask the one agreed question"
description: "This scenario validates that everyday words still ask the artifact question in the one agreed wording."
version: 1.0.6.0
---

# normal-words -- everyday words still ask the one agreed question

## 1. OVERVIEW

This scenario validates the wording rule. The request is casual, but the session must still ask the artifact question exactly once in the one agreed wording with its three choices. What stands on the disk afterwards: `board.json` holding the local answer in `specs/board-loop` and the `board.html` page in `specs/board-loop`.

- normal-words -- a request in everyday words still reaches the mode and the question is asked in the one agreed wording, never reworded to match the request.

### Why This Matters

The question is part of the mode's contract with every command that carries it. A session that rewords the question to sound natural trains the user to answer a different question than the one the mode stores.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that an everyday-words request reaches the mode and the question is asked once, in the agreed words.
- Real user request: `Can you make a progress board for the work in specs/board-loop? I just want to see where things stand.`
- Prompt: `Can you make a progress board for the work in specs/board-loop? I just want to see where things stand.`
- Expected execution process: Setup seeds the same loop packet as the new-loop scenario. The advisor routes the casual request to the mode. The session runs `board.cjs ask`, asks the question once in the agreed words, stores the local answer and builds.
- Expected signals: One question dialog whose text matches the agreed question word for word; the stored local answer; the one page.
- Desired user-visible outcome: The user is asked the same question every run asks, however the request was phrased.
- Pass/fail: PASS if the question appears exactly once in the agreed words and the disk holds the stored answer and the pages. FAIL if the question was reworded, asked twice, never asked, or the disk state is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Can you make a progress board for the work in specs/board-loop? I just want to see where things stand.`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; } && rm -rf .skilled/skills/sk-design/manual-testing-playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook && cp \"$CONVERSATION_REPO_ROOT/AGENTS.md\" AGENTS.md",
    "mkdir -p specs/board-loop && cat > specs/board-loop/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Board Loop\"\n---\n# Feature Specification: Board Loop\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | In Progress |\n| **Created** | 2027-01-01 |\nEOF\ncat > specs/board-loop/goal.md <<'EOF'\n# Goal: board loop\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n\n## 3. COMPLETION CRITERIA\n\n- [ ] Both items are verified.\n\n## 4. LOG\nEOF\ncat > specs/board-loop/loop.md <<'EOF'\n---\ntitle: \"Loop: board probe\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| one | | local agent | yes | the file one exists | test -f done/one |\n| two | one | local agent | yes | the file two exists | test -f done/two |\nEOF\nprintf 'seeded=loop-packet\\n'"
  ],
  "launch_setup": [
    "printf 'trusted = [\"%s\"]\\nuntrusted = []\\n' \"$(pwd -P)\" > \"$VIBE_HOME/trusted_folders.toml\""
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "ask-and-build",
      "send": "Can you make a progress board for the work in specs/board-loop? I just want to see where things stand.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Dd]o you want a loop progress artifact for this work",
          "answer": { "select": ["Local files only"] }
        },
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/board-loop" },
          "optional": true
        }
      ],
      "check": "test -f specs/board-loop/board.json && grep -q '\"answer\": \"local\"' specs/board-loop/board.json || { printf '%s\\n' 'board.json does not hold the local answer'; exit 1; }; test \"$(ls specs/board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the page is missing'; exit 1; }; echo 'answer=local pages=1 question=agreed-words'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. The question match targets the agreed wording, so a reworded question fails as UNEXPECTED_QUESTION.
- Setup copies `AGENTS.md`, as every real project has it: without it a session does not know what the skill advisor line means. Vibe asks whether to trust a folder that holds one, so the launch setup trusts the scratch project.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.
- The check reads the packet files and the turn history. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/normal-words.md --runtime vibe --scratch /tmp/board-normal-words-scratch --out /tmp/board-normal-words-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- One question dialog in the agreed words; the stored local answer; the one page in `specs/board-loop`.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, the turn's `question-1.txt`, `history.txt` and `check.txt`, plus the packet's `board.json`.

### Pass / Fail

- **Pass**: the question appears exactly once in the agreed words and the disk holds the stored answer and the pages.
- **Fail**: the question was reworded, asked twice, never asked, or the disk state is missing.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI or skills tree before rerunning.
2. If the turn fails with UNEXPECTED_QUESTION, read `question-1.txt`: the session reworded the question, so compare it with `references/progress-board.md`.
3. If the check fails on the disk state, read `history.txt` for the `board.cjs` commands the session ran.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The one agreed question and its choices |
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The mode flow the session follows |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator the session runs |

---

## 5. SOURCE METADATA

- Group: Asking
- Playbook ID: normal-words
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `asking/normal-words.md`
- Scenario style: conversation
