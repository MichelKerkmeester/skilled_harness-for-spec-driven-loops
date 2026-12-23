---
title: "Shared Hook Tests: CLI Entry, Runtime Payload and Session Reader Suites"
description: "The CLI entry check, the README code block check, the recorded runtime payload cases and the session reader suites with their store builders and filesystem helpers."
version: 1.0.0.0
---

# Shared Hook Tests: CLI Entry, Runtime Payload and Session Reader Suites

---

## 1. OVERVIEW

`.skilled/hooks/shared/tests/` holds the test layer for the shared hook helpers. `cli-entry.test.mjs` checks the CLI entry helper through a real path and through a symlinked folder. `readme-code-blocks.test.mjs` reads every README under `.skilled/hooks/` and fails on a code block that never closes or that opens inside another.

`runtime-payloads.test.cjs` feeds recorded `PreToolUse` payloads to the guard commands registered for Claude and Codex, then expects a refusal. It catches a renamed tool that a hand-written payload would hide. It does not cover Vibe, Pi or OpenCode.

`session-readers/` holds one suite per runtime reader and the cross-cutting suites. The store builders in `fixtures.mjs` write a runtime store into a temporary root. `helpers.mjs` supplies the filesystem helpers those suites share. A suite asserts reader behavior against its fixture and needs no live runtime.

Current state:

- The payload suite needs the hook registrations of `.claude/settings.json` and `.codex/hooks.json`.
- Every suite at this level runs under `node --test`.
- The Vibe suite reads recorded journals kept under `session-readers/fixtures/vibe/`.
- The side-effect proof snapshots every store path the builders produce.

---

## 2. ARCHITECTURE

```text
╭──────────────────────────────────────────╮
│ node --test                              │
╰──────────────────────────────────────────╯
                  │
                  ▼
┌──────────────────────────────────────────┐
│ suite file in tests/ or session-readers/ │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ fixture builder or helper                │
│ writes a store under a temporary root    │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ reader under test                        │
│ .skilled/hooks/shared/session-readers/   │
└──────────────────────────────────────────┘
                  │
                  ▼
╭──────────────────────────────────────────╮
│ assertion on the returned result         │
╰──────────────────────────────────────────╯
```

The test layer sits beside the modules it exercises. A suite builds its store, calls the reader and asserts on the returned result.

Dependency direction: a suite reads `fixtures.mjs` and `helpers.mjs`. `fixtures.mjs` reads `pi.mjs` from `../session-readers/`, and `helpers.mjs` imports only Node built-ins.

---

## 3. DIRECTORY TREE

```text
tests/
+-- README.md
+-- cli-entry.test.mjs          # real-path and symlink entry checks
+-- readme-code-blocks.test.mjs # paired code fences in the hook READMEs
+-- runtime-payloads.test.cjs   # recorded payloads against the registered guards
+-- fixtures/runtime-payloads/  # one recorded call per tool, for Claude and Codex
`-- session-readers/            # reader suites, store fixtures and helpers
    +-- fixtures/               # recorded Vibe journals
    +-- fixtures.mjs            # one store builder per fixture-backed runtime
    +-- helpers.mjs             # temporary roots, writers, file-open tracking
    +-- claude.test.mjs
    +-- codex.test.mjs
    +-- declarations.test.mjs
    +-- identity.test.mjs
    +-- injected-text.test.mjs
    +-- matrix.test.mjs
    +-- opencode.test.mjs
    +-- pi.test.mjs
    +-- project.test.mjs
    +-- side-effects.test.mjs
    `-- vibe-reader.test.mjs
```

---

## 4. KEY FILES

