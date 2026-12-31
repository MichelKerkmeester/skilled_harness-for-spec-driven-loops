---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 2.7.0.2
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "json mode structured summary hardening"
  - "generate-context.js json mode"
  - "toolCalls exchanges fields"
  - "post-save quality review"
  - "structured json save contract"
  - "json-primary deprecation posture"
  - "json-first save workflow"
  - "--json --stdin preference"
  - "structured input routing"
  - "positional json file support"
  - "source tag resolution"
  - "SOURCE_TAGS rule"
  - "check-source-tags-helper.mjs"
  - "SPECKIT_SOURCE_TAG_CUTOFF"
  - "source citation check"
  - "tree thinning"
  - "applyTreeThinning"
  - "spec folder consolidation"
  - "token reduction"
  - "parent-level merge"
---

# Spec Kit: TOOLING AND SCRIPTS

## JSON mode structured summary hardening

Structured JSON summary support for `generate-context`, including `toolCalls`/`exchanges` fields and file-backed JSON authority.

The structured JSON summary path added support to the session capturing pipeline. The shipped implementation accepts richer caller-authored session data via `--json` and `--stdin` inputs, including fields like `toolCalls` and `exchanges`. It also preserves file-backed JSON authority and ships Wave 2 hardening fixes for decision confidence, truncated outcome titles, `git_changed_file_count` stability, and template count preservation.

The original phase design described a broader file-backed enrichment path, but only the narrower structured-summary contract and hardening fixes shipped.

### How It Works

The session capturing pipeline now handles structured JSON summaries as follows:

1. `generate-context.js --json '<data>'` and `generate-context.js --stdin` accept structured JSON with fields like `toolCalls`, `exchanges`, `sessionSummary`, and the documented snake_case contract (`user_prompts`, `recent_context`, `trigger_phrases`).
2. File-backed JSON (passed as a file path argument) stays on the structured path and does not silently fall back into runtime-derived reconstruction.
3. Older JSON payloads that omit the newer structured-summary fields remain backward compatible.
4. Decision confidence values from explicit input are preserved rather than overwritten by heuristics.
5. Truncated outcome/title handling respects explicit input values instead of silently replacing them.
6. `git_changed_file_count` follows a stable 3-tier priority chain: explicit count > enrichment-derived count > provenance-based count.
7. Template assembly preserves explicit session-level message and tool counts when conversation arrays are sparse.
8. After the spec-doc record file is written (Step 10.5), a post-save quality review validates that JSON payload fields propagated correctly to the saved memory, using both frontmatter and the `## MEMORY METADATA` YAML block before indexing begins.
9. JSON payload fields `sessionSummary`, `triggerPhrases`, `keyDecisions`, and `contextType` now properly flow through to rendered frontmatter via RC1–RC5 fixes (see §3.4).

### Implementation

| File | Role |
|------|------|
| `runtime/cli/types/session-types.ts` | Structured JSON contract types for `toolCalls` and `exchanges` |
| `runtime/cli/utils/input-normalizer.ts` | Snake_case JSON compatibility, structured-summary normalization, `projectPhase` propagation (fast-path and slow-path) |
| `runtime/cli/extractors/collect-session-data.ts` | Wave 2 count, confidence, and outcome handling |
| `runtime/cli/extractors/quality-scorer.ts` | Quality score computation; penalty-only model |
| `runtime/cli/extractors/session-extractor.ts` | `resolveProjectPhase()` for projectPhase override |
| `runtime/cli/core/workflow.ts` | JSON/file authority behavior, structured-input routing, trigger-phrase filtering, post-save review invocation gating, and SHA1-based pre-save overlap checks |
| `runtime/cli/core/post-save-review.ts` | Post-save review logic, severity grading, MEMORY METADATA-aware field checks, `computeReviewScorePenalty()`, multi-token path fragment detection |
| `runtime/cli/extractors/contamination-filter.ts` | Contamination filter extension: 4 additional text fields, 18 new patterns (33 -> 51 total) |
| `runtime/cli/lib/validate-memory-quality.ts` | V13 YAML parsing and memory-quality validation |
| `runtime/cli/continuity/generate-context.ts` | CLI help text and structured-first save workflow documentation |

