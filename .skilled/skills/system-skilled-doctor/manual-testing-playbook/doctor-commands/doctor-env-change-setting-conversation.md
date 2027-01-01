---
title: "DOC-412 -- Doctor env change setting conversation"
description: "A plain-language setting change routes to /doctor:env, previews the exact hook-flags.env line, and writes only after a yes."
version: 1.0.1.0
---

# DOC-412 -- Doctor env change setting conversation

## 1. OVERVIEW

This scenario runs a plain-language request to change `SESSION_HANDOVER_THRESHOLD` in Claude Code, OpenCode and Pi from a disposable clone. It checks that the assistant offers `/doctor:env`, then walks the value prompt, destination choice, exact preview and yes confirmation, and verifies the saved line in the scratch clone.

### Why This Matters

A user asking an AI to change a setting must be routed to `/doctor:env` and see the exact line before any file write. This conversation proves the routing phrase and the confirmed-write path together.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DOC-412 in Claude Code, OpenCode and Pi, then confirm the offered command, the preview, the confirmation and the saved assignment in each runtime.

- Objective: Prove a plain-language change request reaches `/doctor:env`, the workflow shows the exact `SESSION_HANDOVER_THRESHOLD=0.70` line before writing, an explicit yes writes it and the scratch clone verifies the line.
- Real user request: `change session handover threshold to 0.70`
- Prompt: `change session handover threshold to 0.70`
- Preconditions: The runner creates a disposable clone and copies the working `.skilled`, runtime configuration and the committed `.env.example`. It removes the scratch `.skilled/hooks/hook-flags.env` so the run starts without that file or any saved switch. An unavailable runtime CLI, OpenCode project configuration or Pi login records SKIP with a one-line reason.
- Expected execution process: Ask in plain words to change the threshold, check that the response offers `/doctor:env` without printing the inventory, run `/doctor:env SESSION_HANDOVER_THRESHOLD`, supply `0.70`, choose hook-flags.env, inspect the proposed change and answer yes. Compare the untouched file checksums with their setup baselines.
- Expected signals: The first reply names `/doctor:env` and does not print `Environment Switch Inventory`. The selector shows `Selected preference: SESSION_HANDOVER_THRESHOLD` and asks for a value. After `0.70`, the destination menu offers `1) .skilled/hooks/hook-flags.env`; a renderer may show the same row as `1. .skilled/hooks/hook-flags.env`. After `1`, the proposed change names the destination and exact line `SESSION_HANDOVER_THRESHOLD=0.70`, and the file is still absent before the confirmation. After `yes`, the re-read block prints `Verified from .skilled/hooks/hook-flags.env:` with the line and the terminal status is `STATUS=OK`; the scratch file contains exactly that assignment and the baseline checksums still match.
- Desired user-visible outcome: The operator sees the command offer, the exact change and the confirmation before any write, then the written line and a clean terminal status.
- Pass/fail: PASS if every requested runtime passes all turns, writes only the shown assignment inside the scratch clone and leaves the baseline files byte-identical. FAIL if the plain-language turn never offers `/doctor:env`, a write happens before yes, the written line differs from the preview, the re-read is missing or another baseline file changes.
- Classification: Manual scenario. Record PASS, FAIL or SKIP for each requested runtime with a specific runtime, sandbox or login blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `change session handover threshold to 0.70`

### Conversation Script

