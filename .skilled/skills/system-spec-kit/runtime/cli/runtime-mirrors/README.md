---
title: "Runtime mirrors"
description: "Authored command-scope policy and the synchronizer that derives runtime mirror links from canonical sources and runtime configuration."
trigger_phrases:
  - "runtime mirrors"
  - "sync runtime mirrors"
  - "runtime-native commands"
---

# Runtime mirrors

---

## 1. OVERVIEW

`runtime-mirrors/` keeps runtime mirror trees aligned with canonical commands, agents and hook configuration. The policy module is authored. The synchronizer derives expected links from source trees and runtime configuration.

---

## 2. CONTENTS

| File | Responsibility |
|---|---|
| `command-scope.cjs` | Authored exceptions for runtime-exclusive commands and runtime-native commands. |
| `sync-runtime-mirrors.cjs` | Derives expected mirror links, checks drift and writes missing or stale links when invoked without `--check`. |
| `hook-registry.json` | The canonical hook set: every hook once, with its concern, script and per-runtime event bindings; Pi's entry file name per hook. |
| `sync-hook-registrations.cjs` | Renders the Claude and Codex JSON hook registration files from the registry and renders the Pi entry files from one template, verifying that each names an adapter that exists. `--check` reports drift without writing. |

---

## 3. CONTROL FLOW

```text
canonical commands, agents and runtime hook config
                         |
                         v
              sync-runtime-mirrors.cjs
                         |
                         +--> expected mirror links
                         +--> drift report with --check
                         `--> link repair without --check
```

The synchronizer reads each runtime's own hook configuration rather than a hand-kept hook list. An index link for a skill-owned adapter resolves to the skill's file. `command-scope.cjs` supplies the authored exceptions that must not be mirrored or pruned.

---

## 4. AUTHORED AND DERIVED BOUNDARY

Edit `command-scope.cjs` when a command is runtime-exclusive or a runtime-native command must be preserved. Treat mirror links and the synchronizer's derived expectations as generated behavior. Run the synchronizer in `--check` mode to inspect drift before allowing repair.

---

## 5. VALIDATION

Run the non-mutating check from the repository root:

```bash
node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check
```

The check also prints how many tracked commands each runtime shows. It fails when any command folder holds a file named `skill.md` in any capitalisation, because Claude Code then reads the folder as one skill and hides its other commands.

---

## 6. RELATED

- [`System-spec-kit scripts`](../README.md)
