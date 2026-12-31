---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 1.6.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "session capturing pipeline quality"
  - "generate-context.js quality"
  - "memory save quality gate"
  - "sufficiency enforcement"
  - "template contract validation"
  - "session extraction and enrichment"
  - "file-extractor"
  - "extract session data"
  - "diagram extractor"
  - "session activity signal"
---

# Spec Kit: TOOLING AND SCRIPTS

## Session capturing pipeline quality

The shipped JSON-primary save path for `generate-context`, its quality gates, sufficiency enforcement and template-contract validation.

Session capturing pipeline quality is the current reality-alignment feature for the session-capturing workstream. It covers the full shipped session-capture path for `generate-context.js`:

1. Part I hardening across session extraction, file writing, contamination filtering, alignment blocking, and config-driven limits.
2. Spec-folder and git context enrichment for `capture` saves.
3. Numeric quality-score calibration so thin saves score lower than rich ones.
4. One shared semantic sufficiency gate so aligned but under-evidenced memories fail explicitly instead of indexing.
5. Runtime-contract hardening and reality-alignment follow-through, including a rule metadata registry, `--stdin` / `--json` structured input, and typed source profiles for contamination policy.
6. Output-quality hardening, including decision-field deduplication, completion-status recovery, blocker tightening, trigger cleanup, separator parsing, tree-thinning safeguards, and structured-data conversation synthesis.
7. A rendered-memory template contract for ANCHOR and frontmatter structure. Only its own test uses it now, because the save no longer renders a memory file.
8. A refreshed canonical verification, remediation, and manual-testing record that separates automated parity from retained live CLI proof.

### How It Works

The shipped session-capture pipeline enforces the following behavior:

1. `session-extractor.ts` uses crypto-backed session IDs and prefers live observations over synthetic enrichment when deriving project-state snapshots.
2. `file-writer.ts` (removed with the memory server) used random temp-file suffixes and rolled back partial batch writes.
3. `workflow.ts` stops every save that carries too little evidence or scores below the 0.15 quality limit. The captured-session alignment check and the enrichment step run only when the save resolves to `capture` mode. An explicit `saveMode` or `save_mode` decides first. Without one, `inputMode: captured` selects that mode. A `_source` other than `file`, `manual-file` or `simulation` selects it too, unless `inputMode` is `structured` or `file`, but only in a JSON file passed by path. `--stdin` and `--json` replace `_source` with `file` before the save mode is resolved. A payload with none of these fields is a `json` save.
4. `spec-folder-extractor.ts` and `git-context-extractor.ts` provide relevance-aware spec-folder and git context enrichment.
5. `quality-scorer.ts` starts at 1.0 and applies only penalties and caps: a cost for each failed validation rule, a cap for medium or high contamination, the semantic sufficiency score as a cap and 0.15 off when a session has very few messages for its tool calls. It does not read file descriptions or observation titles. Placeholder file descriptions and a generic title lower the sufficiency score, and through that cap the quality score.
6. `data-loader.ts` routes all saves through the structured JSON path; native transcript capture is not invoked.
7. The active workspace identity is the nearest repo-local `.opencode` directory.
8. Workspace-scoped file hints are normalized during enrichment into downstream `FILES` and observation content.
9. JSON saves that stay aligned but preserve too little durable evidence now fail with `INSUFFICIENT_CONTEXT_ABORT`.
17. The sufficiency contract requires:
   - a specific title
   - at least one primary evidence item
   - at least two total evidence items
   - enough semantic substance to stand alone later