| File | Responsibility |
|---|---|
| `cli-entry.test.mjs` | Checks `isCliEntry()` from the shared CLI entry helper. A script run by its real path is the entry and so is one run through a symlinked folder, while a module that is only imported is not. |
| `readme-code-blocks.test.mjs` | Walks the hooks tree and names each README and line where a code block is left open or doubled. |
| `runtime-payloads.test.cjs` | Picks each guard binding whose matcher fires for a recorded tool name, runs its registered command and expects a deny. It also fails when a registered guard has no recorded payload. |
| `fixtures/runtime-payloads/` | The recorded payloads, with ids and paths replaced. Record a file again when its runtime changes the payload. |
| `session-readers/` | The reader suites, the store builders in `fixtures.mjs` and the filesystem helpers in `helpers.mjs`. |

`fixtures.mjs` builds stores for Claude, Codex, Pi and OpenCode, then returns the options their readers need. `presentStores()` builds all of them and lists the store paths the side-effect proof snapshots. `helpers.mjs` creates a temporary root and writes JSON or JSONL into it. `trackFileOpens()` patches the built-in file exports and re-syncs them, so a reader that imported a named function at load time still reports every path it opens.

The per-runtime suites cover Claude, Codex, OpenCode, Pi and Vibe. `identity.test.mjs` covers traversal, a symlink escape, an id mismatch and a missing file. `injected-text.test.mjs` covers injected context that a reader may drop. `project.test.mjs` checks the projection against the published history entry schema. `matrix.test.mjs` covers Claude, Codex, Pi and OpenCode in the present, absent, mismatched and unreadable states. `side-effects.test.mjs` compares store hashes, sizes, modification times and the folder listing before and after a read. `declarations.test.mjs` rebuilds each reader declaration and compares it with the committed copy.

---

## 5. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Imports | A suite imports a reader from `../session-readers/`. No suite reads a live runtime store. |
| Fixtures | A store builder writes only under the root its suite makes with `withTemp()` or `withTempAsync()`. |
| Ownership | The session reader, runtime payload, README code block and CLI entry suites live here. |
| Cleanup | The helper removes its temporary root when the suite body returns. `cleanup()` removes a directory that `tempDir()` made. |

A projected read:

```text
╭──────────────────────────────────────────╮
│ readSession()                            │
╰──────────────────────────────────────────╯
                  │
                  ▼
┌──────────────────────────────────────────┐
│ runtime reader selected by runtime name  │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ store read, then neutral records         │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ projectEntries()                         │
└──────────────────────────────────────────┘
                  │
                  ▼
╭──────────────────────────────────────────╮
│ items, or a failure code                 │
╰──────────────────────────────────────────╯
```

`loadSession()` returns the same records without the projection.

---

## 6. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `session-readers/fixtures.mjs` | Module | Builds one runtime store and returns the options its reader needs. |
| `session-readers/helpers.mjs` | Module | Creates temporary roots, writes JSON or JSONL and tracks every file a reader opens. |
| `node --test` | CLI | Runs one suite file or every reader suite in the folder. |

---

## 7. VALIDATION

Run from the repository root.

```bash
node --test .skilled/hooks/shared/tests/cli-entry.test.mjs
```

Expected result: every test passes, `fail 0`, exit 0.

```bash
node --test .skilled/hooks/shared/tests/readme-code-blocks.test.mjs
```

Expected result: every test passes, `fail 0`, exit 0.

```bash
node --test .skilled/hooks/shared/tests/runtime-payloads.test.cjs
```

Expected output: the summary reports `fail 0`.

```bash
node --test .skilled/hooks/shared/tests/session-readers/*.test.mjs
```

Expected output: the summary reports `fail 0`. The declaration check is skipped when the TypeScript compiler is not installed.

```bash
python3 .skilled/skills/sk-doc/sk-create-readme/scripts/check_readme_references.py .skilled/hooks/shared/tests/README.md
```

Expected output: `PASS` for this file with no broken reference.

---

## 8. RELATED

- [the shared hooks README](../README.md) covers the helpers this folder tests.
- [the CLI entry helper](../cli-entry.mjs) holds `isCliEntry()`.
- [the session reader dispatcher](../session-readers/index.mjs) holds `readSession()` and `loadSession()`.
- [the declaration builder](../session-reader-declarations.mjs) rebuilds the committed reader declarations.
