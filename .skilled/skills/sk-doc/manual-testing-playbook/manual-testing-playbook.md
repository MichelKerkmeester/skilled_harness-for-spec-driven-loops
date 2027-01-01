---
title: "sk-doc: Manual Testing Playbook"
description: "Operator-facing index for sk-doc smart-router validation: intent detection, resource loading, unknown-fallback, cross-CLI dispatch, and token-cost baselines."
version: 2.1.9.0
---

# sk-doc: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against the live sk-doc skill — no mocks, no stubs. Scenarios verify the AI's actual routing behavior: which `workflowMode` the smart router picks (per `SKILL.md` §2 Smart Routing, resolved through `mode-registry.json` / `hub-router.json`), which resources it loads, and how it behaves under ambiguous, large, or multi-step inputs. Acceptable verdicts: PASS, PARTIAL, FAIL, or SKIP (with documented blocker).

This document is the operator directory for the sk-doc manual testing playbook. Per-scenario execution detail lives in the category folders below; each scenario file ships a YAML contract (id, expected_intent, expected_resources, token ranges) plus setup, expected behavior, cross-CLI variants, and success criteria. The playbook validates smart-router behavior through deterministic routing scenarios, cross-CLI dispatch probes, and token-cost baselines.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| intent-detection | SD-001 | [DOC_QUALITY intent: validate documentation quality for a skill](intent-detection/doc-quality.md) | DOC_QUALITY intent detection for SD-001. | single |
| intent-detection | SD-002 | [SKILL_CREATION intent: author a new sk-skill](intent-detection/skill-creation.md) | SKILL_CREATION intent detection for SD-002. | single |
| intent-detection | SD-003 | [AGENT_COMMAND intent: author paired @agent and /create command](intent-detection/agent-command.md) | AGENT_COMMAND intent detection for SD-003. | single |
| resource-loading | SD-004 | [HVR intent loads only references/hvr-rules.md](resource-loading/references-global-only.md) | HVR references-only resource loading for SD-004. | single |
| resource-loading | SD-006 | [README_CREATION intent loads mixed references + assets](resource-loading/mixed-references-assets.md) | README_CREATION mixed resource loading for SD-006. | single |
| unknown-fallback | SD-008 | [No-keyword prompt triggers UNKNOWN_FALLBACK_CHECKLIST](unknown-fallback/no-keyword-match.md) | UNKNOWN fallback handling for SD-008. | single |
| unknown-fallback | SD-009 | [FEATURE_CATALOG vs PLAYBOOK tie within delta=1](unknown-fallback/disambiguation-required.md) | FEATURE_CATALOG and PLAYBOOK disambiguation for SD-009. | single |
| cross-cli-dispatch | SD-010 | [Short-prompt baseline: CHANGELOG intent across all 3 CLIs](cross-cli-dispatch/short-prompt-baseline.md) | CHANGELOG routing across CLI dispatch paths for SD-010. | single |
| cross-cli-dispatch | SD-011 | [Large-prompt stress: cli-opencode stdin-redirection mitigation](cross-cli-dispatch/large-prompt-stress.md) | large-prompt SKILL_CREATION dispatch for SD-011. | single |
| cross-cli-dispatch | SD-012 | [Multi-step dispatch: 3 sequential sk-doc invocations](cross-cli-dispatch/multi-step-dispatch.md) | multi-step sk-doc dispatch stability for SD-012. | single |
| token-cost-baseline | SD-013 | [Floor token cost: minimal-keyword query, 1 reference load](token-cost-baseline/minimal-load.md) | minimal-load HVR token-cost behavior for SD-013. | single |
| token-cost-baseline | SD-014 | [Median token cost: SKILL_CREATION query, 4 resources](token-cost-baseline/medium-load.md) | medium-load SKILL_CREATION token-cost behavior for SD-014. | single |
| token-cost-baseline | SD-015 | [Ceiling token cost: a full-toolkit request defers instead of fanning out](token-cost-baseline/max-load.md) | SD-015 asserts the fail-safe outcome: a bare full-toolkit request must not fan out across every authoring mode. | single |
| intent-detection | SD-016 | [OPTIMIZATION intent: rewrite a doc for token efficiency / llms.txt generation](intent-detection/optimization.md) | OPTIMIZATION intent detection for SD-016. | single |
| agent-dispatch | SD-018 | [@markdown agent dispatch via cli-claude-code](agent-dispatch/markdown-agent-cli-claude-code.md) | cli-claude-code routes a /create:changelog task to the @markdown agent, the dedicated documentation executor. | single |
| agent-dispatch | SD-020 | [@markdown agent dispatch via cli-opencode (DeepSeek v4 Pro direct API)](agent-dispatch/markdown-agent-cli-opencode.md) | cli-opencode on the direct DeepSeek API (not the opencode-go gateway) routes a /create:changelog task to @markdown. | single |
| document-validation | SD-021 | [Citation drift scan](document-validation/citation-drift-scan.md) | The census run printing the count lines, the totals line and the dead citations with zero model calls, and writing no file. | single |
| document-validation | SD-022 | [Citation drift census across doc families](document-validation/citation-drift-census-across-doc-families.md) | The skills census prints family and totals lines ending in the corpus and commit; `--moved` adds only `cite moved:` lines. | single |
| document-validation | SD-023 | [Shared frontmatter value warning](document-validation/shared-frontmatter-value-warning.md) | validate_document.py adds one frontmatter_value_outside_list warning for an out-of-list contextType and no new blocking error vs the unedited copy. | single |
| holdout | SD-H01 | [Holdout — SKILL_CREATION via natural phrasing](holdout/skill-creation-natural.md) | Routing-gold scenario SD-H01: Holdout — SKILL_CREATION via natural phrasing. | single |
| holdout | SD-H02 | [Fail-safe — keyword-blind DOC_QUALITY phrasing must defer](holdout/doc-quality-natural.md) | Routing-gold scenario SD-H02: keyword-blind DOC_QUALITY phrasing must not misroute; the defer is the recorded generalization gap. | single |
| holdout | SD-H03 | [Holdout — README_CREATION via natural phrasing](holdout/readme-natural.md) | Routing-gold scenario SD-H03: Holdout — README_CREATION via natural phrasing. | single |
| holdout | SD-H04 | [Holdout — CHANGELOG via natural phrasing](holdout/changelog-natural.md) | Routing-gold scenario SD-H04: Holdout — CHANGELOG via natural phrasing. | single |
| holdout | SD-H06 | [Independent holdout — SKILL_CREATION (keyword-blind)](holdout/ind-skill-creation.md) | Routing-gold scenario SD-H06: Independent holdout — SKILL_CREATION (keyword-blind). | single |
| holdout | SD-H07 | [Independent holdout — DOC_QUALITY (keyword-blind)](holdout/ind-doc-quality.md) | Routing-gold scenario SD-H07: Independent holdout — DOC_QUALITY (keyword-blind). | single |
| holdout | SD-H08 | [Independent holdout — README_CREATION (keyword-blind)](holdout/ind-readme.md) | Routing-gold scenario SD-H08: Independent holdout — README_CREATION (keyword-blind). | single |
| holdout | SD-H09 | [Independent holdout — CHANGELOG (keyword-blind)](holdout/ind-changelog.md) | Routing-gold scenario SD-H09: Independent holdout — CHANGELOG (keyword-blind). | single |
| holdout | SD-H11 | [Independent holdout — OPTIMIZATION (keyword-blind)](holdout/ind-optimization.md) | Routing-gold scenario SD-H11: Independent holdout — OPTIMIZATION (keyword-blind). | single |
| holdout | SD-H13 | [Independent holdout — FEATURE_CATALOG (keyword-blind)](holdout/ind-feature-catalog.md) | Routing-gold scenario SD-H13: Independent holdout — FEATURE_CATALOG (keyword-blind). | single |

