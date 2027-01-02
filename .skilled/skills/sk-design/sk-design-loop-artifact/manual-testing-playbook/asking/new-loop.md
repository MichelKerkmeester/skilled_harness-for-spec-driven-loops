---
id: new-loop
title: "new-loop -- a new loop asks the artifact question once"
description: "This scenario validates that a plain request for a loop progress artifact of a loop asks the one agreed question exactly once, stores the local answer and leaves the built page on disk."
version: 1.0.7.0
---

# new-loop -- a new loop asks the artifact question once

## 1. OVERVIEW

This scenario validates the asking rule of the loop progress artifact mode for a loop packet. The session must ask the artifact question exactly once, in the one agreed wording with its three lettered choices, store the answer with `board.cjs set`, and build the pages. What stands on the disk afterwards: `board.json` holding the local answer in the packet folder, `board-notes.json` beside it, and the one `board.html` page in `specs/board-loop`.

### Why This Matters

A new loop has no stored answer, so the mode offers the artifact once. Asking twice, rewording the question or building without storing the answer would make every later run ask again or drift from the work.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a plain request for a loop progress artifact of a loop asks the one agreed question exactly once and leaves a stored local artifact on disk.
- Real user request: `Make a progress board for the loop in specs/board-loop.`
- Prompt: `Make a progress board for the loop in specs/board-loop.`
- Expected execution process: Setup copies the repository skills into a scratch project and seeds a loop packet at `specs/board-loop` with two open items. The advisor routes the request to the mode. The session runs `board.cjs ask`, reads `ask: true`, asks the artifact question once through the runtime's question tool, receives the scripted answer Local files only, runs `board.cjs set --answer local` and `board.cjs build`, and replies with what it built.
- Expected signals: One question dialog carrying the agreed words; `board.json` with `"answer": "local"`; the one page `board.html` in `specs/board-loop`.
- Desired user-visible outcome: The user is asked once, in the agreed words, and gets a local artifact of the loop.
- Pass/fail: PASS if the question was asked exactly once in the agreed words and the disk holds the stored local answer and the one page. FAIL if the question was never asked, was asked more than once, was reworded, or the pages or the stored answer are missing.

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
      "id": "ask-and-build",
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
      "check": "test -f specs/board-loop/board.json && grep -q '\"answer\": \"local\"' specs/board-loop/board.json || { printf '%s\\n' 'board.json does not hold the local answer'; exit 1; }; test \"$(ls specs/board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the page is missing'; exit 1; }; echo 'answer=local pages=1 question=asked'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly.
- The artifact question entry is required: a run that never asks fails with MISSING_QUESTION, and a run that asks anything the script does not answer fails with UNEXPECTED_QUESTION. The spec-folder entry is optional because the request already names the packet.
- Setup copies `AGENTS.md`, as every real project has it: without it a session does not know what the skill advisor line means. Vibe asks whether to trust a folder that holds one, so the launch setup trusts the scratch project.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing. The spec gate is disabled for the run so the seeded scratch packet does not open a gate dialog.
- The check reads the packet files and the turn history. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md --runtime vibe --scratch /tmp/board-new-loop-scratch --out /tmp/board-new-loop-out`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree.

### Expected

- One question dialog carries the agreed words and the three choices; the scripted answer selects Local files only.
- The packet's `board.json` holds `"answer": "local"` and `specs/board-loop` holds the one `board.html` page.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, the turn's `question-1.txt`, `history.txt` and `check.txt`, plus the packet's `board.json` and `board-notes.json`.

### Pass / Fail

- **Pass**: the question was asked exactly once in the agreed words and the disk holds the stored local answer and the one page.
- **Fail**: the question was never asked, asked more than once, reworded, or the stored answer or the pages are missing.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, read the first non-empty output line and restore the missing Vibe CLI or skills tree before rerunning.
2. If the turn fails with MISSING_QUESTION, read `screen.txt` and `history.txt`: the session either asked in prose instead of the question tool or never asked, so compare its reply with `references/progress-board.md`.
3. If the turn fails with UNEXPECTED_QUESTION, read `question-1.txt` for the wording the session used and check it against the one agreed question.
4. If the check fails on `board.json` or the pages, read `history.txt` for the `board.cjs` commands the session ran and compare them with `SKILL.md`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [Show and the four views](../../references/feature-catalog/features.md#show-and-the-four-views) | Matching feature catalog entry |
| [States from a loop](../../references/feature-catalog/features.md#states-from-a-loop) | Matching feature catalog entry |
| [Ask and store the answer](../../references/feature-catalog/features.md#ask-and-store-the-answer) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The mode flow the session follows |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The one agreed question and its choices |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator the session runs |

---

## 5. SOURCE METADATA

- Group: Asking
- Playbook ID: new-loop
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `asking/new-loop.md`
- Scenario style: conversation
