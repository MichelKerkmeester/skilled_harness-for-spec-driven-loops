---
title: "Executor config"
description: "Parses and normalizes per-iteration executor configuration for native and CLI-backed deep-loop dispatch."
trigger_phrases:
  - "executor config"
  - "executor-config.ts"
  - "configure executor"
  - "permission-mode normalization"
  - "deep-loop dispatch configuration"
version: 1.4.3.0
---

# Executor config

---

## 1. OVERVIEW

Parses and normalizes per-iteration executor configuration for native and CLI-backed deep-loop dispatch.

This feature belongs to the executor group and is catalogued as F001 in the `runtime/` inventory.

---

## 2. HOW IT WORKS

Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization.

`EXECUTOR_ADAPTER_CAPABILITIES` sits beside `EXECUTOR_KIND_FLAG_SUPPORT` and records, for each executor kind, its binary, prompt channel (argv, stdin or a prompt file), log format, cost source, effort surface, sandbox surface, question surface and resume. The question surface says what switches a kind's question tool off: a deny flag on the command, a permission key in its inline config, a native headless mode that never mounts the tool, a deny hook, a tool the kind does not ship, or none at all. `cli-claude-code` records `deny-flag` and passes `--disallowedTools AskUserQuestion`, `cli-opencode` records `permission-config` and denies the `question` permission in the inline config it writes under `workspace-write`, `cli-mistral-vibe` records `native-headless`, `cli-pi` records `absent` and every other kind records `none`. Resume is artifact resume for every kind: no builder passes a model-session resume flag. A table-driven conformance test (`tests/unit/executor-adapter-capabilities.vitest.ts`) checks each CLI kind's record against its fan-out command builder (binary, prompt channel, log format, resume, effort and sandbox surface), every kind's question surface against the record vocabulary and against the deny its builder emits, every kind's cost source against the provider-cost reader, and the claude and codex records against the single-iteration dispatcher, so a builder that drifts from its record fails the test. The codex dispatcher case is skipped when the suite itself runs inside a codex session. The cost reader returns a cost only for opencode and claude; every other kind reads unknown, never zero.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/executor-config.ts` | Runtime | Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/executor-config.vitest.ts` | Automated test | Primary regression coverage for Executor config. |
| `tests/unit/executor-adapter-capabilities.vitest.ts` | Automated test | Conformance of each kind's capability record to the builders and the cost reader. |

---

## 4. SOURCE METADATA

- Group: Executor
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `executor/executor-config.md`
- Primary sources: `lib/deep-loop/executor-config.ts`, `tests/unit/executor-config.vitest.ts`
Related references:
- [executor-audit.md](../../feature-catalog/executor/executor-audit.md) — Executor audit