### FEATURE BREAKDOWN

### 3.1 Structured JSON summary contract

- `toolCalls` and `exchanges` are accepted as first-class fields in the structured JSON input.
- Snake_case field names (`user_prompts`, `recent_context`, `trigger_phrases`) are accepted alongside the existing camelCase keys.
- The input normalizer maps both conventions into the internal representation without data loss.

### 3.2 File-backed JSON authority

- When a file path is provided as input, the content is treated as structured JSON.
- The workflow does not reopen the abandoned runtime-derived enrichment branch for file-backed inputs.
- This keeps caller intent unambiguous: structured input means structured processing.

### 3.3 Wave 2 hardening

- **Decision confidence**: Explicit confidence values from the input payload are preserved through template rendering.
- **Truncated titles**: Outcome titles that arrive truncated are handled gracefully instead of triggering validation warnings.
- **git_changed_file_count**: A 3-tier priority chain ensures stability across different input sources.
- **Template count preservation**: Explicit message and tool counts from the session-level input survive into the rendered output even when conversation arrays are sparse.

### 3.4 JSON payload field propagation fixes (RC1–RC5)

- **RC1 — sessionSummary title extraction**: When the caller passes `sessionSummary` in the JSON payload, the title is extracted from `_JSON_SESSION_SUMMARY` rather than falling back to a generic or path-derived string.
- **RC2 — Manual trigger phrase frontmatter merge**: `triggerPhrases` values from the JSON payload are merged into rendered frontmatter instead of being silently dropped when no dynamic trigger phrases were detected.
- **RC3 — Fast-path keyDecisions propagation**: `keyDecisions` from the JSON payload now flow through the fast-path rendering branch in addition to the standard enrichment branch.
- **RC5 — contextType JSON contract and detectContextType fix**: `contextType` is accepted as a first-class field in the JSON contract. `detectContextType()` is patched to recognize the full set of valid contextType values rather than defaulting to `general` for caller-specified types.

### 3.5 Post-save quality review (Step 10.5)

- After the spec-doc record file is written but before indexing begins, a post-save review step compares the saved frontmatter against the original JSON payload.
- Detects propagation failures including generic titles, path-fragment trigger phrases, importance_tier mismatch, decision_count of zero, contextType mismatch, and generic descriptions.
- Reads authoritative `decision_count` from either frontmatter or `## MEMORY METADATA`, matching the shipped runtime parser.
- Emits a machine-readable review with severity levels (HIGH/MEDIUM/LOW) so callers can surface actionable field-level failures.
- Always active. The review runs for every JSON-mode save where the payload is available.
- See feature catalog entry `feature-catalog-memory-quality-and-indexing.md#post-save-quality-review` for full specification.

### 3.6 Quality scorer recalibration

- Removed +0.20 bonus system (+0.05 messages, +0.05 tools, +0.10 decisions) from `extractors/quality-scorer.ts`.
- Base score is now 1.0 with only penalties subtracting.
- Penalty weights recalibrated: HIGH=0.10, MEDIUM=0.03, LOW=0.01.
- Five simultaneous MEDIUM penalties produce 0.85 (discriminative, below 0.90).
- Calibration test import fixed to test live scorer (`extractors/`, not `core/`).

### 3.7 Contamination filter extension

- `filterContamination` now called on 4 additional text fields: `_JSON_SESSION_SUMMARY`, `_manualDecisions[]`, `recentContext[]`, `technicalContext` KEY/VALUE.
- 18 new contamination patterns across 7 categories added (33 -> 51 total): hedging phrases, conversational acknowledgment, meta-commentary, instruction echoing, markdown artifacts, safety disclaimers, redundant certainty markers.
- Safety edge case: "I cannot reproduce the bug" preserved (not stripped).

### 3.8 Field integrity hardening

