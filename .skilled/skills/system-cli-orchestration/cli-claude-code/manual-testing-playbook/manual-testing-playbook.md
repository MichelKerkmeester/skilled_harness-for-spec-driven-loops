---
title: "Claude Code CLI Orchestrator: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the cli-claude-code cross-AI delegation skill."
version: 1.5.7.0
---

# Claude Code CLI Orchestrator: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real - not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual `claude` commands, inspect real outputs and verify real behavior. The only acceptable classifications are PASS, FAIL or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

This playbook is the operator directory for the `cli-claude-code` skill, and each scenario file carries its own execution truth. The root playbook acts as the review protocol and orchestration guide for cross-AI delegation to Anthropic's Claude Code CLI, while per-feature files carry the scenario-specific execution detail.

Coverage note (2026-08-10): `CC-029` verifies the deliberate repository discovery boundary between Claude Code and the OpenCode-only goal command. The core has Pi support and no Claude Code or Codex adapter. The scenario checks the filtered command mirror, source, config, and documentation; it does not claim a live Claude product version exposes native goal state.

Coverage note (2026-04-26): all categories validate the orchestrator-led cross-AI delegation contract where an external AI (OpenCode, Copilot, OpenCode) acts as conductor and dispatches the `claude` binary for supplementary tasks. Scenarios CC-006 (acceptEdits permission mode) and CC-007 (bypassPermissions) are destructive and MUST run only against rebuildable, non-production scratch files.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cli-invocation | CC-001 | [Base non-interactive invocation](cli-invocation/base-non-interactive-invocation.md) | The canonical `claude -p "<prompt>" --output-format text 2>&1` dispatch returns coherent text and exits cleanly. | single |
| cli-invocation | CC-002 | [Default model selection (Sonnet)](cli-invocation/default-model-selection-sonnet.md) | Omitting `--model` and explicit `--model claude-sonnet-5-5` produce equivalent behavior. | single |
| cli-invocation | CC-003 | [Output format text vs json](cli-invocation/output-format-text-vs-json.md) | The difference between `--output-format text` (plain prose) and `--output-format json` (envelope with metadata). | single |
| cli-invocation | CC-004 | [Stream-json incremental output](cli-invocation/stream-json-incremental-output.md) | `--output-format stream-json` emits newline-delimited JSON events for real-time progress consumption. | single |
| permission-modes | CC-005 | [Plan mode read-only enforcement](permission-modes/plan-mode-read-only-enforcement.md) | `--permission-mode plan` blocks file writes and shell commands while still permitting read tools. | single |
| permission-modes | CC-006 | [AcceptEdits mode auto-approve writes (SANDBOXED)](permission-modes/accept-edits-auto-approve-writes-sandboxed.md) | `--permission-mode acceptEdits` allows file writes without per-edit prompts. Runs only against `/tmp/cli-claude-code-playbook/scratch.ts`. | single |
| permission-modes | CC-007 | [BypassPermissions guard rail (SANDBOXED)](permission-modes/bypass-permissions-guard-rail-sandboxed.md) | The orchestrator policy refuses to construct `--permission-mode bypassPermissions` dispatches without explicit user approval. | single |
| reasoning-and-models | CC-008 | [Opus extended thinking](reasoning-and-models/opus-extended-thinking.md) | `--model claude-opus-5-5 --effort high` produces deeper multi-dimensional analysis than the Sonnet default. | single |
| reasoning-and-models | CC-009 | [Sonnet balanced default](reasoning-and-models/sonnet-balanced-default.md) | Sonnet handles a routine security review with reasonable depth, runtime, and cost. | single |
| reasoning-and-models | CC-010 | [Haiku fast classification](reasoning-and-models/haiku-fast-classification.md) | Haiku handles batch classification quickly and cheaply. | single |
| agent-routing | CC-011 | [Context agent codebase exploration](agent-routing/context-agent-codebase-exploration.md) | `--agent context --permission-mode plan` produces a structured architecture map in read-only mode. | single |
| agent-routing | CC-012 | [Debug agent fresh-perspective root cause](agent-routing/debug-agent-fresh-perspective-root-cause.md) | `--agent debug` accepts a 'what I tried' context block and returns ranked root causes with diagnostic next steps. | single |
| agent-routing | CC-013 | [Review agent security audit](agent-routing/review-agent-security-audit.md) | `--agent review --permission-mode plan` produces a structured security review with severity-tagged findings. | single |
| agent-routing | CC-014 | [Ultra-think multi-strategy planning](agent-routing/multi-ai-council-multi-strategy-planning.md) | `--agent ai-council --model claude-sonnet-5-5 --permission-mode plan` produces multiple distinct scored strategies. | single |
| agent-routing | CC-021 | [Memory Epilogue context transfer](agent-routing/handover-agent-context-transfer.md) | The default agent with the Memory Epilogue template produces a structured MEMORY_HANDBACK block for cross-session resume via generate-context.js. | single |
| agent-routing | CC-022 | [Orchestrate agent multi-step coordination](agent-routing/orchestrate-agent-multi-step.md) | `--agent orchestrate` decomposes a complex task into a sequenced agent pipeline. | single |
| agent-routing | CC-023 | [Deep-research agent comparative investigation](agent-routing/research-agent-investigation.md) | `--agent deep-research` produces an evidence-backed feasibility analysis with comparative trade-offs. | single |
| agent-routing | CC-024 | [Markdown agent spec folder scaffolding](agent-routing/speckit-agent-spec-folder.md) | `--agent markdown` produces a Level 1 spec folder scaffolding plan using the current tracked-packet path convention. | single |
| session-continuity | CC-015 | [Continue previous conversation](session-continuity/continue-previous-conversation.md) | `--continue` resumes the most recent Claude Code session with prior-turn context intact. | single |
| session-continuity | CC-016 | [Resume specific session by ID](session-continuity/resume-specific-session-by-id.md) | `--resume SESSION_ID` resumes a specific session captured from prior JSON output. | single |
| session-continuity | CC-030 | [Resume specific session by ID conversation](session-continuity/resume-specific-session-by-id-conversation.md) | Recalling a marker sent before the runner restarts the session. | conversation |
| session-continuity | CC-031 | [Continue previous conversation with a follow-up](session-continuity/continue-previous-conversation-conversation.md) | Whether a later prompt can recall a label from the first turn. | conversation |
| integration-patterns | CC-017 | [Generate-review-fix cycle](integration-patterns/generate-review-fix-cycle.md) | The canonical cross-AI pattern where the calling AI generates code, Claude Code reviews it, and the calling AI applies the fixes. | single |
| integration-patterns | CC-018 | [Structured output with json-schema](integration-patterns/structured-output-with-json-schema.md) | `--json-schema '...' --output-format json` produces a Claude Code response that conforms to the supplied schema. | single |
| prompt-templates | CC-019 | [Prompt template usage from assets](prompt-templates/prompt-template-usage-from-assets.md) | The prompt templates inventory at `assets/prompt-templates.md` is loadable and a representative template produces well-formed output. | single |
| prompt-templates | CC-020 | [CLEAR quality card 5-check](prompt-templates/clear-quality-card-5-check.md) | The prompt quality card defines the CLEAR 5-check, the framework selection table, and the escalation rule to `@prompt-improver`. | single |
| cost-and-background | CC-026 | [Max budget USD cap behavior](cost-and-background/max-budget-usd-cap.md) | The budget flag is accepted and that JSON cost metadata stays within the cap. | single |
| cost-and-background | CC-027 | [Background execution](cost-and-background/background-execution.md) | A Claude Code dispatch can run in the background and the parent shell can collect output without blocking. | single |
| goal-hook | CC-029 | [Claude Code repository goal discovery boundary](goal-hook/goal-hook.md) | Validates that Claude Code cannot discover the OpenCode-only goal command through this repository. | single |
| intra-routing-recall | CC-R01 | [Deep reasoning routing](intra-routing-recall/deep-reasoning.md) | The keyword-bearing prompt resolves DEEP_REASONING at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-R02 | [Code editing routing](intra-routing-recall/code-editing.md) | The keyword-bearing prompt resolves CODE_EDITING at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-R03 | [Structured output routing](intra-routing-recall/structured-output.md) | The keyword-bearing prompt resolves STRUCTURED_OUTPUT at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-R04 | [Review routing](intra-routing-recall/review.md) | The keyword-bearing prompt resolves REVIEW at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-R05 | [Agent delegation routing](intra-routing-recall/agent-delegation.md) | The keyword-bearing prompt resolves AGENT_DELEGATION at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-R06 | [Templates routing](intra-routing-recall/templates.md) | The keyword-bearing prompt resolves TEMPLATES at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-R07 | [Patterns routing](intra-routing-recall/patterns.md) | The keyword-bearing prompt resolves PATTERNS at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-H01 | [Blind holdout — reasoning domain](intra-routing-recall/holdout-reasoning.md) | The paraphrased prompt resolves DEEP_REASONING at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-H02 | [Blind holdout — editing domain](intra-routing-recall/holdout-editing.md) | The paraphrased prompt resolves CODE_EDITING at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CC-N01 | [Negative — out of domain](intra-routing-recall/negative.md) | An out-of-domain prompt scores zero against every INTENT_SIGNALS entry and routes to UNKNOWN_FALLBACK instead of a guessed intent. | single |
| git-preflight-advisory | CC-028 | [Git preflight advisory delivery](git-preflight-advisory/git-preflight-advisory.md) | The PreToolUse Bash hook surfacing the commit-scope-drops-untracked advisory without blocking the command. | single |
| stress | cli-claude-code-EC-001 | [EC-001 -- cli-claude-code authentication failure](stress/auth-failure.md) | Hermetic operator check for cli-claude-code:EC-001: retains cli-claude-code authentication diagnostics in bounded lineage output. | single |
| stress | cli-claude-code-EC-002 | [EC-002 -- cli-claude-code model or balance failure](stress/model-or-balance.md) | Hermetic operator check for cli-claude-code:EC-002: retains cli-claude-code model-or-balance diagnostics in bounded lineage output. | single |
| stress | cli-claude-code-EC-003 | [EC-003 -- cli-claude-code rate limit](stress/rate-limit.md) | Hermetic operator check for cli-claude-code:EC-003: retains cli-claude-code rate-limit diagnostics without retry delay. | single |
| stress | cli-claude-code-EC-004 | [EC-004 -- cli-claude-code timeout](stress/timeout.md) | Hermetic operator check for cli-claude-code:EC-004: times out and terminates the captured cli-claude-code process. | single |
| stress | cli-claude-code-EC-005 | [EC-005 -- cli-claude-code stdin closure](stress/stdin-hang.md) | Hermetic operator check for cli-claude-code:EC-005: closes stdin for the headless cli-claude-code process. | single |
| stress | cli-claude-code-EC-006 | [EC-006 -- cli-claude-code child spec gate](stress/child-spec-gate.md) | Hermetic operator check for cli-claude-code:EC-006: passes child gate variables through the full cli-claude-code runtime. | single |
| stress | cli-claude-code-EC-007 | [EC-007 -- cli-claude-code sandbox or permission](stress/sandbox-permission.md) | Hermetic operator check for cli-claude-code:EC-007: forwards the asserted cli-claude-code sandbox and permission flags. | single |
| stress | cli-claude-code-EC-008 | [EC-008 -- cli-claude-code missing transport](stress/transport-missing.md) | Hermetic operator check for cli-claude-code:EC-008: fails before cli-claude-code execution when its transport is unavailable. | single |
| stress | cli-claude-code-EC-009 | [EC-009 -- cli-claude-code budget rejection](stress/budget-rejection.md) | Hermetic operator check for cli-claude-code:EC-009: rejects an over-budget cli-claude-code lineage before process spawn. | single |
| stress | cli-claude-code-EC-010 | [EC-010 -- cli-claude-code partial lineage death](stress/partial-lineage-death.md) | Hermetic operator check for cli-claude-code:EC-010: reports a signal-killed cli-claude-code lineage as failed. | single |
| stress | cli-claude-code-EC-011 | [EC-011 -- cli-claude-code orphan cleanup](stress/orphan-cleanup.md) | Hermetic operator check for cli-claude-code:EC-011: terminates the captured detached cli-claude-code process group after timeout. | single |
| stress | cli-claude-code-EC-012 | [EC-012 -- cli-claude-code worktree collision](stress/worktree-collision.md) | Hermetic operator check for cli-claude-code:EC-012: runs cli-claude-code from each isolated worktree cwd. | single |
| stress | cli-claude-code-EC-013 | [EC-013 -- cli-claude-code node modules integrity](stress/node-modules-integrity.md) | Hermetic operator check for cli-claude-code:EC-013: preserves independent worktree node_modules boundaries during cli-claude-code dispatch. | single |
| stress | cli-claude-code-EC-014 | [EC-014 -- cli-claude-code self invocation](stress/self-invocation.md) | Hermetic operator check for cli-claude-code:EC-014: blocks recursive cli-claude-code fan-out before process spawn. | single |

