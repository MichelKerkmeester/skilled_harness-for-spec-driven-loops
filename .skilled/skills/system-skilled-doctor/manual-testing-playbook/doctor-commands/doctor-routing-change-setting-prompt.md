---
title: "DOC-411 -- Doctor routing change-setting prompt"
description: "Manual scenario validating that a plain-language change-setting prompt surfaces the runnable /doctor:env list line as the advisor's top recommendation."
version: 1.0.3.0
id: doctor-commands-doctor-routing-change-setting-prompt
expected_workflow_mode: UNKNOWN
expected_leaf_resources: []
---

# DOC-411 -- Doctor routing change-setting prompt

## 1. OVERVIEW

This scenario validates that a plain-language request to change a setting surfaces the runnable `/doctor:env list` line as the advisor's top pick.

The route carries change-setting trigger and lead phrases. The scenario runs the advisor brief and the advisor recommend command against the same prompt. Both surfaces must point at the environment command by its runnable name.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the advisor brief shows the runnable `/doctor:env list` line for a plain change-setting prompt and that the recommend command ranks `command-doctor-env` first.
- Playbook ID: DOC-411.
- Real user request: `change my session handover threshold to 0.7`
- Prompt: `change my session handover threshold to 0.7`
- Preconditions: The advisor runtime is built (`npm --prefix .skilled/skills/system-skilled-advisor/runtime run build` exits 0) and the bridge projection is fresh (`node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs --check` prints `"status": "fresh"`).
- Expected execution process: Record the repository state. Run the hook command for the change-setting prompt and read the advisor brief. Run the recommend command for the same prompt and read the first recommendation. Record the repository state again.
- Expected signals: The first line of the brief matches `^Advisor: (live|stale); use system-skilled-doctor → /doctor:env list \(run\) [0-9.]+/[0-9.]+ pass\.$`. The freshness word is `live` or `stale` and the two numbers vary. The brief shows `/doctor:env list`, not `/doctor:env` alone. The recommend JSON has `data.recommendations[0].skillId` equal to `command-doctor-env` and `data.recommendations[0].command` equal to `/doctor:env list`. Both `git status --porcelain` runs print the same output.
- Desired user-visible outcome: A plain change-setting prompt routes to the runnable `/doctor:env list` line, so the operator can act on the advisor's top pick without landing on the selection menu.
- Pass/fail: PASS if the first line of the brief matches the route pattern, the recommend list ranks `command-doctor-env` first with `/doctor:env list`, and `git status --porcelain` is unchanged.
- Classification: Manual scenario. Valid verdicts are `PASS`, `FAIL`, or `SKIP`. Record `SKIP` only when a named environment prerequisite, credential, or command binary is unavailable. A scenario that cannot be run for any other reason is a `FAIL`.

---

## 3. TEST EXECUTION

### Prompt

```
change my session handover threshold to 0.7
```

### Commands

Run every command from the repository root.

1. Record the repository state with `git status --porcelain`.

2. Run the hook command exactly as written. The prompt is `change my session handover threshold to 0.7` and the session id is `pb-doc-411`.

```bash
printf '{"prompt":"change my session handover threshold to 0.7","session_id":"pb-doc-411","hook_event_name":"UserPromptSubmit","cwd":"%s"}' "$PWD" | node .skilled/skills/system-skilled-advisor/runtime/dist/hooks/claude/user-prompt-submit.js 2>/dev/null | python3 -c "import json,sys;print(json.load(sys.stdin)['hookSpecificOutput']['additionalContext'])"
```

3. Confirm the first line of the brief matches `^Advisor: (live|stale); use system-skilled-doctor → /doctor:env list \(run\) [0-9.]+/[0-9.]+ pass\.$` and that the brief shows `/doctor:env list`, not `/doctor:env` alone.

4. Run the recommend command exactly as written.

```bash
node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"change my session handover threshold to 0.7"}' --format json
```

5. Confirm `data.recommendations[0].skillId` is `command-doctor-env` and `data.recommendations[0].command` is `/doctor:env list`.

6. Run `git status --porcelain` again and confirm it matches the output recorded in step 1.

### Expected

The hook command prints the advisor brief. Its first line matches `^Advisor: (live|stale); use system-skilled-doctor → /doctor:env list \(run\) [0-9.]+/[0-9.]+ pass\.$`. The freshness word is `live` or `stale` and the two numbers vary. The rest of the brief holds the `Directives:` line and the comment hygiene directive. The brief shows `/doctor:env list`, not `/doctor:env` alone.

The recommend command prints JSON. `data.recommendations` is an ordered list and `data.recommendations[0].skillId` is `command-doctor-env` with `command` `/doctor:env list`.

Both `git status --porcelain` runs print the same output, because the scenario only reads.

### Evidence

- The full brief and its first line.
- The recommend JSON and the first recommendation skill id and command.
- Both `git status --porcelain` outputs.

### Pass / Fail

- **Pass**: All three checks hold. The first line of the brief matches the route pattern with `/doctor:env list`. `data.recommendations[0].skillId` is `command-doctor-env` with `/doctor:env list`. Both `git status --porcelain` runs print the same output.
- **Fail**: Any check differs, or the brief shows `/doctor:env` without `list`, or a skill outranks the doctor bridge for this prompt.

### Failure Triage

If the line shows `/doctor:env` alone, check the `runnable: /doctor:env list` field of the `/doctor:env` standalone entry in `.skilled/commands/doctor/_routes.yaml` and rerun the deriver check. If a skill outranks the doctor bridge, check that the change-setting phrases are listed under the route's `lead_phrases` and rerun `node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs`. If nothing comes back, check that `command-doctor-env` is listed in `scoring-compatibility.json`.

---

## 4. SOURCE FILES

- Root playbook: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Feature catalog: [Doctor Command Routing](../../../system-skilled-advisor/references/feature-catalog/features--scorer-fusion.md#doctor-command-routing)
- Route manifest: [.skilled/commands/doctor/_routes.yaml](../../../../commands/doctor/_routes.yaml)
- Command entrypoint: [.skilled/commands/doctor/env.md](../../../../commands/doctor/env.md)
- Brief renderer: [.skilled/skills/system-skilled-advisor/runtime/lib/render.ts](../../../system-skilled-advisor/runtime/lib/render.ts)

---

## 5. SOURCE METADATA

- Group: Doctor commands
- Playbook ID: DOC-411
- Feature name: Doctor routing change-setting prompt
- Command mode: advisor brief for a plain prompt (no doctor command is run)
- Mutation boundary: read-only.
- Feature file path: `doctor-commands/doctor-routing-change-setting-prompt.md`

Provenance: manual only - advisor brief for a plain prompt (no doctor command is run)