- Fast-path `filesModified` -> FILES conversion added (mirrors slow-path).
- Unknown-field warnings via `KNOWN_RAW_INPUT_FIELDS` set.
- `contextType` enum validation against `VALID_CONTEXT_TYPES`.
- String length limits: `sessionSummary` (50KB), `triggerPhrases` entries (200 chars), observation narratives (5000 chars).
- YAML frontmatter structural validation (V13 rule).
- Content density V-rule (minimum 50 non-whitespace characters).
- V12 path normalization for relative `spec_folder` paths.
- Status/percentage contradiction detection (V14 warning).

### 3.9 Indexing coherence

- Trigger phrase filter pipeline: 3-stage filter (path fragments, short tokens, shingle subsets) applied to auto-extracted phrases before manual merge.
- Template sections for `toolCalls`/`exchanges` as compact strings.
- `OPTIONAL_PLACEHOLDERS` cleanup: phantom Session Integrity placeholders remain documented as intentional suppressions, while live Memory Classification and Session Dedup fields are tracked separately.
- Multi-token path fragment detection in post-save review.
- Observation dedup at normalization time (string-equality).
- Pre-save overlap check enabled by default (set `SPECKIT_PRE_SAVE_DEDUP=false` to disable). Current algorithm is advisory exact-match SHA1 comparison against the most recent 20 sibling memories.

### 3.11 projectPhase override

- `resolveProjectPhase()` in `session-extractor.ts` following `resolveContextType()` pattern.
- `projectPhase` propagated through fast-path and slow-path in `input-normalizer.ts`.
- Valid values: RESEARCH, PLANNING, IMPLEMENTATION, DEBUGGING, REVIEW.

### 3.12 Post-save review score feedback

- `computeReviewScorePenalty()` with severity-based penalties (HIGH=-0.10, MEDIUM=-0.05, LOW=-0.02).
- Advisory logging only (does not modify saved file to preserve duplicate detection).

