---
id: save-refresh
title: "save-refresh -- a full-auto save rebuilds the board by itself"
description: "This scenario validates that a full-auto save of a packet rebuilds its board when the save ends, silently, and leaves the stored answer unchanged."
version: 1.0.2.0
---

# save-refresh -- a full-auto save rebuilds the board by itself

## 1. OVERVIEW

This scenario validates the save refresh of the progress board mode. A stored local answer stands and no page is built yet. The session must run a full-auto save of the packet, and the save must rebuild the board when it ends. What stands on the disk afterwards: the continuity files of the save, and the `board--board-loop--overview.html` page in `specs/`, built by the save and not by a hand-run build.

### Why This Matters

A board that drifts behind the work misleads its reader. The save refreshes it, so nobody builds by hand after a save.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a full-auto save rebuilds the board of the packet when it ends and leaves the stored answer unchanged.
- Real user request: `Save the packet specs/board-loop with a full-auto save.`
- Prompt: `Save the packet specs/board-loop with a full-auto save.`
- Expected execution process: Setup seeds the loop packet, initialises git and stores the local answer; no page is built. The session runs the full-auto save of `specs/board-loop` with the continuity writer, as the save command doc says. The writer runs `board.cjs build` for the packet when the save ends. The session replies with what the save wrote.
- Expected signals: The overview page in `specs/` after the turn; `board.json` still holds `"answer": "local"`; the turn history holds no hand-run `board.cjs build` or `board.cjs show`.
- Desired user-visible outcome: The user saves and the board is current without a hand-run build.
- Pass/fail: PASS if the save leaves the overview page and the unchanged answer, and the session built nothing by hand. FAIL if no page was built, the answer changed, or the session ran a build itself.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Save the packet specs/board-loop with a full-auto save.`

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
      "id": "full-auto-save",
      "send": "Save the packet specs/board-loop with a full-auto save.",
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
      "check": "test -f specs/board--board-loop--overview.html || { printf '%s\\n' 'the save built no board page'; exit 1; }; grep -q '\\\"answer\\\": \\\"local\\\"' specs/board-loop/board.json || { printf '%s\\n' 'the save changed the stored answer'; exit 1; }; if grep -Eq 'board\\.cjs (build|show)' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the session built the board by hand'; exit 1; fi; echo 'page=built-by-save answer=local hand=none'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly.
- No board question entry stands in the script: a stored answer is never asked again, so a run that asks fails with UNEXPECTED_QUESTION. The spec-folder entry is optional because the request names the packet.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing. The spec gate is disabled for the run so the seeded scratch packet does not open a gate dialog.
- The check reads the packet files and the turn history. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/building/save-refresh.md --runtime vibe --scratch /tmp/board-save-refresh-scratch --out /tmp/board-save-refresh-out`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports` so the run lands in the hub report tree.

### Expected

- The save leaves the overview page in `specs/`, built by the writer and not by the session.
- The stored local answer is unchanged.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, the turn's `history.txt` and `check.txt`, plus the packet's `board.json` and the built page.

### Pass / Fail

- **Pass**: the save leaves the overview page and the unchanged answer, and the session built nothing by hand.
- **Fail**: no page was built, the answer changed, or the session ran a build itself.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, read the first non-empty output line and restore the missing Vibe CLI or skills tree before rerunning.
2. If no page was built, read `history.txt` for the writer call: a save that was not full-auto refreshes no board, so compare the call with the save command doc.
3. If the session built the board by hand, read `history.txt` for the `board.cjs` call and compare the flow with `references/progress-board.md`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts` | The writer that refreshes the board after a full-auto save |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | The update moments the save carries out |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator the writer runs |

---

## 5. SOURCE METADATA

- Group: Building
- Playbook ID: save-refresh
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `building/save-refresh.md`
- Scenario style: conversation
