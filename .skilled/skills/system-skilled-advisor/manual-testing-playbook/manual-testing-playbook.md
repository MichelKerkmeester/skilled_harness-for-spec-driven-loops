---
title: "Skill Advisor: Manual Testing Playbook"
description: "Canonical sk-doc manual testing playbook for the Skill Advisor manual scenario corpus across the native command surface, runtime hooks, compatibility, daemon state, indexing, lifecycle, scorer and Python compatibility workflows."
version: 0.8.26.0
---

# Skill Advisor: Manual Testing Playbook

This playbook is the operator directory for the `system-skilled-advisor` skill. The root playbook acts as the review protocol and orchestration guide while the per-feature files carry scenario-specific execution truth. The corpus covers the native command surface, runtime hooks, compatibility controls, daemon state, indexing, lifecycle, scorer fusion and Python compatibility. Former `SAD-NNN` scenarios are absorbed into their current `NC` and `CL` homes.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| native-cli-tools | NC-001 | [Native advisor_recommend Happy Path](native-cli-tools/native-recommend-happy-path.md) | Manual validation that advisor_recommend returns prompt-safe native recommendations for an existing skill. | single |
| native-cli-tools | NC-002 | [Native advisor_status Transitions](native-cli-tools/native-status-transitions.md) | Manual validation of advisor_status freshness transitions and status fields. | single |
| native-cli-tools | NC-003 | [Native advisor_validate Slice Bundle](native-cli-tools/native-validate-slices.md) | advisor_validate returns the full prompt-safe native contract with measured slices and threshold semantics. | single |
| native-cli-tools | NC-004 | [Ambiguous Brief Rendering](native-cli-tools/ambiguous-brief-rendering.md) | Manual validation of top-two ambiguity rendering when two passing recommendations are within 0.05 on either score or confidence. | single |
| native-cli-tools | NC-005 | [Lifecycle Redirect Metadata](native-cli-tools/lifecycle-redirect-metadata.md) | Manual validation that superseded, archived, future and rolled-back lifecycle metadata surfaces through advisor_recommend. | single |
| native-cli-tools | NC-006 | [Advisor Status and Rebuild Separation](native-cli-tools/advisor-status-rebuild-separation.md) | Manual validation that advisor_status is diagnostic-only and advisor_rebuild is the explicit repair path for stale Skill Advisor state. | single |
| native-cli-tools | NC-007 | [283 -- Skill graph status](native-cli-tools/skill-graph-status.md) | Manual scenario for validating skill_graph_status health output. | single |
| native-cli-tools | NC-008 | [284 -- Skill graph query](native-cli-tools/skill-graph-query.md) | Manual scenario for validating skill_graph_query relationship reads. | single |
| native-cli-tools | NC-009 | [285 -- Skill graph validate](native-cli-tools/skill-graph-validate.md) | Manual scenario for validating skill_graph_validate diagnostics. | single |
| native-cli-tools | NC-011 | [Hub Recommendation Names Its Slash Command](native-cli-tools/hub-command-attachment.md) | advisor_recommend adds the routed mode's slash command to a hub recommendation. | single |
| native-cli-tools | NC-012 | [A Command the Prompt Does Not Ask For Is Not Offered](native-cli-tools/command-offer-fit-gates.md) | advisor_recommend withholds a hub's slash command when the prompt refuses it. | single |
| cli-hooks-and-plugin | CL-001 | [Claude Code UserPromptSubmit Hook](cli-hooks-and-plugin/claude-user-prompt-submit.md) | Manual validation for the Claude Code prompt-time skill advisor hook. | single |
| cli-hooks-and-plugin | CL-005 | [OpenCode Plugin](cli-hooks-and-plugin/opencode-plugin-bridge.md) | Manual validation for the OpenCode system-skilled-advisor plugin that spawns the advisor CLI. | single |
| cli-hooks-and-plugin | CL-006 | [skill-advisor CLI Fallback Surface](cli-hooks-and-plugin/skill-advisor-cli-fallback.md) | The daemon-backed skill-advisor CLI passes 9-command parity and fail-closed exit codes. | single |
| cli-hooks-and-plugin | CL-007 | [Goal OpenCode Plugin](cli-hooks-and-plugin/goal-opencode-plugin.md) | Manual validation for the /goal-opencode command, opencode_goal tools, passive injection, supervisor lifecycle and default-off continuation gates. | single |
| cli-hooks-and-plugin | CL-008 | [Goal OpenCode Later-Turn Injection](cli-hooks-and-plugin/goal-opencode-plugin-conversation.md) | Carrying the active goal prompt into a later request. | conversation |
| cli-hooks-and-plugin | CL-009 | [The Brief's Command Policy Word in a Parent and a Child Session](cli-hooks-and-plugin/brief-command-policy-word.md) | The Claude prompt hook keeps a command's policy word in a parent and marks it in a child. | single |
| cli-hooks-and-plugin | CL-010 | [The Vibe Brief Names Each Command's Document](cli-hooks-and-plugin/vibe-command-documents.md) | Manual validation that the Vibe prompt hook appends the offered command's document path to the routing head and returns nothing at all in a child session. | single |
| cli-hooks-and-plugin | CL-011 | [Weak Follow-Up Route-Receipt Guard](cli-hooks-and-plugin/weak-follow-up-route-receipt-guard.md) | Manual validation that the Claude hook suppresses a weak follow-up route that conflicts with the session's current route receipt. | single |
| compat-and-disable | CP-001 | [Python Shim --stdin Mode](compat-and-disable/python-shim-stdin.md) | Manual validation for the pre-027 Python shim stdin regression path. | single |
| compat-and-disable | CP-002 | [Force Local And Force Native Toggles](compat-and-disable/force-local-force-native.md) | Manual validation for Python shim native/local routing controls. | single |
| compat-and-disable | CP-003 | [Global Disable Flag](compat-and-disable/global-disable-flag.md) | Manual validation that SPECKIT_SKILL_ADVISOR_HOOK_DISABLED disables all advisor prompt surfaces. | single |
| compat-and-disable | CP-004 | [Daemon Absent Fallback](compat-and-disable/daemon-absent-fallback.md) | Manual validation for daemon-absent local fallback and native fail-open behavior. | single |
| compat-and-disable | CP-005 | [Legacy Name Acceptance](compat-and-disable/legacy-name-acceptance.md) | Manual validation that the old advisor names still resolve after the rename, and that the kill switch keeps its name and gains three aliases. | single |
| operator-h5 | OP-001 | [Degraded Daemon](operator-h5/degraded-daemon.md) | H5 operator playbook for detecting and recovering a degraded native advisor daemon state. | single |
| operator-h5 | OP-002 | [Quarantined Daemon](operator-h5/quarantined-daemon.md) | H5 operator playbook for malformed SKILL.md quarantine detection, repair and revert. | single |
| operator-h5 | OP-003 | [Unavailable Daemon](operator-h5/unavailable-daemon.md) | H5 operator playbook for corrupted SQLite and rebuild-from-source recovery. | single |
| auto-update-daemon | AU-001 | [Chokidar Watcher Narrow Scope](auto-update-daemon/watcher-narrow-scope.md) | The daemon Chokidar watcher subscribes only to skill metadata paths. | single |
| auto-update-daemon | AU-002 | [Workspace Single-Writer Lease](auto-update-daemon/lease-single-writer.md) | Manual validation that the SQLite-backed workspace lease prevents concurrent daemon writes and reclaims stale leases through heartbeat expiry. | single |
| auto-update-daemon | AU-003 | [Daemon Lifecycle and SIGTERM](auto-update-daemon/daemon-lifecycle-shutdown.md) | Manual validation that daemon boot, health reporting and SIGTERM shutdown behave as documented in lib/daemon/lifecycle.ts. | single |
| auto-update-daemon | AU-004 | [Generation-Tagged Snapshot Publication](auto-update-daemon/generation-publication.md) | Manual validation that generation counters bump atomically after reindex and that post-commit publication makes fresh snapshots visible to readers. | single |
| auto-update-daemon | AU-005 | [Rebuild From Source on Corrupt SQLite](auto-update-daemon/rebuild-from-source.md) | Manual validation that corruption of the skill graph SQLite database triggers a rebuild-from-source recovery path without crashing the runtime. | single |
| auto-indexing | AI-002 | [Metadata and Label Sanitizers](auto-indexing/sanitizer-boundaries.md) | Manual validation that skill metadata is sanitized before it is stored or scored and that labels are sanitized before they reach a response or a diagnostic. | single |
| auto-indexing | AI-003 | [Trust Lanes and Edge Provenance](auto-indexing/provenance-and-trust-lanes.md) | Manual validation that author trust lanes keep their score with age, derived lanes lose score and skill-graph edges record who wrote them. | single |
| auto-indexing | AI-006 | [Doc-Frontmatter Trigger Harvest](auto-indexing/doc-frontmatter-harvest.md) | The flag-gated doc harvest indexes reference frontmatter and routes doc prompts. | single |
| auto-indexing | AI-007 | [Private Skill Roots Variable](auto-indexing/private-skill-roots.md) | SPECKIT_PRIVATE_SKILL_ROOTS decides which local skill links discovery follows. | single |
| lifecycle-routing | LC-001 | [Derived-Lane-Only Age Haircut](lifecycle-routing/age-haircut.md) | Manual validation that age decay is applied only to the derived lane, not to author, lexical or graph_causal lanes. | single |
| lifecycle-routing | LC-003 | [Archive and Future Skills Indexed But Not Routed](lifecycle-routing/archive-handling.md) | Manual validation that skills under z_archive/ and z-future/ are indexed for visibility but are not surfaced as active routing candidates. | single |
| lifecycle-routing | LC-004 | [Outdated Skill Graph Database Discard and Rescan](lifecycle-routing/schema-migration.md) | An old-schema skill graph database is deleted on open and rebuilt by a rescan. | single |
| scorer-fusion | SC-001 | [Analytical Lane Fusion](scorer-fusion/lane-fusion.md) | Lane fusion produces weighted scores using the canonical weights. | single |
| scorer-fusion | SC-002 | [Registry Projection Drift Guard and workflowMode Publication](scorer-fusion/projection.md) | Scorer projection stays prompt-safe while routing projection stays aligned. | single |
| scorer-fusion | SC-003 | [Top-2 Ambiguity Window](scorer-fusion/ambiguity.md) | Manual validation that when the top two candidates are within 0.05 confidence, the advisor returns an ambiguous brief rather than a single top-1 recommendation. | single |
| scorer-fusion | SC-004 | [Lane Contribution Attribution](scorer-fusion/lane-attribution.md) | Manual validation that includeAttribution: true returns per-lane contribution metadata and a prompt-safe why_recommended string without leaking prompt content. | single |
| scorer-fusion | SC-006 | [Pasted Reply Stripping](scorer-fusion/pasted-reply-stripping.md) | Manual validation that the scorer removes an attributed pasted reply before it scores the task that follows. | single |
| python-compat | PC-001 | [Python Shim --stdin Round-Trip](python-compat/stdin-mode.md) | Manual validation that skill_advisor.py reads exactly one prompt from stdin, routes through native-first compatibility and returns the legacy JSON-array shape. | single |
| python-compat | PC-002 | [force-native and --force-local Toggles](python-compat/force-native-force-local.md) | Manual validation that --force-native requires the native advisor and fails when unavailable and that --force-local bypasses delegation and uses Python scoring. | single |
| python-compat | PC-003 | [threshold Confidence Flag](python-compat/threshold-flag.md) | Manual validation that --threshold adjusts the shim's confidence cutoff for Python-path scoring and affects which skills pass the dual-threshold check. | single |
| python-compat | PC-004 | [Python Regression Dataset](python-compat/regression-suite.md) | Manual validation that scripts/skill_advisor_regression.py runs the checked-in P0 regression dataset to completion and reports pass/fail totals. | single |
| python-compat | PC-005 | [Python Bench Runner](python-compat/bench-runner.md) | Manual validation that scripts/skill_advisor_bench.py runs the performance bench and emits latency measurements within documented limits. | single |

Scenarios: 49 across 9 categories. Next free ID: NC-013.
<!-- playbook-index:end -->

## How to run

### Command notation

- CLI commands shown as `bash: <command>`.
- CLI calls shown as `node .skilled/bin/skill-advisor.cjs <command> --format json`.
- Hook stdin payloads shown as JSON piped into the compiled hook script.
- `->` separates sequential steps inside one scenario contract.
- File references use repo-root-relative paths unless otherwise stated.

### Run order

Probe build state first. Run native command-surface scenarios before hook scenarios. Run rebuild and daemon scenarios in disposable workspaces. Assign explicit scenario IDs before parallel execution. Keep evidence in scenario-specific files under `/tmp/skill-advisor-playbook/`. Record verdicts after each wave.

Wave 1: `NC-001..NC-009`, `NC-011`, `NC-012`. Wave 2: `CL-001`, `CL-005..CL-011`. Wave 3: `CP-001..CP-005`. Wave 4: `OP-001..OP-003`. Wave 5: `AU-001..AU-005`. Wave 6: `AI-002`, `AI-003`, `AI-006`, `AI-007`. Wave 7: `LC-001, LC-003 and LC-004`. Wave 8: `SC-001..SC-004`, `SC-006`. Wave 9: `PC-001..PC-005`.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome, its reason and its evidence paths are saved into `.skilled/skills/system-skilled-advisor/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by `record-playbook-run.cjs`, the one writer for run folders: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/system-skilled-advisor/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`. The first recorded run creates that folder.

## Rules

### Preconditions

1. Working directory is the repository root.
2. Node.js and Python 3 are available.
3. The advisor runtime build is current: `npm --prefix .skilled/skills/system-skilled-advisor/runtime run build`.
4. `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED` is unset unless a scenario explicitly sets it.
5. Operators can run the documented advisor CLI and Node/Python commands from the repo root.
6. Destructive or stateful scenarios use a disposable workspace copy unless the scenario explicitly validates the live checkout.

### Evidence

- Scenario ID and per-feature file path.
- User request or operational condition used.
- Exact command transcript or CLI call payload.
- Full JSON output or a focused excerpt containing asserted fields.
- Exit code for shell commands.
- Hook stdout/stderr captured separately when hook scripts are involved.
- Final user-facing verdict with rationale.
- Triage notes for every `FAIL` or `SKIP`.

### Review

For each executed scenario, check: preconditions were satisfied, the prompt and command sequence were executed as written, expected signals are present, evidence is complete and readable, raw prompt text is not leaked into diagnostics, attribution, cache metadata or trust-state fields unless the scenario explicitly validates input echo behavior, and the outcome rationale references the user-visible behavior. The scenario passes only when observed output is prompt-safe, user-visible and consistent with the documented feature contract.

Scenario verdict: `PASS` when all acceptance checks are true. `FAIL` when expected behavior is missing, contradictory output appears, prompt text leaks or a critical check failed. `SKIP` when a real sandbox, dependency or runtime blocker prevents execution and is documented.

Feature verdict rules: `PASS` when all mapped scenarios are `PASS`. `SKIP` when no mapped scenario is `FAIL` and at least one is `SKIP`. `FAIL` when any mapped scenario is `FAIL`.

## Release

Release is `READY` only when all 49 scenario files are `PASS` or have an approved `SKIP` with a real blocker and no prompt-safety, rebuild, daemon, indexing, lifecycle, scorer or compatibility failure remains unresolved.

## Automated test cross-reference

The active inventory check lives at `.skilled/skills/system-skilled-advisor/runtime/tests/manual-testing-playbook.vitest.ts`. It verifies the root playbook rows, the live per-feature file inventory and the scenario package count.

| Area | Automated test anchors |
|---|---|
| Native command surface | `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts`, `.skilled/skills/system-skilled-advisor/runtime/tests/advisor-rebuild.vitest.ts` |
| Hooks and plugin | `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts`, `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/runtime-parity.vitest.ts`, `.opencode/plugins/tests/opencode-goal-state.test.cjs`, `.opencode/plugins/tests/opencode-goal-continuation.test.cjs` |
| Compatibility and Python entrypoints | `.skilled/skills/system-skilled-advisor/runtime/tests/manual-testing-playbook.vitest.ts` |
| Scoring, lifecycle, indexing and daemon state | `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts`, `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-privacy.vitest.ts` |

Validator limitation: `validate_document.py` validates this root document and per-feature documents individually, but it does not prove that every command can execute in the current sandbox. Operators must capture execution evidence during release review.

## Feature catalog cross-reference

The catalog uses 7 groups. The playbook uses 9 categories. Mapping is intentionally asymmetric: catalog groups model feature ownership while playbook categories model operator workflow.

| Feature catalog group | Maps to playbook category |
|---|---|
| `daemon-and-freshness` | `auto-update-daemon` plus `operator-h5` |
| `auto-indexing` | `auto-indexing` |
| `lifecycle-routing` | `lifecycle-routing` |
| `scorer-fusion` | `scorer-fusion` |
| `cli-surface` | `native-cli-tools` plus `cli-hooks-and-plugin` |
| `hooks-and-plugin` | `cli-hooks-and-plugin` plus `compat-and-disable` |
| `python-compat` | `python-compat` |
| (none) | `compat-and-disable`, `operator-h5` |

Per-feature files include SOURCE FILES sections with implementation, catalog and test anchors where the source scenario provided them.

## Legacy ID cross-reference

- SAD-001 -> NC-001 (native-cli-tools/native-recommend-happy-path.md)
- SAD-002 -> NC-004 (native-cli-tools/ambiguous-brief-rendering.md)
- SAD-003 -> CL-001 (cli-hooks-and-plugin/claude-user-prompt-submit.md)
- SAD-004 -> NC-006 (native-cli-tools/advisor-status-rebuild-separation.md)

Doctor command scenarios for the Skill Advisor now live in the [system-skilled-doctor playbook](../../system-skilled-doctor/manual-testing-playbook/manual-testing-playbook.md).