---

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/generate-context-cli-authority.vitest.ts` | Automated test | Structured-input precedence for `--stdin` and `--json` |
| `runtime/cli/tests/input-normalizer-unit.vitest.ts` | Automated test | Fast-path field propagation, FILES conversion, and enum validation |
| `runtime/cli/tests/post-save-review.vitest.ts` | Automated test | Post-save review PASS-path coverage and score-penalty computation |
| `runtime/cli/tests/project-phase-e2e.vitest.ts` | Automated test | Explicit `projectPhase` propagation through the save pipeline |
| `runtime/cli/tests/quality-scorer-calibration.vitest.ts` | Automated test | Live scorer calibration coverage |
| `runtime/cli/tests/task-enrichment.vitest.ts` | Automated test | Summary enrichment and count preservation behavior |
| `runtime/cli/tests/trigger-phrase-filter.vitest.ts` | Automated test | Trigger-phrase filter coverage for path fragments, short tokens, and shingle subsets |
| `runtime/cli/tests/validation-v13-v14-v12.vitest.ts` | Automated test | V12/V13/V14 validation behavior |

### Related

### VERIFICATION SOURCES
- `cd .skilled/skills/system-spec-kit/runtime/cli && npm run lint`
- `cd .skilled/skills/system-spec-kit/runtime/cli && npx vitest run --config ../runtime/vitest.config.ts --root . tests/generate-context-cli-authority.vitest.ts tests/input-normalizer-unit.vitest.ts tests/post-save-review.vitest.ts tests/project-phase-e2e.vitest.ts tests/quality-scorer-calibration.vitest.ts tests/task-enrichment.vitest.ts tests/trigger-phrase-filter.vitest.ts tests/validation-v13-v14-v12.vitest.ts`
- [JSON-primary deprecation posture](#json-primary-deprecation-posture)
---
### SOURCE METADATA

## JSON-primary deprecation posture

Routine saves prefer `--json` or `--stdin` structured input, while positional JSON file input remains supported on the same structured path.

The JSON-primary deprecation posture for `generate-context.js` is now established. Runtime-derived capture for routine saves proved unreliable: wrong-session selection, contamination, and thin-evidence failures persisted across multiple research and fix rounds. The resolution: AI-composed JSON via `--json` or `--stdin` is the preferred routine-save contract, while positional JSON file input remains functional on the same structured-input path.

The obsolete follow-up workstreams now live in the archived branch for this area.

### How It Works

The shipped posture enforces the following behavior:

1. Positional JSON file input remains supported and routes through the same structured loader path as other file-backed saves.
2. `generate-context.js --json '<data>'` and `generate-context.js --stdin` are the documented and preferred routine-save paths for AI-composed structured input.
3. Operator-facing guidance in SKILL.md and the save command documents JSON mode as the preferred routine-save contract, not an exclusive removal of positional file input.
4. The obsolete session-source-validation, outsourced-agent-handback, and multi-cli-parity follow-up workstreams are archived under the retired branch for this area.

### Implementation

| File | Role |
|------|------|
| `runtime/cli/continuity/generate-context.ts` | CLI argument parsing for `--json`, `--stdin`, and positional JSON file input |
| `runtime/cli/loaders/data-loader.ts` | Structured-input routing enforcement |
| `runtime/cli/types/session-types.ts` | Structured JSON enrichment types |
| `SKILL.md` | Operator guidance: JSON-primary deprecation posture |
| `.skilled/commands/speckit/save.md` | Save command alignment with the JSON-primary contract |

### FEATURE BREAKDOWN

### 3.1 JSON-primary preference

- Direct positional mode using a JSON file path still works and routes through `loadCollectedData()`.
- The removed behavior is routine runtime-derived capture, not structured file-backed JSON input.

### 3.2 Structured JSON as primary contract

- `--json '<inline-json>'` accepts structured session data as a CLI argument.
- `--stdin` reads structured JSON from standard input.
- File-backed JSON (path as first argument) remains on the same structured path.
- Explicit CLI target still outranks payload `specFolder` in structured-input modes.

### 3.3 Operator guidance updates

- SKILL.md updated to describe `--json` / `--stdin` as the preferred routine-save contract.
- The save command (`/speckit:save`) updated to document the JSON-primary posture.
- CLAUDE.md and equivalent agent instructions updated to emphasize structured JSON capture without claiming positional file input was removed.

### 3.4 Follow-up workstream archival

- The session-source-validation, outsourced-agent-handback, and multi-cli-parity follow-up workstreams moved under the archived follow-up branch.
- These phases were originally designed to improve runtime-capture quality but became obsolete when the JSON-primary posture stopped depending on routine runtime capture.

---

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/generate-context-cli-authority.vitest.ts` | Automated test | `--stdin` / `--json` structured-input precedence, explicit CLI target authority, and positional JSON file support |
| `runtime/cli/tests/generate-context-cli-authority.vitest.ts` | Automated test | Invalid inline JSON and missing-target failures for structured-input modes |

### Related

