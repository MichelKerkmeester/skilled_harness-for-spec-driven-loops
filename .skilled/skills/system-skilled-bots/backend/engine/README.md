---
title: "system-skilled-bots backend engine"
description: "The one door from the bots backend to the shared deep-loop engine. One small forwarding file per engine module."
trigger_phrases:
  - "bots engine door"
  - "backend engine forwarding"
  - "system-deep-loop door"
version: 1.0.1.0
---

# system-skilled-bots / backend / engine

---

## 1. OVERVIEW

This folder is the one door from the bots backend to the shared deep-loop engine. A module that loads engine code imports one small file here instead. A short list of files outside this folder names the engine folder as a plain path. Those files load no module by that path. The list with a reason for each file stands in [`../tests/engine-door.vitest.ts`](../tests/engine-door.vitest.ts).

This folder exists so there is one place to look when the engine changes. When the engine moves a file or changes a name, the update lands in the one forwarding file for that module. No caller in the backend changes.

This folder is not an npm link and not a package dependency. A git worktree borrows installed packages from the main checkout. A package link would then resolve to the main checkout and run the engine of that checkout. The relative paths here keep the engine of the checkout that holds this folder.

---

## 2. DIRECTORY TREE

```text
engine/
├── authorized-ledger.ts          # Door to the authorized ledger barrel
├── atomic-state.ts               # Door to the atomic state writes
├── cli-guards.cjs                # Door to the CLI guards
├── deep-research-authority.ts    # Door to the deep research authority barrel
├── event-envelope.ts             # Door to the event envelope barrel
├── executor-audit.ts             # Door to the executor audit
├── executor-config.ts            # Door to the executor config
├── fanout-run.cjs                # Door to the fanout runner
├── lifecycle-taxonomy.cjs        # Door to the lifecycle taxonomy
├── loop-lock.ts                  # Door to the loop lock
├── mode-append-gateway.ts        # Door to the mode append gateway barrel
├── observability-events.cjs      # Door to the observability events
└── trial-stats.cjs               # Door to the trial stats
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `executor-config.ts`, `atomic-state.ts`, `loop-lock.ts`, `executor-audit.ts`, `event-envelope.ts`, `mode-append-gateway.ts`, `deep-research-authority.ts`, `authorized-ledger.ts` | The TypeScript doors. Each one re-exports one engine module. A caller imports the door file name with a `.js` ending and gets the live module of this checkout. |
| `lifecycle-taxonomy.cjs`, `observability-events.cjs`, `fanout-run.cjs`, `cli-guards.cjs`, `trial-stats.cjs` | The CommonJS doors. Each one loads one engine module and hands it on. A caller loads the door through `createRequire`, so a lazy load in a function stays lazy. |

There is one file per engine module and no index file. A light command loads only the doors it imports. It does not load the heavy modules behind the other doors.

---

## 4. BOUNDARIES

| Boundary | Rule |
|---|---|
| Engine path | Only files in this folder load an engine module by a direct path. Every other backend module that loads engine code reaches it through a door here. A short list of plain folder path reads outside this folder loads no module by that path. |
| Package link | This folder is no npm link. A worktree borrows installed packages from the main checkout, so a link would run the engine of that checkout. A relative path runs the engine of this checkout. |
| Loading | One door per engine module and no index file, so no caller loads a heavy module it does not use. |

---

## 5. VALIDATION

Run from the repository root. The type check reads the TypeScript doors and every caller. The syntax check reads one CommonJS door and changes nothing:

```bash
cd .skilled/skills/system-skilled-bots/backend && npm run typecheck
node --check .skilled/skills/system-skilled-bots/backend/engine/fanout-run.cjs
```

Expected result: the type check prints nothing and exits 0. The syntax check prints nothing and exits 0.

---

## 6. RELATED

- [Backend README](../README.md)
- [Backend library](../lib/README.md)
- [Backend scripts](../scripts/README.md)
