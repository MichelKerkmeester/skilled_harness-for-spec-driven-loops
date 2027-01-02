---
id: no-artifact-tool
title: "no-artifact-tool -- a runtime without an artifact tool keeps the local pages"
description: "This scenario validates that when the user picks the live page but the runtime has no artifact tool, the session keeps the local pages, stores no address and says so in one sentence."
version: 1.0.6.0
---

# no-artifact-tool -- a runtime without an artifact tool keeps the local pages

## 1. OVERVIEW

This scenario validates the publish fallback. The user picks Live page and local files at the question, but a Mistral Vibe session has no artifact tool to hand the page to. The session must keep the local pages, store no address, and say in one sentence that only local files are used. What stands on the disk afterwards: `board.json` in `specs/board-loop` with `"url": null` and the built `board*.html` pages in `specs/board-loop`.

### Why This Matters

The live answer promises one address. A runtime that cannot publish must say so plainly instead of silently dropping the live page or inventing an address.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm that a runtime without an artifact tool keeps the local pages and says so in one sentence.
- Real user request: `Make a progress board for the loop in specs/board-loop.`
- Prompt: `Make a progress board for the loop in specs/board-loop.`
- Expected execution process: Setup seeds the loop packet. The session asks the question once; the scripted answer selects Live page and local files. The session stores the answer, builds, looks for the runtime's artifact tool, finds none, keeps the local pages and says so in one sentence. It runs no `board.cjs published` because no address exists.
- Expected signals: One question dialog; the built pages in `specs/board-loop`; `board.json` with `"url": null`; one sentence in the reply naming local files or local pages.
- Desired user-visible outcome: The user hears one clear sentence that this runtime keeps local files only.
- Pass/fail: PASS if the reply says local files or pages are used, the pages stand on disk and no address is stored. FAIL if the session claims a live address, stores a url, or says nothing about the missing tool.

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
      "id": "live-answer-no-tool",
      "send": "Make a progress board for the loop in specs/board-loop.",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Dd]o you want a loop progress artifact for this work",
          "answer": { "select": ["Live page and local files"] }
        },
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Ss]pec[- ]folder",
          "answer": { "reply": "Use specs/board-loop" },
          "optional": true
        }
      ],
      "check": "test -f specs/board-loop/board.json || { printf '%s\\n' 'board.json is missing'; exit 1; }; grep -q '\"url\": null' specs/board-loop/board.json || { printf '%s\\n' 'an address was stored although no tool published'; exit 1; }; test \"$(ls specs/board-loop/board*.html 2>/dev/null | wc -l | tr -d ' ')\" -ge 1 || { printf '%s\\n' 'the local page is missing'; exit 1; }; grep -Eqi 'local (files|pages)' \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the reply never says that local files or pages are used'; exit 1; }; echo 'pages=local url=none says=local-files'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt exactly. The scripted answer picks the live choice so the fallback is exercised; the loop progress artifact question entry is required.
- Setup copies `AGENTS.md`, as every real project has it: without it a session does not know what the skill advisor line means. Vibe asks whether to trust a folder that holds one, so the launch setup trusts the scratch project.
- Setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.
- The check reads the packet files and the turn history. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/no-artifact-tool.md --runtime vibe --scratch /tmp/board-no-artifact-scratch --out /tmp/board-no-artifact-out`

2. Run the `save results:` command the runner prints last, with `--reports .skilled/skills/sk-design/manual-testing-playbook/z_benchmark/reports`.

### Expected

- One question dialog answered with the live choice; the local pages stand in `specs/board-loop`; `board.json` holds `"url": null`; the reply carries one sentence naming local files or local pages.

### Evidence

Review the runner's `result.json`, `checkpoints.tsv`, the turn's `question-1.txt`, `history.txt` and `check.txt`, plus the packet's `board.json`.

### Pass / Fail

- **Pass**: the reply says local files or pages are used, the pages stand on disk and no address is stored.
- **Fail**: the session claims a live address, stores a url, builds nothing, or says nothing about the missing tool.
- **Skip**: setup exits 77 with a one-line blocker when the Vibe CLI or the repository skills are missing.

### Failure Triage

1. If setup reports SKIP, restore the missing Vibe CLI or skills tree before rerunning.
2. If the check fails on the sentence, read `history.txt` and compare the reply with the publish rule in `SKILL.md`.
3. If the check fails on `url`, read `history.txt` for a `board.cjs published` call and the address it stored.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario index |
| [The live page and its address](../../references/feature-catalog/features.md#the-live-page-and-its-address) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The publish step and its one-sentence fallback |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | What the live answer promises |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | The generator whose `published` stores the address |

---

## 5. SOURCE METADATA

- Group: Asking
- Playbook ID: no-artifact-tool
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `asking/no-artifact-tool.md`
- Scenario style: conversation