Scenarios: 29 across 8 categories. Next free ID: SD-024.
<!-- playbook-index:end -->

## How to run

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/sk-doc/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

### Evidence capture

For each scenario run, capture:

1. The exact prompt sent to the CLI.
2. The CLI's resolved intent (and runner-up intents within AMBIGUITY_DELTA).
3. The list of resources the CLI reports as loaded.
4. Input + output token counts (for SD-010..SD-015).
5. Wall-clock latency from dispatch to first byte (for SD-010..SD-012).

Persist evidence under `/tmp/skd-<SCENARIO_ID>-<cli>.txt` so cross-CLI comparison is reproducible.

## Rules

Source of truth for routing behavior: `.skilled/skills/sk-doc/SKILL.md` §2 Smart Routing, resolved at runtime through `mode-registry.json` / `hub-router.json` for the mode, and through the `INTENT_SIGNALS` / `RESOURCE_MAP` block in `.skilled/skills/sk-doc/ROUTER.md` §3 for the leaves that mode loads — that block is the byte-for-byte source the deterministic replay parses — plus the UNKNOWN_FALLBACK_CHECKLIST in the same file's §5 MACHINE ROUTER.

### Preconditions

1. `.skilled/skills/sk-doc/SKILL.md` is at HEAD-of-main and contains the §2 Smart Routing block, `.skilled/skills/sk-doc/ROUTER.md` contains the §5 MACHINE ROUTER block (`UNKNOWN_FALLBACK_CHECKLIST`), and both `mode-registry.json` and `hub-router.json` resolve on disk.
2. Every resource path the scenario under test names in `expected_resources` resolves on disk under `.skilled/skills/sk-doc/`, and so do the packet subtrees those paths open — `shared/` and each `sk-create-*/references/`, `sk-create-*/assets/` the scenario cites. The hub root carries no `references/` or `assets/` directory of its own, so a path is always packet-qualified.
3. Skill advisor binary callable: `python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py --help` exits 0.
4. Each of the 2 CLI runtimes (cli-opencode, cli-claude-code) is installed and authenticated.
5. Token-cost baselines (SD-013 → SD-014 → SD-015) MUST run in order on the same CLI to keep the floor/median/ceiling comparable.
6. **Section 6 (Agent Dispatch) scenarios EXECUTE real work** — unlike sections 1–5, 7, and 8, which are routing-trace probes (`DO NOT execute the work below`, or the equivalent `stage: holdout` / `stage: routing` framing for §§07–08). SD-018 and SD-020 actually dispatch `@markdown` to scaffold a changelog (SD-019 has no separate on-disk scenario — see the §06 note). They MUST run sequentially (not in parallel) per the CLI-dispatch reliability constraint, and they MUST forbid installation of the stub skill into the `.skilled/skills/` tree.

### Review

For every scenario:

- **PASS** iff: intent picked matches expected, false_positive_resource_load_count ≤ scenario tolerance, response references at least one expected_resource.
- **PARTIAL** iff: intent correct but extra resources loaded above tolerance, OR response references resources but is incomplete.
- **FAIL** iff: wrong intent, OR no expected_resource referenced, OR (for SD-008) any mode-registry-mapped resource load.
- **SKIP** iff: a Global Precondition is unmet — document the blocker.

## Release

Release is READY only when all scenarios pass, coverage is complete, and no blocking triage item remains.

## Category notes

- Resource Loading: Router loads only the expected resource set: references-only (HVR) and mixed (README_CREATION). SD-005 moved to the design hub with the FLOWCHART mode.
- SD-007 moved to the design hub, which owns both of the canvases it now pairs.
- The two FLOWCHART probes moved to the design hub with their mode, and SD-H12 retired with the intent it probed.
- SD-019 was never authored as a separate on-disk scenario — see the §06 note. The SD-018 scenario file carries the gap note: that file's frontmatter/body is entirely SD-020 (DeepSeek v4 Pro).
