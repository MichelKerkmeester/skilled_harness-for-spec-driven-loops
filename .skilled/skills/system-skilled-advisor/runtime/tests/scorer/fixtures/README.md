---
title: "Scorer Fixtures: Harder Intent Prompt Corpus"
description: "Test fixture for the advisor scorer: the harder intent prompt corpus that routing accuracy scripts and parity tests score."
trigger_phrases:
  - "harder intent prompt corpus"
  - "scorer corpus fixtures"
---

# Scorer Fixtures: Harder Intent Prompt Corpus

> Test fixture folder providing the harder intent prompt corpus that advisor parity tests and routing scripts score.

---

## 1. OVERVIEW

`tests/scorer/fixtures/` provides test data for the advisor scorer system. It contains one intent prompt corpus for measuring routing accuracy.

Current state:

- One TypeScript file provides the full fixture surface. No subdirectories exist.
- `harder-intent-prompt-corpus.ts` exports `HARDER_INTENT_PROMPT_CORPUS`, a readonly array of prompts designed to test lexical mis-routing edge cases. Each entry uses the `lexical-mis-route` category and includes a `reason` field documenting the mis-route hypothesis.
- The supporting type is `HarderIntentEntry`, the interface for harder prompt entries.
- The harder corpus is read by `scripts/routing-accuracy/capture-local-native-divergence-ledger.mjs`, which captures the local-native divergence ledger, by `tests/parity/local-native-divergence-ratchet.vitest.ts`, which holds that ledger, and by `scripts/routing-accuracy/build-holdout.mjs`, which builds the holdout prompts.

---

## 2. KEY FILES

| File | Responsibility |
|---|---|
| `harder-intent-prompt-corpus.ts` | Exports `HARDER_INTENT_PROMPT_CORPUS` for lexical mis-route testing and the `HarderIntentEntry` interface. |

---

## 3. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `HARDER_INTENT_PROMPT_CORPUS` | const | Readonly array of harder intent prompts for lexical mis-routing edge case coverage. |
| `HarderIntentEntry` | interface | Interface for harder intent prompt entries with lexical mis-route categorization. |

---

## 4. VALIDATION

Run from the repository root.

```bash
cd .skilled/skills/system-skilled-advisor/runtime && npm test -- tests/parity/local-native-divergence-ratchet.vitest.ts
```

Expected result: exit code 0.

---

## 5. RELATED

- [Parent: Scorer](../README.md)
- [Tests: tests/](../../README.md)
- [Lifecycle Fixtures](../../fixtures/lifecycle/README.md)
