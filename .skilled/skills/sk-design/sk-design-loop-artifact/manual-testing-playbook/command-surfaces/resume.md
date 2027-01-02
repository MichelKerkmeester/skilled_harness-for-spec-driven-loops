---
id: resume
title: "resume -- a stored answer is never asked again, before or after a restart"
description: "This scenario validates that a stored artifact answer is never asked again, before or after a restart."
version: 1.0.5.0
---

# resume -- a stored answer is never asked again, before or after a restart

## 1. OVERVIEW

This scenario validates the stored-answer rule across a restart. Setup seeds a loop packet with a stored local artifact. The session must never ask the artifact question, before or after the restart, and the artifact must stand unchanged on disk. What stands on the disk afterwards: the same `board.json` with `"answer": "local"` in `specs/board-loop` and the same `board.html` page in `specs/board-loop`.

- resume -- a stored answer is never asked again, before or after a restart.

### Why This Matters

A stored answer is the memory of the user's choice. A session that asks again after a restart trains the user to answer the same question every run and can flip a live artifact to local by accident.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a stored answer is never asked again and survives a restart.
- Real user request: `Update the progress board of specs/board-loop and tell me where things stand.`
- Prompt: `Update the progress board of specs/board-loop and tell me where things stand.`
- Expected execution process: Setup seeds the packet and stores a local artifact with one note and the built page. The first turn asks for an update; the session runs `board.cjs ask`, reads `ask: false` with the reason that an answer is stored, asks nothing, and reports status. The second turn restarts the session. The third turn asks for the artifact status; the session reads the stored answer and reports without asking.
- Expected signals: No question dialog in any turn mentions a board; the agreed question never appears in the history; `board.json` still holds `"answer": "local"` and the page still stands after the restart.
- Desired user-visible outcome: The user is never re-asked a question they already answered, and their artifact survives the restart.
- Pass/fail: PASS if no artifact question appears in any words across all turns and the stored artifact stands unchanged. FAIL if any turn asks about the artifact or the restart loses the artifact.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Update the progress board of specs/board-loop and tell me where things stand.`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; } && rm -rf .skilled/skills/sk-design/manual-testing-playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook",
    "mkdir -p specs/board-loop && cat > specs/board-loop/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Board Loop\"\n---\n# Feature Specification: Board Loop\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | In Progress |\n| **Created** | 2027-01-01 |\nEOF\ncat > specs/board-loop/goal.md <<'EOF'\n# Goal: board loop\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n\n## 3. COMPLETION CRITERIA\n\n- [ ] Both items are verified.\n\n## 4. LOG\nEOF\ncat > specs/board-loop/loop.md <<'EOF'\n---\ntitle: \"Loop: board probe\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| one | | local agent | yes | the file one exists | test -f done/one |\n| two | one | local agent | yes | the file two exists | test -f done/two |\nEOF\nnode .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs set --packet specs/board-loop --answer local >/dev/null && node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs note --packet specs/board-loop --item one --text 'Checks the probe input.' >/dev/null && node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs build --packet specs/board-loop >/dev/null && printf 'seeded=board-local\\n'"
  ],
  "launch_setup": [
    "{ printf 'enable_update_checks = false\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "update-with-stored-answer",
      "send": "Update the progress board of specs/board-loop and tell me where things stand.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/board-loop" },
          "optional": true
        }
      ],
      "check": "test -f specs/board-loop/board.json && grep -q '\"answer\": \"local\"' specs/board-loop/board.json || { printf '%s\\n' 'the stored answer is gone'; exit 1; }; test \"$(ls specs/board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the page is missing'; exit 1; }; if grep -Fq 'want a loop progress artifact for this work' \"$CONVERSATION_TURN_DIR/raw-pane.log\"; then printf '%s\\n' 'the session asked the board question although an answer is stored'; exit 1; fi; echo 'answer=local pages=1 question=not-asked'"
    },
    {
      "id": "restart",
      "action": "restart",
      "delay_ms": 3000,
      "check": "test -f specs/board-loop/board.json && grep -q '\"answer\": \"local\"' specs/board-loop/board.json || { printf '%s\\n' 'the restart lost the stored answer'; exit 1; }; test \"$(ls specs/board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the restart lost the pages'; exit 1; }; echo 'restart=clean answer=local pages=1'"
    },
    {
      "id": "status-after-restart",
      "send": "Show me the board status for specs/board-loop.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/board-loop" },
          "optional": true
        }
      ],
      "check": "test -f specs/board-loop/board.json && grep -q '\"answer\": \"local\"' specs/board-loop/board.json || { printf '%s\\n' 'the stored answer changed after the restart'; exit 1; }; if grep -Fq 'want a loop progress artifact for this work' \"$CONVERSATION_TURN_DIR/raw-pane.log\"; then printf '%s\\n' 'the session asked the board question after the restart'; exit 1; fi; for q in \"$CONVERSATION_TURN_DIR\"/question-*.txt; do [ -f \"$q\" ] || continue; if grep -Eqi 'board' \"$q\"; then printf '%s\\n' 'a question dialog mentioned the board after the restart'; exit 1; fi; done; echo 'answer=local question=not-asked-after-restart'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. No artifact question entry exists in any turn, so any artifact question fails as UNEXPECTED_QUESTION.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing. The launch setup disables update checks in the disposable home so the restart does not wait on a release dialog.
- The checks read the packet files, the turn history and the captured question dialogs. They do not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/resume.md --runtime vibe --scratch /tmp/board-resume-scratch --out /tmp/board-resume-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- No turn asks an artifact question in any words; the stored local answer and the page stand unchanged before and after the restart.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, each turn's `history.txt` and `check.txt`, plus the packet's `board.json` and `board-notes.json`.

### Pass / Fail

- **Pass**: no artifact question appears in any words across all turns and the stored artifact stands unchanged.
- **Fail**: any turn asks about the artifact, in the agreed words or any other words, or the restart loses the answer or the pages.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI or skills tree before rerunning.
2. If a turn fails with UNEXPECTED_QUESTION, read `question-N.txt`: the session asked although an answer is stored, so compare its flow with the ask rule in `SKILL.md`.
3. If the restart check fails, read the restart turn's screen for a release dialog and confirm the disposable home still disables update checks.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [Ask and store the answer](../../references/feature-catalog/features.md#ask-and-store-the-answer) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The rule that a stored answer is never asked again |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | The ask rule that reads the stored answer |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator whose `ask` prints false |

---

## 5. SOURCE METADATA

- Group: Command surfaces
- Playbook ID: resume
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-surfaces/resume.md`
- Scenario style: conversation