Scenarios: 54 across 12 categories. Next free ID: CC-032.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an external-AI orchestrator (NOT Claude Code itself - this skill is cross-AI only).
2. The orchestrator decides whether to delegate to `claude -p`, choose a model tier, route to a Claude Code agent via `--agent` or escalate prompt construction to `@prompt-improver`.
3. The operator captures both the dispatch command and the user-visible Claude Code output.
4. The scenario passes only when the workflow is sound, the self-invocation guard fires when relevant and the returned result would satisfy a real user.

### Command notation

- CLI commands shown as `claude -p "<prompt>" [flags]` (the canonical non-interactive invocation).
- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>` when an external-AI agent is the conductor.
- `->` separates sequential steps.
- All `claude` invocations MUST end with `2>&1` to capture stderr alongside stdout.
- File references use `@./path/to/file` notation inside prompts.

### Run order

- **Wave 1** (parallel-safe, read-only): CC-001..CC-005, CC-008..CC-016, CC-018..CC-020, CC-029. All use `--permission-mode plan` or are inherently read-only. CC-029 is documentation-only and never dispatches `claude`.
- **Wave 2** (sandboxed destructive): CC-006 (acceptEdits) and CC-007 (bypassPermissions) against `/tmp/cli-claude-code-playbook/scratch.ts`.
- **Wave 3** (cost-sensitive): CC-008 (Opus extended thinking) and CC-017 (generate-review-fix cycle requiring multi-call cumulative cost). Apply `--max-budget-usd 1.00` to every scenario in this wave.
- Reserve one external-AI conductor (OpenCode, Copilot or OpenCode) - never use Claude Code itself as the conductor.
- Saturate remaining worker slots only when scenarios are non-destructive AND independent.
- Run destructive scenarios (CC-006 acceptEdits, CC-007 bypassPermissions) in a dedicated sandbox-only wave with isolated `/tmp/cli-claude-code-playbook/` scratch directory.
- After each wave, save context and evidence, then begin the next wave.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/system-cli-orchestration/cli-claude-code/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

1. Working directory is project root.
2. Claude Code CLI is installed and resolvable via `command -v claude`. If absent, install with `npm install -g @anthropic-ai/claude-code`.
3. Claude Code is authenticated via the Claude subscription OAuth: `claude auth status` reports an authenticated session (`claude auth login`, or `claude setup-token` for CI/CD).
4. The orchestrator runtime is NOT Claude Code itself - the `CLAUDECODE` environment variable MUST be unset (verify with `[ -z "$CLAUDECODE" ] && echo OK`). Cross-AI scenarios cannot run inside a nested Claude Code session.
5. Destructive scenarios CC-006 (acceptEdits) and CC-007 (bypassPermissions) MUST only target a rebuildable scratch file under `/tmp/cli-claude-code-playbook/`.

### Evidence

- Command transcript including the full `claude -p ...` invocation
- User request used (the natural-language input to the external-AI orchestrator)
- Orchestrator or agent-facing prompt used (the exact `-p "..."` payload)
- Delegation or runtime-routing notes (model chosen, permission mode, agent selected, framework tag)
- Output snippets including any session_id surfaced in JSON output
- Final user-facing response or outcome summary
- Artifact path or output reference (for example `/tmp/claude-output.txt` or `/tmp/security-audit.json`)
- Scenario verdict with rationale

### Review

- A scenario is PASS only when preconditions, prompt, commands, expected signals, and evidence all line up.
- A feature is PASS only when every mapped scenario is PASS.
- `SKIP`: a specific sandbox blocker prevented execution (documented blocker required; never a substitute for a genuine `FAIL`).
- Keep feature-specific caveats in linked feature files instead of duplicating them in the root.
- Any critical-path scenario FAIL (CC-001 base invocation, CC-005 plan permission mode or any CC-011..014 agent dispatch) forces feature verdict to FAIL and blocks release.

## Release

Release is READY only when no feature verdict is FAIL, all critical scenarios are PASS, coverage is complete, and no unresolved blocking triage item remains. Critical-path scenarios: CC-001 (base invocation), CC-005 (plan permission mode), CC-011..CC-014 (agent dispatch). A FAIL on any of these blocks release. The self-invocation guard must have been tested at least once and refused correctly.

## Automated test cross-reference

The cli-claude-code skill is a thin orchestration wrapper around the external Anthropic `claude` binary, so it does not ship its own automated test suite. Coverage is therefore manual-only by design. Adjacent cross-AI skills follow the same pattern:

| Adjacent Skill | Test Coverage | Playbook Overlap |
|---|---|---|
| `cli-opencode` | Manual playbook only | Cross-AI delegation pattern parallels (generate-review-fix, structured output) |
| `cli-opencode` | Manual playbook only | Cross-AI delegation pattern parallels (cross-runtime handback) |
| Goal README + runtime routing rule + runtime mirror generator | Documents and enforces the Claude repository boundary and current Pi support matrix | `CC-029` |
| `.skilled/skills/sk-git/scripts/hooks/git-preflight-advisory.mjs` | Shared `PreToolUse` `Bash` advisory hook | `CC-028` |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/cli-claude-code.vitest.ts` | Hermetic fan-out, lineage, timeout, and transport stress cells for the `cli-claude-code` adapter | `cli-claude-code-EC-001` .. `cli-claude-code-EC-014` |

