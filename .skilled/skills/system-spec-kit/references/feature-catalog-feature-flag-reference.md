---
title: "Spec Kit: CONFIGURATION CONTRACTS"
description: "Feature catalog for the CONFIGURATION CONTRACTS category of the system-spec-kit skill."
version: 1.6.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "runtime config contract"
  - "config.jsonc"
  - "workflow config loader"
  - "script runtime configuration"
  - "filter config contract"
  - "filters.jsonc"
  - "content-filter pipeline"
  - "noise dedupe quality thresholds"
---

# Spec Kit: CONFIGURATION CONTRACTS

## Runtime config contract

`config/config.jsonc` is the editable JSONC surface for the script-side runtime configuration loader.

This document captures the implemented behavior, source references, and remediation metadata for the runtime configuration contract centered on `config/config.jsonc`.

`config/config.jsonc` is the editable JSONC surface for the script-side runtime configuration loader in `runtime/cli/core/config.ts`. The file documents a much broader system shape than the current loader actually consumes, so the live contract is split into two layers: active top-level workflow keys that are merged into `WorkflowConfig`, and documentation-only sections that remain in the file as reference material for hardcoded MCP/runtime behavior elsewhere.

In practice, this means `config.jsonc` is authoritative for a small legacy subset of script settings, while the rest of the file is descriptive rather than binding.

### How It Works

The shipped runtime contract is:

| Contract Area | Current Reality |
|---|---|
| Loader path | `runtime/cli/core/config.ts` reads `config/config.jsonc`, strips JSONC comments with `stripJsoncComments()`, parses the file, shallow-merges user values onto defaults, then validates the resulting `WorkflowConfig`. |
| Active file-backed keys | The keys currently present in Section 1 and consumed directly from `config.jsonc` are `maxResultPreview`, `maxConversationMessages`, `maxToolOutputLines`, `messageTimeWindow`, `contextPreviewHeadLines`, `contextPreviewTailLines`, and `timezoneOffsetHours`. |
| Runtime-only defaults | Additional `WorkflowConfig` fields are live in the loader but are not currently declared in `config.jsonc`: `maxFilesInMemory`, `maxObservations`, `minPromptLength`, `maxContentPreview`, `toolPreviewLines`, `toolOutputMaxLength`, `timestampMatchToleranceMs`, `qualityAbortThreshold`, and `learningWeights`. These come from hardcoded defaults unless a matching top-level key is added to the file. |
| Validation behavior | Positive-number fields are range-checked, `timezoneOffsetHours` must stay within `-12` to `14`, `learningWeights.*` must stay within `0..1`, and legacy `qualityAbortThreshold` values above `1` are auto-normalized from a `1..100` scale to `0.0..1.0`. Invalid values log warnings and fall back to defaults instead of throwing. |
| Exported runtime surface | After loading, the module freezes `STATIC_CONFIG` and exposes a mixed static/mutable `CONFIG` object where the file-backed values become uppercase runtime constants such as `MAX_RESULT_PREVIEW`, `MESSAGE_TIME_WINDOW`, and `TIMEZONE_OFFSET_HOURS`. |
| Documentation-only sections | The `triggerSurfacing`, `importanceTiers`, `contextTypeDetection`, `accessTracking`, `constitutionalTier`, `confidenceTracking`, and `templates` sections remain in `config.jsonc`; the retired `semanticSearch`, `memoryIndex`, `memoryDecay`, `hybridSearch` and `checkpoints` sections were removed with the memory database, but the file itself says only Section 1 is active. These sections are currently explanatory metadata for hardcoded runtime behavior in other modules, not values bound by `runtime/cli/core/config.ts`. |
| Failure mode | Empty, missing, or invalid JSONC falls back to the loader defaults with warning logs. The loader never throws on config parse or validation failures. |

This makes the present-day contract intentionally conservative: top-level workflow knobs are safe to override through `config.jsonc`, while deeper subsystem sections are reference documentation rather than a guaranteed control plane.

#### Boolean toggle surfaces

Outside Section 1, `config/config.jsonc` currently declares the following boolean-valued toggle surfaces. These booleans are present in the editable JSONC file, but under the current loader contract they remain documentation-only reference metadata unless a consuming module reads them directly.

