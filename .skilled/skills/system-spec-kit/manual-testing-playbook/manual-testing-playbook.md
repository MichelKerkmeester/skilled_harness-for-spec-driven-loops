---
title: "Spec Kit: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the system-spec-kit engine."
last_updated: "2026-12-15"
version: 2.1.49.0
---

# Spec Kit: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real — not mocked and not stubbed. AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers, and verify real outputs. Valid scenario classifications are `PASS`, `FAIL`, and `SKIP` (with a specific sandbox, credential, or runtime blocker documented). A scenario that cannot be truthfully executed through the direct-handler runner is a `SKIP` whose blocker names that runner limitation.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP`
> outcome and its reason are saved into `system-spec-kit/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by
> `record-playbook-run.cjs`, with the evidence path for that run, so a later
> reader can reconstruct which scenarios ran, what each returned, and why — without the original
> operator. An outcome that exists only in a chat transcript does not count as persisted.

This document combines the full manual-validation contract for the `system-spec-kit` engine into a single reference. The root playbook acts as the operator directory, review protocol, and orchestration guide: it explains how realistic user-driven tests should be run, how evidence should be captured, how results should be graded, and where each per-feature validation file lives. The per-feature files provide the deeper execution contract for each scenario, including the user request, orchestrator prompt, execution process, source anchors, and validation criteria.

---

This playbook package adopts the Feature Catalog split-document pattern. The root document acts as the directory, review surface, and orchestration guide, while per-scenario execution detail lives in the category folders at the playbook root.

Canonical package artifacts:
- `manual-testing-playbook.md`
- `context-preservation/`
- `feature-flag-reference/`
- `governance/`
- `lifecycle/`
- `memory-quality-and-indexing/` — spec-doc quality, generated metadata and the post-save review
- `plugins-and-hooks/`
- `retrieval/`
- `template-authoring/` - placeholder gate, fill guidance, example drift guard and the authoring card
- `tooling-and-scripts/`
- `ux-hooks/`

---

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| tooling-and-scripts | tooling-and-scripts-ac-coverage-single-source-ratio | [M-013 -- AC_COVERAGE single-source ratio](tooling-and-scripts/ac-coverage-single-source-ratio.md) | The AC_COVERAGE advisory takes its total and evidence from one document, so a packet with recorded criteria is never scored as uncovered. | single |
| tooling-and-scripts | tooling-and-scripts-anchors-valid-nested-anchor | [475 -- ANCHORS_VALID nested anchor](tooling-and-scripts/anchors-valid-nested-anchor.md) | Strict validation passing the un-nested packet, failing it once an anchor opens inside another anchor and the finding text that names the nested anchors. | single |
| tooling-and-scripts | tooling-and-scripts-architecture-boundary-enforcement | [206 -- Architecture boundary enforcement](tooling-and-scripts/architecture-boundary-enforcement.md) | Shared neutrality and thin-wrapper-only enforcement. | single |
| tooling-and-scripts | 456 | [Canonical-first spec-root resolution](tooling-and-scripts/canonical-first-spec-root-resolution.md) | Canonical-first resolution preserves explicit paths, falls back to legacy reads, rejects divergent duplicates and touches neither live spec root. | single |
| tooling-and-scripts | tooling-and-scripts-cli-compact-and-completion | [449 -- CLI compact list-tools and completion generation](tooling-and-scripts/cli-compact-and-completion.md) | Manual check that the skill-advisor CLI exposes compact and names-only list-tools output without schemas, and generates parseable bash/zsh completion scripts. | single |
| tooling-and-scripts | tooling-and-scripts-cli-dist-freshness-guard | [429 -- CLI Dist-Freshness Guard Trip](tooling-and-scripts/cli-dist-freshness-guard.md) | A CLI shim refuses a stale dist entrypoint with exit 69, the dev-override env restores pass-through, and the trip is reversible. | single |
| tooling-and-scripts | tooling-and-scripts-cli-trusted-gate-refusal | [431 -- skill-advisor CLI Trusted-Gate Refusal](tooling-and-scripts/cli-trusted-gate-refusal.md) | The skill-advisor CLI trusted-mutation gate refuses untrusted commands with exit 64 before daemon contact; --trusted grants passage. | single |
| tooling-and-scripts | tooling-and-scripts-cli-warm-only-no-spawn | [428 -- CLI Warm-Only No-Spawn Behavior](tooling-and-scripts/cli-warm-only-no-spawn.md) | Manual check that a --warm-only CLI call against an absent daemon socket exits 75 with a backend-unavailable error and never cold-spawns a launcher or daemon. | single |
| tooling-and-scripts | tooling-and-scripts-code-standards-alignment | [089 -- Code standards alignment](tooling-and-scripts/code-standards-alignment.md) | Confirm standards conformance. | single |
| tooling-and-scripts | tooling-and-scripts-completion-verification-workflow | [233 -- Completion Verification Workflow](tooling-and-scripts/completion-verification-workflow.md) | Advisory handling for Level 1 specs, checklist gating for richer specs, and evidence-aware blocking statuses. | single |
| tooling-and-scripts | tooling-and-scripts-core-workflow-infrastructure | [240 -- Core Workflow Infrastructure](tooling-and-scripts/core-workflow-infrastructure.md) | The shared post-save review, scoring, and workflow helper modules through targeted regression suites. | single |
| tooling-and-scripts | tooling-and-scripts-debug-delegation-scaffold-generator | [DBG-SCAF-001 -- Debug-delegation scaffold generator + failure-threshold prompt rehearsal](tooling-and-scripts/debug-delegation-scaffold-generator.md) | scaffold-debug-delegation.sh generates a well-formed handoff from a failure trail, and the prompt never auto-dispatches @debug. | single |
| tooling-and-scripts | tooling-and-scripts-decision-worklist | [497 -- Decision worklist lists open decisions](tooling-and-scripts/decision-worklist.md) | The decision worklist lists unlinked, missing and empty operator decisions in verdict order, leaves out the resolved one, and counts each verdict. | single |
| tooling-and-scripts | 488 | [Graph metadata write guard through a linked specs root](tooling-and-scripts/graph-metadata-write-guard.md) | A backfill from a linked specs root writes graph metadata at the real track path, and a packet outside both workspaces is refused. | single |
| tooling-and-scripts | tooling-and-scripts-heavy-run-queue | [498 -- Heavy-run makes two runs take turns](tooling-and-scripts/heavy-run-queue.md) | heavy-run starts the second command only after the first one ended, stops a run at its limit, shows a pause and returns each command's own exit code. | single |
| tooling-and-scripts | tooling-and-scripts-heal-spec-docs-anchor-repair-dry-run | [469 -- Heal spec-docs anchor repair dry run](tooling-and-scripts/heal-spec-docs-anchor-repair-dry-run.md) | The duplicate-anchor rename, the questions opener move, the refusal for a questions pair inside another anchor and the guarantee that a dry run writes nothing. | single |
| tooling-and-scripts | tooling-and-scripts-heal-spec-docs-anchor-repair-apply | [470 -- Heal spec-docs anchor repair apply](tooling-and-scripts/heal-spec-docs-anchor-repair-apply.md) | The two anchor edits the apply writes, the byte-level diff those edits produce and the clean second run that follows. | single |
| tooling-and-scripts | tooling-and-scripts-heal-spec-docs-lane-modes | [471 -- Heal spec-docs lane modes](tooling-and-scripts/heal-spec-docs-lane-modes.md) | Dry run previews and apply writes anchor-wrap and continuity-placeholder actions; a packet with no SPECKIT_LEVEL marker is refused. | single |
| tooling-and-scripts | tooling-and-scripts-json-mode-hybrid-enrichment | [153 -- JSON mode structured summary hardening](tooling-and-scripts/json-mode-hybrid-enrichment.md) | The structured JSON summary contract for generate-context.js, including toolCalls/exchanges fields, file-backed JSON authority, and Wave 2 hardening. | single |
| tooling-and-scripts | tooling-and-scripts-json-primary-deprecation-posture | [154 -- JSON-primary deprecation posture](tooling-and-scripts/json-primary-deprecation-posture.md) | Routine saves prefer --json/--stdin, positional JSON file input stays supported on the same path, and guidance reflects the JSON-first contract. | single |
| tooling-and-scripts | tooling-and-scripts-main-agent-review-and-verdict-handoff | [M-004 -- Main-Agent Review and Verdict Handoff](tooling-and-scripts/main-agent-review-and-verdict-handoff.md) | This snippet preserves the canonical memory/spec-kit operator workflow for `M-004`. | single |
| tooling-and-scripts | tooling-and-scripts-markdown-link-integrity-guard | [Markdown link integrity guard](tooling-and-scripts/markdown-link-integrity-guard.md) | check-markdown-links.cjs and its --self-test record the baseline, and an injected broken link is named and counted before reverting. | single |
| tooling-and-scripts | tooling-and-scripts-module-header-compliance-via-verify-alignment-drift-py | [138 -- MODULE: header compliance via verify_alignment_drift.py](tooling-and-scripts/module-header-compliance-via-verify-alignment-drift-py.md) | Verify `verify_alignment_drift.py` returns 0 TS-MODULE-HEADER findings. | single |
| tooling-and-scripts | tooling-and-scripts-no-symlinks-in-lib-tree | [152 -- No symlinks in lib/ tree](tooling-and-scripts/no-symlinks-in-lib-tree.md) | The no-symlinks policy by confirming zero symlinks exist under runtime/lib/. It enforces the ARCHITECTURE.md 'No Symlinks in lib/ Tree' policy. | single |
| tooling-and-scripts | tooling-and-scripts-orphan-mcp-runtime-lifecycle-guardrails | [419 -- Orphan MCP Runtime Lifecycle Guardrails](tooling-and-scripts/orphan-mcp-runtime-lifecycle-guardrails.md) | Dry-run orphan MCP cleanup, preservation rules, LaunchAgent template lint, Claude cleanup syntax, and launcher idle-timeout discoverability. | single |
| tooling-and-scripts | tooling-and-scripts-orphan-sweep-stop-hook-activation | [425 -- Orphan Sweep Stop-Hook Activation](tooling-and-scripts/orphan-sweep-stop-hook-activation.md) | The Stop-hook orphan-sweep fallback stays off by default; the environment flag opt-in runs the full orphan sweeper. | single |
| tooling-and-scripts | tooling-and-scripts-orphan-sweep-temp-path-class | [487 -- Orphan Sweep Temp-Path Class](tooling-and-scripts/orphan-sweep-temp-path-class.md) | The temp-path orphan kill class, the Darwin session-tree pgrep fix and the advisor preserve rules, with a live dry run. | single |
| tooling-and-scripts | tooling-and-scripts-phase-command-workflow | [PHASE-005 -- Phase command workflow](tooling-and-scripts/phase-command-workflow.md) | Execute `/speckit:plan :with-phases` command in auto mode and verify 7-step workflow. | single |
| tooling-and-scripts | tooling-and-scripts-phase-detection-scoring | [PHASE-001 -- Phase detection scoring](tooling-and-scripts/phase-detection-scoring.md) | Run `recommend-level.sh --recommend-phases --json` on a high-complexity spec and verify scoring output. | single |
| tooling-and-scripts | tooling-and-scripts-phase-folder-creation | [PHASE-002 -- Phase folder creation](tooling-and-scripts/phase-folder-creation.md) | Run `create.sh "Test" --phase --level 3 --phases 3` and verify parent+children structure. | single |
| tooling-and-scripts | tooling-and-scripts-phase-system-knowledge-node | [236 -- Phase-System Knowledge Node](tooling-and-scripts/phase-system-knowledge-node.md) | The documented phase workflow aligns with the executable phase creation and recursive validation surfaces. | single |
| tooling-and-scripts | tooling-and-scripts-private-skill-commit-guard | [484 -- Private skill commit guard](tooling-and-scripts/private-skill-commit-guard.md) | The gate refusing a commit that stages a `local-*` skill path, the repair line it prints and the guarantee that a refused commit leaves history unchanged. | single |
| tooling-and-scripts | tooling-and-scripts-progressive-validation-for-spec-documents-pi-b2 | [062 -- Progressive validation for spec documents (PI-B2)](tooling-and-scripts/progressive-validation-for-spec-documents-pi-b2.md) | Confirm level 1-4 behavior. | single |
| tooling-and-scripts | tooling-and-scripts-recursive-phase-validation | [PHASE-003 -- Recursive phase validation](tooling-and-scripts/recursive-phase-validation.md) | Run `validate.sh --recursive` on a phase parent folder and verify per-phase results. | single |
| tooling-and-scripts | tooling-and-scripts-repo-era-report | [472 -- Repository era report](tooling-and-scripts/repo-era-report.md) | The v4 and v3 layout readings, the frontmatter, template and generated-metadata counts and the guarantee that the report writes nothing. | single |
| tooling-and-scripts | tooling-and-scripts-research-metadata-backfill | [271 -- Research metadata backfill](tooling-and-scripts/research-metadata-backfill.md) | Proving missing iteration metadata is created without rewriting already-complete folders. | single |
| tooling-and-scripts | tooling-and-scripts-review-packet-type-marker-gated-validation | [M-011 -- Review packet type marker-gated validation](tooling-and-scripts/review-packet-type-marker-gated-validation.md) | The SPECKIT_LEVEL review marker waives plan/tasks/implementation-summary and requires only the lean review record plus review-report. | single |
| tooling-and-scripts | tooling-and-scripts-runtime-family-count-census | [M-009 -- Runtime Family Count Census](tooling-and-scripts/runtime-family-count-census.md) | This snippet preserves the canonical memory/spec-kit operator workflow for `M-009`. | single |
| tooling-and-scripts | tooling-and-scripts-runtime-lineage-naming-parity | [M-010 -- Runtime Lineage Naming Parity](tooling-and-scripts/runtime-lineage-naming-parity.md) | This snippet preserves the canonical memory/spec-kit operator workflow for `M-010`. | single |
| tooling-and-scripts | tooling-and-scripts-session-capturing-pipeline-quality-coverage | [139 -- Session capturing pipeline quality](tooling-and-scripts/session-capturing-pipeline-quality-coverage.md) | Canonical coverage sourced from M-007 session-capturing closure verification. | single |
| tooling-and-scripts | tooling-and-scripts-session-capturing-pipeline-quality | [M-007 -- Session Capturing Pipeline Quality](tooling-and-scripts/session-capturing-pipeline-quality.md) | This snippet preserves the canonical memory/spec-kit operator workflow for `M-007`. | single |
| tooling-and-scripts | tooling-and-scripts-session-extraction-and-enrichment | [241 -- Session Extraction and Enrichment](tooling-and-scripts/session-extraction-and-enrichment.md) | Extractor loading, session enrichment, phase classification, and description enrichment behavior. | single |
| tooling-and-scripts | tooling-and-scripts-setup-native-module-health-and-mcp-installation | [243 -- Setup, Native Module Health, and MCP Installation](tooling-and-scripts/setup-native-module-health-and-mcp-installation.md) | Prerequisite checks, native-module diagnostics, and marker recording. | single |
| tooling-and-scripts | 464 | [Shared frontmatter value list](tooling-and-scripts/shared-frontmatter-value-list.md) | FRONTMATTER_VALUES prints one warning naming canonical values for an unknown contextType, stays silent on an alias, and exits 0. | single |
| tooling-and-scripts | tooling-and-scripts-sk-git-worktree-convention | [EX-041 -- sk-git worktree convention (wt/{NNNN}-{name} under .worktrees/)](tooling-and-scripts/sk-git-worktree-convention.md) | Creating a wt/{NNNN}-{name} branch in a .worktrees/{NNNN}-{name} directory and confirming the 4-digit global max+1 numbering rule. | single |
| tooling-and-scripts | tooling-and-scripts-source-dist-alignment-validation | [150 -- Source-dist alignment validation](tooling-and-scripts/source-dist-alignment-validation.md) | Verifying every dist/lib/*.js maps to a source .ts file. | single |
| tooling-and-scripts | 465 | [Source tag resolution](tooling-and-scripts/source-tag-resolution.md) | SOURCE_TAGS checks every [SOURCE: ...] citation, gives no warning when the cutoff moves back and skips with one line naming the cutoff otherwise. | single |
| tooling-and-scripts | tooling-and-scripts-spec-folder-detection-and-description | [242 -- Spec-Folder Detection and Description Metadata](tooling-and-scripts/spec-folder-detection-and-description.md) | Folder detection, alignment validation, subfolder resolution, and description generation. | single |
| tooling-and-scripts | tooling-and-scripts-spec-folder-literal-naming-cli-driven-slug | [PHASE-008 -- Spec-folder literal naming (CLI-driven slug proposal)](tooling-and-scripts/spec-folder-literal-naming-cli-driven-slug.md) | External CLI agents propose phase names with specific subject tokens, not generic placeholders, for an ambiguous spec task. | single |
| tooling-and-scripts | tooling-and-scripts-spec-folder-literal-naming-create-sh-fallback | [PHASE-006 -- Spec-folder literal naming (create.sh fallback)](tooling-and-scripts/spec-folder-literal-naming-create-sh-fallback.md) | create.sh emits a PROVIDE-DESCRIPTIVE-SLUG placeholder and stderr warning per phase child when --phase-names is omitted. | single |
| tooling-and-scripts | tooling-and-scripts-spec-folder-literal-naming-remediation-rule | [PHASE-009 -- Spec-folder literal naming (remediation rule via SKILL.md rule 20)](tooling-and-scripts/spec-folder-literal-naming-remediation-rule.md) | External CLI agents propose a remediation slug naming both the source and target component from a deep-review FAIL verdict. | single |
| tooling-and-scripts | tooling-and-scripts-spec-lifecycle-automation | [237 -- Spec Lifecycle Automation](tooling-and-scripts/spec-lifecycle-automation.md) | The lifecycle toolchain exposes recommendation, upgrade, completeness, completion, and archival entrypoints. | single |
| tooling-and-scripts | 492 | [Spec packet relocation and renumbering](tooling-and-scripts/spec-packet-relocation.md) | relocate.mjs dry run, refused move onto an archived number, applied renumber, exit 3, and rerun after a failed late step. | single |
| tooling-and-scripts | 495 | [Spec validation of archived packets](tooling-and-scripts/spec-validation-archive-reach.md) | validate.sh --recursive visiting an archived packet only when --include-archive is passed, and refusing that flag without --recursive. | single |
| tooling-and-scripts | tooling-and-scripts-spec-validation-rule-engine | [238 -- Spec Validation Rule Engine](tooling-and-scripts/spec-validation-rule-engine.md) | Compliant validation, warning escalation, and recursive phase validation behavior. | single |
| tooling-and-scripts | tooling-and-scripts-strict-validation-addons-continuity-freshness-and-evidence-markers | [272 -- Strict validation add-ons: continuity freshness and evidence markers](tooling-and-scripts/strict-validation-addons-continuity-freshness-and-evidence-markers.md) | Proving that strict validation checks continuity freshness and generated metadata and that the evidence-marker audit runs on its own. | single |
| tooling-and-scripts | 493 | [Sub-track proposal](tooling-and-scripts/sub-track-proposal.md) | suggest-subtracks.mjs prints a whole-track map for a flat track, withholds it below threshold, writes nothing. | single |
| tooling-and-scripts | tooling-and-scripts-template-compliance-contract-enforcement-blocks-non-compliant | [208 -- Template Compliance Contract Enforcement](tooling-and-scripts/template-compliance-contract-enforcement-blocks-non-compliant.md) | The 3-layer contract prevents non-compliant spec documents from passing strict validation. | single |
| tooling-and-scripts | tooling-and-scripts-template-compliance-contract-enforcement-produces-compliant | [181 -- Template Compliance Contract Enforcement](tooling-and-scripts/template-compliance-contract-enforcement-produces-compliant.md) | Verify that the 3-layer template compliance system prevents non-compliant spec documents from being created. | single |
| tooling-and-scripts | tooling-and-scripts-template-composition-system | [244 -- Template Composition System](tooling-and-scripts/template-composition-system.md) | Level-based packet generation and vocabulary invariance for the current template flow. | single |
| tooling-and-scripts | tooling-and-scripts-template-phrase-lint-blocked-commit | [473 -- Template phrase lint blocked commit](tooling-and-scripts/template-phrase-lint-blocked-commit.md) | The phrase lint gate refuses a commit staging an editor-fallback trigger phrase, prints its message, and leaves history unchanged. | single |
| tooling-and-scripts | tooling-and-scripts-template-phrase-lint-bypass | [474 -- Template phrase lint bypass](tooling-and-scripts/template-phrase-lint-bypass.md) | SPECKIT_SKIP_PHRASE_LINT lets one commit through the phrase gate, the linter reports the skip, and the bypass stays limited. | single |
| tooling-and-scripts | tooling-and-scripts-tree-thinning-for-spec-folder-consolidation-pi-b1 | [061 -- Tree thinning for spec folder consolidation (PI-B1)](tooling-and-scripts/tree-thinning-for-spec-folder-consolidation-pi-b1.md) | Confirm small-file merge thinning. | single |
| tooling-and-scripts | tooling-and-scripts-upgrade-legacy-apply-manifest | [467 -- Upgrade-legacy apply with manifest](tooling-and-scripts/upgrade-legacy-apply-manifest.md) | The recorded findings, the reversibility manifest in the git directory and the baseline the apply writes. | single |
| tooling-and-scripts | tooling-and-scripts-upgrade-legacy-dry-run | [466 -- Upgrade-legacy dry run](tooling-and-scripts/upgrade-legacy-dry-run.md) | The failing-packet report, the Downgrades section, the grouped detail, the repository era block and the guarantee that a dry run writes nothing. | single |
| tooling-and-scripts | tooling-and-scripts-upgrade-legacy-refusal-without-git | [468 -- Upgrade-legacy refusal without git](tooling-and-scripts/upgrade-legacy-refusal-without-git.md) | The stderr message, the exit code and the guarantee that a refused apply writes nothing. | single |
| tooling-and-scripts | tooling-and-scripts-validate-sh-dist-freshness-backstop | [455 -- validate.sh Dist-Freshness Backstop](tooling-and-scripts/validate-sh-dist-freshness-backstop.md) | validate.sh fails closed with exit 3 and a rebuild instruction when the compiled orchestrator is stale, and passes once rebuilt. | single |
| memory-quality-and-indexing | memory-quality-and-indexing-spec-folder-description-discovery-pi-b3 | [042 -- Spec folder description discovery (PI-B3)](memory-quality-and-indexing/spec-folder-description-discovery-pi-b3.md) | Confirm per-folder + aggregated routing. | single |
| memory-quality-and-indexing | memory-quality-and-indexing-description-json-batch-backfill-validation-pi-b3 | [131 -- Description.json batch backfill validation (PI-B3)](memory-quality-and-indexing/description-json-batch-backfill-validation-pi-b3.md) | Confirm batch-generated folder descriptions exist and conform to schema. | single |
| memory-quality-and-indexing | memory-quality-and-indexing-description-json-schema-field-validation | [132 -- description.json schema field validation](memory-quality-and-indexing/description-json-schema-field-validation.md) | Confirm per-folder description metadata matches schema contract. | single |
| memory-quality-and-indexing | memory-quality-and-indexing-post-save-quality-review | [155 -- Post-save quality review](memory-quality-and-indexing/post-save-quality-review.md) | The POST-SAVE QUALITY REVIEW block a JSON mode save prints reports SKIPPED for a packet-folder target, plus the reviewer suite. | single |
| memory-quality-and-indexing | memory-quality-and-indexing-spec-doc-structure-validator-and-continuity-frontmatter | [201 -- Spec-doc structure validator and continuity frontmatter](memory-quality-and-indexing/spec-doc-structure-validator-and-continuity-frontmatter.md) | The five fail-closed rules and the thin `_memory.continuity` block. | single |
| governance | governance-feature-flag-governance | [063 -- Feature flag governance](governance/feature-flag-governance.md) | Confirm governance policy conformance and the compiled-routing tri-state contract. | single |
| plugins-and-hooks | plugins-and-hooks-compaction-history-lookup | [Handoff History Lookup](plugins-and-hooks/compaction-history-lookup.md) | Manual scenario validating the bounded history lookup a handoff claim prints, its locator gates and its read-only CLI redemption. | single |
| plugins-and-hooks | hop-recall-baseline-conversation | [Hop recall baseline conversation](plugins-and-hooks/hop-recall-baseline-conversation.md) | This scenario records whether a session that claims a handoff note recovers a code the note left out when the history lookup CLI is hidden for the run. | single |
| plugins-and-hooks | hop-recall-conversation | [Hop recall conversation](plugins-and-hooks/hop-recall-conversation.md) | This scenario measures whether a session that claims a handoff note recovers a code the note left out, and whether it reaches for the history lookup unprompted. | single |
| plugins-and-hooks | plugins-and-hooks-packet-purpose-resume | [Packet purpose on resume](plugins-and-hooks/packet-purpose-resume.md) | The purpose row in the resume brief. | single |
| plugins-and-hooks | plugins-and-hooks-packet-purpose-relaunch | [Packet purpose on relaunch](plugins-and-hooks/packet-purpose-relaunch.md) | The purpose line that opens the handoff note Goal. | single |
| plugins-and-hooks | plugins-and-hooks-packet-purpose-claude-compaction | [Packet purpose after a Claude compaction](plugins-and-hooks/packet-purpose-claude-compaction.md) | The section that leads a Claude compaction recovery. | single |
| plugins-and-hooks | plugins-and-hooks-packet-purpose-pi-compaction | [Packet purpose after a Pi compaction](plugins-and-hooks/packet-purpose-pi-compaction.md) | The section that leads a Pi compaction message. | single |
| plugins-and-hooks | plugins-and-hooks-packet-purpose-save | [Packet purpose on save](plugins-and-hooks/packet-purpose-save.md) | The purpose field that a continuity save writes. | single |
| plugins-and-hooks | ask-surface-guard-live-conversation | [Ask-surface guard live conversation](plugins-and-hooks/ask-surface-guard-live-conversation.md) | A colour decision a real subject asks the operator lands in the runtime's question tool, with the guard sending a prose menu back where the runtime allows it. | conversation |
| plugins-and-hooks | ask-surface-guard-kill-switch-conversation | [Ask-surface guard kill-switch conversation](plugins-and-hooks/ask-surface-guard-kill-switch-conversation.md) | SYSTEM_ASK_SURFACE_DISABLED=1 stops every ask-surface guard from firing in a real interactive turn. | conversation |
| plugins-and-hooks | ask-surface-guard-no-false-positive-conversation | [Ask-surface guard no false positive conversation](plugins-and-hooks/ask-surface-guard-no-false-positive-conversation.md) | The ask-surface guard leaves an ordinary numbered summary alone in a real interactive turn. | conversation |
| plugins-and-hooks | plugins-and-hooks-completion-evidence-sentinel | [Completion Evidence Sentinel](plugins-and-hooks/completion-evidence-sentinel.md) | Manual scenario validating the system-completion-sentinel plugin and Stop hook advisory flow. | single |
| plugins-and-hooks | decision-capture-claude-hook | [Decision capture Claude hook](plugins-and-hooks/decision-capture-claude-hook.md) | One queued record per answered AskUserQuestion, the registry and mirror wiring, and the kill switch. | single |
| plugins-and-hooks | decision-capture-transcript-sweeps | [Decision capture transcript sweeps](plugins-and-hooks/decision-capture-transcript-sweeps.md) | Recovering answered questions from Claude and OpenCode sessions into the queue exactly once. | single |
| plugins-and-hooks | decision-capture-save-writer | [Decision capture save writer](plugins-and-hooks/decision-capture-save-writer.md) | Plan-only save writes nothing, full-auto save writes one decision row with its verbatim answer, and a repeat save changes no byte. | single |
| plugins-and-hooks | decision-capture-live-conversation | [Decision capture live conversation](plugins-and-hooks/decision-capture-live-conversation.md) | Decision capture across a timed live conversation, queue and nudge checks, two saves, compaction and restart. | conversation |
| plugins-and-hooks | decision-capture-kill-switch-conversation | [Decision capture kill-switch conversation](plugins-and-hooks/decision-capture-kill-switch-conversation.md) | The decision-capture kill switch leaves no queued answer and prints no Stop nudge. | conversation |
| plugins-and-hooks | decision-capture-sibling-reproof-conversation | [Decision capture sibling re-proof conversation](plugins-and-hooks/decision-capture-sibling-reproof-conversation.md) | This scenario re-proves hand-written table matching and mid-message chat questions in one live Claude Code conversation. | conversation |
| plugins-and-hooks | plugins-and-hooks-dist-freshness-guard | [Dist Freshness Guard](plugins-and-hooks/dist-freshness-guard.md) | Manual validation of the system-dist-freshness-guard OpenCode plugin dist staleness warning. | single |
| plugins-and-hooks | plugins-and-hooks-session-cleanup-plugin | [Session Cleanup Plugin](plugins-and-hooks/session-cleanup-plugin.md) | Manual scenario validating the session-cleanup OpenCode plugin startup guard and teardown sweep | single |
| plugins-and-hooks | plugins-and-hooks-spec-mutation-gate-enforce | [Spec Mutation Gate Enforce](plugins-and-hooks/spec-mutation-gate-enforce.md) | Manual scenario validating the system-spec-gate classify/enforce surfaces and deny predicate. | single |
| plugins-and-hooks | plugins-and-hooks-speckit-completion-exposer | [Speckit Completion Exposer](plugins-and-hooks/speckit-completion-exposer.md) | Manual scenario validating system-speckit-completion tool and Claude CLI shim parity. | single |
| plugins-and-hooks | session-handover-claude | [Claude Session Handover](plugins-and-hooks/session-handover-claude.md) | Scenarios for Claude context nudges, prepared handoffs, Stop arming, killer timeouts, wrapper relaunches, withdrawn hand-overs and the hop history. | single |
| plugins-and-hooks | session-handover-pi-opencode | [Pi and OpenCode Session Handover](plugins-and-hooks/session-handover-pi-opencode.md) | Automatable and live scenarios for the Pi and OpenCode session-handover adapters, including the hop history, withdrawn hand-overs and cancel. | single |
| plugins-and-hooks | session-handover-request-points | [Session handover request points](plugins-and-hooks/session-handover-request-points.md) | Which token point each runtime uses for its first handover request and its reminder. | single |
| plugins-and-hooks | subagent-handover | [Sub-agent handover](plugins-and-hooks/subagent-handover.md) | A nearly full sub-agent returns a note and that its parent continues the task in a fresh sub-agent. | single |
| plugins-and-hooks | session-handover-command-runtimes | [Codex Session Handover](plugins-and-hooks/session-handover-command-runtimes.md) | Automatable and live scenarios for the Codex session-handover adapter, the hop history and calling off a prepared hand-over. | single |
| plugins-and-hooks | session-handover-vibe | [Mistral Vibe Session Handover](plugins-and-hooks/session-handover-vibe.md) | Vibe automatic relaunch tier, operator-prompt withdraw of a hop, and the switch-off control that leaves the turn alone. | single |
| ux-hooks | ux-hooks-a-comment-hygiene-checker-baseline | [119-A -- Comment Hygiene — Checker Script Baseline](ux-hooks/comment-hygiene-checker-baseline.md) | The comment hygiene checker detects violations, passes allowed classes, honors escape hatches, and shows zero false positives. | single |
| ux-hooks | ux-hooks-b-comment-hygiene-claude-code-hook | [119-B -- Comment Hygiene — Claude Code PostToolUse Hook](ux-hooks/comment-hygiene-claude-code-hook.md) | The Claude Code PostToolUse hook fires on Write and Edit, warns on violations, exits 0 without blocking, and stays silent on clean files. | single |
| ux-hooks | ux-hooks-c-comment-hygiene-opencode-plugin | [119-C -- Comment Hygiene — OpenCode Plugin Injection + Pre-Commit Gate](ux-hooks/comment-hygiene-opencode-plugin.md) | OpenCode comment hygiene enforcement via the skill-advisor plugin at session start, backed by the git pre-commit gate. | single |
| ux-hooks | ux-hooks-cli-hook-transport-down-fail-open | [433 -- CLI Hook Transport-Down Fail-Open](ux-hooks/cli-hook-transport-down-fail-open.md) | The skill-advisor prompt hook exits 0 and never blocks when the daemon socket is absent, with a status line or brief. | single |
| ux-hooks | ux-hooks-goal-opencode-plugin | [454 -- Goal OpenCode plugin active-goal injection and status](ux-hooks/goal-opencode-plugin.md) | Manual scenario validating the local /goal-opencode OpenCode plugin, active-goal injection preview, prompt metadata, and restart boundary. | single |
| ux-hooks | ux-hooks-directive-lifecycle-dedup | [457 -- Cross-runtime directive-lifecycle dedup](ux-hooks/directive-lifecycle-dedup.md) | Lifecycle-scoped directive delivery through the canonical decision, runtime adapters, plugin and Pi seams, and native-host receipts. | single |
| feature-flag-reference | feature-flag-reference-runtime-config-contract | [223 -- Runtime Config Contract](feature-flag-reference/runtime-config-contract.md) | The runtime loader consumes only the active Section 1 keys, validates and normalizes configured values, and leaves documentation-only sections non-binding. | single |
| feature-flag-reference | feature-flag-reference-filter-config-contract | [224 -- Filter Config Contract](feature-flag-reference/filter-config-contract.md) | The content-filter loader honors file-backed pipeline settings, stage order, thresholds, and deep-merge fallback behavior. | single |
| feature-flag-reference | feature-flag-reference-authored-continuity-snapshot | [444 -- Authored Continuity Snapshot](feature-flag-reference/authored-continuity-snapshot.md) | Authored continuity snapshots are disabled by default, refresh only markdown artifacts when enabled, and create no memory rows. | single |
| feature-flag-reference | feature-flag-reference-completion-freshness-validator | [445 -- Completion Freshness Validator](feature-flag-reference/completion-freshness-validator.md) | Completion freshness is disabled by default, warns on stale continuity when enabled, and fails strict only in enforce mode. | single |
| lifecycle | lifecycle-speckit-autopilot-lifecycle | [453 -- Speckit autopilot lifecycle](lifecycle/speckit-autopilot-lifecycle.md) | Manual validation for the branch-preserved :autopilot/:unattended SpecKit command lifecycle. | single |
| retrieval | retrieval-session-recovery-spec-kit-resume | [190 -- Session recovery via /speckit:resume](retrieval/session-recovery-spec-kit-resume.md) | interrupted-session recovery via /speckit:resume for `190`. | single |
| retrieval | 489 | [Trigger lookup total candidates](retrieval/trigger-lookup-total-candidates.md) | trigger-index lookup reports the omitted candidate count when results are limited to two. | conversation |
| retrieval | 490 | [Stale trigger index fallback](retrieval/stale-index-fallback.md) | Finding a packet before the trigger index is rebuilt. | conversation |
| retrieval | 491 | [Ripgrep one row per file](retrieval/rg-flood-control.md) | Keeping the best row from each file visible and reporting repeated matches. | conversation |
| retrieval | 494 | [Ripgrep archive search](retrieval/rg-archive-search.md) | rg-wrapper.mjs leaving archived packets out by default and, with --include-archive, marking each archived hit and listing matching archived metadata files. | single |
| template-authoring | template-authoring-placeholder-token-warning-while-draft | [476 -- Placeholder token warning while Draft](template-authoring/placeholder-token-warning-while-draft.md) | A v2.3-or-later scaffold keeps an unfilled value token as a warning and still passes strict validation while its status is Draft. | single |
| template-authoring | template-authoring-placeholder-token-error-after-draft | [477 -- Placeholder token error after Draft](template-authoring/placeholder-token-error-after-draft.md) | The same v2.4 packet fails strict validation once its status leaves Draft with a value token still unfilled. | single |
| template-authoring | template-authoring-placeholder-gate-legacy-stamp-unchanged | [478 -- Placeholder gate unchanged for a v2.2 doc](template-authoring/placeholder-gate-legacy-stamp-unchanged.md) | A packet stamped v2.2 keeps the placeholder error it always had, even while its status is Draft. | single |
| template-authoring | template-authoring-example-drift-guard-catches-leak | [479 -- Example drift guard catches a leaked description](template-authoring/example-drift-guard-catches-leak.md) | The example drift guard passes a clean tree and fails a copy whose description holds a leaked comment tail. | single |
| template-authoring | template-authoring-golden-render-all-levels | [480 -- Golden render of every level](template-authoring/golden-render-all-levels.md) | Every level renders to the stored golden snapshots and that each document keeps its frozen anchor count. | single |
| template-authoring | template-authoring-authoring-card-router-intents | [481 -- Authoring card loaded by five intents](template-authoring/authoring-card-router-intents.md) | The PLAN, IMPLEMENT, INTAKE, TEMPLATE_AUTHORING and WRITE intents load the authoring card and leave the long guide on demand. | single |
| template-authoring | template-authoring-authoring-card-sync-guard | [482 -- Authoring card sync guard](template-authoring/authoring-card-sync-guard.md) | The card sync guard passes the changed tree and fails a disposable copy whose card is missing. | single |
| template-authoring | template-authoring-level-1-packet-authored-from-card | [483 -- Level 1 packet authored from the card](template-authoring/level-1-packet-authored-from-card.md) | A cli-pi DeepSeek V4.1 Flash max worker can scaffold and fill a Level 1 packet from the authoring card alone, with strict validation passing and no token left. | single |
| template-authoring | template-authoring-measured-behavior-warns-unfilled | [485 -- Measured behavior warns when unfilled](template-authoring/measured-behavior-warns-unfilled.md) | A fresh v2.4 scaffold with its measured-behavior block left open reports MEASURED_BEHAVIOR as a warning and still passes strict validation. | single |
| template-authoring | template-authoring-draft-auto-repair-rewrites-derived | [486 -- Draft auto-repair rewrites derived metadata](template-authoring/draft-auto-repair-rewrites-derived.md) | A strict run on a Draft packet with stale derived metadata repairs it once and names the rewritten file, and that the off switch leaves the packet failing. | single |
| template-authoring | template-authoring-decision-carried-by-warns-unlinked | [496 -- Decision carried by warns when unlinked](template-authoring/decision-carried-by-warns-unlinked.md) | A decision record with an unlinked row and a missing-doc row reports DECISION_CARRIED_BY as a warning and still passes strict validation. | single |

Scenarios: 128 across 9 categories. Next free ID: M-001.
<!-- playbook-index:end -->

## 1. OVERVIEW

This playbook is the operator-facing manual validation directory for the `system-spec-kit` engine: validation and its rules, templates and level contracts, scaffolding and `create.sh`, the continuity writer and `generate-context`, generated graph metadata and `description.json`, derived-packet repair, phase decomposition, spec-folder discovery, the surviving hooks and plugins. It preserves each scenario's original ID and links every entry to a dedicated file carrying the full execution contract.

### What This Playbook No Longer Covers

The memory MCP server was removed, and every scenario that validated it went with it: the 41 tools, the daemon and launcher, the database, embeddings, vector and BM25 search, the causal graph, checkpoints, retention, ingestion, query intelligence, evaluation dashboards and ablations. No scenario below asks an operator to start a memory daemon or call a memory tool.

Where a surviving scenario used to open with a daemon prerequisite or close with a memory-tool verification, the successor is named in the scenario file itself:

| Retired step | Successor |
|---|---|
| Start the memory daemon before the run | Nothing to start. For the one daemon that remains, `node .skilled/bin/skill-advisor.cjs advisor_status --workspace-root "$PWD" --format json` reports health |
| `memory_match_triggers(prompt)` to surface context | `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs "<prompt>"` |
| `memory_search` / `memory_context` to find evidence | The ripgrep recipes in `references/retrieval/retrieval-conventions.md` §2 |
| `memory_save` to persist the run | The packet-local continuity writer and `runtime/cli/continuity/generate-context.ts` |

Scenario counts are derived by the runner from the walked tree; do not hand-maintain them here.

### Realistic Test Model

These manual tests should mimic real user behavior, not just isolated command execution. The preferred execution shape is:

1. A realistic user request is given to an orchestrator.
2. The orchestrator decides whether to work locally, delegate to sub-agents, or invoke another CLI/runtime.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

### What The Feature Files Should Explain

- The realistic user request that should trigger the behavior
- The orchestrator brief or agent-facing prompt that should drive the test
- The expected execution process, including delegation or external CLI use when relevant
- The desired user-visible outcome, not just the internal tool output
- The implementation or regression-test anchors that justify the scenario

---

## 2. GLOBAL PRECONDITIONS

1. Working directory is project root.
2. The `system-spec-kit` package builds: a stale compiled validation orchestrator makes `validate.sh` exit 3 with no rule output at all.
3. Spec-folder scripts are executable and reachable through `realpath` when they are reached through the `.opencode` compatibility root, whose entries are symlinks.
4. Manual execution logging is enabled (terminal transcript capture).
5. Scenarios that write into a spec folder run against a scratch packet, never a live one.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- Command transcript
- User request used
- Orchestrator or agent-facing prompt used
- Delegation or runtime-routing notes when applicable
- Output snippets
- Final user-facing response or outcome summary
- Artifact path or output reference
- Scenario verdict with rationale

---

## 4. DETERMINISTIC COMMAND NOTATION

- CLI commands shown as `<tool> <subcommand> [args]`.
- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>`.
- `->` separates sequential steps.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

