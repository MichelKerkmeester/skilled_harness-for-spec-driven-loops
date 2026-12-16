---
title: "Spec mutation gate"
description: "Asks which spec folder a session's file changes belong to before the first change, remembers the answer, advises by default and denies only under an opt-in, with a command-only mode that leaves the question to each spec-kit command."
trigger_phrases:
  - "spec mutation gate"
  - "spec gate"
  - "gate 3 hook"
  - "spec folder question"
  - "command-only mode"
version: 1.0.0.0
---

# Spec mutation gate

This catalog entry maps the spec gate's current behavior to its implementation files, validation tests and operator reference.

## 1. OVERVIEW

Gate 3 started as a prompt rule in `AGENTS.md` and is now session state that the runtime keeps. A mutation-shaped turn opens the gate, the operator's folder answer binds it, and every later check in the session reads that same record.

One runtime-neutral core holds the policy, and each runtime keeps a thin adapter that only translates its own input and output shapes. Claude Code, Codex, OpenCode, Pi and Mistral Vibe therefore share one set of decisions and one set of switches.

---

## 2. HOW IT WORKS

### Classify

On a mutation-shaped prompt `classifyIntent()` opens the gate and puts nothing on the turn. A later answer that names a folder binds it. A dispatched child, marked by `AI_SESSION_CHILD=1`, is a complete no-op.

### Enforce

`evaluateMutation()` returns advise for the first in-gate Write or Edit and carries the `SPEC FOLDER QUESTION` notice once per session, then stays silent. With `SYSTEM_SPEC_GATE_ENFORCE=1` it denies a non-exempt write instead. Three allow paths pass an open gate even then: the one-file trivial skip under `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES`, which defaults to 10, a detected packet in a linked worktree and a worktree binding. Spec-tree paths and out-of-project paths are exempt. Every entrypoint fails open.

### Command-only mode

`SYSTEM_SPEC_GATE_COMMAND_ONLY=1` turns on command-only mode. It is off by default and readable from the environment or from `.skilled/hooks/hook-flags.env`, with the environment winning. An ordinary turn is never asked and never denied, and each spec-kit command asks for and binds its own folder in its setup. With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The switch never changes how `SYSTEM_SPEC_GATE_ENFORCE` is read, and that variable still comes only from the process environment.

### Switches

`SYSTEM_SPEC_GATE_DISABLED=1` makes the gate a full no-op. `SYSTEM_SPEC_GATE_3_DELIVERY_SUPPRESSION=0` repeats the notice on every in-gate mutation.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Core | Classify, answer parsing, enforce and every switch. |
| `.skilled/skills/system-spec-kit/shared/gate-3-classifier.ts` | Shared classifier | Decides whether a prompt is mutation-shaped. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs` | Claude adapter | `UserPromptSubmit` classify. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs` | Claude adapter | `PreToolUse` enforce for the `Write` and `Edit` tools, and for `Bash`. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-answer.mjs` | Claude adapter | Binds a folder answered through the question tool. |
| `.skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-classify.mjs` | Codex adapter | Classify. |
| `.skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-enforce.mjs` | Codex adapter | Enforce. |
| `.opencode/plugins/system-spec-gate.js` | OpenCode plugin | Classify and enforce. |
| `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts` | Pi extension | Classify. |
| `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts` | Pi extension | Enforce. |
| `.vibe/plugins/repo-guards/spec-gate.mjs` | Vibe guard | Enforce, with enforcement on when unset. |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Reference | Switch table and deny predicate. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Automated test | Core golden loop, fail-open, answer parsing and command-only mode. |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` | Automated test | Claude adapters. |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` | Automated test | Codex adapters. |
| `.skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts` | Automated test | Pi extension. |
| `.opencode/plugins/tests/system-spec-gate.test.cjs` | Automated test | OpenCode plugin. |
| `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs` | Automated test | Vibe guard. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md` | Manual playbook | Classify, advise, deny, allow paths, child no-op, kill switch and command-only mode. |

---

## 4. SOURCE METADATA

- Group: UX Hooks
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `ux-hooks/spec-mutation-gate.md`
- Related reference: `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`