### VERIFICATION SOURCES
- `cd .skilled/skills/system-spec-kit/runtime/cli && npm run check`
- `cd .skilled/skills/system-spec-kit/runtime/cli && npm test -- --run tests/generate-context-cli-authority.vitest.ts`
- [JSON mode structured summary hardening](#json-mode-structured-summary-hardening)
- [Template compliance contract enforcement](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#template-compliance-contract-enforcement)
---
### SOURCE METADATA

## Source tag resolution

**Source tag resolution (SOURCE_TAGS)**

The SOURCE_TAGS rule resolves each path:line citation inside a [SOURCE: ...] tag in a packet's research and review artifacts and warns when the file is gone, has moved, is shorter than the cited line or matches only by file name.

The SOURCE_TAGS rule resolves each path:line citation inside a [SOURCE: ...] tag in a packet's research and review artifacts and warns when the file is gone, has moved, is shorter than the cited line or matches only by file name.

The rule is a warning, never a failure. It answers one narrow question: does the cited path and line exist? A pass says nothing about whether the cited line supports the claim beside it.

### How It Works

#### What It Scans

The rule reads every `.md` file under the packet's `research/` and `review/` folders and skips any `prompts/` folder, because a dispatch prompt carries instructions and examples rather than findings. Inside those files it takes the `path:line` citations that sit inside `[SOURCE: ...]` tags. A fenced code block is skipped, and so is a tag that holds a URL or prose instead of a path citation.

#### How A Citation Resolves

Resolution is `resolveCitation` from sk-doc's `cite-drift-scan.mjs`, so a tag and a bare citation in a skill doc get the same verdict and read the same redirect table. Each citation resolves against the citing file's folder, the repository root and the packet folder. A packet is usually validated before it is committed, so untracked files outside `.gitignore` count as present.

#### Warning Classes

Each unresolved citation prints one `WARN` line with its class and a detail:

- **gone**: no file at that path and no recorded rename.
- **moved**: the redirect table maps the path to a new one, and the detail names the new path.
- **past end**: the file exists but is shorter than the cited line.
- **guessed**: no file at that path, and the only match is by file name, whether one tracked file or several share it.

The helper ends with `CHECKED <count>` when it scanned the packet.

#### Cutoff

`SPECKIT_SOURCE_TAG_CUTOFF` sets the cutoff date, `2026-10-04` by default. A packet whose `spec.md` Created date is on or before the cutoff is skipped with one `SKIP` line naming the date and the cutoff, and so is a packet whose Created date cannot be read. A malformed cutoff value falls back to the default rather than being compared as a string.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-source-tags.sh` | Script | The `SOURCE_TAGS` rule the orchestrator runs from the registry |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-source-tags-helper.mjs` | Script | Finds the tags, applies the cutoff, resolves each citation and prints the `SKIP`, `WARN` and `CHECKED` lines |
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-scan.mjs` | Shared | `resolveCitation`, the citation pattern and the redirect-table loader the helper imports |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Shared | Registers `SOURCE_TAGS` at warn severity with the `SPECKIT_SOURCE_TAG_CUTOFF` flag |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/check-source-tags.vitest.ts` | Vitest | Nine cases in a throwaway repository, covering clean tags, skipped URLs, prose, fences and prompts, moved and gone tags, packet-root and uncommitted citations, the cutoff and its malformed-value fallback, and the warn-only severity |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/source-tag-resolution.md` | Manual playbook | Runs the helper on a research packet with and without the cutoff override |

### Related

- [Source-dist alignment enforcement](feature-catalog-tooling-and-scripts-code-guards.md#source-dist-alignment-enforcement) - the entry before this one in the category
- [Spec-folder detection and description metadata](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-folder-detection-and-description-metadata) - the entry after this one in the category
- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine) - the orchestrator that runs the rule from the registry

## Tree thinning for spec folder consolidation

Tree thinning reduces token counts before spec-folder consolidation by classifying files and merging small ones into parent-level summaries.

Before the system processes a project folder, it trims down the content to a manageable size. Large files stay as they are, medium ones get condensed and small ones get merged together. Think of it like packing a suitcase: you keep the big items, fold the medium ones and bundle the small items into one bag so everything fits.

### How It Works

Tree thinning is a pre-pipeline token-reduction step for spec-folder consolidation. `applyTreeThinning()` classifies files by token count, keeps larger files intact, uses content-as-summary for medium files and merges small files into parent-level summaries.

The current runtime safeguards also bound aggressive merging: files below the small-file threshold of `150` tokens are eligible for parent merges, no merged parent may absorb more than `3` children, and overflow children are upgraded to `keep` instead of being folded into an oversized `(merged-small-files)` summary. Those safeguards now matter directly to session-capturing memory-save quality as well as consolidation token control.

Integration happens in `runtime/cli/core/workflow.ts` at Step 7.6, where rendered file changes are transformed into thinning inputs, processed through `applyTreeThinning()` and then applied back to the effective file set before downstream retrieval/scoring logic.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/cli/core/tree-thinning.ts` | Core script (primary) | Tree thinning model and implementation (`applyTreeThinning()`, thresholds, parent merges) |
| `runtime/cli/core/workflow.ts` | Core workflow (integration) | Step 7.6 integration (`applyTreeThinning()` and `applyThinningToFileChanges()`) |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/tree-thinning.vitest.ts` | Automated test | Tree-thinning thresholds, merge behavior, boundary handling and invariants |

### Related

- [Architecture boundary enforcement](feature-catalog-tooling-and-scripts-code-guards.md#architecture-boundary-enforcement)
