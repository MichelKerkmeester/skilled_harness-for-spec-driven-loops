---
title: "Session Lifecycle Tests: Pi Advisory Suite"
description: "Tests for the Pi session-start advisories."
trigger_phrases:
  - "session lifecycle test"
  - "compaction context test"
version: 1.0.0.0
---

# Session Lifecycle Tests: Pi Advisory Suite

---

## 1. OVERVIEW

`.skilled/hooks/session-lifecycle/tests/` holds the automated check for the Pi session-start advisories. The folder carries no hook code of its own. The suite drives the extension with a fake `exec`.

The Pi suite checks the advisory scripts from the extension side. A fake `exec` answers each command by its arguments, so no guard script runs.

---

## 2. FILES

| File | Responsibility |
|---|---|
| `pi-session-start-advisories.test.ts` | The Vitest suite for the Pi session-start advisories extension. |

`pi-session-start-advisories.test.ts` imports the extension from `../pi/session-start-advisories.ts` and calls its handler with a fake `exec`. An installer OK line on stdout stays quiet. A DRIFT line on stderr warns with that line. A worktree guard message on stdout still warns when the exit code is clean.

---

## 3. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Imports | The suite imports the Pi extension and owns no production code. |
| Test doubles | The suite fakes `exec`, so no guard script runs. |
| Runtime | The suite does not start a Pi runtime. |


---

## 4. VALIDATION

Run from the repository root.

```bash
.skilled/node_modules/.bin/vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/session-lifecycle/tests/pi-session-start-advisories.test.ts
```

Expected result: `Tests  3 passed (3)` in one test file, with exit status 0.

---

## 5. RELATED

- [The session lifecycle concern](../README.md) holds the adapters and their switches. Its runtime coverage table names each runtime entry.
- [The Pi advisories extension](../pi/session-start-advisories.ts) runs the guard scripts at session start.