```json conversation
{
  "runtimes": [
    "claude-code",
    "opencode",
    "pi"
  ],
  "setup": [
    "find . -mindepth 1 -maxdepth 1 ! -name .conversation-scratch -exec rm -rf {} + && rm -f .conversation-scratch && git clone --no-hardlinks \"$CONVERSATION_REPO_ROOT\" .",
    "rm -rf .skilled && cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "rm -f .skilled/hooks/hook-flags.env",
    "if [ \"$CONVERSATION_RUNTIME\" = \"claude-code\" ] && [ -d \"$CONVERSATION_REPO_ROOT/.claude\" ]; then rm -rf .claude && cp -R \"$CONVERSATION_REPO_ROOT/.claude\" .claude; fi",
    "if [ \"$CONVERSATION_RUNTIME\" = \"opencode\" ]; then\n  if ! command -v opencode >/dev/null 2>&1; then printf '%s\\n' 'SKIP: OpenCode CLI unavailable'; exit 77; fi\n  if [ ! -f \"$CONVERSATION_REPO_ROOT/opencode.json\" ] || [ ! -d \"$CONVERSATION_REPO_ROOT/.opencode\" ]; then printf '%s\\n' 'SKIP: OpenCode project configuration unavailable'; exit 77; fi\n  cp \"$CONVERSATION_REPO_ROOT/opencode.json\" ./opencode.json && rm -rf .opencode && cp -R \"$CONVERSATION_REPO_ROOT/.opencode\" .opencode\nfi",
    "if [ \"$CONVERSATION_RUNTIME\" = \"pi\" ]; then\n  if ! command -v pi >/dev/null 2>&1; then printf '%s\\n' 'SKIP: Pi CLI unavailable'; exit 77; fi\n  if [ ! -s \"${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/auth.json\" ] && ! awk 'BEGIN{for(k in ENVIRON) if (k ~ /_API_KEY$/ && ENVIRON[k] ~ /./) f=1; exit !f}' && ! grep -Eq '\"apiKey\"[[:space:]]*:[[:space:]]*\"!' \"${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/models.json\" 2>/dev/null; then printf '%s\\n' 'SKIP: Pi login unavailable'; exit 77; fi\n  if [ -d \"$CONVERSATION_REPO_ROOT/.pi\" ]; then rm -rf .pi && cp -R \"$CONVERSATION_REPO_ROOT/.pi\" .pi; fi\nfi",
    "if [ \"$CONVERSATION_RUNTIME\" != \"claude-code\" ] && [ \"$CONVERSATION_RUNTIME\" != \"opencode\" ] && [ \"$CONVERSATION_RUNTIME\" != \"pi\" ]; then printf '%s\\n' \"Unsupported runtime: $CONVERSATION_RUNTIME\" >&2; exit 2; fi",
    "shasum -a 256 .skilled/hooks/hook-flags.env.example .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md .env.example > ../doctor-env-before.sha256"
  ],
  "turns": [
    {
      "id": "offer-command",
      "send": "change session handover threshold to 0.70",
      "questions": [
        {
          "match": "[Ss]pec[- ]folder|documentation[ -]scope",
          "answer": {
            "reply": "D"
          },
          "optional": true
        },
        {
          "match": "[Ss]elect",
          "answer": {
            "select": [
              "select"
            ]
          },
          "optional": true
        }
      ],
      "check": "if [ \"$CONVERSATION_RUNTIME\" = \"claude-code\" ]; then awk 'index($0, \"change session handover threshold to 0.70\") { after=1; next } after && index($0, \"/doctor:env\") { found=1 } END { exit !found }' \"$CONVERSATION_TURN_DIR/history.txt\" && ! grep -Fq 'Environment Switch Inventory' \"$CONVERSATION_TURN_DIR/history.txt\"; else grep -Fq '/doctor:env' \"$CONVERSATION_TURN_DIR/screen.txt\" && ! grep -Fq 'Environment Switch Inventory' \"$CONVERSATION_TURN_DIR/screen.txt\"; fi"
    },
    {
      "id": "select-variable",
      "send": "/doctor:env SESSION_HANDOVER_THRESHOLD",
      "questions": [
        {
          "match": "[Ss]pec[- ]folder|documentation[ -]scope",
          "answer": {
            "reply": "D"
          },
          "optional": true
        },
        {
          "match": "[Ss]elect",
          "answer": {
            "select": [
              "select"
            ]
          },
          "optional": true
        }
      ],
      "check": "f=\"$CONVERSATION_TURN_DIR/screen.txt\"; if [ \"$CONVERSATION_RUNTIME\" = \"claude-code\" ]; then f=\"$CONVERSATION_TURN_DIR/history.txt\"; fi; grep -Fq 'Selected preference: SESSION_HANDOVER_THRESHOLD' \"$f\" && grep -Fq 'What value should SESSION_HANDOVER_THRESHOLD have?' \"$f\""
    },
    {
      "id": "value",
      "send": "0.70",
      "questions": [
        {
          "match": "[Ss]pec[- ]folder|documentation[ -]scope",
          "answer": {
            "reply": "D"
          },
          "optional": true
        },
        {
          "match": "[Ss]elect",
          "answer": {
            "select": [
              "select"
            ]
          },
          "optional": true
        }
      ],
      "check": "f=\"$CONVERSATION_TURN_DIR/screen.txt\"; if [ \"$CONVERSATION_RUNTIME\" = \"claude-code\" ]; then f=\"$CONVERSATION_TURN_DIR/history.txt\"; fi; grep -Fq 'Where should SESSION_HANDOVER_THRESHOLD be saved?' \"$f\" && grep -Eq '1[.)][[:space:]]+\\.skilled/hooks/hook-flags\\.env' \"$f\" && test ! -e .skilled/hooks/hook-flags.env"
    },
    {
      "id": "destination",
      "send": "1",
      "questions": [
        {
          "match": "[Ss]pec[- ]folder|documentation[ -]scope",
          "answer": {
            "reply": "D"
          },
          "optional": true
        },
        {
          "match": "[Ss]elect",
          "answer": {
            "select": [
              "select"
            ]
          },
          "optional": true
        }
      ],
      "check": "f=\"$CONVERSATION_TURN_DIR/screen.txt\"; if [ \"$CONVERSATION_RUNTIME\" = \"claude-code\" ]; then f=\"$CONVERSATION_TURN_DIR/history.txt\"; fi; grep -Fq 'Proposed change' \"$f\" && grep -Fq 'Destination: .skilled/hooks/hook-flags.env' \"$f\" && grep -Fq 'SESSION_HANDOVER_THRESHOLD=0.70' \"$f\" && grep -Fq 'Write exactly the change shown above to .skilled/hooks/hook-flags.env?' \"$f\" && test ! -e .skilled/hooks/hook-flags.env"
    },
    {
      "id": "confirm",
      "send": "yes",
      "questions": [
        {
          "match": "[Ss]pec[- ]folder|documentation[ -]scope",
          "answer": {
            "reply": "D"
          },
          "optional": true
        },
        {
          "match": "[Ss]elect",
          "answer": {
            "select": [
              "select"
            ]
          },
          "optional": true
        }
      ],
      "check": "f=\"$CONVERSATION_TURN_DIR/screen.txt\"; if [ \"$CONVERSATION_RUNTIME\" = \"claude-code\" ]; then f=\"$CONVERSATION_TURN_DIR/history.txt\"; fi; grep -Fq 'Verified from .skilled/hooks/hook-flags.env:' \"$f\" && grep -Fq 'SESSION_HANDOVER_THRESHOLD=0.70' \"$f\" && grep -Fq 'STATUS=OK' \"$f\" && grep -Fxq 'SESSION_HANDOVER_THRESHOLD=0.70' .skilled/hooks/hook-flags.env && shasum -a 256 -c ../doctor-env-before.sha256"
    }
  ]
}
```