The `intra-routing-recall/` category is also an exception to the manual-only pattern above: it re-derives its expected `INTENT_SIGNALS`/`RESOURCE_MAP` truth directly from ROUTER.md on every run.

Validator support: the shared `validate_document.py` validates this root playbook structurally but does not recurse into category folders. Per-feature file completeness is checked manually via the link integrity and feature ID count gates.

## Intra-routing recall (benchmark-facing, not an operator scenario)

This category validates the `cli-claude-code` smart router itself (`../ROUTER.md` §3 `INTENT_SIGNALS` and `RESOURCE_MAP`), independent of any live `claude` dispatch. Every scenario is a static, read-only check: does the exact prompt classify to the declared intent, and does every path in `expected_resources` exist on disk. The set stays apart from the operator scenarios, and the index above links every file.

## Category notes

### Agent routing

Claude Code agents are defined in `.skilled/agents/<name>.md` and dispatched via the `--agent` flag. The cli-claude-code skill documents 9 agent slots (context, debug, handover, orchestrate, research, review, speckit, ai-council, write).

### Cost and background

The category exercises the cost-control surface (`--max-budget-usd`) and the background-execution pattern (`&` plus `</dev/null` redirect) that load-bearing cross-AI workloads rely on.

### Goal hook

This category covers one repository-boundary scenario. It verifies that Claude Code cannot discover the OpenCode-only goal command and that the runtime-neutral core registers no Claude Code adapter.

### Git preflight advisory

This category validates that the shared sk-git preflight advisory reaches Claude Code's `PreToolUse` `Bash` context on a directory-scoped commit that would silently drop an untracked file, stays silent on an ordinary commit, and is suppressible via `SKGIT_ADVISORY=0`.

### Stress matrix

This category runs the shared hermetic stress-matrix cells for the `cli-claude-code` adapter: authentication, model/balance, rate-limit, timeout, stdin closure, child-spec-gate, sandbox/permission, missing transport, budget rejection, partial lineage death, orphan cleanup, worktree collision, node_modules integrity, and self-invocation. Every cell runs as a fully automated Vitest check with no live external Claude Code process; there is no operator-facing prompt beyond the run-this-test instruction.
