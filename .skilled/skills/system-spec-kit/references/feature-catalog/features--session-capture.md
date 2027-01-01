---
title: "Spec Kit: Tooling and scripts, session capture"
description: "Feature catalog for the tooling and scripts category of the system-spec-kit skill."
version: 1.6.9.0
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

# Spec Kit: Tooling and scripts, session capture

[All features](feature-catalog.md) · [Session capturing pipeline quality](#session-capturing-pipeline-quality) · [Session extraction and enrichment](#session-extraction-and-enrichment)

---

## Session capturing pipeline quality

Use this to save what a session learned into a spec packet. It covers the full shipped session-capture path of `generate-context.js` and is the reality-alignment feature of the session-capturing workstream.

### How it works

The shipped session-capture pipeline enforces the following behavior. These are the distinct shipped behaviors of the closure feature.

- Part I hardening spans session extraction, file writing, contamination filtering, alignment blocking and config-driven limits.
- `session-extractor.ts` uses crypto-backed session IDs and prefers live observations over synthetic enrichment when deriving project-state snapshots.
- `file-writer.ts` (removed with the memory server) used random temp-file suffixes and rolled back partial batch writes.
- `data-loader.ts` routes all saves through the structured JSON path.

#### 3.1 JSON-mode authority

- The captured-session alignment check and the enrichment step run only when the save resolves to `capture` mode.
- An explicit `saveMode` or `save_mode` decides the mode first. Without one, `inputMode: captured` selects that mode.
- A `_source` other than `file`, `manual-file` or `simulation` selects `capture` mode too, unless `inputMode` is `structured` or `file`, but only in a JSON file passed by path.
- `--stdin` and `--json` replace `_source` with `file` before the save mode is resolved.
- A payload with none of these fields is a `json` save.
- `generate-context.js --stdin` reads structured JSON from stdin and routes it through the same workflow contract as file input.
- `generate-context.js --json <string>` does the same for inline structured JSON payloads.
- Positional JSON file input remains supported and routes through `loadCollectedData()` on the same structured path.
- JSON mode accepts the documented snake_case fields such as `user_prompts`, `recent_context` and `trigger_phrases` in addition to the existing camelCase keys.
- Structured JSON summaries preserve shipped fields such as `toolCalls` and `exchanges`. Older payloads that omit them remain backward compatible.
- File-backed JSON remains on the authoritative structured path and does not reopen the abandoned runtime-derived enrichment branch.
- Decision confidence and truncated outcome handling respect explicit input values. Template assembly preserves explicit session-level message and tool counts when conversation arrays are sparse.
- `git_changed_file_count` follows a stable 3-tier priority chain: explicit count, then enrichment-derived count, then provenance-based count.
- In structured-input modes an explicit CLI target still outranks payload `specFolder`. The payload target is used only when no explicit override is present.

#### 3.2 Canonical workspace identity

- The active workspace identity is the nearest repo-local `.opencode` directory, the canonical identity used for enrichment.
- Workspace-scoped file hints are normalized during enrichment before downstream `FILES` and observation generation.
- `spec-folder-extractor.ts` and `git-context-extractor.ts` provide relevance-aware spec-folder and git context enrichment for `capture` saves.

#### 3.9 Shared memory sufficiency gate

- After normalization, `generate-context.js` evaluates one shared semantic sufficiency snapshot before it writes.
- The save aborts with `INSUFFICIENT_CONTEXT_ABORT` when the content does not preserve enough durable evidence. Aligned but under-evidenced saves fail explicitly instead of indexing.
- The sufficiency contract requires:
  - a specific title
  - at least one primary evidence item
  - at least two total evidence items
  - enough semantic substance to stand alone later
- The gate does not count:
  - workspace match by itself
  - generic titles
  - placeholder file descriptions
  - single anchored prompts with no other substance
  - synthetic/provenance enrichment unless it is clearly target-spec-specific
- The gate does count:
  - meaningful file roles
  - meaningful tool results
  - concrete decisions, blockers, next actions or outcomes
  - substantive observations with non-generic titles and useful narrative
- `generate-context.js` diagnostic scores reflect insufficiency explicitly instead of letting thin memories look healthy.

#### 3.9a Quality-gate fixes

- `workflow.ts` stops every save that carries too little evidence or scores below the 0.15 quality limit.
- `quality-scorer.ts` starts at 1.0 and applies only penalties and caps: a cost for each failed validation rule, a cap for medium or high contamination, the semantic sufficiency score as a cap and 0.15 off when a session has very few messages for its tool calls.
- Placeholder file descriptions and a generic title lower the sufficiency score. Through that cap they lower the quality score, so thin saves score lower than rich ones.
- `validate-memory-quality.ts` owns a first-class rule metadata registry with per-rule severity, write blocking, index blocking, source applicability and rationale.
- The validator exports `determineValidationDisposition`, which maps the failed rules to one of three dispositions: `abort_write`, `write_skip_index` and `write_and_index`.
- In that registry V1, V3, V8, V9, V11 and V13 are marked as write blockers and V4, V5, V6, V7, V10 and V14 as soft diagnostics.
- In a save each failed rule only lowers the quality score: 0.10 at high severity, 0.03 at medium and 0.01 at low.
- V2 and V12 are marked as index blockers there.
- Contamination severity policy uses typed source profiles instead of a raw source-name exception.
- The profiles that expect transcript-style tool titles get the `tool title with path` downgrade. The save command always uses the `file` profile, which does not get it.
- For a JSON file the loader sets that profile after the save mode is resolved, so a capture `_source` in the file still selects `capture` mode. With `--stdin` and `--json` the profile is set first, so `_source` selects nothing.

#### API error handling

- API error content is handled at 4 pipeline layers:
  - `input-normalizer.ts` treats API error strings as placeholder responses
  - `contamination-filter.ts` detects error prefixes, JSON error payloads and request ID leaks (high severity)
  - `collect-session-data.ts` guards SUMMARY derivation against error text in the `learning` field
  - `validate-memory-quality.ts` V11 rule fails on error-dominated descriptions, titles or trigger phrases, which lowers the quality score by 0.10

#### 3.9b Output-quality hardening

- Decision rendering keeps `CONTEXT`, `RATIONALE` and chosen-option details distinct instead of duplicating the same rationale text.
- Completion-status inference recovers completed status from normalized `Next Steps` observations when `nextSteps` content has already moved into observations.
- Blocker extraction requires blocker-shaped phrasing rather than broad keywords like `error` or `failed`.
- Generic implementation-pattern and trigger-phrase filler is filtered more aggressively so saved output stays specific.
- `key_files` parsing accepts em dash, en dash and colon separators in addition to the basic hyphen form.
- Tree thinning protects memory-save quality with a `150`-token merge threshold and a maximum of `3` children per merged parent, so thinning cannot over-merge.
- Structured JSON runs synthesize richer assistant conversation content from `sessionSummary`, key decisions and next steps when prompt arrays are sparse.

#### 3.11 Render-quality hardening

- `stripWorkflowHtmlOutsideCodeFences` removes workflow comments from rendered text and keeps the anchor comments. Only tests call it, because the save renders no spec-doc record file.
- `memory-template-contract.ts` describes the structure of a rendered memory file. It requires frontmatter keys and mandatory ANCHOR section anchors and HTML ids. It rejects raw Mustache leakage and duplicate top-of-body separators.
- A save title is the explicit title of the payload or, without one, comes from the content slug via `slugToTitle(contentSlug)`.
- The `missing_blank_line_after_frontmatter` rule belongs to that template contract.
- Literal Mustache tokens and anchor examples quoted in captured operator text are treated as content, not structural leakage. Validation rules escape or ignore them unless they appear as real rendered structure.
- Historical active-memory remediation used that same template contract and moved non-repairable files out of active `memory/` use.

#### 3.10 Operator expectations

- `--stdin` / `--json` is the preferred save path for routine structured saves. Positional JSON file input remains supported.
- Operator-facing guidance in SKILL.md and the save command documents a JSON-primary save contract rather than an exclusive JSON-only ban on positional file input.
- Every save needs semantic sufficiency and a quality score of at least 0.15.
- A `capture` save also needs files that overlap with the target packet.

#### 3.13 Current proof boundary

- Status: Implemented and strongly verified for the shared runtime contract.
- The automated scripts lane covers rule metadata, profile-driven contamination handling, structured-input parity, the exported disposition function, same-minute filename stability, renderer-noise suppression and the currently supported legacy JS compatibility suites.
- Automated parity now proves the shared runtime contract for structured `--stdin`, structured `--json`, the exported disposition function and same-minute filename uniqueness.
- Fresh live proof remains a separate bar from automated parity.
- A refreshed canonical verification, remediation and manual-testing record separates automated parity from retained live CLI proof.

#### Verification sources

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

#### Latest verification runs

- Run the commands in this section fresh each time and capture new output. Do not reuse historical test counts as evidence. These commands are the canonical reproducible set.
- The supported scripts lane for this feature is `npm run check`, `npm run build`, the targeted Vitest lanes above and `npm run test:legacy` after build.
- Source/dist alignment should report zero violations for both `runtime/dist/lib` and `runtime/cli/dist`.
- Live-proof claims require fresh per-save-mode artifacts generated during the same verification run. No retained `research/` artifact is currently treated as canonical by this catalog.

#### Manual coverage map

Manual coverage lives in `M-007` and is expected to explicitly cover:

- Rich JSON-mode continuity-write success.
- Thin JSON insufficiency detection and lower score behavior, including the documented snake_case JSON contract plus shipped structured-summary fields such as `toolCalls` and `exchanges`.
- Git/spec-folder enrichment output.
- Frontmatter trigger-phrase quality.
- A save whose only failed rule is V10 completes.
- A failed V8 or V9 lowers the score by 0.10 each. The save aborts with `QUALITY_GATE_ABORT` only below the 0.15 limit.
- `generate-context.js --stdin` with structured JSON, explicit CLI target precedence and preserved `toolCalls` / `exchanges`.
- `generate-context.js --json <string>` with payload-target fallback when no explicit CLI override exists and file-backed JSON authority preserved.
- The `file` profile of the save command, which gives a `tool title with path` match no downgrade.
- Output-quality hardening for decision deduplication, completion-status recovery, blocker filtering, trigger cleanup, separator parsing, tree-thinning safeguards and structured-data conversation synthesis.
- Positional JSON file input that remains on the structured file-backed path alongside `--stdin` and `--json`.

### Limits

- The save renders no memory file, no H1 heading and no frontmatter `trigger_phrases`. The caller's trigger phrases count as evidence in the sufficiency check.
- No save runs the template contract in `memory-template-contract.ts`, because the save writes no such file. Only its own test uses it now.
- The save does not call `determineValidationDisposition`. The dispositions `abort_write`, `write_skip_index` and `write_and_index` exist only for its tests. The save has no index step.
- The save uses only the per-rule severity from the registry, which sets how much a failed rule lowers the quality score.
- A failed rule never stops a save on its own. A failed V10 lowers the quality score by 0.01. V2 and V12 only lower the score because there is no index step.
- Contamination caps the quality score. It does not block a save by itself.
- `quality-scorer.ts` does not read file descriptions or observation titles.
- Native transcript capture is not invoked and there is no transcript fallback.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/loaders/data-loader.ts` | Code | Structured-input routing enforcement |
| `runtime/cli/continuity/generate-context.ts` | Code | CLI entrypoint. `--stdin`, `--json` and positional JSON file input all resolve through the structured-input contract |
| `runtime/cli/types/session-types.ts` | Code | Structured JSON contract types for fields such as `toolCalls` and `exchanges` |
| `runtime/cli/utils/workspace-identity.ts` | Code | Canonical `.opencode` workspace identity and path equivalence |
| `runtime/cli/utils/spec-affinity.ts` | Code | Shared target-spec anchor evaluation for alignment and normalization |
| `shared/parsing/memory-sufficiency.ts` | Code | Shared semantic sufficiency evaluator. `generate-context.js` is now its only caller |
| `shared/parsing/memory-template-contract.ts` | Code | Shared rendered-memory structural contract validator |
| `runtime/cli/utils/input-normalizer.ts` | Code | `DataSource` typing, snake_case JSON compatibility and tool-evidence shaping |
| `runtime/cli/extractors/collect-session-data.ts` | Code | Template-field assembly, completion-status recovery and structured summary preservation |
| `runtime/cli/extractors/decision-extractor.ts` | Code | Decision-field deduplication and string-form decision splitting |
| `runtime/cli/extractors/implementation-guide-extractor.ts` | Code | Generic-pattern suppression for saved memory output |
| `runtime/cli/extractors/conversation-extractor.ts` | Code | Structured-data conversation synthesis when prompt arrays are sparse |
| `runtime/cli/extractors/contamination-filter.ts` | Code | Source-aware contamination severity, including the tool-path downgrade of two capture profiles |
| `runtime/cli/extractors/spec-folder-extractor.ts` | Code | Spec-folder enrichment |
| `runtime/cli/extractors/git-context-extractor.ts` | Code | Git-context enrichment |
| `runtime/cli/core/workflow.ts` | Code | Captured-session alignment check, insufficiency blocking, contamination-source threading, enrichment insertion, quality abort and tool-count recovery |
| `runtime/cli/core/tree-thinning.ts` | Code | Tree-thinning safeguards used by session capturing before downstream rendering and scoring |
| `runtime/cli/continuity/validate-memory-quality.ts` | Code | Command-line check for one file and re-exports of the V1-V14 rules from `runtime/cli/lib/validate-memory-quality.ts`, including `HARD_BLOCK_RULES` |
| `runtime/cli/utils/slug-utils.ts` | Code | Memory title and filename normalization after captured operator/debug text |
| `runtime/cli/extractors/quality-scorer.ts` | Code | V2 quality-score calibration and insufficiency flags |
| `runtime/cli/extractors/session-extractor.ts` | Code | Session identity and project-state snapshot behavior |
| `runtime/cli/core/file-writer.ts` (removed with the memory server) | Code | Atomic writes and rollback, retired |
| `runtime/cli/tests/contamination-filter.vitest.ts` | Test | Contamination denylist severity tracking, tool-path downgrade by source profile and API error pattern detection |
| `runtime/cli/tests/workspace-identity.vitest.ts` | Test | `.opencode` workspace identity equivalence and rejection |
| `runtime/cli/tests/spec-affinity.vitest.ts` | Test | Target-spec anchor detection |
| `runtime/cli/tests/validation-rule-metadata.vitest.ts` | Test | Rule metadata registry and the exported disposition function |
| `runtime/cli/tests/memory-sufficiency.vitest.ts` | Test | Shared insufficiency contract |
| `runtime/cli/tests/memory-template-contract.vitest.ts` | Test | Rendered-memory structural contract coverage |
| `runtime/cli/tests/quality-scorer-calibration.vitest.ts` | Test | Rich vs thin score differentiation |
| `runtime/cli/tests/task-enrichment.vitest.ts` | Test | Task and summary enrichment behavior |
| `runtime/cli/tests/generate-context-cli-authority.vitest.ts` | Test | Explicit CLI root-spec authority coverage plus `--stdin`, `--json` and positional JSON file-input structured-path behavior |
| `runtime/cli/tests/semantic-signal-golden.vitest.ts` | Test | Trigger-phrase quality regression coverage for the canonical continuity output-quality fixes |
| `runtime/cli/tests/test-extractors-loaders.js` | Test | Dist/export regression suite for extractors and loader |
| `runtime/cli/tests/test-integration.vitest.ts` | Test | Script export surfaces, anchor cleanup and the compiled `generate-context.js` entrypoint. Legacy `test-integration.js` test file removed |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/session-capturing-pipeline-quality.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/session-capturing-pipeline-quality-coverage.md` | Playbook | Scenario that names this feature |

### Related

- [M-007 session capturing pipeline quality playbook](../../manual-testing-playbook/tooling-and-scripts/session-capturing-pipeline-quality.md)

---

## Session extraction and enrichment

Use this to see how raw session telemetry becomes the files, diagrams and activity signals that the save pipeline renders and ranks. The extractors feed the continuity writer through one barrel module.

### How it works

Within the audited source set the work spans three behaviors: file extraction and semantic cleanup, diagram and phase extraction from conversation content and session-activity signaling that helps downstream spec-folder selection prefer the folder that the session is actually touching. The local extractor barrel re-exports those surfaces so callers can consume them as a single module boundary.

#### Files and observations

- `file-extractor.ts` collects file references from three input shapes: canonical `FILES`, legacy `filesModified` and file references embedded in observations/facts.
- Paths are normalized relative to the project root and keyed by canonical relative path.
- Collision cases are disambiguated with suffixed map keys instead of truncating or merging unrelated files.
- File descriptions are ranked and merged instead of blindly overwritten. Cleaner, higher-tier descriptions replace weaker ones, while existing non-generic actions are preserved.
- The extractor carries forward `_provenance`, `_synthetic` and `MODIFICATION_MAGNITUDE` metadata and enforces the configured maximum file count.
- `enhanceFilesWithSemanticDescriptions()` prefers exact path matches first, then falls back to unique basename matches only when the basename is unambiguous.
- Specific actions like `Created`, `Deleted`, `Renamed` and `Read` are intentionally preserved rather than downgraded back to generic `Modified`.
- `buildObservationsWithAnchors()` classifies each observation into a semantic type such as bugfix, feature, refactor, decision, research, test, documentation, performance or discovery.
- It generates unique anchor IDs from the spec number and section category. It marks decision observations explicitly for downstream rendering.
- `deduplicateObservations()` compacts repeated tool-call observations. Consecutive repeats with the same normalized title and file set are merged and duplicate fact strings are removed.
- The surviving narrative gains a `(repeated N times)` suffix so noisy telemetry does not explode the rendered spec-doc record.

#### Diagrams and phases

- `diagram-extractor.ts` scans observation narratives and coerced fact text for box-drawing and arrow characters.
- It classifies detected diagrams with the flowchart generator and returns a bounded ASCII payload plus pattern, complexity, timestamps and related-file metadata for each detected diagram.
- The same module derives conversation phases from observations by extracting tool usage from facts, ignoring prose-only tool mentions, classifying the phase for each observation and summarizing up to three representative activities per phase.
- Those phases feed an auto-generated conversation flowchart even when no explicit user-authored diagram exists.

#### Activity signal and barrel

- `session-activity-signal.ts` under `runtime/cli/lib/` is the shared activity scorer.
- The underlying builder matches candidate spec-folder tokens against observation paths, git-changed files and transcript mentions.
- It computes a capped confidence boost with stronger weights for write tools (`0.3`), lower weights for read-like and inspect-like tools (`0.2` and `0.1`), `0.25` for matching git-changed files and `0.1` for transcript mentions.
- `extractors/index.ts` acts as the barrel boundary for this subsystem. It re-exports the file and diagram extractors, the session-activity signal and adjacent extractor and helper modules so higher layers can import one stable extractor surface instead of wiring individual modules directly.
- `runtime/cli/extractors/` feeds the continuity writer, not a memory index.

### Limits

- The extractor intentionally returns an empty `AUTO_DECISION_TREES` list to avoid duplicating decision-tree content that is already rendered through the per-decision template path.
- Null collected data returns an empty diagram payload rather than a simulation fallback.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/file-extractor.ts` | Code | Normalizes file references, preserves richer description/action metadata, anchors observations and deduplicates repeated observation noise |
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/diagram-extractor.ts` | Code | Detects ASCII diagrams, summarizes conversation phases and generates auto conversation-flow data |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/session-activity-signal.ts` | Code | Builds the session-activity signal the extractors and the spec-folder detector share |
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/index.ts` | Code | Exposes the extractor-layer API surface, including file, diagram, session, implementation-guide, contamination, quality and activity-signal modules |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/session-extraction-and-enrichment.md` | Playbook | Scenario that names this feature |

No test.

### Related

- [Core workflow infrastructure](features--lifecycle-and-decisions.md#core-workflow-infrastructure)
- [Spec-folder detection and description metadata](features--folders-and-tracks.md#spec-folder-detection-and-description-metadata)