18. `generate-context.js` diagnostic scores now reflect insufficiency explicitly instead of letting thin memories look healthy.
19. `stripWorkflowHtmlOutsideCodeFences` removes workflow comments from rendered text and keeps the anchor comments. Only tests call it, because the save renders no spec-doc record file.
20. The save renders no frontmatter `trigger_phrases`. The caller's trigger phrases count as evidence in the sufficiency check.
21. Explicit JSON mode accepts the documented snake_case save contract as well as the existing camelCase fields.
22. Structured JSON mode accepts both `generate-context.js --stdin` and `generate-context.js --json <string>` as the preferred AI-composed save paths.
22a. Positional JSON file input remains supported and routes through the same structured loader path.
24. The structured JSON contract explicitly preserves summary fields such as `toolCalls` and `exchanges`, while older payloads that omit them remain backward compatible.
25. File-backed JSON remains on the authoritative structured path and does not reopen the abandoned runtime-derived enrichment branch.
25a. Decision confidence and truncated outcome handling respect explicit input values; template assembly preserves explicit session-level message and tool counts when conversation arrays are sparse.
25b. `git_changed_file_count` follows a stable 3-tier priority chain: explicit count > enrichment-derived count > provenance-based count.
26. In structured-input modes, an explicit CLI target still outranks payload `specFolder`, and the payload target is used only when no explicit override is present.
27. `validate-memory-quality.ts` owns a first-class rule metadata registry with per-rule severity, write blocking, index blocking, source applicability, and rationale. The save uses only the severity, which sets how much a failed rule lowers the quality score.
28. The validator exports `determineValidationDisposition`, which maps the failed rules to one of three dispositions. The save does not call it, so these outcomes exist only for its tests:
   - `abort_write`
   - `write_skip_index`
   - `write_and_index`
29. In that registry V1, V3, V8, V9, V11 and V13 are marked as write blockers, and V4, V5, V6, V7, V10 and V14 as soft diagnostics. In a save each of them only lowers the quality score: by 0.10 at high severity, 0.03 at medium and 0.01 at low.
30. V2 and V12 are marked as index blockers there. The save has no index step, so they only lower the score as well.
31. Contamination severity policy uses typed source profiles instead of a raw source-name exception. The profiles that expect transcript-style tool titles get the `tool title with path` downgrade. The save command always uses the `file` profile, which does not get it. For a JSON file the loader sets that profile after the save mode is resolved, so a capture `_source` in the file still selects `capture` mode. With `--stdin` and `--json` the profile is set first, so `_source` selects nothing.
32. Output-quality fixes now keep rendered decisions non-duplicative, recover completed status from normalized `Next Steps` observations, avoid blocker false positives from generic words, suppress generic trigger/code-pattern filler, parse `key_files` separators beyond plain hyphens, keep tree thinning from over-merging, and synthesize richer conversations from structured JSON when prompts are sparse.
33. Literal Mustache tokens and literal anchor examples from captured operator text are treated as content, not structural leakage.
34. `memory-template-contract.ts` describes the structure of a rendered memory file. No save calls it, because the save writes no such file:
   - required frontmatter keys must exist
   - mandatory section anchors and HTML ids must exist
   - raw Mustache leakage is rejected
   - duplicate top-of-body separators are rejected
35. Historical active-memory remediation used that same template contract and moved non-repairable files out of active `memory/` use.
36. A save title is the explicit title of the payload or, without one, comes from the content slug via `slugToTitle(contentSlug)`. The save writes no H1 heading, because it writes no memory file. The `missing_blank_line_after_frontmatter` rule belongs to the template contract of item 34.
37. API error content is handled at 4 pipeline layers:
   - `input-normalizer.ts` treats API error strings as placeholder responses
   - `contamination-filter.ts` detects error prefixes, JSON error payloads, and request ID leaks (high severity)
   - `collect-session-data.ts` guards SUMMARY derivation against error text in the `learning` field
   - `validate-memory-quality.ts` V11 rule fails on error-dominated descriptions, titles, or trigger phrases, which lowers the quality score by 0.10

Status: Implemented and strongly verified for the shared runtime contract. The automated scripts lane covers rule metadata, profile-driven contamination handling, structured-input parity, the exported disposition function, same-minute filename stability, renderer-noise suppression, and the currently supported legacy JS compatibility suites.

### Implementation

