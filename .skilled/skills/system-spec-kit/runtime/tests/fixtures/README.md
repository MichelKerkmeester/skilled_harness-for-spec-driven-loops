---
title: "Test Fixtures"
description: "Shared runtime JSON and TypeScript fixtures for the runtime package tests."
trigger_phrases:
  - "test fixtures"
  - "runtime fixtures"
---

# Test Fixtures

## 1. PURPOSE

`tests/fixtures/` holds reusable, deterministic test data for the runtime package and its regression suites. Fixtures should describe test scenarios, not production architecture.

---

## 2. TREE AND KEY FILES

```text
fixtures/
+-- golden-queries.json       # Labelled queries with their expected top five
+-- skill-graph-db.ts         # Writes graph-metadata.json files for a scratch skill tree
`-- trigger-goldens.json      # Synthetic trigger vectors and thresholds
```

- `skill-graph-db.ts` - builds a scratch skill tree instead of storing one.

---

## 3. BOUNDARIES

- Keep fixture data small, explicit, and stable across machines.
- Do not store generated databases, temporary files, or CI outputs here.
- Prefer suite-local setup when data is only useful to one test file.

---

## 4. VALIDATION

Run the suite that consumes the changed fixture from `runtime/`, or run the full test set when the fixture has broad use:

```bash
npx vitest run tests/<suite>.vitest.ts
npx vitest run
```

---

## 5. RELATED

- `../README.md`
