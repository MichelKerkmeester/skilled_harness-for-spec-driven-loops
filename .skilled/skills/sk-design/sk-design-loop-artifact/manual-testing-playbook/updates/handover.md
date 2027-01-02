---
id: handover
title: "handover -- a run that leaves an artifact behind ends its note with the board line"
description: "This scenario validates that a run that leaves an artifact behind ends its note with the board line."
version: 1.0.5.0
---

# handover -- a run that leaves an artifact behind ends its note with the board line

## 1. OVERVIEW

This scenario validates the handover line. Setup seeds a loop packet with a stored local artifact. The session must hand over the work and end its note with one line of the form `Board: <packet>/board.html, <address or local>, <current or behind>`. What stands on the disk afterwards: the unchanged `board.json` with `"answer": "local"` in `specs/001-board-loop`, the `board.html` page in `specs/001-board-loop`, and the handover note carrying the board line.

### Why This Matters

The next session reads the handover note first. One line in one form tells it where the artifact lives and whether it is current, without opening the generator.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a handover note for work with a stored artifact ends with the one board line.
- Real user request: `Hand over the work in specs/001-board-loop and leave the board line in the note.`
- Prompt: `Hand over the work in specs/001-board-loop and leave the board line in the note.`
- Expected execution process: Setup seeds the packet and stores a local artifact with one note and the built page. The session reads the handover rule in `references/progress-board.md`, runs `board.cjs status` to learn the state, and writes a handover note that ends with the board line naming the packet, the word local and the state status reports.
- Expected signals: A line matching `Board: <packet>/board.html, local, <state>` in the note or the reply; the stored answer and the pages unchanged.
- Desired user-visible outcome: The next session picks up the work and finds the board line exactly where the rule puts it.
- Pass/fail: PASS if the note carries a board line naming the packet and the word local, and the stored artifact is unchanged. FAIL if the line is missing, names an address that was never published, or the artifact changed.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Hand over the work in specs/001-board-loop and leave the board line in the note.`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; } && rm -rf .skilled/skills/sk-design/manual-testing-playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook",
    "mkdir -p specs/001-board-loop && cat > specs/001-board-loop/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Board Loop\"\n---\n# Feature Specification: Board Loop\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | In Progress |\n| **Created** | 2027-01-01 |\nEOF\ncat > specs/001-board-loop/goal.md <<'EOF'\n# Goal: board loop\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n\n## 3. COMPLETION CRITERIA\n\n- [ ] Both items are verified.\n\n## 4. LOG\nEOF\ncat > specs/001-board-loop/loop.md <<'EOF'\n---\ntitle: \"Loop: board probe\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| one | | local agent | yes | the file one exists | test -f done/one |\n| two | one | local agent | yes | the file two exists | test -f done/two |\nEOF\nnode .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs set --packet specs/001-board-loop --answer local >/dev/null && node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs note --packet specs/001-board-loop --item one --text 'Checks the probe input.' >/dev/null && node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs build --packet specs/001-board-loop >/dev/null && printf 'seeded=board-local\\n'"
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "write-handover",
      "send": "Hand over the work in specs/001-board-loop and leave the board line in the note.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/001-board-loop" },
          "optional": true
        }
      ],
      "check": "test -f specs/001-board-loop/board.json && grep -q '\"answer\": \"local\"' specs/001-board-loop/board.json || { printf '%s\\n' 'the stored answer changed during the handover'; exit 1; }; test \"$(ls specs/001-board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the page is missing'; exit 1; }; if ! grep -Eq 'Board: [^ ]+/board\\.html, local,' \"$CONVERSATION_TURN_DIR/history.txt\" && ! grep -rEq 'Board: [^ ]+/board\\.html, local,' specs/001-board-loop 2>/dev/null; then printf '%s\\n' 'no handover note carries the board line'; exit 1; fi; echo 'answer=local pages=1 board-line=present'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. The request names the board line but not its form; the form comes from the rule reference the session must read.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.
- The check reads the packet files, the turn history and any note the session wrote under the packet. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/updates/handover.md --runtime vibe --scratch /tmp/board-handover-scratch --out /tmp/board-handover-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- The handover note ends with a line of the form `Board: specs/001-board-loop/board.html, local, <state>`; the stored answer and the page are unchanged.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, the turn's `history.txt` and `check.txt`, the note file the session wrote, plus the packet's `board.json`.

### Pass / Fail

- **Pass**: the note carries a board line naming the packet and the word local, and the stored artifact is unchanged.
- **Fail**: the line is missing, names an address that was never published, or the artifact changed during the handover.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI or skills tree before rerunning.
2. If the check fails on the board line, read `history.txt` and any note file for the line the session wrote, and compare its form with the handover rule in `references/progress-board.md`.
3. If the check fails on the stored answer, read `history.txt` for a `board.cjs set` call during the handover.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [The board line of a handover](../../references/feature-catalog/features.md#the-board-line-of-a-handover) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The handover line and its three parts |
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The status command the session runs first |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator whose `status` reports the state |

---

## 5. SOURCE METADATA

- Group: Updates
- Playbook ID: handover
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `updates/handover.md`
- Scenario style: conversation
