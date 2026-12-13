---
title: "Prompt pack"
description: "Renders prompt-pack templates with checked placeholder variables."
trigger_phrases:
  - "prompt pack"
  - "prompt-pack.ts"
  - "render prompt"
  - "template token extraction"
  - "prompt placeholder variables"
version: 1.4.1.0
---

# Prompt pack

---

## 1. OVERVIEW

Renders prompt-pack templates with checked placeholder variables.

This feature belongs to the prompt rendering group and is catalogued as F004 in the `runtime/` inventory.

---

## 2. HOW IT WORKS

### Token Substitution

Template token extraction, strict variable names, missing-token failures, and render output.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Byte Budget

`renderPromptPack` takes an optional third `options` argument; when `options.budget` is a `PromptBudget`, the renderer measures the bytes between the named section heading and the next `## ` heading. At or under `maxSectionBytes`, and for every caller that passes no budget, the render is byte-identical to plain substitution.

Over the budget, `applyPromptBudget` drops whole lines from the end of one `cutOrder` variable at a time, in cut order. A line that starts with a `mustKeep` marker is never dropped, and a variable outside `cutOrder` is never touched. It stops when the section with its report line fits or nothing cuttable is left. The section then ends with one visible `[prompt budget] <section> <before> -> <after> bytes, budget <maxSectionBytes>, cut <n> lines from <variables>` line, which adds `, over whole-prompt budget <maxPromptBytes>` when the whole prompt is still over.

### Exported Surface

`renderPromptPack`, the pure `applyPromptBudget(template, variables, budget)`, the `PromptPackVariables`, `PromptBudget` and `PromptPackRenderOptions` types, `PromptPackError`, and `validatePromptPackTemplate` for present, missing and extra variables.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/prompt-pack.ts` | Runtime | Template token extraction, strict variable names, missing-token failures, render output, and the optional section byte budget. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/prompt-pack.vitest.ts` | Automated test | Primary regression coverage for Prompt pack, including the byte-budget cut, must-keep and report-line cases. |

---

## 4. SOURCE METADATA

- Group: Prompt rendering
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `prompt-rendering/prompt-pack.md`
- Primary sources: `lib/deep-loop/prompt-pack.ts`, `tests/unit/prompt-pack.vitest.ts`
