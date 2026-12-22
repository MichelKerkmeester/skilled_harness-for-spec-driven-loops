---
title: "Skill Advisor Data: Static Runtime Inputs"
description: "Data folder for tracked advisor JSON inputs."
trigger_phrases:
  - "advisor data"
---

# Skill Advisor Data: Static Runtime Inputs

---

## 1. OVERVIEW

`runtime/data/` stores tracked JSON inputs copied into advisor dist during build.

Current state:

- Tracks `prompt-policy.default.json` as the default prompt policy input.
- Copies tracked `*.json` files into `dist/runtime/data` during `npm run build`.

---

## 2. DIRECTORY TREE

```text
data/
+-- prompt-policy.default.json  # Tracked prompt policy input copied into dist
`-- README.md
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `prompt-policy.default.json` | Default prompt policy input copied into build output. |

---

## 4. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Imports | JSON data files are read by advisor runtime code, not imported as modules. |
| Exports | This folder exports no runtime code. |
| Ownership | Track static JSON inputs here. Put runtime logs here only as ignored local state; the repository root `.gitignore` ignores `*.log` files. |

Main flow:

```text
build or runtime path
  -> read tracked JSON input
  -> copy to dist/runtime/data during build
```

---

## 5. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `prompt-policy.default.json` | Data file | Default prompt policy input. |

---

## 6. VALIDATION

Run from the repository root.

```bash
python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-skilled-advisor/runtime/data/README.md
```

Expected result: exit code `0`.

---

## 7. RELATED

- [`../README.md`](../README.md)
