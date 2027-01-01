---
title: "cli-codex: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the cli-codex skill."
version: 1.9.12.0
---

# cli-codex: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real - not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual `codex exec` invocations, inspect real outputs, capture real exit codes and verify real behavior. The only acceptable classifications are PASS, FAIL or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

> **SELF-INVOCATION GUARD**: This playbook validates the `cli-codex` skill from a non-Codex runtime (Claude Code, OpenCode, Copilot or shell). Operators MUST NOT execute these scenarios from inside Codex CLI itself. The skill refuses to load when Codex env vars or process ancestry are detected. See ../ROUTER.md §3 Self-Invocation Guard.

This document combines the full manual-validation contract for the `cli-codex` skill into a single reference. The root playbook acts as the operator directory, review protocol and orchestration guide, and each feature keeps its global `CX-NNN` ID (or `cli-codex-EC-NNN` for the hermetic stress-matrix category) with a dedicated feature file that carries the full execution contract. The per-feature files provide the deeper execution contract for each scenario, including the user request, orchestrator prompt, execution process, source anchors and validation criteria.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cli-invocation | CX-001 | [Default invocation (gpt-6-luna medium)](cli-invocation/default-invocation.md) | The documented skill default produces a working code-generation answer with exit code 0. | single |
| cli-invocation | CX-002 | [gpt-6-luna default model + alternate roster](cli-invocation/default-model-lock.md) | The default pin holds and the documented alternate model roster is callable via --model. | single |
| cli-invocation | CX-003 | [codex exec review subcommand](cli-invocation/codex-exec-review.md) | diff-aware review of the current uncommitted git changes produces structured findings with exit 0. | single |
| cli-invocation | CX-004 | [Explicit service tier](cli-invocation/explicit-fast-service-tier.md) | Enforcing the explicit tier rule that -c service_tier=default must be passed explicitly on every codex exec invocation. | single |
| sandbox-modes | CX-005 | [read-only sandbox (analysis)](sandbox-modes/read-only-sandbox.md) | --sandbox read-only blocks all writes during a Codex analysis run. | single |
| sandbox-modes | CX-006 | [workspace-write sandbox (generation)](sandbox-modes/workspace-write-sandbox.md) | --sandbox workspace-write actually writes the requested file during a code-generation run. | single |
| sandbox-modes | CX-007 | [danger-full-access sandbox (DESTRUCTIVE)](sandbox-modes/danger-full-access-sandbox.md) | The elevated mode requires explicit user approval and is paired with --ask-for-approval untrusted. | single |
| sandbox-modes | CX-008 | [explicit approval policies](sandbox-modes/approval-policies.md) | The headless never policy runs without a prompt and the untrusted/on-request policies prompt only in a TTY. | single |
| reasoning-effort | CX-009 | [low / minimal / none reasoning baseline](reasoning-effort/low-minimal-none-baseline.md) | none/minimal/low produce successful, low-latency responses for trivial tasks. | single |
| reasoning-effort | CX-010 | [medium reasoning (skill default)](reasoning-effort/medium-skill-default.md) | Explicit medium dispatches succeed and align with SKILL.md §3. | single |
| reasoning-effort | CX-011 | [high / xhigh override](reasoning-effort/high-xhigh-override.md) | Both levels engage deeper analysis on a security-audit prompt. | single |
| agent-routing | CX-012 | [@review profile (read-only)](agent-routing/review-profile.md) | The review profile produces categorized findings without modifying files. | single |
| agent-routing | CX-013 | [@context profile (architecture mapping)](agent-routing/context-profile.md) | The context profile produces a structural map without modifying files. | single |
| agent-routing | CX-014 | [@debug profile (workspace-write fix)](agent-routing/debug-profile.md) | The debug profile applies a minimal fix and provides a root-cause explanation. | single |
| agent-routing | CX-015 | [@ai-council profile (multi-strategy planning)](agent-routing/multi-ai-council-profile.md) | The ai-council profile produces at least 3 distinct strategies for an architecture decision. | single |
| agent-routing | CX-026 | [@research profile (web-grounded investigation)](agent-routing/research-profile.md) | The research profile combines `--search` web grounding with a comparative trade-off analysis. | single |
| session-continuity | CX-016 | [approval policy + native hook integration](session-continuity/full-auto-hooks.md) | SessionStart and UserPromptSubmit inject the advisor brief under the headless never policy. | single |
| session-continuity | CX-017 | [session resume / fork](session-continuity/session-resume-fork.md) | A multi-turn session can be resumed and that fork creates a divergent branch. | single |
| session-continuity | CX-030 | [session resume memory after restart](session-continuity/session-resume-fork-conversation.md) | Returning a fact supplied before the Codex session resumes. | conversation |
| integration-patterns | CX-018 | [Cross-AI generate-review-fix cycle](integration-patterns/generate-review-fix-cycle.md) | The documented Codex-generates-Codex-reviews pattern produces a fix that addresses an inserted defect. | single |
| integration-patterns | CX-019 | [Web search via --search](integration-patterns/web-search.md) | The response cites URLs for time-sensitive information. | single |
| integration-patterns | CX-020 | [Image input via --image](integration-patterns/image-input.md) | Codex incorporates an attached PNG into its response. | single |
| prompt-templates | CX-021 | [Use prompt-templates.md inventory](prompt-templates/prompt-templates-inventory.md) | The documented templates produce a successful Codex dispatch when placeholders are filled. | single |
| prompt-templates | CX-022 | [CLEAR scoring via prompt-quality-card.md](prompt-templates/clear-scoring-quality-card.md) | An under-scored prompt is escalated to a structured framework before dispatch. | single |
| built-in-tools | CX-023 | [/review TUI command](built-in-tools/review-tui-command.md) | /review surfaces categorized findings against staged git changes. | single |
| built-in-tools | CX-024 | [search live browsing in exec](built-in-tools/search-exec-mode.md) | The response indicates web access was used. | single |
| built-in-tools | CX-025 | [codex mcp server registration](built-in-tools/mcp-server-registration.md) | A registered MCP server is listed and surfaces a usable tool inside an exec session. | single |
| codex-cloud | CX-028 | [codex cloud dispatch](codex-cloud/codex-cloud-dispatch.md) | The cloud subcommand surface (auth + dispatch contract) is documented and reachable in the live binary. | single |
| git-preflight-advisory | CX-029 | [Git preflight advisory delivery](git-preflight-advisory/git-preflight-advisory.md) | The PreToolUse exec hook surfacing the commit-scope-drops-untracked advisory without blocking the command. | single |
| stress | cli-codex-EC-001 | [EC-001 -- cli-codex authentication failure](stress/auth-failure.md) | Hermetic operator check for cli-codex:EC-001: passes through authentication stderr and exit status. | single |
| stress | cli-codex-EC-002 | [EC-002 -- cli-codex model or balance failure](stress/model-or-balance.md) | Hermetic operator check for cli-codex:EC-002: passes through model-or-balance stderr and exit status. | single |
| stress | cli-codex-EC-003 | [EC-003 -- cli-codex rate limit](stress/rate-limit.md) | Hermetic operator check for cli-codex:EC-003: passes through rate-limit stderr and exit status without a retry. | single |
| stress | cli-codex-EC-004 | [EC-004 -- cli-codex timeout](stress/timeout.md) | Hermetic operator check for cli-codex:EC-004: marks a stalled dispatch timed out and invokes captured-pid reaping. | single |
| stress | cli-codex-EC-005 | [EC-005 -- cli-codex stdin closure](stress/stdin-hang.md) | Hermetic operator check for cli-codex:EC-005: closes stdin so a headless codex process cannot wait for input. | single |
| stress | cli-codex-EC-006 | [EC-006 -- cli-codex child spec gate](stress/child-spec-gate.md) | Hermetic operator check for cli-codex:EC-006: passes the non-interactive child gate environment to codex. | single |
| stress | cli-codex-EC-007 | [EC-007 -- cli-codex sandbox or permission](stress/sandbox-permission.md) | Hermetic operator check for cli-codex:EC-007: keeps the codex default read-only and records explicit workspace-write. | single |
| stress | cli-codex-EC-008 | [EC-008 -- cli-codex missing transport](stress/transport-missing.md) | Hermetic operator check for cli-codex:EC-008: refuses dispatch when command -v codex fails. | single |
| stress | cli-codex-EC-009 | [EC-009 -- cli-codex budget rejection](stress/budget-rejection.md) | Hermetic operator check for cli-codex:EC-009: rejects an over-budget codex lineage before spawning a process. | single |
| stress | cli-codex-EC-010 | [EC-010 -- cli-codex partial lineage death](stress/partial-lineage-death.md) | Hermetic operator check for cli-codex:EC-010: reports a signal-killed codex process as non-success. | single |
| stress | cli-codex-EC-011 | [EC-011 -- cli-codex orphan cleanup](stress/orphan-cleanup.md) | Hermetic operator check for cli-codex:EC-011: invokes captured-pid and direct-child cleanup without a blanket process sweep. | single |
| stress | cli-codex-EC-012 | [EC-012 -- cli-codex worktree collision](stress/worktree-collision.md) | Hermetic operator check for cli-codex:EC-012: dispatches from each isolated worktree cwd without crossing boundaries. | single |
| stress | cli-codex-EC-013 | [EC-013 -- cli-codex node modules integrity](stress/node-modules-integrity.md) | Hermetic operator check for cli-codex:EC-013: preserves independent worktree node_modules boundaries during dispatch. | single |
| stress | cli-codex-EC-014 | [EC-014 -- cli-codex self invocation](stress/self-invocation.md) | Hermetic operator check for cli-codex:EC-014: blocks same-kind recursion before spawning codex. | single |

