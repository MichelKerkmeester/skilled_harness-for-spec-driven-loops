---
title: "Handlers"
description: "Spec-document discovery for the layers that walk spec folders."
trigger_phrases:
  - "spec document discovery"
  - "findSpecDocuments"
---

# Handlers

---

## 1. OVERVIEW

`handlers/` holds one filesystem-facing module that other layers depend on but that does not belong inside `lib/`.

Current state:

- `spec-doc-discovery.ts` walks a workspace to find canonical spec documents, detect a folder's level, and locate `graph-metadata.json` files.
- `api/graph-refresh.ts` and `lib/` code reach it through the `lib/discovery/spec-document-finder.ts` seam rather than importing this folder.
- Discovery stays local rather than shared on purpose: it only walks the filesystem, and importing a shared formatter would make it depend on a much wider layer.

---

## 2. ARCHITECTURE

```text
╭──────────────────────────────────────────────────────────────────╮
│                            HANDLERS                              │
╰──────────────────────────────────────────────────────────────────╯

┌────────────────┐      ┌──────────────────────────┐      ┌───────────────┐
│ api/           │ ───▶ │ spec-doc-discovery.ts    │ ───▶ │ filesystem    │
│ graph-refresh  │      │ document + level walk    │      │ spec folders  │
└────────────────┘      └────────────┬─────────────┘      └───────────────┘
                                     ▲
                        ┌────────────┴─────────────┐
                        │ lib/discovery/           │
                        │ spec-document-finder.ts  │
                        └──────────────────────────┘

Dependency direction: api and the lib seam ───▶ handlers ───▶ filesystem.
Handlers import lib support modules; lib never imports handlers except through the seam.
```

---

## 3. DIRECTORY TREE

```text
runtime/handlers/
├── spec-doc-discovery.ts       # Spec document discovery and spec-level detection
└── README.md
```

---

## 4. KEY FILES

| File or directory | Responsibility |
|---|---|
| `spec-doc-discovery.ts` | Exports `findSpecDocuments()`, `detectSpecLevel()` and `findGraphMetadataFiles()`, plus the `SpecDiscoveryOptions`, `DiscoveryFileList` and `DiscoveryCapExceeded` types. The returned list carries a cap-exceeded marker so a caller can tell a truncated walk from a complete one. |

Canonical spec-document discovery covers the filenames named in `../lib/config/spec-doc-paths.ts`. `graph-metadata.json` is located through the graph-metadata path gate rather than the document filename set.

---

## 5. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Public surface | External callers reach this module through `api/index.ts` and `api/graph-refresh.ts`, never by importing `handlers/` directly. |
| Lib callers | `lib/` code imports `lib/discovery/spec-document-finder.ts`, which re-exports the discovery function unchanged. |
| Dependencies | Handlers may import `lib/` support modules such as `lib/utils/index-scope.ts` and `lib/config/spec-doc-paths.ts`. |
| Locking | This folder holds no lock. A save takes `acquireCanonicalSaveLock()` in `../cli/continuity/generate-context.ts`, and so does any writer that must not race one. |

Main flow:

```text
╭──────────────────────────────────────────╮
│ api/graph-refresh resolves a spec folder │
╰──────────────────────────────────────────╯
                  │
                  ▼
┌──────────────────────────────────────────┐
│ findSpecDocuments walks the workspace    │
└──────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────┐
│ index-scope invariants filter the walk   │
└──────────────────────────────────────────┘
                  │
                  ▼
╭──────────────────────────────────────────╮
│ document list, level, or metadata paths  │
╰──────────────────────────────────────────╯
```

---

## 6. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `findSpecDocuments()` | Function | Lists canonical spec documents under a workspace, honoring the discovery cap. |
| `detectSpecLevel()` | Function | Derives a folder's level from its documents. |
| `findGraphMetadataFiles()` | Function | Lists `graph-metadata.json` paths under a workspace. |

---

## 7. VALIDATION

Run from `.skilled/skills/system-spec-kit/runtime` unless noted.

```bash
npx vitest run tests/architecture-seam.vitest.ts tests/index-scope.vitest.ts
```

Expected result: the seam and index-scope suites exit with Vitest success.

---

## 8. RELATED

- [`../api/README.md`](../api/README.md)
- [`../lib/README.md`](../lib/README.md)
- [`../core/README.md`](../core/README.md)