| File | Role |
|------|------|
| `runtime/cli/loaders/data-loader.ts` | Structured-input routing enforcement |
| `runtime/cli/continuity/generate-context.ts` | CLI entrypoint; `--stdin`, `--json`, and positional JSON file input all resolve through the structured-input contract |
| `runtime/cli/types/session-types.ts` | Structured JSON contract types for fields such as `toolCalls` and `exchanges` |
| `runtime/cli/utils/workspace-identity.ts` | Canonical `.opencode` workspace identity and path equivalence |
| `runtime/cli/utils/spec-affinity.ts` | Shared target-spec anchor evaluation for alignment and normalization |
| `shared/parsing/memory-sufficiency.ts` | Shared semantic sufficiency evaluator; `generate-context.js` is now its only caller |
| `shared/parsing/memory-template-contract.ts` | Shared rendered-memory structural contract validator |
| `runtime/cli/utils/input-normalizer.ts` | `DataSource` typing, snake_case JSON compatibility, and tool-evidence shaping |
| `runtime/cli/extractors/collect-session-data.ts` | Template-field assembly, completion-status recovery, and structured summary preservation |
| `runtime/cli/extractors/decision-extractor.ts` | Decision-field deduplication and string-form decision splitting |
| `runtime/cli/extractors/implementation-guide-extractor.ts` | Generic-pattern suppression for saved memory output |
| `runtime/cli/extractors/conversation-extractor.ts` | Structured-data conversation synthesis when prompt arrays are sparse |
| `runtime/cli/extractors/contamination-filter.ts` | Source-aware contamination severity, including the tool-path downgrade of two capture profiles |
| `runtime/cli/extractors/spec-folder-extractor.ts` | Spec-folder enrichment |
| `runtime/cli/extractors/git-context-extractor.ts` | Git-context enrichment |
| `runtime/cli/core/workflow.ts` | Captured-session alignment check, insufficiency blocking, contamination-source threading, enrichment insertion, quality abort, and tool-count recovery |
| `runtime/cli/core/tree-thinning.ts` | Tree-thinning safeguards used by session capturing before downstream rendering and scoring |
| `runtime/cli/continuity/validate-memory-quality.ts` | Command-line check for one file, and re-exports of the V1-V14 rules from `runtime/cli/lib/validate-memory-quality.ts`, including `HARD_BLOCK_RULES` |
| `runtime/cli/utils/slug-utils.ts` | Memory title and filename normalization after captured operator/debug text |
| `runtime/cli/extractors/quality-scorer.ts` | V2 quality-score calibration and insufficiency flags |
| `runtime/cli/extractors/session-extractor.ts` | Session identity and project-state snapshot behavior |
| `runtime/cli/core/file-writer.ts` (removed with the memory server) | Atomic writes and rollback, retired |

### FEATURE BREAKDOWN

The closure feature consists of these distinct shipped behaviors:

### 3.1 JSON-mode authority

- `--stdin` and `--json` are the preferred save paths for AI-composed input. Positional JSON file input remains supported on the same structured path.
- JSON-mode accepts the documented snake_case fields such as `user_prompts`, `recent_context`, and `trigger_phrases` in addition to the existing camelCase keys.
- Structured JSON summaries also preserve shipped fields such as `toolCalls` and `exchanges`.
- File-backed JSON remains on the structured path and does not fall back into hybrid reconstruction.

### 3.2 Canonical workspace identity

- The repo-local `.opencode` directory is the canonical workspace identity used for enrichment.
- Workspace-scoped file hints are normalized during enrichment before downstream `FILES` and observation generation.

### 3.9 Shared memory sufficiency gate

- After normalization, `generate-context.js` evaluates one shared semantic sufficiency snapshot before it writes.
- The save aborts with `INSUFFICIENT_CONTEXT_ABORT` when the content does not preserve enough durable evidence.
- The gate does not count:
  - workspace match by itself
  - generic titles
  - placeholder file descriptions
  - single anchored prompts with no other substance
  - synthetic/provenance enrichment unless it is clearly target-spec-specific