Scenarios: 43 across 11 categories. Next free ID: CX-031.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator running on a non-Codex runtime (Claude Code, OpenCode, Copilot or shell).
2. The orchestrator decides whether to delegate to Codex CLI via the `cli-codex` skill, picks the right profile/sandbox/reasoning-effort and uses the canonical prompt for the scenario: natural-human by default, RCAF only when the actor is an AI orchestrator.
3. The operator captures both the dispatch command and the user-visible outcome.
4. The scenario passes only when the dispatch is sound, the Codex output matches the expected signals and the returned result would satisfy a real user.

### Command notation

- CLI commands shown as `codex <subcommand> [args]` (e.g., `codex exec "..." --model gpt-6-luna`)
- Bash commands shown as `bash: <command>` (e.g., `bash: command -v codex`)
- File capture shown as `> /tmp/<file>` (orchestrator captures Codex output to a temp file for inspection)
- `->` separates sequential steps in the command sequence column
- Always include `-c service_tier="default"` on `codex exec` invocations

### Run order

1. Probe runtime capacity at start (Codex CLI rate-limit headroom, OS sandbox availability).
2. Reserve one coordinator on the calling AI side. Do not nest Codex coordinators.
3. Saturate remaining worker slots with parallel `codex exec` calls (read-only sandbox is safe to fan out, workspace-write must serialize on overlapping files).
4. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
5. Run destructive scenario `CX-007` in a dedicated, isolated wave with no parallel siblings.
6. After each wave, save context and evidence, then begin the next wave.
7. Record a utilization table, per-feature file references and evidence paths in the final report.

