---
title: "Advisor Utilities: JSON, Markdown And Path Helpers"
description: "Small utility modules for error formatting, JSON guards, skill markdown and workspace root resolution."
trigger_phrases:
  - "advisor utilities"
  - "advisor json guard"
  - "workspace root helper"
---

# Advisor Utilities: JSON, Markdown And Path Helpers

---

## 1. OVERVIEW

`lib/utils/` contains small advisor utility modules. These helpers support error formatting, JSON validation, skill markdown handling and workspace root resolution without becoming a second runtime layer.

Current state:

- Provides focused helpers used by the advisor library.
- Keeps path and markdown utilities separate from scorer modules.
- Centralizes JSON and error handling helpers for reuse.

---

## 2. DIRECTORY TREE

```text
utils/
+-- error-format.ts     # Error formatting helper
+-- json-guard.ts       # JSON shape guard helper
+-- skill-markdown.ts   # Skill markdown helper
+-- workspace-root.ts   # Workspace root resolver
`-- README.md
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `error-format.ts` | Formats errors for advisor diagnostics. |
| `json-guard.ts` | Guards parsed JSON values before use. |
| `skill-markdown.ts` | Handles skill markdown text helpers. |
| `workspace-root.ts` | Resolves the workspace root used by advisor paths. |

---

## 4. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Imports | Keep utilities dependency-light and reusable by sibling library modules. |
| Exports | Export small helpers only. |
| Ownership | Put general advisor utilities here. Put domain scoring, lifecycle and daemon behavior in their own folders. |

Main flow:

```text
advisor library caller
  -> utility helper
  -> normalized path, guarded value or formatted error
  -> caller continues domain logic
```

---

## 5. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `error-format.ts` | TypeScript module | Error formatting helper. |
| `json-guard.ts` | TypeScript module | JSON guard helper. |
| `skill-markdown.ts` | TypeScript module | Skill markdown helper. |
| `workspace-root.ts` | TypeScript module | Workspace root resolver. |

---

## 6. VALIDATION

Run from the repository root.

```bash
python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-skilled-advisor/runtime/lib/utils/README.md
```

Expected result: exit code `0`.

---

## 7. RELATED

- [`../README.md`](../README.md)
- [`../scorer/README.md`](../scorer/README.md)
