---
title: "Derived Library: Trust Lanes And Path Containment"
description: "Trust-lane names and workspace path containment for derived skill-advisor metadata."
trigger_phrases:
  - "derived skill metadata"
  - "key file path containment"
  - "trust lanes"
---

# Derived Library: Trust Lanes And Path Containment

---

## 1. OVERVIEW

`lib/derived/` holds two small helpers for the `derived` block of a skill's `graph-metadata.json`. One names the trust lanes and says which belong to the author. The other keeps a declared key file inside the workspace.

The block itself is authored. Metadata is sanitized in `../skill-graph/metadata-sanitizer.ts`.

---

## 2. DIRECTORY TREE

```text
derived/
+-- provenance.ts      # Workspace path containment
+-- trust-lanes.ts     # Trust-lane names and the author-lane test
`-- README.md
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `provenance.ts` | `workspaceRelativeFilePath()` returns a path relative to the workspace, or `null` for an absolute path, one that escapes the workspace or a link that leads out of it. |
| `trust-lanes.ts` | Defines `DerivedTrustLane` and `isAuthorLane()`. |

---

## 4. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Imports | Node built-ins only. |
| Exports | Export path and trust-lane helpers, not scorer ranking decisions. |
| Ownership | Put final scoring in `../scorer/` and metadata sanitizing in `../skill-graph/`. |

Main flow:

```text
derived.key_files entry
  -> workspaceRelativeFilePath
  -> ../daemon/watcher.ts watches the file, or ignores a null path

lane score
  -> isAuthorLane
  -> ../lifecycle/age-haircut.ts keeps an author score and ages the rest
```

---

## 5. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `provenance.ts` | TypeScript module | Path containment for watched key files. |
| `trust-lanes.ts` | TypeScript module | Author-lane test for the age haircut. |

---

## 6. VALIDATION

Run from the repository root.

```bash
python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-skilled-advisor/runtime/lib/derived/README.md
```

Expected result: exit code `0`.

---

## 7. RELATED

- [`../README.md`](../README.md)
- [`../daemon/README.md`](../daemon/README.md)
- [`../lifecycle/README.md`](../lifecycle/README.md)