Recommended wave layout:

- Wave 1 (parallel-safe, read-only): `CX-001`, `CX-002`, `CX-003`, `CX-005`, `CX-009`, `CX-010`, `CX-011`, `CX-012`, `CX-015`, `CX-019`, `CX-021`, `CX-022`, `CX-024`
- Wave 2 (workspace-write, serial on overlapping paths): `CX-006`, `CX-013`, `CX-014`, `CX-018`, `CX-023`, `CX-025`
- Wave 3 (session continuity, requires hook setup): `CX-016`, `CX-017`
- Wave 4 (integration features, may require image asset / web): `CX-004`, `CX-008`, `CX-020`
- Wave 5 (DESTRUCTIVE, isolated, requires approval): `CX-007`

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP`
> outcome and reason are recorded into
> `cli-codex/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Rules

### Preconditions

1. Working directory is project root and contains `.git/`.
2. Codex CLI is installed and on PATH: `command -v codex` returns a non-empty path. If not installed, run `npm i -g @openai/codex` first.
3. Codex CLI is authenticated via ChatGPT OAuth: `codex login` has succeeded (ChatGPT Plus/Pro/Business/Edu/Enterprise account).
4. The active runtime is NOT Codex CLI itself - the self-invocation guard in ../ROUTER.md §3 must not trip. Verify by running `awk 'BEGIN{for(k in ENVIRON) print k}' | grep -i codex_` and confirming no `CODEX_SESSION_ID` or `CODEX_*` vars are set.
5. The skill's reference and asset files exist at `.skilled/skills/system-cli-orchestration/cli-codex/{references,assets}/` so prompt-quality and template scenarios resolve.
6. `gpt-6-luna` is the documented default model; `gpt-5.5`, `gpt-5.6-terra`, `gpt-6.1-terra`, `gpt-6-sol`, `gpt-6.2-sol`, and `gpt-6.3-astra` are the documented alternates (each with its own reasoning-effort ceiling — see SKILL.md §3 / `references/cli-reference.md` §5). Use the model a scenario names; do not substitute IDs outside this roster. A ChatGPT-account login accepts only the models its plan lists, so pass `-m` when in doubt.
7. `service_tier="default"` MUST be passed explicitly on every `codex exec` invocation in this playbook (per the explicit tier rule). Never rely on a global config default.
8. Destructive scenario `CX-007` (danger-full-access) MUST run only against rebuildable, non-production data and requires explicit human approval before execution.

### Evidence

