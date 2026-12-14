---
title: "Overlay Guard Tests: OpenCode Adapter Suite"
description: "node --test suite for the real OpenCode plugin through a vendored fixture tree."
trigger_phrases:
  - "overlay guard test"
  - "apply patch path test"
version: 1.0.1.0
---

# Overlay Guard Tests: OpenCode Adapter Suite

---

## 1. OVERVIEW

`.skilled/hooks/overlay-guard/tests/` holds the adapter suite that needs more than the shared core suite next door. It runs the real OpenCode plugin from a copy inside a temporary vendored tree.

Neither file starts a runtime. A case calls the handler the runtime would call, then reads the answer.

---

## 2. FILES

| File | Responsibility |
|---|---|
| `opencode-overlay-guard.test.mjs` | Loads the real plugin from a vendored fixture tree and asserts the refusal line an agent receives. |

The OpenCode suite refuses a write that names an overlay-owned file. It matches the engine's own `refuse:` line. With `strictWrites` on, it refuses a new unowned file under `.skilled` and expects the refusal to name the adopt command for that folder. It allows a path outside every vendored root, a tool that writes no file, a tree with no overlay manifest and a write whose content only looks like a patch. The patch case fires that body through `apply_patch` first, so the allowed write proves the write path does not read content as a patch. A manifest the core cannot read allows the write and logs the reason once.

---

## 3. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Imports | The OpenCode suite imports the plugin from its copy in the fixture. |
| Test doubles | The OpenCode suite uses no double, so the real engine answers every path. |
| Filesystem | Each OpenCode case builds a temporary tree and removes it after the run. |
| Environment | The OpenCode suite points `HOOK_FLAGS_CONFIG` at a config file that does not exist and deletes both switch variables before it loads a plugin, so a saved setting cannot hide a refusal. It restores each value after the run. |

An OpenCode case builds its tree first.

```text
╭──────────────────────────────────────────╮
│ makeTree()                               │
╰──────────────────────────────────────────╯
                  │
                  ▼
┌──────────────────────────────────────────┐
│ copy the engine, hook folder, helpers    │
│ and the plugin                           │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ write the owned file and the setting     │
│ then write the manifest                  │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ loadHooks() imports the plugin copy      │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ fire() calls tool.execute.before         │
└──────────────────────────────────────────┘
                  │
                  ▼
╭──────────────────────────────────────────╮
│ a refusal rejects the call               │
│ an allowed write resolves                │
╰──────────────────────────────────────────╯
```

The fixture copies the plugin file and links the plugin bridge folder and the skills tree from this checkout. It also links its own hook tree back into the fixture, which keeps the core's tree root pointing at the temporary tree.

---

## 4. VALIDATION

Run from the repository root.

```bash
node --test .skilled/hooks/overlay-guard/tests/
```

Expected output: `pass 14` and `fail 0`, with exit status 0.

The OpenCode suite loads the plugin bridge from this checkout, so it needs the `zod` package under `.opencode/node_modules`.

---

## 5. RELATED

- [The overlay guard concern](../README.md): the decision table and the runtime coverage.
- [The OpenCode plugin](../opencode/overlay-guard.js): the file the OpenCode suite copies into its fixture.
- [The shared policy core](../lib/overlay-guard.cjs): the payload helpers and `evaluateWrite()` the OpenCode plugin calls.
