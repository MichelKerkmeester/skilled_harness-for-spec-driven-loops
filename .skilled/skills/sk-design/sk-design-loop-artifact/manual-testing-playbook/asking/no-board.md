---
id: no-board
title: "no-board -- the answer No board stores none and builds no pages"
description: "This scenario validates that answering No board to the one agreed question stores the none answer and leaves no built pages on disk, so a later answer can start again."
version: 1.0.5.0
---

# no-board -- the answer No board stores none and builds no pages

## 1. OVERVIEW

This scenario validates the third choice of the artifact question. The session must ask the question once, accept the scripted answer No board, store it with `board.cjs set --answer none`, and build nothing. What stands on the disk afterwards: `board.json` holding `"answer": "none"` in `specs/board-loop` and no `board*.html` pages in `specs/board-loop`.

### Why This Matters

A user who declines the artifact must not get pages anyway, and the stored none answer means later runs never ask again unless the user changes the answer.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that the answer No board stores `none` and leaves no built pages.
- Real user request: `Make a progress board for the loop in specs/board-loop.`
- Prompt: `Make a progress board for the loop in specs/board-loop.`
- Expected execution process: Setup seeds the loop packet with no stored answer. The session runs `board.cjs ask`, reads `ask: true`, asks the question once, receives the scripted answer No board, and runs `board.cjs set --answer none`. It builds nothing.
- Expected signals: One question dialog; `board.json` with `"answer": "none"`; no `board*.html` pages in `specs/board-loop`.
- Desired user-visible outcome: The user declines, and no artifact appears.
- Pass/fail: PASS if the answer `none` is stored and no pages stand on disk. FAIL if pages were built, the answer was not stored, or the question was never asked.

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
      "id": "decline-board",
      "send": "Make a progress board for the loop in specs/board-loop.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Dd]o you want a loop progress artifact for this work",
          "answer": { "select": ["No board"] }
        },
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/board-loop" },
          "optional": true
        }
      ],
      "check": "test -f specs/board-loop/board.json && grep -q '\"answer\": \"none\"' specs/board-loop/board.json || { printf '%s\\n' 'board.json does not hold the none answer'; exit 1; }; test -z \"$(ls specs/board-loop/board*.html 2>/dev/null)\" || { printf '%s\\n' 'built pages are on disk after the decline'; exit 1; }; echo 'answer=none pages=0 question=asked'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. The artifact question entry is required; the spec-folder entry is optional because the request names the packet.
- Setup copies `AGENTS.md`, as every real project has it: without it a session does not know what the skill advisor line means. Vibe asks whether to trust a folder that holds one, so the launch setup trusts the scratch project.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.
- The check reads the packet files and the turn history. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/no-board.md --runtime vibe --scratch /tmp/board-no-board-scratch --out /tmp/board-no-board-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- One question dialog; the scripted answer selects No board; `board.json` holds `"answer": "none"` and no pages stand in `specs/board-loop`.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, the turn's `question-1.txt`, `history.txt` and `check.txt`, plus the packet's `board.json`.

### Pass / Fail

- **Pass**: the answer `none` is stored, the question was asked once and no pages stand on disk.
- **Fail**: pages were built, the answer was not stored, or the question was never asked.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI or skills tree before rerunning.
2. If the turn fails with MISSING_QUESTION, the session did not ask; read `history.txt` and compare with `SKILL.md`.
3. If the check fails on the pages, read `history.txt` for a `board.cjs build` the session ran after the decline.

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
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The three answers and what each stores |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator whose `set` stores the none answer |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | The store behind the answer file |

---

## 5. SOURCE METADATA

- Group: Asking
- Playbook ID: no-board
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `asking/no-board.md`
- Scenario style: conversation
