---
title: "sk-code-skilled: Manual Testing Playbook"
description: "The sk-code-skilled corpus covers one scenario per intent plus the shared tier, guard exit statuses and SKILLED surface detection."
version: 1.2.10.0
---

# sk-code-skilled: Manual Testing Playbook

This playbook is the operator directory for the `sk-code-skilled` routing-recall corpus. Each scenario file carries its own execution contract. The corpus exercises the machine-readable intent signals, resource map and default tier in `ROUTER.md` §3, and the surface detection that causes the hub to bundle this packet. Every scenario except OC-012 assumes the hub's surface detection has already resolved `SKILLED`; OC-012 proves the declaration that assumption rests on.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `sk-code-skilled/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| language-standards | OC-001 | [TypeScript standards routing](language-standards/typescript-standards.md) | A TypeScript implementation prompt loads the strict-mode style guide, type-system quality standards, and tsconfig quick reference. | single |
| language-standards | OC-002 | [Python standards routing](language-standards/python-standards.md) | A Python argparse/docstring review prompt loads the Python style guide, quality standards, and quick reference triad. | single |
| language-standards | OC-003 | [Shell standards routing](language-standards/shell-standards.md) | A bash .sh review prompt loads the shell style guide, priority-blocker and shellcheck-backed quality standards, and quick reference. | single |
| config-hooks | OC-004 | [Config schema routing](config-hooks/config-schema.md) | A JSONC descriptor/config-schema review prompt loads the config style guide, quality standards, quick reference, and config-checklist asset. | single |
| config-hooks | OC-005 | [Hooks wiring routing](config-hooks/hooks-wiring.md) | A session-prime/pre-tool-use wiring prompt loads references/shared/hooks.md, the single maintained hook-entrypoint reference. | single |
| authoring-verification | OC-006 | [Implementation authoring routing](authoring-verification/implementation-authoring.md) | A new skill-authoring module prompt loads the universal-patterns and code-organization tier plus all four authoring checklists. | single |
| authoring-verification | OC-007 | [Code quality gate routing](authoring-verification/code-quality-gate.md) | A lint/format/naming/code-smell prompt loads the full twelve-file authoring checklist set including the JavaScript checklist. | single |
| authoring-verification | OC-008 | [Verification alignment routing](authoring-verification/verification-alignment.md) | A completion-claim/type-check/alignment-drift prompt loads the alignment-verification reference and runs the drift-guard scripts. | single |
| language-standards | OC-009 | [Rust standards routing](language-standards/rust-standards.md) | A napi-rs/WASM prompt loads the Rust style-guide, quality-standards, and quick-reference trio including the interop model. | single |
| language-standards | OC-010 | [JavaScript standards routing](language-standards/javascript-standards.md) | A CommonJS plugin prompt loads the JavaScript style guide, module/docs and security/exemption quality standards, and quick reference. | single |
| routing-tier | OC-011 | [Shared default tier routing](routing-tier/shared-default-tier.md) | The six-path DEFAULT_RESOURCE set including workflow-guardrails.md resolves under the skill root and joins routed intent resources. | single |
| routing-tier | OC-012 | [SKILLED surface detection](routing-tier/skilled-surface-detection.md) | mode-registry.json declares the SKILLED surface as fallback with the .skilled/ path marker, resolving Skilled-surface prompts to this packet. | single |

Scenarios: 12 across 4 categories. Next free ID: OC-013.
<!-- playbook-index:end -->

## How to run

### Command notation

- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>`.
- `->` separates sequential steps.
- Paths in a scenario are relative to the repository root unless the scenario names the packet root.
- Resource paths in a scenario are relative to `.skilled/skills/sk-code/sk-code-skilled/`.
- A guard step that is graded on its exit status ends with `; echo "rc=$?"`, so the transcript carries the status instead of leaving it to the shell's next command.
- A replay step calls `assets/scripts/router-replay-lib.cjs` directly, so the emitted resource list is printed rather than inferred from the maps.

### Run order

1. The package is small enough for one operator in one wave, except OC-008's test step, which takes about twenty seconds on its own.
2. Pre-assign each scenario ID and its per-feature file before execution.
3. Save the evidence for each scenario before recording its verdict.
4. Record the evidence paths and the dated report label in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `sk-code-skilled/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Rules

### Preconditions