- The gate does count:
  - meaningful file roles
  - meaningful tool results
  - concrete decisions, blockers, next actions, or outcomes
  - substantive observations with non-generic titles and useful narrative

### 3.9a Quality-gate fixes

- `generate-context.js --stdin` reads structured JSON from stdin and routes it through the same workflow contract as file input.
- `generate-context.js --json <string>` does the same for inline structured JSON payloads.
- Positional JSON file input still routes through `loadCollectedData()` and preserves the same structured contract.
- Explicit CLI target authority still outranks payload `specFolder` in those structured-input modes.
- `validate-memory-quality.ts` exports the dispositions `abort_write`, `write_skip_index`, and `write_and_index`. The save does not use them. It turns the failed rules into a quality score and stops only below the 0.15 limit.
- A failed V10 lowers the quality score by 0.01 and never stops a save on its own.
- `contamination-filter.ts` uses typed source profiles for the `tool title with path` downgrade. The save command always uses the `file` profile, so the downgrade never applies to a save.

### 3.9b Output-quality hardening

- Decision rendering now keeps `CONTEXT`, `RATIONALE`, and chosen-option details distinct instead of duplicating the same rationale text.
- Completion-status inference now recovers correctly when normalized `nextSteps` content has already moved into observations.
- Blocker extraction now requires blocker-shaped phrasing rather than broad keywords like `error` or `failed`.
- Generic implementation-pattern and trigger-phrase filler is filtered more aggressively so saved output stays specific.
- `key_files` parsing now accepts em dash, en dash, and colon separators in addition to the basic hyphen form.
- Tree thinning now protects memory-save quality with a `150`-token merge threshold and a maximum of `3` children per merged parent.
- Structured JSON runs can synthesize richer assistant conversation content from `sessionSummary`, key decisions, and next steps when prompt arrays are sparse.

### 3.11 Render-quality hardening

- The cleanup of rendered text keeps the anchor comments and strips other workflow comments. Only tests call it.
- No save renders a trigger-phrase block.
- Literal template syntax or anchor examples quoted in captured session text are escaped or ignored by validation rules unless they appear as real rendered structure.
- The shared template contract for a rendered file is still in `memory-template-contract.ts`, but no save runs it.

### 3.10 Operator expectations

- `--stdin` / `--json` is the preferred save path for routine structured saves. Positional JSON file input remains supported, and there is no transcript fallback.
- Operator-facing guidance in SKILL.md and the save command documents a JSON-primary save contract rather than an exclusive JSON-only ban on positional file input.
- Every save needs semantic sufficiency and a quality score of at least 0.15.
- A `capture` save also needs files that overlap with the target packet.
- Contamination caps the quality score. It does not block a save by itself.

### 3.13 Current proof boundary

- Automated parity now proves the shared runtime contract for:
  - structured `--stdin`
  - structured `--json`
  - the exported disposition function
  - same-minute filename uniqueness