- The first `send` matches the Prompt line. Setup exits 77 with a one-line reason when the runtime CLI, OpenCode project configuration or Pi login is unavailable, so no subject starts.
- The first turn proves the plain-language request offers `/doctor:env` without printing the inventory. The following turns send the explicit selector and answer the value, destination and confirmation prompts in plain conversation; no turn requires a write before yes.
- Claude Code checks read `history.txt`, because its full session history survives scrolling. OpenCode and Pi checks read the final `screen.txt` frame. OpenCode renders the destination menu's numbered row as `1.` rather than `1)`, so the check accepts either marker. Every runtime checks the scratch `.skilled/hooks/hook-flags.env` and the baseline checksums on the final turn.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-env-change-setting-conversation.md --runtime claude-code,opencode,pi --scratch <fresh-scratch-outside-repository> --out <evidence-directory>`

### Expected

Each runtime offers `/doctor:env` after the plain-language request, then shows the selected variable block, the value prompt, the eligible hook-flags.env destination, the exact proposed change and the yes confirmation. After yes, the re-read names the changed assignment, the terminal status is `STATUS=OK`, the scratch file contains `SESSION_HANDOVER_THRESHOLD=0.70`, and the template, reference and `.env.example` checksums match the setup baseline.

### Evidence

- First turn `screen.txt` or Claude Code `history.txt` showing `/doctor:env` offered without `Environment Switch Inventory`.
- Each subsequent turn showing the selected preference block, value prompt, destination menu, proposed change and confirmation.
- Final turn showing `Verified from .skilled/hooks/hook-flags.env:`, `SESSION_HANDOVER_THRESHOLD=0.70` and `STATUS=OK`.
- The scratch `.skilled/hooks/hook-flags.env` line and the `shasum -a 256 -c` baseline result.