### Inputs Required

1. `manual-testing-playbook.md`
2. Referenced per-scenario files under `manual-testing-playbook/<category>/`
3. Scenario execution evidence
4. Feature-to-scenario coverage map
5. Triage notes for all non-pass outcomes

### Scenario Acceptance Rules

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output, or a critical check failed
- `SKIP`: a specific sandbox or runtime blocker prevents execution

### Feature Verdict Rules

- `PASS`: all mapped scenarios for the feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Hard rule: any critical-path scenario `FAIL` forces the feature verdict to `FAIL`.

### Release Readiness Rule

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-scenario files.
4. No unresolved blocking triage item remains.

### Destructive Scenario Rules

- Scenarios that delete or rewrite files on disk MUST run on non-production data only.
- Before executing, verify the affected resource can be rebuilt from scratch.
- Never run destructive scenarios in parallel with other scenarios that depend on the same resource.

### Root-vs-Feature Rule

Keep global verdict logic in the root playbook. Put feature-specific acceptance caveats in the matching per-scenario file.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

This section records coordinator/worker utilization guidance for assembling or reviewing playbook bundles. It is not a runtime support matrix and does not, by itself, prove feature parity for any CLI.

### Operational Rules

1. Probe runtime capacity at start.
2. Reserve one coordinator.
3. Saturate the remaining worker slots.
4. Pre-assign explicit scenario IDs, per-scenario files, and ranges to each wave before execution.
5. Run destructive scenarios in dedicated sandbox-only waves.
6. Record the utilization table and evidence paths in the final report.