- Fresh live proof remains a separate bar from automated parity.

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/contamination-filter.vitest.ts` | Automated test | Contamination denylist severity tracking, tool-path downgrade by source profile, and API error pattern detection |
| `runtime/cli/tests/workspace-identity.vitest.ts` | Automated test | `.opencode` workspace identity equivalence and rejection |
| `runtime/cli/tests/spec-affinity.vitest.ts` | Automated test | Target-spec anchor detection |
| `runtime/cli/tests/validation-rule-metadata.vitest.ts` | Automated test | Rule metadata registry and the exported disposition function |
| `runtime/cli/tests/memory-sufficiency.vitest.ts` | Automated test | Shared insufficiency contract |
| `runtime/cli/tests/memory-template-contract.vitest.ts` | Automated test | Rendered-memory structural contract coverage |
| `runtime/cli/tests/quality-scorer-calibration.vitest.ts` | Automated test | Rich vs thin score differentiation |
| `runtime/cli/tests/task-enrichment.vitest.ts` | Automated test | Task and summary enrichment behavior |
| `runtime/cli/tests/generate-context-cli-authority.vitest.ts` | Automated test | Explicit CLI root-spec authority coverage plus `--stdin`, `--json`, and positional JSON file-input structured-path behavior |
| `runtime/cli/tests/semantic-signal-golden.vitest.ts` | Automated test | Trigger-phrase quality regression coverage for the canonical continuity output-quality fixes |
| `runtime/cli/tests/test-extractors-loaders.js` | Automated test | Dist/export regression suite for extractors and loader |
| `runtime/cli/tests/test-integration.vitest.ts` | Automated test | Script export surfaces, anchor cleanup and the compiled `generate-context.js` entrypoint; legacy `test-integration.js` test file removed |

### Related

- Manual playbook cross-reference: `M-007`
### VERIFICATION SOURCES
- `cd .skilled/skills/system-spec-kit/runtime/cli && npm run check`
- `cd .skilled/skills/system-spec-kit/runtime/cli && npm run build`
- `cd .skilled/skills/system-spec-kit/runtime/cli && npm test -- --run tests/spec-affinity.vitest.ts tests/quality-scorer-calibration.vitest.ts tests/task-enrichment.vitest.ts tests/generate-context-cli-authority.vitest.ts tests/memory-sufficiency.vitest.ts tests/memory-template-contract.vitest.ts`
- `cd .skilled/skills/system-spec-kit/runtime/cli/tests && node test-extractors-loaders.js`
- `cd .skilled/skills/system-spec-kit/runtime/cli && npx vitest run tests/test-integration.vitest.ts`
- `cd .skilled/skills/system-spec-kit/runtime/cli && npm test -- --run tests/generate-context-cli-authority.vitest.ts tests/contamination-filter.vitest.ts tests/quality-scorer-calibration.vitest.ts`
- `cd .skilled/skills/system-spec-kit/runtime && npm run lint`
- `cd .skilled/skills/system-spec-kit/runtime && npm run build`
- `cd .skilled/skills/system-spec-kit/runtime && npm run test`
- `python3 .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify_alignment_drift.py --root .skilled/skills/system-spec-kit/runtime/cli`
### Latest verification snapshot
- Treat the commands in this section as the canonical reproducible baseline and capture fresh output each time; do not reuse historical test counts as evidence.
- The current supported scripts baseline for this feature is: `npm run check`, `npm run build`, the targeted Vitest lanes above, and `npm run test:legacy` after build.
- Source/dist alignment should report zero violations for both `runtime/dist/lib` and `runtime/cli/dist`.
- Live-proof claims require fresh per-save-mode artifacts generated during the same verification run. No retained `research/` artifact is currently treated as canonical by this catalog.
---
### MANUAL COVERAGE MAP
Manual coverage lives in `M-007` and is expected to explicitly cover:
1. Rich JSON-mode continuity-write success.
2. Thin JSON insufficiency detection and lower score behavior, including the documented snake_case JSON contract plus shipped structured-summary fields such as `toolCalls` and `exchanges`.
3. Git/spec-folder enrichment output.
4. Frontmatter trigger-phrase quality.
5. A save whose only failed rule is V10 completes.
6. A failed V8 or V9 lowers the score by 0.10 each. The save aborts with `QUALITY_GATE_ABORT` only below the 0.15 limit.
9. `generate-context.js --stdin` with structured JSON, explicit CLI target precedence, and preserved `toolCalls` / `exchanges`.
10. `generate-context.js --json <string>` with payload-target fallback when no explicit CLI override exists and file-backed JSON authority preserved.
11. The `file` profile of the save command, which gives a `tool title with path` match no downgrade.
12. Output-quality hardening for decision deduplication, completion-status recovery, blocker filtering, trigger cleanup, separator parsing, tree-thinning safeguards, and structured-data conversation synthesis.
13. Positional JSON file input that remains on the structured file-backed path alongside `--stdin` and `--json`.

## Session extraction and enrichment

Extractor-layer session enrichment for files, diagrams and activity signals, plus the barrel exports that expose those helpers.

Session Extraction and Enrichment is the extractor-surface slice that turns raw session telemetry into higher-value structures the save pipeline can render and rank.

Within the audited source set, that work spans three concrete behaviors: file extraction and semantic cleanup, diagram and phase extraction from conversation content, and session-activity signaling that helps downstream spec-folder selection prefer the folder that the session is actually touching. The local extractor barrel then re-exports those surfaces so callers can consume them as a single module boundary.

### How It Works

The shipped extractor behavior in this slice currently works as follows:

1. `file-extractor.ts` collects file references from three input shapes: canonical `FILES`, legacy `filesModified`, and file references embedded in observations/facts. Paths are normalized relative to the project root, keyed by canonical relative path, and collision cases are disambiguated with suffixed map keys instead of truncating or merging unrelated files.
2. File descriptions are ranked and merged instead of blindly overwritten. Cleaner, higher-tier descriptions replace weaker ones, while existing non-generic actions are preserved. The extractor also carries forward `_provenance`, `_synthetic`, and `MODIFICATION_MAGNITUDE` metadata and enforces the configured maximum file count.
3. Semantic enrichment in `enhanceFilesWithSemanticDescriptions()` prefers exact path matches first, then falls back to unique basename matches only when the basename is unambiguous. Specific actions like `Created`, `Deleted`, `Renamed`, and `Read` are intentionally preserved rather than downgraded back to generic `Modified`.
4. Observation anchoring in `buildObservationsWithAnchors()` classifies each observation into a semantic type such as bugfix, feature, refactor, decision, research, test, documentation, performance, or discovery; generates unique anchor IDs from the spec number and section category; and marks decision observations explicitly for downstream rendering.
5. Repeated tool-call observations are compacted by `deduplicateObservations()`. Consecutive repeats with the same normalized title and file set are merged, duplicate fact strings are removed, and the surviving narrative gains a `(repeated N times)` suffix so noisy telemetry does not explode the rendered spec-doc record.
6. `diagram-extractor.ts` scans observation narratives and coerced fact text for box-drawing and arrow characters, classifies detected diagrams with the flowchart generator, and returns a bounded ASCII payload plus pattern, complexity, timestamps, and related-file metadata for each detected diagram.
7. The same module derives conversation phases from observations by extracting tool usage from facts, ignoring prose-only tool mentions, classifying the phase for each observation, and summarizing up to three representative activities per phase. Those phases feed an auto-generated conversation flowchart even when no explicit user-authored diagram exists.
8. The extractor intentionally returns an empty `AUTO_DECISION_TREES` list to avoid duplicating decision-tree content that is already rendered through the per-decision template path. Null collected data also returns an empty diagram payload rather than a simulation fallback.
9. `session-activity-signal.ts` under `runtime/cli/lib/` is the shared activity scorer. The underlying builder matches candidate spec-folder tokens against observation paths, git-changed files, and transcript mentions, then computes a capped confidence boost with stronger weights for write tools (`0.3`), lower weights for read-like and inspect-like tools (`0.2` and `0.1`), `0.25` for matching git-changed files, and `0.1` for transcript mentions.
10. `extractors/index.ts` acts as the barrel boundary for this subsystem. It re-exports the file and diagram extractors, the session-activity signal, and adjacent extractor/helper modules so higher layers can import one stable extractor surface instead of wiring individual modules directly.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/file-extractor.ts` | Extractor | Normalizes file references, preserves richer description/action metadata, anchors observations, and deduplicates repeated observation noise |
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/diagram-extractor.ts` | Extractor | Detects ASCII diagrams, summarizes conversation phases, and generates auto conversation-flow data |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/session-activity-signal.ts` | Shared scorer | Builds the session-activity signal the extractors and the spec-folder detector share |
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/index.ts` | Barrel export | Exposes the extractor-layer API surface, including file, diagram, session, implementation-guide, contamination, quality, and activity-signal modules |

### Related

- [Core workflow infrastructure](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#core-workflow-infrastructure)
- [Spec-folder detection and description metadata](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-folder-detection-and-description-metadata)