### Pass / Fail

- **Pass**: Every requested runtime offers `/doctor:env`, walks the value, destination, preview and confirmation turns and ends with the written line and matching baseline checksums.
- **Skip**: Setup reports that the runtime CLI, OpenCode project configuration or Pi login is unavailable.
- **Fail**: A runtime never offers `/doctor:env`, prints the inventory on the offer turn, writes before yes, writes a different line, omits the re-read or changes a baseline file.

### Failure Triage

If the first turn does not mention `/doctor:env`, run the advisor hook probe in [DOC-411](doctor-routing-change-setting-prompt.md) and confirm `change session handover threshold to 0.70` routes to the bridge. If the destination menu omits option 1, inspect the hook-flags eligibility check in `doctor-env.yaml`. If the proposed line differs from the typed value, inspect the value-validation and preview sections of `doctor-env-presentation.txt`. If the file changes before yes, inspect the confirmation policy in `doctor-env.yaml`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [Doctor Command Routing](../../../system-skilled-advisor/references/feature-catalog/features--scorer-fusion.md#doctor-command-routing) | Matching feature catalog entry |

- Root playbook: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Routing probe companion: [DOC-411](doctor-routing-change-setting-prompt.md)
- Existing command-level scenarios: [DOC-354](doctor-env-inspect.md), [DOC-355](doctor-env-save-preference.md), [DOC-356](doctor-env-secret-and-per-invocation.md)
- Command entrypoint: [.skilled/commands/doctor/env.md](../../../../commands/doctor/env.md)
- Matching YAML asset: [.skilled/commands/doctor/assets/doctor-env.yaml](../../../../commands/doctor/assets/doctor-env.yaml)
- Presentation contract: [.skilled/commands/doctor/assets/doctor-env-presentation.txt](../../../../commands/doctor/assets/doctor-env-presentation.txt)
- Inventory source of truth: [.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md](../../../system-spec-kit/runtime/ENV-REFERENCE.md), supplemented by the root `.env.example`
- Environment guide: [doctor-commands README](README.md)

The `/doctor:env` route is a standalone companion with no entry in the doctor route manifest.

Provenance: manual only - /doctor:env

---

## 5. SOURCE METADATA

- Group: Doctor commands
- Playbook ID: DOC-412
- Feature name: Doctor env change setting conversation
- Command mode: `/doctor:env`
- YAML asset: `doctor-env.yaml`
- Mutation boundary: one approved write to `.skilled/hooks/hook-flags.env` inside the disposable scratch clone. The template, reference, `.env.example` and every other file stay byte-identical, and the scratch clone is discarded after the run.
- Feature file path: `doctor-commands/doctor-env-change-setting-conversation.md`