### What Belongs In Per-Scenario Files

- Real user requests
- Orchestrator prompts
- Expected delegation or alternate-CLI routing
- Desired user-visible outcomes
- Isolation constraints or acceptance caveats that do not apply globally

---

## 7. SCENARIO DIRECTORY

Every row links a scenario file that exists on disk. The **Catalog Entry** column doubles as the feature-catalog cross-reference index; `—` means the scenario validates a surface the catalog does not carry a leaf for.

### 7.1 Tooling and Scripts

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| M-013 | AC_COVERAGE single-source ratio | [M-013](tooling-and-scripts/ac-coverage-single-source-ratio.md) | — |
| 475 | ANCHORS_VALID nested anchor | [475](tooling-and-scripts/anchors-valid-nested-anchor.md) | [anchor-integrity-and-nesting-check](../references/feature-catalog/features--validation.md#anchor-integrity-and-nesting-check) |
| 206 | Architecture boundary enforcement | [206](tooling-and-scripts/architecture-boundary-enforcement.md) | [architecture-boundary-enforcement](../references/feature-catalog/features--code-guards.md#architecture-boundary-enforcement) |
| 456 | Canonical-first spec-root resolution | [456](tooling-and-scripts/canonical-first-spec-root-resolution.md) | [canonical-first-spec-root-resolution](../references/feature-catalog/features--folders-and-tracks.md#canonical-first-spec-root-resolution) |
| 449 | CLI compact list-tools and completion generation | [449](tooling-and-scripts/cli-compact-and-completion.md) | [skill-advisor-cli-daemon-backed-surface](../references/feature-catalog/features--runtime-services.md#daemon-backed-skill-advisor-cli-surface) |
| 429 | CLI dist-freshness guard trip | [429](tooling-and-scripts/cli-dist-freshness-guard.md) | [dist-freshness-enforcement](../references/feature-catalog/features--code-guards.md#dist-freshness-enforcement) |
| 431 | skill-advisor CLI trusted-gate refusal | [431](tooling-and-scripts/cli-trusted-gate-refusal.md) | [skill-advisor-cli-daemon-backed-surface](../references/feature-catalog/features--runtime-services.md#daemon-backed-skill-advisor-cli-surface) |
| 428 | CLI warm-only no-spawn behavior | [428](tooling-and-scripts/cli-warm-only-no-spawn.md) | [cli-runtime-warm-only-fallbacks](../references/feature-catalog/features--runtime-services.md#cli-hook-fallbacks-and-plugin-bridges) |
| 089 | Code standards alignment | [089](tooling-and-scripts/code-standards-alignment.md) | [code-standards-alignment](../references/feature-catalog/features--code-guards.md#code-standards-alignment) |
| 233 | Completion verification workflow | [233](tooling-and-scripts/completion-verification-workflow.md) | [completion-verification-workflow](../references/feature-catalog/features--validation.md#completion-verification-workflow) |
| 240 | Core workflow infrastructure | [240](tooling-and-scripts/core-workflow-infrastructure.md) | [core-workflow-infrastructure](../references/feature-catalog/features--lifecycle-and-decisions.md#core-workflow-infrastructure) |
| DBG-SCAF-001 | Debug-delegation scaffold generator | [DBG-SCAF-001](tooling-and-scripts/debug-delegation-scaffold-generator.md) | [debug-delegation-scaffold-generator](../references/feature-catalog/features--runtime-services.md#debug-delegation-scaffold-generator) |
| 497 | Decision worklist lists open decisions | [497](tooling-and-scripts/decision-worklist.md) | [decision-worklist](../references/feature-catalog/features--lifecycle-and-decisions.md#decision-worklist) |
| 488 | Graph metadata write guard through a linked specs root | [488](tooling-and-scripts/graph-metadata-write-guard.md) | [graph-metadata-write-guard](../references/feature-catalog/features--repair-and-upgrade.md#graph-metadata-write-guard) |
| 498 | Heavy-run makes two runs take turns | [498](tooling-and-scripts/heavy-run-queue.md) | [heavy-run-queue](../references/feature-catalog/features--runtime-services.md#heavy-run-queue) |
| 469 | Heal spec-docs anchor repair dry run | [469](tooling-and-scripts/heal-spec-docs-anchor-repair-dry-run.md) | [heal-spec-docs-anchor-repair](../references/feature-catalog/features--repair-and-upgrade.md#heal-spec-docs-anchor-repair) |
| 470 | Heal spec-docs anchor repair apply | [470](tooling-and-scripts/heal-spec-docs-anchor-repair-apply.md) | [heal-spec-docs-anchor-repair](../references/feature-catalog/features--repair-and-upgrade.md#heal-spec-docs-anchor-repair) |
| 471 | Heal spec-docs lane modes | [471](tooling-and-scripts/heal-spec-docs-lane-modes.md) | [heal-spec-docs-lane-modes](../references/feature-catalog/features--repair-and-upgrade.md#heal-spec-docs-lane-modes) |
| 153 | JSON mode structured summary hardening (retired: a save renders no memory file) | [153](tooling-and-scripts/json-mode-hybrid-enrichment.md) | [json-mode-hybrid-enrichment](../references/feature-catalog/features--session-input.md#json-mode-structured-summary-hardening) |
| 154 | JSON-primary deprecation posture | [154](tooling-and-scripts/json-primary-deprecation-posture.md) | [json-primary-deprecation-posture](../references/feature-catalog/features--session-input.md#json-primary-deprecation-posture) |
| M-004 | Main-agent review and verdict handoff | [M-004](tooling-and-scripts/main-agent-review-and-verdict-handoff.md) | — |
| 420 | Markdown link integrity guard | [420](tooling-and-scripts/markdown-link-integrity-guard.md) | [markdown-link-integrity-guard](../references/feature-catalog/features--code-guards.md#markdown-link-integrity-guard) |
| 138 | MODULE header compliance via verify_alignment_drift.py | [138](tooling-and-scripts/module-header-compliance-via-verify-alignment-drift-py.md) | [code-standards-alignment](../references/feature-catalog/features--code-guards.md#code-standards-alignment) |
| 152 | No symlinks in lib/ tree | [152](tooling-and-scripts/no-symlinks-in-lib-tree.md) | [architecture-boundary-enforcement](../references/feature-catalog/features--code-guards.md#architecture-boundary-enforcement) |
| 419 | Orphan MCP runtime lifecycle guardrails | [419](tooling-and-scripts/orphan-mcp-runtime-lifecycle-guardrails.md) | [orphan-mcp-sweeper-and-launchagent-template](../references/feature-catalog/features--runtime-services.md#orphan-mcp-sweeper-and-launchagent-template) |
| 425 | Orphan sweep stop-hook activation | [425](tooling-and-scripts/orphan-sweep-stop-hook-activation.md) | [orphan-sweep-stop-hook-activation](../references/feature-catalog/features--runtime-services.md#orphan-sweep-stop-hook-activation) |
| 487 | Orphan sweep temp-path class | [487](tooling-and-scripts/orphan-sweep-temp-path-class.md) | [orphan-mcp-sweeper-and-launchagent-template](../references/feature-catalog/features--runtime-services.md#orphan-mcp-sweeper-and-launchagent-template) |
| PHASE-005 | Phase command workflow | [PHASE-005](tooling-and-scripts/phase-command-workflow.md) | [phase-system-knowledge-node](../references/feature-catalog/features--lifecycle-and-decisions.md#phase-system-knowledge-node) |
| PHASE-001 | Phase detection scoring | [PHASE-001](tooling-and-scripts/phase-detection-scoring.md) | [phase-system-knowledge-node](../references/feature-catalog/features--lifecycle-and-decisions.md#phase-system-knowledge-node) |
| PHASE-002 | Phase folder creation | [PHASE-002](tooling-and-scripts/phase-folder-creation.md) | [spec-lifecycle-automation](../references/feature-catalog/features--lifecycle-and-decisions.md#spec-lifecycle-automation) |
| 236 | Phase-system knowledge node | [236](tooling-and-scripts/phase-system-knowledge-node.md) | [phase-system-knowledge-node](../references/feature-catalog/features--lifecycle-and-decisions.md#phase-system-knowledge-node) |
| 484 | Private skill commit guard | [484](tooling-and-scripts/private-skill-commit-guard.md) | — |
| 062 | Progressive validation for spec documents | [062](tooling-and-scripts/progressive-validation-for-spec-documents-pi-b2.md) | [progressive-validation-for-spec-documents](../references/feature-catalog/features--validation.md#progressive-validation-for-spec-documents) |
| PHASE-003 | Recursive phase validation | [PHASE-003](tooling-and-scripts/recursive-phase-validation.md) | [spec-validation-rule-engine](../references/feature-catalog/features--validation.md#spec-validation-rule-engine) |
| 472 | Repository era report | [472](tooling-and-scripts/repo-era-report.md) | [repo-era-report](../references/feature-catalog/features--repair-and-upgrade.md#repository-era-report) |
| 271 | Research metadata backfill | [271](tooling-and-scripts/research-metadata-backfill.md) | [research-metadata-backfill](../references/feature-catalog/features--repair-and-upgrade.md#research-metadata-backfill) |
| M-011 | Review packet type marker-gated validation | [M-011](tooling-and-scripts/review-packet-type-marker-gated-validation.md) | [spec-validation-rule-engine](../references/feature-catalog/features--validation.md#spec-validation-rule-engine) |
| M-009 | Runtime family count census | [M-009](tooling-and-scripts/runtime-family-count-census.md) | — |
| M-010 | Runtime lineage naming parity | [M-010](tooling-and-scripts/runtime-lineage-naming-parity.md) | — |
| 139 | Session capturing pipeline quality (coverage) | [139](tooling-and-scripts/session-capturing-pipeline-quality-coverage.md) | [session-capturing-pipeline-quality](../references/feature-catalog/features--session-capture.md#session-capturing-pipeline-quality) |
| M-007 | Session capturing pipeline quality | [M-007](tooling-and-scripts/session-capturing-pipeline-quality.md) | [session-capturing-pipeline-quality](../references/feature-catalog/features--session-capture.md#session-capturing-pipeline-quality) |
| 241 | Session extraction and enrichment | [241](tooling-and-scripts/session-extraction-and-enrichment.md) | [session-extraction-and-enrichment](../references/feature-catalog/features--session-capture.md#session-extraction-and-enrichment) |
| 243 | Setup, native module health and prerequisite validation | [243](tooling-and-scripts/setup-native-module-health-and-mcp-installation.md) | [setup-native-module-health-and-mcp-installation](../references/feature-catalog/features--runtime-services.md#setup-native-module-health-and-prerequisite-validation) |
| 464 | Shared frontmatter value list | [464](tooling-and-scripts/shared-frontmatter-value-list.md) | [shared-frontmatter-value-list](../references/feature-catalog/features--templates-and-frontmatter.md#shared-frontmatter-value-list) |
| EX-041 | sk-git worktree convention | [EX-041](tooling-and-scripts/sk-git-worktree-convention.md) | [sk-git-worktree-convention](../references/feature-catalog/features--code-guards.md#sk-git-numbered-worktree-convention) |
| 150 | Source-dist alignment validation | [150](tooling-and-scripts/source-dist-alignment-validation.md) | [source-dist-alignment-enforcement](../references/feature-catalog/features--code-guards.md#source-dist-alignment-enforcement) |
| 465 | Source tag resolution | [465](tooling-and-scripts/source-tag-resolution.md) | [source-tag-resolution](../references/feature-catalog/features--session-input.md#source-tag-resolution) |
| 242 | Spec-folder detection and description metadata | [242](tooling-and-scripts/spec-folder-detection-and-description.md) | [spec-folder-detection-and-description](../references/feature-catalog/features--folders-and-tracks.md#spec-folder-detection-and-description-metadata) |
| PHASE-008 | Spec-folder literal naming (CLI-driven slug) | [PHASE-008](tooling-and-scripts/spec-folder-literal-naming-cli-driven-slug.md) | [spec-folder-literal-naming-ai-derived-slugs](../references/feature-catalog/features--folders-and-tracks.md#spec-folder-literal-naming-ai-derived-slugs) |
| PHASE-006 | Spec-folder literal naming (create.sh fallback) | [PHASE-006](tooling-and-scripts/spec-folder-literal-naming-create-sh-fallback.md) | [spec-folder-literal-naming-create-sh-fallback](../references/feature-catalog/features--folders-and-tracks.md#spec-folder-literal-naming-createsh-fallback) |
| PHASE-009 | Spec-folder literal naming (remediation rule) | [PHASE-009](tooling-and-scripts/spec-folder-literal-naming-remediation-rule.md) | [spec-folder-literal-naming-ai-derived-slugs](../references/feature-catalog/features--folders-and-tracks.md#spec-folder-literal-naming-ai-derived-slugs) |
| 237 | Spec lifecycle automation | [237](tooling-and-scripts/spec-lifecycle-automation.md) | [spec-lifecycle-automation](../references/feature-catalog/features--lifecycle-and-decisions.md#spec-lifecycle-automation) |
| 492 | Spec packet relocation and renumbering | [492](tooling-and-scripts/spec-packet-relocation.md) | [spec-packet-relocation](../references/feature-catalog/features--folders-and-tracks.md#spec-packet-relocation) |
| 495 | Spec validation of archived packets | [495](tooling-and-scripts/spec-validation-archive-reach.md) | [spec-validation-rule-engine](../references/feature-catalog/features--validation.md#spec-validation-rule-engine) |
| 238 | Spec validation rule engine | [238](tooling-and-scripts/spec-validation-rule-engine.md) | [spec-validation-rule-engine](../references/feature-catalog/features--validation.md#spec-validation-rule-engine) |
| 272 | Strict validation add-ons | [272](tooling-and-scripts/strict-validation-addons-continuity-freshness-and-evidence-markers.md) | [strict-validation-addons](../references/feature-catalog/features--validation.md#strict-validation-add-ons-continuity-freshness-and-evidence-markers) |
| 493 | Sub-track proposal | [493](tooling-and-scripts/sub-track-proposal.md) | [sub-track-proposal](../references/feature-catalog/features--lifecycle-and-decisions.md#sub-track-proposal) |
| 208 | Template compliance contract blocks non-compliant | [208](tooling-and-scripts/template-compliance-contract-enforcement-blocks-non-compliant.md) | [template-compliance-contract-enforcement](../references/feature-catalog/features--templates-and-frontmatter.md#template-compliance-contract-enforcement) |
| 181 | Template compliance contract produces compliant | [181](tooling-and-scripts/template-compliance-contract-enforcement-produces-compliant.md) | [template-compliance-contract-enforcement](../references/feature-catalog/features--templates-and-frontmatter.md#template-compliance-contract-enforcement) |
| 244 | Template composition system | [244](tooling-and-scripts/template-composition-system.md) | [template-composition-system](../references/feature-catalog/features--templates-and-frontmatter.md#template-composition-system) |
| 473 | Template phrase lint blocked commit | [473](tooling-and-scripts/template-phrase-lint-blocked-commit.md) | [template-phrase-lint-commit-gate](../references/feature-catalog/features--templates-and-frontmatter.md#template-phrase-lint-commit-gate) |
| 474 | Template phrase lint bypass | [474](tooling-and-scripts/template-phrase-lint-bypass.md) | [template-phrase-lint-commit-gate](../references/feature-catalog/features--templates-and-frontmatter.md#template-phrase-lint-commit-gate) |
| 061 | Tree thinning for spec folder consolidation | [061](tooling-and-scripts/tree-thinning-for-spec-folder-consolidation-pi-b1.md) | [tree-thinning-for-spec-folder-consolidation](../references/feature-catalog/features--session-input.md#tree-thinning-for-spec-folder-consolidation) |
| 467 | Upgrade-legacy apply with manifest | [467](tooling-and-scripts/upgrade-legacy-apply-manifest.md) | [upgrade-legacy-reversibility-manifest](../references/feature-catalog/features--repair-and-upgrade.md#upgrade-legacy-reversibility-manifest-and-refusals) |
| 466 | Upgrade-legacy dry run | [466](tooling-and-scripts/upgrade-legacy-dry-run.md) | [upgrade-legacy-downgrades-report](../references/feature-catalog/features--repair-and-upgrade.md#upgrade-legacy-downgrades-and-grouped-detail) |
| 468 | Upgrade-legacy refusal without git | [468](tooling-and-scripts/upgrade-legacy-refusal-without-git.md) | [upgrade-legacy-reversibility-manifest](../references/feature-catalog/features--repair-and-upgrade.md#upgrade-legacy-reversibility-manifest-and-refusals) |
| 455 | validate.sh dist-freshness backstop | [455](tooling-and-scripts/validate-sh-dist-freshness-backstop.md) | [dist-freshness-enforcement](../references/feature-catalog/features--code-guards.md#dist-freshness-enforcement) |

### 7.2 Doctor Command Scenarios

Doctor command scenarios for system-spec-kit now live in the [system-skilled-doctor playbook](../../system-skilled-doctor/manual-testing-playbook/manual-testing-playbook.md).

### 7.3 Spec-Doc Quality and Metadata

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| 042 | Spec folder description discovery | [042](memory-quality-and-indexing/spec-folder-description-discovery-pi-b3.md) | [spec-folder-description-discovery](../references/feature-catalog/features--memory-lifecycle-and-maintenance.md#spec-folder-description-discovery) |
| 131 | description.json batch backfill validation | [131](memory-quality-and-indexing/description-json-batch-backfill-validation-pi-b3.md) | [spec-folder-description-discovery](../references/feature-catalog/features--memory-lifecycle-and-maintenance.md#spec-folder-description-discovery) |
| 132 | description.json schema field validation | [132](memory-quality-and-indexing/description-json-schema-field-validation.md) | [spec-folder-description-discovery](../references/feature-catalog/features--memory-lifecycle-and-maintenance.md#spec-folder-description-discovery) |
| 155 | Post-save quality review | [155](memory-quality-and-indexing/post-save-quality-review.md) | [post-save-quality-review](../references/feature-catalog/features--memory-lifecycle-and-maintenance.md#post-save-quality-review) |
| 201 | Spec-doc structure validator and continuity frontmatter | [201](memory-quality-and-indexing/spec-doc-structure-validator-and-continuity-frontmatter.md) | [spec-doc-structure-validator](../references/feature-catalog/features--memory-lifecycle-and-maintenance.md#spec-doc-structure-validator) |

### 7.4 Governance

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| 063 | Feature flag governance | [063](governance/feature-flag-governance.md) | [feature-flag-governance](../references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) |

### 7.5 Plugins and Hooks

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| compaction-history-lookup | Handoff history lookup: fresh locator, missing or stale locator, unsupported runtime, printed command and the 24-hour TTL | [compaction-history-lookup](plugins-and-hooks/compaction-history-lookup.md) | [compaction-history-lookup](../references/feature-catalog/features--context-and-retrieval.md#handoff-history-lookup) |
| hop-recall-baseline-conversation | Hop recall baseline conversation: the same hop with the lookup CLI hidden, recording whether a receiver recovers a code the handoff note left out | [hop-recall-baseline-conversation](plugins-and-hooks/hop-recall-baseline-conversation.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |
| hop-recall-conversation | Hop recall conversation: a receiver claims a handoff note that omits a code, and whether it reaches for the history lookup unprompted is recorded | [hop-recall-conversation](plugins-and-hooks/hop-recall-conversation.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |
| packet-purpose-resume | Packet purpose on resume: the brief's Purpose row quotes the packet, its phase parent or its goal.md, and is left out when none states one | [packet-purpose-resume](plugins-and-hooks/packet-purpose-resume.md) | [packet-purpose-carry](../references/feature-catalog/features--context-and-retrieval.md#packet-purpose-carry) |
| packet-purpose-relaunch | Packet purpose on relaunch: the handoff note's Goal opens with the purpose line | [packet-purpose-relaunch](plugins-and-hooks/packet-purpose-relaunch.md) | [packet-purpose-carry](../references/feature-catalog/features--context-and-retrieval.md#packet-purpose-carry) |
| packet-purpose-claude-compaction | Packet purpose after a Claude compaction: the recovered context opens with the purpose and problem lines | [packet-purpose-claude-compaction](plugins-and-hooks/packet-purpose-claude-compaction.md) | [packet-purpose-carry](../references/feature-catalog/features--context-and-retrieval.md#packet-purpose-carry) |
| packet-purpose-pi-compaction | Packet purpose after a Pi compaction: the injected message carries the same section, from a subfolder too | [packet-purpose-pi-compaction](plugins-and-hooks/packet-purpose-pi-compaction.md) | [packet-purpose-carry](../references/feature-catalog/features--context-and-retrieval.md#packet-purpose-carry) |
| packet-purpose-save | Packet purpose on save: the continuity block stores packet_purpose | [packet-purpose-save](plugins-and-hooks/packet-purpose-save.md) | [packet-purpose-carry](../references/feature-catalog/features--context-and-retrieval.md#packet-purpose-carry) |
| ask-surface-guard-live-conversation | Ask-surface guard live conversation: a live colour decision reaches the question tool on Claude Code, OpenCode and Pi, with the guard's fires counted | [ask-surface-guard-live-conversation](plugins-and-hooks/ask-surface-guard-live-conversation.md) | [ask-surface-guard](../references/feature-catalog/features--ux-hooks.md#ask-surface-guard) |
| ask-surface-guard-kill-switch-conversation | Ask-surface guard kill-switch conversation: SYSTEM_ASK_SURFACE_DISABLED=1 leaves no guard fire | [ask-surface-guard-kill-switch-conversation](plugins-and-hooks/ask-surface-guard-kill-switch-conversation.md) | [ask-surface-guard](../references/feature-catalog/features--ux-hooks.md#ask-surface-guard) |
| ask-surface-guard-no-false-positive-conversation | Ask-surface guard no false positive: a numbered summary records no fire | [ask-surface-guard-no-false-positive-conversation](plugins-and-hooks/ask-surface-guard-no-false-positive-conversation.md) | [ask-surface-guard](../references/feature-catalog/features--ux-hooks.md#ask-surface-guard) |
| completion-evidence-sentinel | Completion evidence sentinel | [completion-evidence-sentinel](plugins-and-hooks/completion-evidence-sentinel.md) | — |
| decision-capture-claude-hook | Decision capture Claude hook: one queued record per answered AskUserQuestion, registry and mirror wiring, kill switch | [decision-capture-claude-hook](plugins-and-hooks/decision-capture-claude-hook.md) | [operator-decision-capture](../references/feature-catalog/features--ux-hooks.md#operator-decision-capture) |
| decision-capture-transcript-sweeps | Decision capture transcript sweeps for Claude and OpenCode, each answer queued once | [decision-capture-transcript-sweeps](plugins-and-hooks/decision-capture-transcript-sweeps.md) | [operator-decision-capture](../references/feature-catalog/features--ux-hooks.md#operator-decision-capture) |
| decision-capture-save-writer | Decision capture save writer: plan-only writes nothing, full-auto writes one row and its verbatim answer, a repeat save changes no byte | [decision-capture-save-writer](plugins-and-hooks/decision-capture-save-writer.md) | [operator-decision-capture](../references/feature-catalog/features--ux-hooks.md#operator-decision-capture) |
| decision-capture-live-conversation | Decision capture live conversation: timed queue, nudge, save, compaction and restart checks across four runtimes | [decision-capture-live-conversation](plugins-and-hooks/decision-capture-live-conversation.md) | [operator-decision-capture](../references/feature-catalog/features--ux-hooks.md#operator-decision-capture) |
| decision-capture-kill-switch-conversation | Decision capture kill-switch conversation: disabled capture leaves no queue file or Stop nudge | [decision-capture-kill-switch-conversation](plugins-and-hooks/decision-capture-kill-switch-conversation.md) | [operator-decision-capture](../references/feature-catalog/features--ux-hooks.md#operator-decision-capture) |
| decision-capture-sibling-reproof-conversation | Decision capture sibling re-proof conversation: a hand-written row is consumed under its id and a mid-message chat question is offered once | [decision-capture-sibling-reproof-conversation](plugins-and-hooks/decision-capture-sibling-reproof-conversation.md) | [operator-decision-capture](../references/feature-catalog/features--ux-hooks.md#operator-decision-capture) |
| dist-freshness-guard | Dist freshness guard | [dist-freshness-guard](plugins-and-hooks/dist-freshness-guard.md) | [dist-freshness-enforcement](../references/feature-catalog/features--code-guards.md#dist-freshness-enforcement) |
| session-cleanup-plugin | Session cleanup plugin | [session-cleanup-plugin](plugins-and-hooks/session-cleanup-plugin.md) | [orphan-sweep-stop-hook-activation](../references/feature-catalog/features--runtime-services.md#orphan-sweep-stop-hook-activation) |
| spec-mutation-gate-enforce | Spec mutation gate enforce | [spec-mutation-gate-enforce](plugins-and-hooks/spec-mutation-gate-enforce.md) | — |
| speckit-completion-exposer | Speckit completion exposer | [speckit-completion-exposer](plugins-and-hooks/speckit-completion-exposer.md) | [completion-verification-workflow](../references/feature-catalog/features--validation.md#completion-verification-workflow) |
| session-handover-claude | Claude session handover loop, with the hop history (CL-1), operator-prompt withdraw (CL-2, CL-3), task-notification control (CL-4), cancel (CL-5), the model-free probe (CL-6), the window subcommand (CL-8) and the unknown-window skip (CL-9) | [session-handover-claude](plugins-and-hooks/session-handover-claude.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |
| session-handover-pi-opencode | Pi and OpenCode session handover adapters, with the built-in defaults and token ceiling, the Pi CLI opt-in nudge, the hop history (PO-1), new-turn withdraw (PO-2), extra nudge (PO-3), cancel (PO-4) and the non-interactive withdraw run (PO-5) | [session-handover-pi-opencode](plugins-and-hooks/session-handover-pi-opencode.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |
| session-handover-request-points | Session handover request points: the shared and the per-runtime settings, a second point that comes too late and a small window | [session-handover-request-points](plugins-and-hooks/session-handover-request-points.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |
| subagent-handover | Sub-agent handover: on by default for OpenCode only, one request at the token point, a fresh sub-agent on the note, the five-continuation stop and a live run | [subagent-handover](plugins-and-hooks/subagent-handover.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |
| session-handover-command-runtimes | Codex session handover, with the Codex hop history (CX-1), operator-prompt withdraw and extra nudge (CX-2), cancel (CX-3) and the model-free probe (CX-4) | [session-handover-command-runtimes](plugins-and-hooks/session-handover-command-runtimes.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |
| session-handover-vibe | Vibe automatic session handover, with a full hop (VB-1), an operator-prompt withdraw (VB-2) and the switch-off control with the hand-typed claim command (VB-3) | [session-handover-vibe](plugins-and-hooks/session-handover-vibe.md) | [session-handover-loop](../references/feature-catalog/features--session-handover.md#session-handover-loop) |

### 7.6 UX Hooks

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| 119-A | Comment hygiene: checker script baseline | [119-A](ux-hooks/comment-hygiene-checker-baseline.md) | — |
| 119-B | Comment hygiene: Claude Code PostToolUse hook | [119-B](ux-hooks/comment-hygiene-claude-code-hook.md) | — |
| 119-C | Comment hygiene: OpenCode plugin and pre-commit gate | [119-C](ux-hooks/comment-hygiene-opencode-plugin.md) | — |
| 433 | CLI hook transport-down fail-open | [433](ux-hooks/cli-hook-transport-down-fail-open.md) | [cli-runtime-warm-only-fallbacks](../references/feature-catalog/features--runtime-services.md#cli-hook-fallbacks-and-plugin-bridges) |
| 454 | Goal OpenCode plugin | [454](ux-hooks/goal-opencode-plugin.md) | [goal-opencode-plugin](../references/feature-catalog/features--ux-hooks.md#goal-opencode-plugin) |
| 457 | Cross-runtime directive-lifecycle dedup | [457](ux-hooks/directive-lifecycle-dedup.md) | [directive-lifecycle-dedup](../references/feature-catalog/features--ux-hooks.md#cross-runtime-directive-lifecycle-dedup) |

### 7.7 Configuration Contracts

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| 223 | Runtime config contract | [223](feature-flag-reference/runtime-config-contract.md) | [runtime-config-contract](../references/feature-catalog/features--doctor-flags-and-governance.md#runtime-config-contract) |
| 224 | Filter config contract | [224](feature-flag-reference/filter-config-contract.md) | [filter-config-contract](../references/feature-catalog/features--doctor-flags-and-governance.md#filter-config-contract) |
| 444 | Authored continuity snapshot | [444](feature-flag-reference/authored-continuity-snapshot.md) | — |
| 445 | Completion freshness validator | [445](feature-flag-reference/completion-freshness-validator.md) | [completion-verdict-freshness-validation](../references/feature-catalog/features--validation.md#completion-verdict-freshness-validation) |

### 7.8 Lifecycle, Retrieval and Context Preservation

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| 453 | Speckit autopilot lifecycle | [453](lifecycle/speckit-autopilot-lifecycle.md) | [speckit-autopilot-lifecycle](../references/feature-catalog/features--memory-lifecycle-and-maintenance.md#speckit-autopilot-lifecycle) |
| 190 | Session recovery via /speckit:resume | [190](retrieval/session-recovery-spec-kit-resume.md) | [session-recovery-spec-kit-resume](../references/feature-catalog/features--context-and-retrieval.md#session-recovery-via-speckitresume) |
| 489 | Trigger lookup total candidates | [489](retrieval/trigger-lookup-total-candidates.md) | [trigger-lookup-total-candidates](../references/feature-catalog/features--context-and-retrieval.md#trigger-lookup-total-candidates) |
| 490 | Stale trigger index fallback | [490](retrieval/stale-index-fallback.md) | [stale-index-fallback](../references/feature-catalog/features--context-and-retrieval.md#stale-index-fallback) |
| 491 | Ripgrep one row per file | [491](retrieval/rg-flood-control.md) | [rg-flood-control](../references/feature-catalog/features--context-and-retrieval.md#ripgrep-one-row-per-file) |
| 494 | Ripgrep archive search | [494](retrieval/rg-archive-search.md) | [rg-archive-search](../references/feature-catalog/features--context-and-retrieval.md#ripgrep-archive-search) |

---

### 7.9 Template Authoring

| Playbook ID | Scenario | Scenario File | Catalog Entry |
|---|---|---|---|
| 476 | Placeholder token warning while Draft | [476](template-authoring/placeholder-token-warning-while-draft.md) | [versioned-placeholder-gate](../references/feature-catalog/features--templates-and-frontmatter.md#versioned-placeholder-gate) |
| 477 | Placeholder token error after Draft | [477](template-authoring/placeholder-token-error-after-draft.md) | [versioned-placeholder-gate](../references/feature-catalog/features--templates-and-frontmatter.md#versioned-placeholder-gate) |
| 478 | Placeholder gate unchanged for a v2.2 doc | [478](template-authoring/placeholder-gate-legacy-stamp-unchanged.md) | [versioned-placeholder-gate](../references/feature-catalog/features--templates-and-frontmatter.md#versioned-placeholder-gate) |
| 479 | Example drift guard catches a leaked description | [479](template-authoring/example-drift-guard-catches-leak.md) | [example-drift-guard](../references/feature-catalog/features--templates-and-frontmatter.md#example-drift-guard) |
| 480 | Golden render of every level | [480](template-authoring/golden-render-all-levels.md) | [template-section-fill-guidance](../references/feature-catalog/features--templates-and-frontmatter.md#template-section-fill-guidance) |
| 481 | Authoring card loaded by five intents | [481](template-authoring/authoring-card-router-intents.md) | [spec-authoring-card](../references/feature-catalog/features--templates-and-frontmatter.md#spec-authoring-card) |
| 482 | Authoring card sync guard | [482](template-authoring/authoring-card-sync-guard.md) | [spec-authoring-card](../references/feature-catalog/features--templates-and-frontmatter.md#spec-authoring-card) |
| 483 | Level 1 packet authored from the card | [483](template-authoring/level-1-packet-authored-from-card.md) | [spec-authoring-card](../references/feature-catalog/features--templates-and-frontmatter.md#spec-authoring-card) |
| 485 | Measured behavior warns when unfilled | [485](template-authoring/measured-behavior-warns-unfilled.md) | [measured-behavior-block](../references/feature-catalog/features--validation.md#measured-behavior-block) |
| 486 | Draft auto-repair rewrites derived metadata | [486](template-authoring/draft-auto-repair-rewrites-derived.md) | [draft-auto-repair](../references/feature-catalog/features--repair-and-upgrade.md#draft-auto-repair) |
| 496 | Decision carried by warns when unlinked | [496](template-authoring/decision-carried-by-warns-unlinked.md) | [decision-carried-by-rule](../references/feature-catalog/features--lifecycle-and-decisions.md#decision-carried-by-rule) |

---

## 8. AUTOMATED TEST CROSS-REFERENCE

Automated coverage is tracked in the **Catalog Entry** column in Section 7, which maps each scenario to the feature-catalog leaf whose SOURCE FILES table names the regression tests.

A scenario file added or removed without updating Section 7 will show up as an orphan in the link audit, not as a silent gap.

Every file in this package also carries one `Provenance:` line at the end of its SOURCE FILES section, in one of two forms: `Provenance: <path to the automated suite that proves the scenario>` or `Provenance: manual only - <the command or prompt that exercises it by hand>`. The suite `runtime/cli/tests/playbook-provenance-paths.vitest.ts` walks the package and fails when a file lacks the line, uses a third form, or cites a suite path that does not exist.

Provenance: manual only - an operator runs each scenario linked from Section 7
