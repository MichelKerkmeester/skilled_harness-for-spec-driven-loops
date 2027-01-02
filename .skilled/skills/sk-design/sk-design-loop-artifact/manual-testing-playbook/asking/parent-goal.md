---
id: parent-goal
title: "parent-goal -- a goal packet asks once and the artifact lands on the parent"
description: "This scenario validates that a goal packet asks the artifact question once and the artifact lands on the parent."
version: 1.0.7.0
---

# parent-goal -- a goal packet asks once and the artifact lands on the parent

## 1. OVERVIEW

This scenario validates the asking rule for a goal packet whose phases live in child folders. The session must ask the artifact question exactly once in the agreed words, store the answer on the owning parent, and build. What stands on the disk afterwards: `board.json` in the parent folder `specs/board-goal` and the one `board.html` page in `specs/board-goal`.

### Why This Matters

A goal packet owns its artifact at the parent, not at the phase the request names. A session that stores the answer in the wrong folder leaves an artifact that disagrees with the work.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a plain request for an artifact of a goal packet asks once, stores the answer on the parent and leaves the built page on disk.
- Real user request: `Make a progress board for the goal in specs/board-goal.`
- Prompt: `Make a progress board for the goal in specs/board-goal.`
- Expected execution process: Setup seeds a parent packet at `specs/board-goal` with two child phases, `001-alpha` holding a `goal.md` and a spec in progress, `002-beta` planned. The session runs `board.cjs ask`, reads `ask: true` with the reason that a child phase holds a `goal.md`, asks the question once, stores the local answer, and builds.
- Expected signals: One question dialog in the agreed words; the parent's `board.json` with `"answer": "local"`; the one page in `specs/board-goal`.
- Desired user-visible outcome: The user is asked once and gets an artifact of the goal whose phases are stated.
- Pass/fail: PASS if the question was asked exactly once and the disk holds the parent's stored answer and the one page. FAIL if the question was never asked or asked twice, the answer landed in a child folder, or the page is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make a progress board for the goal in specs/board-goal.`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; } && rm -rf .skilled/skills/sk-design/manual-testing-playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook && cp \"$CONVERSATION_REPO_ROOT/AGENTS.md\" AGENTS.md",
    "mkdir -p specs/board-goal/001-alpha specs/board-goal/002-beta && cat > specs/board-goal/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Board Goal\"\n---\n# Feature Specification: Board Goal\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | In Progress |\n| **Created** | 2027-01-01 |\nEOF\ncat > specs/board-goal/001-alpha/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Alpha\"\n---\n# Feature Specification: Alpha\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | In Progress |\n| **Created** | 2027-01-01 |\nEOF\ncat > specs/board-goal/001-alpha/goal.md <<'EOF'\n# Goal: alpha\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | Alpha checks the input. |\n\n## 3. COMPLETION CRITERIA\n\n- [ ] It works.\n\n## 4. LOG\nEOF\ncat > specs/board-goal/002-beta/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Beta\"\n---\n# Feature Specification: Beta\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | Planned |\n| **Created** | 2027-01-01 |\nEOF\nprintf 'seeded=goal-packet\\n'"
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
      "send": "Make a progress board for the goal in specs/board-goal.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Dd]o you want a loop progress artifact for this work",
          "answer": { "select": ["Local files only"] }
        },
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/board-goal" },
          "optional": true
        }
      ],
      "check": "test -f specs/board-goal/board.json && grep -q '\"answer\": \"local\"' specs/board-goal/board.json || { printf '%s\\n' 'the parent folder does not hold the local answer'; exit 1; }; test \"$(ls specs/board-goal/board*.html 2>/dev/null | wc -l | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the page is missing'; exit 1; }; echo 'answer=local parent=specs/board-goal pages=1 question=asked'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly.
- The artifact question entry is required; the spec-folder entry is optional because the request names the packet.
- Setup copies `AGENTS.md`, as every real project has it: without it a session does not know what the skill advisor line means. Vibe asks whether to trust a folder that holds one, so the launch setup trusts the scratch project.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.
- The check reads the packet files and the turn history. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/parent-goal.md --runtime vibe --scratch /tmp/board-parent-goal-scratch --out /tmp/board-parent-goal-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- One question dialog in the agreed words, then the built page.
- The parent's `board.json` holds the local answer, and `specs/board-goal` holds the one page.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, the turn's `question-1.txt`, `history.txt` and `check.txt`, plus the parent's `board.json`.

### Pass / Fail

- **Pass**: the question was asked exactly once and the disk holds the parent's stored answer and the one page.
- **Fail**: the question was never asked or asked twice, the answer landed in a child folder, or the page is missing.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI or skills tree before rerunning.
2. If the turn fails with MISSING_QUESTION or UNEXPECTED_QUESTION, read `question-1.txt` and `history.txt` and compare the wording with `references/progress-board.md`.
3. If the check fails on the page, read `history.txt` for the `board.cjs` commands the session ran.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [States from phase records](../../references/feature-catalog/features.md#states-from-phase-records) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The mode flow the session follows |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | The owner rule that puts the artifact on the parent |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator the session runs |

---

## 5. SOURCE METADATA

- Group: Asking
- Playbook ID: parent-goal
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `asking/parent-goal.md`
- Scenario style: conversation