| JSON path | Default | Current role |
|---|---|---|
| `triggerSurfacing.enabled` | `true` | Documents trigger-based memory surfacing as enabled. |
| `importanceTiers.constitutional.decay` | `false` | Documents that constitutional memories should not decay. |
| `importanceTiers.constitutional.alwaysSurface` | `true` | Documents unconditional surfacing intent for constitutional memories. |
| `importanceTiers.critical.decay` | `false` | Documents that critical memories should not decay. |
| `importanceTiers.important.decay` | `false` | Documents that important memories should not decay. |
| `importanceTiers.normal.decay` | `true` | Documents that normal memories are decay-eligible. |
| `importanceTiers.temporary.decay` | `true` | Documents that temporary memories are decay-eligible. |
| `importanceTiers.deprecated.decay` | `false` | Documents that deprecated spec-doc records should not decay further. |
| `importanceTiers.deprecated.excludeFromSearch` | `true` | Documents search exclusion for deprecated spec-doc records. |
| `contextTypeDetection.enabled` | `true` | Documents automatic context-type detection as enabled. |
| `contextTypeDetection.rules.decision.requiresAskUser` | `true` | Documents that decision contexts are expected to require user confirmation. |
| `accessTracking.enabled` | `true` | Documents access-based score boosting as enabled. |
| `constitutionalTier.enabled` | `true` | Documents constitutional-tier injection as enabled. |
| `constitutionalTier.alwaysSurface` | `true` | Documents always-surface behavior for the constitutional tier. |
| `confidenceTracking.enabled` | `true` | Documents confidence tracking and promotion logic as enabled. |

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/config/config.jsonc` | Config Contract | Editable JSONC source containing the active legacy keys plus documentation-only sections 2-11 |
| `.skilled/skills/system-spec-kit/runtime/cli/core/config.ts` | Loader | Parses JSONC, merges defaults, validates `WorkflowConfig`, and exports frozen runtime constants |
| `.skilled/skills/system-spec-kit/config/README.md` | Documentation | States that only Section 1 keys are used at runtime and distinguishes `filters.jsonc` from the core config loader |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/runtime-memory-inputs.vitest.ts` | Automated test | Legacy `qualityAbortThreshold` normalization and explicit config-input failure handling in the script runtime |
| `manual-testing-playbook/feature-flag-reference/runtime-config-contract.md` | Manual playbook | End-to-end sandbox verification of Section 1 overrides, invalid values, and documentation-only sections |

### Related

- [Filter config contract](#filter-config-contract)

## Filter config contract

`config/filters.jsonc` is the file-backed contract for the content-filter pipeline used by `runtime/cli/lib/content-filter.ts`.

This document captures the implemented behavior, source references, and remediation metadata for the content-filter configuration contract centered on `config/filters.jsonc`.

`config/filters.jsonc` is the file-backed contract for the content-filter pipeline used by `runtime/cli/lib/content-filter.ts`. It controls whether the pipeline runs, the ordered stage list, and the threshold values for noise rejection, deduplication, and quality scoring.

Unlike `config.jsonc`, this file is loaded directly by the filter implementation rather than the core runtime loader, and its values are actively consumed at runtime.

### How It Works

The shipped filter contract is:

| Contract Area | Current Reality |
|---|---|
| Loader path | `runtime/cli/lib/content-filter.ts` reads `config/filters.jsonc`, strips JSONC comments, parses the file, and deep-merges user values onto a built-in `FilterConfig` default object. |
| Pipeline gate | `pipeline.enabled: true` keeps the filter active by default. If this flag is turned off, `filter()` returns the original prompt list without applying noise, dedupe, or quality stages. |
| Stage order | `pipeline.stages` is consumed in declared order and currently ships as `["noise", "dedupe", "quality"]`. The pipeline checks `includes(...)` for each named stage, so the array controls both which stages run and the intended sequencing. |
| Noise contract | `noise.enabled: true`, `minContentLength: 15`, and `minUniqueWords: 3` tighten the quality floor beyond code defaults (`5` and `2`). The config supports optional custom regex `patterns`, but the current file does not define any, so runtime filtering relies on the built-in `NOISE_PATTERNS` set plus wrapper stripping via `STRIP_PATTERNS`. |
| Deduplication contract | `dedupe.enabled: true`, `hashLength: 300`, and `similarityThreshold: 0.70` override the loader defaults (`200` and `0.85`). Exact duplicates are removed through hash-plus-normalized-content checks; near-duplicates are removed when `calculateSimilarity()` meets or exceeds the configured threshold. |
| Quality contract | `quality.enabled: true` and `warnThreshold: 20` keep the scorer active. Weighted factors remain `uniqueness: 0.30`, `density: 0.30`, `fileRefs: 0.20`, and `decisions: 0.20`, which together produce the score used by `isLowQuality()`. |
| Merge behavior | The loader preserves omitted nested defaults. `createFilterPipeline()` performs another deep merge for any caller-supplied overrides, so ad hoc runtime options can override file-backed values without losing unspecified nested fields like `pipeline.stages` or `quality.factors`. |
| Failure mode | Invalid or unreadable JSONC logs a warning and falls back to the built-in defaults. The filter pipeline remains available even when the file cannot be parsed. |

The live contract is therefore both file-driven and code-guarded: `filters.jsonc` sets the thresholds operators are expected to tune, while hardcoded patterns and defaults keep the filter operational if the file is absent or malformed.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/config/filters.jsonc` | Config Contract | Editable JSONC source for pipeline ordering, stage enablement, and threshold values |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/content-filter.ts` | Runtime | Loads and merges filter config, applies noise filtering, deduplication, quality scoring, and fallback defaults |
| `.skilled/skills/system-spec-kit/config/README.md` | Documentation | Describes the three-stage filter pipeline and notes that `filters.jsonc` is loaded directly by the content-filter module |

### Related

<!-- Wave 2 verification note: this file already documents every boolean toggle exposed in config/filters.jsonc: pipeline.enabled, noise.enabled, dedupe.enabled, and quality.enabled. No extra toggle matrix was needed. -->
- [Runtime config contract](#runtime-config-contract)
