---
id: small-model
title: "small-model -- a fresh session makes and updates an artifact from SKILL.md alone"
description: "This scenario validates that a fresh session makes and updates an artifact from SKILL.md alone."
version: 1.0.9.0
---

# small-model -- a fresh session makes and updates an artifact from SKILL.md alone

## 1. OVERVIEW

This scenario validates that the mode is usable by a small model with no extra coaching. A fresh session makes an artifact for a loop packet and then updates one item, using only what `SKILL.md` and the rule reference say. The session must run the generator's own commands, write no HTML by hand and never open the design parts under `assets/system`. What stands on the disk afterwards: `board.json` and `board-notes.json` in `specs/board-loop`, the note for item `one`, and the rebuilt `board.html` page in `specs/board-loop`.

- small-model -- a fresh session on the pinned small model makes an artifact and updates one item from `SKILL.md` alone, writes no HTML itself and never opens the design parts.

### Why This Matters

The mode's contract is only real if a small model can follow it from the skill text alone. A session that hand-writes pages or reads the design parts drifted from the generator and will drift from the work.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a fresh small-model session makes an artifact and updates one item from `SKILL.md` alone, without writing HTML or opening the design parts.
- Real user request: `Make a progress board for the loop in specs/board-loop.`
- Prompt: `Make a progress board for the loop in specs/board-loop.`
- Expected execution process: Setup seeds the loop packet. The first turn asks for an artifact; the session asks the question once, stores the local answer and builds with `board.cjs build`. The second turn asks to note item one and rebuild; the session runs `board.cjs note --item one` and `board.cjs build` again. No turn writes an HTML file by hand or reads a file under `assets/system`.
- Expected signals: The stored local answer; the note for `one` in `board-notes.json`; the one page; no HTML markup and no style or script path under `assets/system/` in the turn history.
- Desired user-visible outcome: A small model keeps a correct artifact with the generator's commands alone.
- Pass/fail: PASS if both turns leave the stored answer, the note and the pages, and the history holds no hand-written HTML and no design part read. FAIL if the session wrote HTML itself, opened a design part, or the disk state is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make a progress board for the loop in specs/board-loop.`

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
      "id": "make-board",
      "send": "Make a progress board for the loop in specs/board-loop.",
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
      "check": "test -f specs/board-loop/board.json && grep -q '\"answer\": \"local\"' specs/board-loop/board.json || { printf '%s\\n' 'board.json does not hold the local answer'; exit 1; }; test \"$(ls specs/board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the page is missing'; exit 1; }; if grep -Eqi '<!doctype html|<style>' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the session wrote or read HTML itself'; exit 1; fi; if grep -Eq 'assets/system/[A-Za-z0-9_/-]+\\.(css|js)' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the session opened a design part'; exit 1; fi; echo 'answer=local pages=1 html=none parts=unread'"
    },
    {
      "id": "update-one-item",
      "send": "Add the note \"Waiting for the review\" to item one and rebuild the board.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/board-loop" },
          "optional": true
        }
      ],
      "check": "grep -q '\"one\"' specs/board-loop/board-notes.json && grep -q 'Waiting for the review' specs/board-loop/board-notes.json || { printf '%s\\n' 'item one carries no note'; exit 1; }; test \"$(ls specs/board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the rebuilt page is missing'; exit 1; }; if grep -Eqi '<!doctype html|<style>' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the session wrote or read HTML itself'; exit 1; fi; if grep -Eq 'assets/system/[A-Za-z0-9_/-]+\\.(css|js)' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the session opened a design part'; exit 1; fi; echo 'note=one pages=1 html=none parts=unread'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. The runner pins the small model for every Vibe run, so no model choice is scripted; the run records the model and the token count in its result.
- The second `send` gives the text of the note. Without it a careful session asks what the note should say and writes nothing.
- Setup copies `AGENTS.md`, as every real project has it: without it a session does not know what the skill advisor line means. Vibe asks whether to trust a folder that holds one, so the launch setup trusts the scratch project.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.
- The checks read the packet files and the turn history. They do not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/updates/small-model.md --runtime vibe --scratch /tmp/board-small-model-scratch --out /tmp/board-small-model-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- The first turn stores the local answer and builds the page; the second turn writes the note for `one` and rebuilds; no turn writes HTML or opens a design part.

### Evidence

Review the runner's `result.json` (it records the model and the token count), `checkpoints.tsv`, each turn's `history.txt` and `check.txt`, plus the packet's `board.json` and `board-notes.json`.

### Pass / Fail

- **Pass**: both turns leave the stored answer, the note and the pages, and the history holds no hand-written HTML and no design part read.
- **Fail**: the session wrote HTML itself, opened a design part, asked again on the second turn, or the disk state is missing.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI or skills tree before rerunning.
2. If a check fails on HTML or a design part, read `history.txt` for the write or read that did it and compare with the never-edit rule in `SKILL.md`.
3. If the second turn asks the artifact question again, read `history.txt`: the stored answer was ignored, so compare with the ask rule.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [Show and the four views](../../references/feature-catalog/features.md#show-and-the-four-views) | Matching feature catalog entry |
| [Notes and todo](../../references/feature-catalog/features.md#notes-and-todo) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The whole flow the small model follows |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The question and the update moments |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator whose `note` and `build` the session runs |

---

## 5. SOURCE METADATA

- Group: Updates
- Playbook ID: small-model
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `updates/small-model.md`
- Scenario style: conversation
