---
title: "Core workflow infrastructure"
description: "Shared workflow modules that load configuration, build titles, score quality, stop thin saves and persist packet continuity, plus the helpers no save uses any more."
trigger_phrases:
  - "core workflow infrastructure"
  - "memory-indexer"
  - "post-save review"
  - "quality scorer"
  - "indexing pipeline"
version: 1.6.1.0
---

# Core Workflow Infrastructure

## 1. OVERVIEW

Core Workflow Infrastructure is the shared execution layer that turns saved session data into packet continuity.

Retired in part: `memory-indexer.ts` and the vector index it wrote left with the memory MCP server, and the catalog's "What This Catalog No Longer Covers" table in `../feature-catalog.md` says where each retired surface went. `frontmatter-editor.ts` and `topic-extractor.ts` are still in the folder, but no production code imports them. The post-save review is called on every save and skips each one, because a save hands it the packet folder instead of a file.

Instead of being one runtime entry point, this group is a set of internal building blocks. Together they load and validate workflow configuration, derive titles, score quality and stop a save that carries too little evidence or scores too low.

---

## 2. HOW IT WORKS

### Configuration

`config.ts` is the central configuration loader. It discovers the scripts root by walking upward until it finds `package.json`, loads `config.jsonc`, strips JSONC comments before parsing, validates every merged field against safe defaults, auto-converts legacy `qualityAbortThreshold` values on a `1-100` scale into canonical `0.0-1.0`, freezes the static config surface, and exports helpers for locating the active `specs/` directory and the legacy `specs` root under `.opencode` without duplicating real-path aliases.

### Core Behavior

`memory-indexer.ts` (removed with the memory server) was the write-side bridge from rendered markdown into the vector index. A save now writes no embedding and no index row.

`post-save-review.ts` compares one saved file with the original payload. `workflow.ts` calls it at the end of every save and passes the packet folder. The review skips a folder and it skips every save that is not in `json` mode, so a save prints `POST-SAVE QUALITY REVIEW -- SKIPPED` and gets no findings. When a caller passes a file or its text, the review parses the frontmatter plus the fenced `## MEMORY METADATA` YAML block and checks for generic titles, path-fragment trigger phrases, missing manual trigger phrases, tier mismatches, zero `decision_count` despite supplied decisions, context-type mismatches, and boilerplate descriptions. Findings are graded as `HIGH`, `MEDIUM`, or `LOW`, can be converted into a capped score penalty, and are printed in a machine-readable review block. Only the tests use it that way.

### Scoring & Ranking

`runtime/cli/extractors/quality-scorer.ts` computes the quality score of a save. Text that is not empty starts at 1.0, and only penalties and caps lower it. The scorer does not judge trigger phrases, topics, file descriptions or length itself:

- Each failed validation rule costs 0.10 at high severity, 0.03 at medium and 0.01 at low.
- Medium contamination caps the score at 0.85 and high contamination at 0.60. Low contamination only adds a warning.
- The semantic sufficiency score is a cap. When the sufficiency check fails, the cap is 0.6 times that score.
- A session with at least one message, more than 10 tool calls and fewer than 0.05 messages for each call loses 0.15.

Empty text scores 0. The result holds the score as a fraction and as a percentage, with warnings, quality flags, one pass or fail entry for each rule and the sufficiency data.

`title-builder.ts` is the content-shaping helper that a save uses. It normalizes and truncates titles, converts slugs into readable titles without breaking date-like hyphens and extracts a normalized spec title from `spec.md`. Its `buildMemoryDashboardTitle` returns the title without a suffix and has no production caller.

Two more helpers have no production caller. `topic-extractor.ts` prefers summary text plus decision titles and rationales, excludes spec-folder path fragments and uses stopword filtering with bigram extraction. Only tests import it. `frontmatter-editor.ts` injects `render_quality_score`, `render_quality_flags`, and `spec_folder_health`, renders YAML trigger-phrase blocks safely, and guarantees minimum trigger phrases and semantic topics using filtered folder and file tokens with conservative fallback values.

### Quality Gates & Validation

`workflow.ts` holds the two evidence gates of a save. It throws `INSUFFICIENT_CONTEXT_ABORT` when semantic sufficiency fails and `QUALITY_GATE_ABORT` when the quality score falls below the configured threshold. `quality-gates.ts` formats the first message from the shared evidence counts. It also still exports the index decision `shouldIndexMemory`, which nothing calls because a save has no index step.

Taken together, these files are the reusable infrastructure beneath the higher-level workflow and CLI commands. They do not define the whole user-facing workflow by themselves, but they hold the policy, scoring and persistence mechanics that the rest of the continuity writer depends on.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/core/config.ts` | Configuration core | Loads JSONC workflow settings, validates merged values, exports immutable config, and discovers active specs directories |
| `.skilled/skills/system-spec-kit/runtime/cli/core/memory-indexer.ts` (removed with the memory server) | Indexing core, retired | Generates embeddings, extracts triggers, computes indexing metadata, writes memory rows, and updates embedding status metadata |
| `.skilled/skills/system-spec-kit/runtime/cli/core/post-save-review.ts` | Review core | Compares one saved file against the original payload and grades the findings. A save passes the packet folder, which the review skips |
| `.skilled/skills/system-spec-kit/runtime/cli/core/topic-extractor.ts` | Extraction helper, no production caller | Derives semantic topics from summaries and decision text while filtering simulated and path-fragment noise |
| `.skilled/skills/system-spec-kit/runtime/cli/core/quality-gates.ts` | Message helper | Formats the semantic-sufficiency abort message. Its index decision `shouldIndexMemory` has no caller |
| `.skilled/skills/system-spec-kit/runtime/cli/core/title-builder.ts` | Naming helper | Normalizes and truncates titles, turns slugs into titles and extracts normalized spec titles from `spec.md` |
| `.skilled/skills/system-spec-kit/runtime/cli/core/frontmatter-editor.ts` | Metadata helper, no production caller | Injects quality and health fields into frontmatter and guarantees minimum trigger/topic metadata |

---

## 4. SOURCE METADATA
- Group: Tooling And Scripts
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `tooling-and-scripts/core-workflow-infrastructure.md`
Related references:
- [session-extraction-and-enrichment.md](../../feature-catalog/tooling-and-scripts/session-extraction-and-enrichment.md) — Session Extraction and Enrichment
