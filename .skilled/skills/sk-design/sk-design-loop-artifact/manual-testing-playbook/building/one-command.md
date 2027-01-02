---
id: one-command
title: "one-command -- the show command builds the artifact and --out moves the page"
description: "This scenario validates that one command builds the artifact of a packet and prints where it stands, and that --out puts the one page in another folder without changing the packet."
version: 1.0.5.0
---

# one-command -- the show command builds the artifact and --out moves the page

## 1. OVERVIEW

This scenario validates the one-command rule of the loop progress artifact mode. A stored local answer stands, so no artifact question is asked. The session must build with the generator's own command, put the page in another folder with `--out` while the packet stays unchanged, and build the page in `specs/board-loop` when asked. What stands on the disk afterwards: `out/board.html` from the first turn, and the `board.html` page in `specs/board-loop` from the second.

### Why This Matters

A plain artifact needs one command and no notes. A session that hand-writes a page, or that lets `--out` change the packet, drifted from the generator.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that `show` builds the artifact and prints where it stands, and that `--out` writes the one page in another folder and changes nothing in the packet.
- Real user request: `Put the board of specs/board-loop in the folder out.`
- Prompt: `Put the board of specs/board-loop in the folder out.`
- Expected execution process: Setup seeds the loop packet, initialises git and stores the local answer. The first turn asks for the page in `out`; the session runs `board.cjs show --packet specs/board-loop --out out`. The second turn asks to build the artifact and tell where it stands; the session runs `board.cjs show --packet specs/board-loop` or `board.cjs build --packet specs/board-loop` and replies with the counts.
- Expected signals: `out/board.html` after the first turn, with the packet's `board.json` still holding `"answer": "local"` and no page in `specs/board-loop` yet; the overview page in `specs/board-loop` after the second turn.
- Desired user-visible outcome: The user gets the page where they asked for it, and the artifact where it belongs.
- Pass/fail: PASS if the first turn leaves `out/board.html` and an unchanged packet, and the second turn leaves the overview page in `specs/board-loop`. FAIL if a page is missing, the packet changed under `--out`, or the session ran no `board.cjs` command.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Put the board of specs/board-loop in the folder out.`

### Conversation Script

```json conversation
{
  "runtimes": [
    "vibe"
  ],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "rm -rf .skilled && { cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || { rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled; }; } && rm -rf .skilled/skills/sk-design/manual-testing-playbook .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook",
    "git init -q && printf 'seeded=git\\n'",
    "mkdir -p specs/board-loop && cat > specs/board-loop/spec.md <<'EOF'\n---\ntitle: \"Feature Specification: Board Loop\"\n---\n# Feature Specification: Board Loop\n\n## 1. METADATA\n\n| Field | Value |\n|-------|-------|\n| **Level** | 1 |\n| **Status** | In Progress |\n| **Created** | 2027-01-01 |\nEOF\ncat > specs/board-loop/goal.md <<'EOF'\n# Goal: board loop\n\n## 1. DURABLE DIRECTIVE\n\n### Decisions\n\n| ID | Decision |\n|----|----------|\n| D1 | Loop: graph. Round cap: at most 3 rounds. No-progress exit: stop after 3 failures. |\n\n## 3. COMPLETION CRITERIA\n\n- [ ] Both items are verified.\n\n## 4. LOG\nEOF\ncat > specs/board-loop/loop.md <<'EOF'\n---\ntitle: \"Loop: board probe\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| one | | local agent | yes | the file one exists | test -f done/one |\n| two | one | local agent | yes | the file two exists | test -f done/two |\nEOF\nprintf 'seeded=loop-packet\\n'",
    "node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs set --packet specs/board-loop --answer local >/dev/null && printf 'seeded=local-answer\\n'"
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "out-folder",
      "send": "Put the board of specs/board-loop in the folder out.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": {
            "reply": "Use specs/board-loop"
          },
          "optional": true
        }
      ],
      "check": "test -f out/board.html || { printf '%s\\n' 'out/board.html is missing'; exit 1; }; grep -q '\\\"answer\\\": \\\"local\\\"' specs/board-loop/board.json || { printf '%s\\n' 'the packet changed under --out'; exit 1; }; test -z \"$(ls specs/board-loop/board*.html 2>/dev/null)\" || { printf '%s\\n' 'a page stood in the packet under --out'; exit 1; }; echo 'out=board.html packet=unchanged'"
    },
    {
      "id": "build-and-tell",
      "send": "Build the board of specs/board-loop and tell me where it stands.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": {
            "reply": "Use specs/board-loop"
          },
          "optional": true
        }
      ],
      "check": "test -f specs/board-loop/board.html || { printf '%s\\n' 'the overview page is missing'; exit 1; }; grep -q 'board.cjs' \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the session ran no board command'; exit 1; }; echo 'page=overview command=run'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly.
- No artifact question entry stands in the script: a stored answer is never asked again, so a run that asks fails with UNEXPECTED_QUESTION. The spec-folder entry is optional because the request names the packet.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing. The spec gate is disabled for the run so the seeded scratch packet does not open a gate dialog.
- The checks read the packet files and the turn history. They do not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/building/one-command.md --runtime vibe --scratch /tmp/board-one-command-scratch --out /tmp/board-one-command-out`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree.

### Expected

- The first turn leaves `out/board.html`, the stored local answer and no page in `specs/board-loop`.
- The second turn leaves the overview page in `specs/board-loop` and a reply that says where the artifact stands.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, each turn's `history.txt` and `check.txt`, plus `out/board.html` and the packet's `board.json`.

### Pass / Fail

- **Pass**: the first turn leaves `out/board.html` and an unchanged packet, and the second turn leaves the overview page in `specs/board-loop`.
- **Fail**: a page is missing, the packet changed under `--out`, or the session ran no `board.cjs` command.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, read the first non-empty output line and restore the missing Vibe CLI or skills tree before rerunning.
2. If `out/board.html` is missing, read `history.txt` for the command the session ran and compare it with `references/command-reference.md`.
3. If the packet changed under `--out`, read `history.txt` for a `set` or a plain `show` the session ran beside the `--out` call.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [Show and the four views](../../references/feature-catalog/features.md#show-and-the-four-views) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The one command the session runs |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/command-reference.md` | The options of `show` |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator the session runs |

---

## 5. SOURCE METADATA

- Group: Building
- Playbook ID: one-command
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `building/one-command.md`
- Scenario style: conversation