- Full command transcript including the exact `codex exec` invocation with all flags
- The user request that triggered the delegation
- The orchestrator-side reasoning for profile, sandbox and reasoning_effort selection
- The canonical prompt actually dispatched (not just paraphrased), whether natural-human or RCAF for AI-orchestrator scenarios
- Codex stdout (and stderr captured via `2>&1`)
- Exit code from `codex exec`
- The final user-facing outcome and a PASS, PARTIAL or FAIL verdict with rationale

### Review

Inputs required:

1. `manual-testing-playbook.md`
2. Referenced per-feature files under `manual-testing-playbook/NN--category-name/`
3. Scenario execution evidence (transcripts, captured stdout files, exit codes)
4. Feature-to-scenario coverage map
5. Triage notes for all non-pass outcomes

For each executed scenario, check:

1. Preconditions were satisfied (Codex installed, authenticated, non-Codex runtime).
2. Prompt and command sequence were executed as written, including `service_tier="default"`.
3. Expected signals are present in Codex stdout / stderr / exit code.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Scenario verdict:
- `PASS`: all acceptance checks true
- `PARTIAL`: core behavior works but non-critical evidence (e.g., timing data) is incomplete
- `FAIL`: expected behavior missing, contradictory output, dispatch broken or critical check failed

Feature verdict rules:
- `PASS`: all mapped scenarios for feature are `PASS`
- `PARTIAL`: at least one mapped scenario is `PARTIAL`, none are `FAIL`
- `FAIL`: any mapped scenario is `FAIL`

Hard rule: any critical-path scenario `FAIL` (CX-001, CX-005, CX-006) forces feature verdict to `FAIL`. The default invocation, read-only sandbox and workspace-write sandbox are the load-bearing baseline. If any of them fail the skill cannot be released.

Keep global verdict logic in the root playbook. Put feature-specific acceptance caveats (e.g., danger-full-access approval evidence for CX-007, hook installation checks for CX-016) in the matching per-feature files.

Destructive scenarios: `CX-007` (`danger-full-access` sandbox) MUST run with explicit user approval and against a sandbox folder, not the live workspace. Capture the approval acknowledgement as evidence.

## Release

Release is `READY` only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios (`CX-001`, `CX-005`, `CX-006`) are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files.
4. No unresolved blocking triage item remains.

## Guard-hook parity

The Codex-side guard adapters that make a live Codex session honor the same spec-gate / dispatch / freshness / post-edit / completion guardrails as Claude and OpenCode are runtime infrastructure, not `cli-codex` dispatch features, so they are validated in the hub's shared plugins-and-hooks playbook rather than this scored corpus — see [`../../manual-testing-playbook/plugins-and-hooks/codex-hook-parity.md`](../../manual-testing-playbook/plugins-and-hooks/codex-hook-parity.md).

## Automated test cross-reference

The `cli-codex` skill is an orchestrator wrapper around a third-party binary (`codex`) and does not own a Python or JavaScript test suite of its own. Cross-references point at upstream and adjacent test surfaces:

| Test Surface | Coverage | Playbook Overlap |
|---|---|---|
| Upstream Codex CLI repo (`https://github.com/openai/codex`) | Codex binary correctness | Out of scope for this playbook. We validate that our skill dispatches the binary correctly, not that the binary itself is correct |
| `.skilled/skills/system-spec-kit/runtime/dist/hooks/codex/{session-start,user-prompt-submit}.js` | Hook contract integration | `CX-016` exercises the hook scripts via the documented manual smoke checks in `hook-contract.md` §7 |
| `.skilled/skills/system-cli-orchestration/cli-codex/references/hook-contract.md` §7 manual smoke checks | Hook output shape | `CX-016` |
| `.skilled/skills/sk-doc/scripts/validate_document.py` | Markdown structure validation for this playbook | This playbook itself (root MUST validate cleanly) |
| `.skilled/skills/sk-git/scripts/hooks/git-preflight-advisory.mjs` | Shared `PreToolUse` `exec` advisory hook | `CX-029` |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/cli-codex.vitest.ts` | Hermetic fan-out, lineage, timeout, and transport stress cells for the `cli-codex` adapter | `cli-codex-EC-001` .. `cli-codex-EC-014` |

There is no automated coverage for default-invocation, sandbox-mode, reasoning_effort, agent_routing or built-in-tool scenarios. Manual playbook execution IS the canonical validation surface for those features. Re-run the wave plan before each release.

## Stress matrix

This category runs the shared hermetic stress-matrix cells for the `cli-codex` adapter: authentication, model/balance, rate-limit, timeout, stdin closure, child-spec-gate, sandbox/permission, missing transport, budget rejection, partial lineage death, orphan cleanup, worktree collision, node_modules integrity, and self-invocation. Every cell runs as a fully automated Vitest check with no live external Codex process; there is no operator-facing prompt beyond the run-this-test instruction.
