---
title: "session-handover-request-points -- Session handover request points"
description: "This scenario checks which token point each runtime uses for its first handover request and its reminder."
trigger_phrases:
  - "session handover request points"
  - "handover first and second tokens"
version: 1.0.1.0
---

# session-handover-request-points -- Session handover request points

This document captures the scenario contract, the commands, the checks and the source anchors.

---

## 1. OVERVIEW

The two handover requests come at a share of the window or at a token count. A setting can hold for every runtime or for one. This scenario prints the points the hook works out for four cases, so no model runs.

### Why This Matters

A wrong order between the settings, or a reminder that comes after compaction, shows only in a long session. This check shows it in a second.

---

## 2. SCENARIO CONTRACT

- Feature ID: session-handover-request-points
- Objective: confirm that a runtime setting answers before the shared one, that a late second point is ignored and that a small window brings the first request forward
- Real user request: a user wants Claude Code to hand over at 350000 tokens and to be reminded at 380000.
- Prompt: `Check at which token counts session handover asks on each runtime.`
- Expected execution process: run the command from the repository root. It clears the handover settings of the shell for this one process.
- Expected signals: four lines with the first and the second token count.
- Desired user-visible outcome: the operator sees that a setting moves the request it names and no other.
- Pass/fail: PASS if all four lines match. FAIL on any other number.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Check at which token counts session handover asks on each runtime.`

### Commands

```bash
node -e '
const { handoverPoints } = require("./.skilled/hooks/session-handover/lib/nudge.cjs");
const show = (name, windowTokens, env, runtime = "claude") => {
  const p = handoverPoints({ windowTokens, runtime, config: {}, env });
  console.log(name, Math.round(p.window * p.threshold), Math.round(p.window * p.lastThreshold));
};
show("shipped", 1000000, {});
show("one-runtime", 1000000, { SESSION_HANDOVER_FIRST_TOKENS: "300000", SESSION_HANDOVER_CLAUDE_FIRST_TOKENS: "350000", SESSION_HANDOVER_CLAUDE_SECOND_TOKENS: "380000" });
show("late-second", 400000, { SESSION_HANDOVER_SECOND_TOKENS: "350000" });
show("small-window", 200000, { SESSION_HANDOVER_FIRST_TOKENS: "350000" });
'
```

### Expected

```text
shipped 350000 375000
one-runtime 350000 380000
late-second 280000 300000
small-window 140000 150000
```

### Evidence

The four printed lines.

### Pass / Fail

- **Pass**: all four lines match.
- **Fail**: any number differs or the command throws.

### Failure Triage

1. Only `one-runtime` differs: read `runtimeSetting` in `nudge.cjs`, which looks up the runtime's own name first.
2. Only `late-second` differs: read the 85% check in `handoverPoints`.
3. Every line differs: the shipped threshold or ceiling changed. Compare with `ENV-REFERENCE.md`.


---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root playbook and scenario index |
| [session-handover-loop](../../references/feature-catalog-context-preservation-session-handover.md#session-handover-loop) | Feature contract for the handover |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Works out both request points |
| `.skilled/hooks/session-handover/tests/nudge.test.cjs` | Automated twin of this scenario |

Provenance: .skilled/hooks/session-handover/tests/nudge.test.cjs

---

## 5. SOURCE METADATA

- Group: Plugins And Hooks
- Playbook ID: session-handover-request-points
- Canonical root source: manual-testing-playbook.md
- Feature file path: plugins-and-hooks/session-handover-request-points.md