1. Working directory is the repository root.
2. `.skilled/skills/sk-code/sk-code-skilled/SKILL.md` resolves on disk.
3. `ROUTER.md` §3 (MACHINE ROUTER) resolves, carrying the machine-readable `DEFAULT_RESOURCE`, `INTENT_SIGNALS` and `RESOURCE_MAP` blocks. §2 (INTENT MODEL) describes the routing but does not carry the blocks.
4. Every path a scenario lists under `expected_resources` resolves under the packet root.
5. OC-012 additionally needs `.skilled/skills/sk-code/mode-registry.json` to parse.
6. No scenario in this playbook is destructive. Each one reads files, runs read-only guards, and writes nothing.

### Evidence

- Command transcript, including the exit status of every command that is executed
- User request used
- Exact prompt used
- The resolved frontmatter block and the `INTENT_SIGNALS` excerpt the prompt matched
- Output snippets for each path check in `expected_resources`
- For OC-011, the replay's emitted resource list; for OC-012, the printed registry block
- For OC-008, the `PASS` or `FAIL` line of every guard step and its exit status
- Scenario verdict with rationale: PASS, FAIL, or SKIP
- The dated report label the outcome was recorded under

### Review

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. The frontmatter surface and intent agree with the root index.
4. Every path in `expected_resources` resolves under the packet root.
5. Every guard step returned the exit status its Expected entry names.
6. Evidence is complete and readable.
7. Outcome rationale is explicit.

A step that names an expected status is graded on that status, not on a green run. The status is captured in the transcript by the step's own `echo "rc=$?"`.

- `rc=0` means the command completed and found nothing blocking.
- `rc=1` on a guard means the guard found a problem. When a step expects `rc=1` because it turns advisory findings into a gate, the same findings must appear in the earlier ungated step; a `rc=1` with no findings above it, or a `rc=0` while findings are listed, is a `FAIL` of the step.
- `rc=2` on a tool that documents a usage error or an advisory verdict means exactly that; read the named verdict or usage line rather than treating the status as a crash.

A step whose expected status cannot be produced on the live tree is a `FAIL`, not a `SKIP`: the tree is the fixture for every scenario here, so a divergence is drift to explain. A scenario is graded `SKIP` only when a specific sandbox or runtime blocker prevents the check from running.

Scenario verdict:
- `PASS`: every path in `expected_resources` resolves, every replay shows the expected emission, every guard step returns its named status, and the frontmatter surface and intent agree with the tables above
- `FAIL`: a listed path is missing, a replay omits a listed path, a guard step returns an unexpected status, or the frontmatter surface or intent disagrees
- `SKIP`: a specific sandbox or runtime blocker prevents the check from running

Feature verdict:
- `PASS`: every mapped scenario for the feature is `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Keep global verdict logic in the root playbook. Put scenario-specific acceptance caveats in the matching per-feature files.

## Release

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. Every scenario in the root index has a per-feature file behind it.
3. Coverage is complete for the index (`COVERED_FEATURES == TOTAL_FEATURES`).
4. No unresolved blocking triage item remains.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `scripts/tests/verify-router-sync.test.cjs` | Legs 1a, 1b, 2 and 3 against a throwaway hub, plus the `--checks` selector; does not exercise leg 4 | OC-008 |
| `scripts/tests/run-all-drift-guards.test.cjs` | The wrapper's pass, warn and fail aggregation, including the exit-1 path | OC-008 |
| `scripts/tests/verify-doc-claims.test.cjs` | The path, name, surface and load-tier claim checks, plus the exit-2 usage paths | OC-008 |
| `scripts/tests/verify-router-sync-git-timeout.test.cjs` | The bounded `git check-ignore` of leg 1b | OC-008 |
| `scripts/tests/declared-surfaces-parity.test.cjs` | The replay library and the plugin declare the same surfaces for the live hub | OC-012 |
| `scripts/tests/quality-checklist-map.test.cjs` | The `SKILLED` quality checklist map against the quality defaults and surface declarations | OC-007 |
| `scripts/tests/router-stage-two-quality.test.cjs` | Stage-two intent selection for a restraint request | OC-007 |
| `scripts/tests/router-file-resolver.test.cjs` | The resolver's verdict for a router declared in `ROUTER.md`, in `SKILL.md`, in both and in neither, plus a default-only declaration, a fenced sample and a Unicode line separator | OC-011 |
| `scripts/tests/router-replay-lib-resolver.test.cjs` | `parseRouter` reads a router that lives only in `ROUTER.md` and refuses a skill that declares in both documents | OC-011 |

Each module builds its own throwaway tree, so a failure is a real regression rather than shared state.

The router-sync guard's leg 4 replays every routing scenario in the hub, including the sibling packets' playbooks, so its verdict is hub-wide: a sibling packet's red scenario fails it too. The legs this packet owns are graded in OC-008 step 7, and OC-011 step 4 shows the same emission check for one prompt inside this package.
