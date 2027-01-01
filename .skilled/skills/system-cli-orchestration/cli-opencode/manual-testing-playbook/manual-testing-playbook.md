---
title: "cli-opencode: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the cli-opencode CLI orchestrator skill."
version: 1.4.43.0
---

# cli-opencode: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real - not mocked, not stubbed, not classified as "unautomatable". AI agents executing these scenarios must run the actual `opencode run` invocations, inspect real outputs, capture real exit codes and verify real behavior. The only acceptable classifications are PASS, FAIL or SKIP (with a specific sandbox blocker documented). "UNAUTOMATABLE" is not a valid status.

> **SELF-INVOCATION GUARD**: The cli-opencode skill is the only cli-* skill that targets the same binary that runs OpenCode itself. Use cases 1 and 3 must be invoked from a non-OpenCode runtime (Claude Code, Copilot, raw shell). Use case 2 (parallel detached session) is the documented exception that lets an in-OpenCode operator spawn a SEPARATE session through `opencode serve` plus `--server <url>` with explicit parallel-session keywords (see the [install reference](../references/install-and-versions.md)). The skill refuses any other in-OpenCode self-dispatch with the documented refusal message (see ADR-001, SKILL.md §2 and integration-patterns.md §5).

This playbook is the operator directory for the `cli-opencode` skill, and each scenario file carries its own execution truth. Every scenario targets OpenCode 2 (pinned at 2.6.7). Effort rides on `-m` as a `#<level>` suffix and the spawn directory carries the working directory.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cli-invocation | CO-001 | [Base non-interactive invocation](cli-invocation/base-non-interactive-invocation.md) | The default skill shape (model + effort + format) returns a coherent JSON event stream and exits cleanly. | single |
| cli-invocation | CO-002 | [Output format default vs json](cli-invocation/format-default-vs-json.md) | The formatted log and the newline-delimited JSON event stream both run successfully and produce the expected output shape. | single |
| cli-invocation | CO-003 | [Working directory from the spawn directory](cli-invocation/dir-flag-working-directory.md) | The dispatched session working directory matches the spawn directory. | single |
| cli-invocation | CO-004 | [File attachment via -f / --file flag](cli-invocation/file-attachment-via-f-flag.md) | The dispatched session can read attached file contents without manual @./path embedding in the prompt body. | single |
| cli-invocation | CO-005 | [Verbose logs (--print-logs / --log-level) and the removed plugin-disable flag](cli-invocation/pure-and-print-logs.md) | Verbose logs surface to stderr without contaminating the JSON event stream on stdout. | single |
| external-dispatch | CO-006 | [External dispatch from Claude Code into OpenCode](external-dispatch/from-claude-code.md) | Claude Code can dispatch into a fresh OpenCode session via cli-opencode and load the project's full plugin / skill / MCP runtime. | single |
| external-dispatch | CO-008 | [Self-invocation guard refusal (ADR-001)](external-dispatch/self-invocation-refusal.md) | The cli-opencode skill refuses a circular dispatch when the originating runtime IS OpenCode and the prompt does NOT include explicit parallel-session keywords. | single |
| multi-provider | CO-012 | [Effort levels (minimal/low/medium/high)](multi-provider/variant-levels-comparison.md) | The effort range maps to reasoning effort and produces different output depth. | single |
| agent-routing | CO-013 | [Unflagged default-agent route](agent-routing/general-agent-default.md) | OMITTING `--agent` (never passing `--agent general`) produces the expected implementation-style behavior. | single |
| agent-routing | CO-014 | [Context LEAF agent (read-only)](agent-routing/context-leaf-agent.md) | `--agent context` enforces read-only behavior with no sub-dispatches and no writes. | single |
| agent-routing | CO-015 | [Review agent security audit](agent-routing/review-agent-security-audit.md) | `--agent review` produces a structured P0/P1/P2-tagged security review of a target file with file:line citations. | single |
| agent-routing | CO-017 | [Ultra-think multi-strategy planning](agent-routing/multi-ai-council-multi-strategy.md) | The orchestrate agent with ai-council produces multiple scored strategies. | single |
| session-continuity | CO-018 | [Continue last session via -c / --continue](session-continuity/continue-last-session.md) | The next dispatch resumes the most recent session in the project and the follow-up prompt has access to the prior turn's context. | single |
| session-continuity | CO-019 | [Resume specific session by id (-s / --session)](session-continuity/resume-by-session-id.md) | A specific session can be resumed by id and the resumed turn has access to that session's prior context. | single |
| session-continuity | CO-020 | [Fork session (--fork) and the --share prohibition](session-continuity/fork-and-share.md) | `--fork` (with `--continue` or `--session`) branches an existing session, and that SKILL.md NEVER rule 2 forbids `--share` because it is not a `run` flag. | single |
| integration-patterns | CO-022 | [Memory Epilogue handback to generate-context.js](integration-patterns/memory-epilogue-handback.md) | The dispatched session emits a delimited memory handback block with JSON payload. | single |
| prompt-templates | CO-023 | [Prompt templates inventory (15 templates)](prompt-templates/templates-inventory.md) | The canonical 15 templates documented in assets/prompt-templates.md are loadable and structurally complete. | single |
| prompt-templates | CO-024 | [CLEAR quality card 5-check](prompt-templates/clear-quality-card.md) | The CLEAR quality card resolves with its 5-check and framework selection table. | single |
| prompt-templates | CO-025 | [Template applied to a real dispatch](prompt-templates/template-applied-to-real-dispatch.md) | A chosen template with real placeholders produces a successful dispatch. | single |
| parallel-detached | CO-026 | [Parallel detached session (use case 2)](parallel-detached/parallel-detached-session.md) | An in-OpenCode operator spawns a separate session through a headless server. | single |
| parallel-detached | CO-027 | [Worker farm loop with </dev/null background dispatch](parallel-detached/worker-farm-loop.md) | N parallel detached sessions can be spawned in a `while read` loop with the documented `</dev/null` redirect to prevent silent stdin consumption. | single |
| parallel-detached | CO-028 | [Ablation suite via parallel detached sessions](parallel-detached/ablation-suite.md) | TEMPLATE 7 from prompt-templates.md (CIDI framework, parallel detached) can drive a small ablation comparison with results captured to per-session state files. | single |
| cross-repo-cross-server | CO-029 | [Cross-repo dispatch from the spawn directory](cross-repo-cross-server/cross-repo-dispatch.md) | A dispatch started in another repo's directory targets that repo's plugin / skill / MCP runtime without leaving the calling session. | single |
| cross-repo-cross-server | CO-030 | [Cross-server dispatch via --server](cross-repo-cross-server/attach-remote-server.md) | The documented `--server <url>` flag is documented and reachable; live remote server execution is out-of-scope (operator-environment-dependent). | single |
| cross-repo-cross-server | CO-031 | [Self-invocation guard fires on nested cross-repo dispatch](cross-repo-cross-server/self-invocation-guard-nested.md) | The layered detection refuses a nested dispatch from inside OpenCode. | single |
| agent-routing | CO-032 | [Deep-research command-owned iteration loop](agent-routing/deep-research-agent-iterations.md) | The deep research command drives a single iteration against a spec packet. | single |
| agent-routing | CO-033 | [Deep-review command-owned audit loop](agent-routing/deep-review-agent-audit.md) | The deep review command drives a single audit iteration against a spec packet. | single |
| agent-routing | CO-034 | [Orchestrate agent multi-agent coordination](agent-routing/orchestrate-agent-multi-agent.md) | `--agent orchestrate` produces a sequenced multi-agent decomposition without nested opencode run invocations. | single |
| prompt-templates | CO-037 | [MiniMax design build dispatch carries a measured Style Reference](prompt-templates/minimax-design-context-manifest.md) | MiniMax design dispatches use the profiled prompt shape with a measured Style Reference. | single |
| git-preflight-advisory | CO-038 | [Git preflight advisory delivery](git-preflight-advisory/git-preflight-advisory.md) | The tool.execute.before plugin surfacing the commit-scope-drops-untracked advisory via the next experimental.chat.system.transform without printing or blocking. | single |
| goal-hook | CO-039 | [Goal hook native opencode-goal validation](goal-hook/goal-hook.md) | Validates OpenCode goal actions, session isolation, fixed opaque state keys, lazy legacy migration, native token accounting, and system-prompt injection. | single |
| plugin-utilization | CO-041 | [cli-dispatch-audit live utilization on OpenCode 2](plugin-utilization/cli-dispatch-audit.md) | A blocked CLI dispatch is refused before it runs and that every allowed dispatch appends one audit record on OpenCode 2. | single |
| plugin-utilization | CO-042 | [codex-hooks-watchdog live utilization on OpenCode 2](plugin-utilization/codex-hooks-watchdog.md) | A live session reports drifted user-global Codex hooks into the watchdog log on OpenCode 2. | single |
| plugin-utilization | CO-043 | [mcp-route-guard live utilization on OpenCode 2](plugin-utilization/mcp-route-guard.md) | A native MCP call to a server the Code Mode manifest covers logs a WARN advisory on OpenCode 2. | single |
| plugin-utilization | CO-044 | [opencode-goal live utilization on OpenCode 2](plugin-utilization/opencode-goal.md) | A live session can set a goal, read its status and see the goal injected into a later request on OpenCode 2. | single |
| plugin-utilization | CO-045 | [session-cleanup live utilization on OpenCode 2](plugin-utilization/session-cleanup.md) | Startup safety warnings are injected and the dispose hook writes its log line on OpenCode 2. | single |
| plugin-utilization | CO-046 | [session-handover second-turn nudge](plugin-utilization/session-handover.md) | The handoff nudge reaching a later request in the same OpenCode session. | conversation |
| plugin-utilization | CO-047 | [sk-code-post-edit-quality live utilization on OpenCode 2](plugin-utilization/sk-code-post-edit-quality.md) | The comment-hygiene finding a write produces and its delivery in the next request. | single |
| plugin-utilization | CO-048 | [sk-git-message-gate live utilization on OpenCode 2](plugin-utilization/sk-git-message-gate.md) | Refusing an off-template commit message before git runs. | single |
| plugin-utilization | CO-049 | [sk-git-preflight-advisory live utilization on OpenCode 2](plugin-utilization/sk-git-preflight-advisory.md) | The advisory for a git command that fails a warn rule and on its delivery in the next request. | single |
| plugin-utilization | CO-051 | [system-completion-sentinel live utilization on OpenCode 2](plugin-utilization/system-completion-sentinel.md) | The advisory appended when a completion claim names a spec folder with an incomplete checklist. | single |
| plugin-utilization | CO-052 | [system-deep-loop-guard live utilization on OpenCode 2](plugin-utilization/system-deep-loop-guard.md) | The task-dispatch guard that refuses a deep-loop dispatch whose declared mode the target agent does not have. | single |
| plugin-utilization | CO-053 | [system-dist-freshness-guard live utilization on OpenCode 2](plugin-utilization/system-dist-freshness-guard.md) | The stale compiled dist warning that reaches the system prompt and the plugin log. | single |
| plugin-utilization | CO-054 | [system-skilled-advisor live utilization on OpenCode 2](plugin-utilization/system-skilled-advisor.md) | The advisor brief that scores the user prompt against the skill graph and its kill switch. | single |
| plugin-utilization | CO-055 | [system-spec-gate live utilization on OpenCode 2](plugin-utilization/system-spec-gate.md) | The deferred Gate 3 instruction and the enforced refusal of a write that has no bound spec folder. | single |
| plugin-utilization | CO-056 | [system-speckit-completion live utilization on OpenCode 2](plugin-utilization/system-speckit-completion.md) | The read-only completion tool that returns a spec folder's level and checklist evidence. | single |
| session-continuity | CO-057 | [Resume a specific session after restart](session-continuity/resume-by-session-id-conversation.md) | Session continuity for `CO-057`. It checks that OpenCode retains a session's fact after the runner restarts that session. | conversation |
| session-continuity | CO-058 | [Continue the current session across turns](session-continuity/continue-last-session-conversation.md) | Session continuity for `CO-058`. It checks that a later turn in the same OpenCode session uses an earlier fact. | conversation |
| goal-hook | CO-059 | [Bound goal remains visible on the next turn](goal-hook/goal-hook-conversation.md) | The OpenCode goal hook for `CO-059`. It checks that a packet-bound goal is visible to the model on a later turn. | conversation |
| intra-routing-recall | CO-H01 | [Blind holdout: full autonomous handoff](intra-routing-recall/holdout-full-runtime.md) | The paraphrased prompt resolves EXTERNAL_DISPATCH at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-H02 | [Blind holdout: background fan-out sessions](intra-routing-recall/holdout-background-fanout.md) | The paraphrased prompt resolves PARALLEL_DETACHED at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-N01 | [Negative: out-of-domain prompt routes nothing](intra-routing-recall/negative-out-of-domain.md) | An out-of-domain prompt scores zero against every intent and routes to fallback. | single |
| intra-routing-recall | CO-R01 | [External dispatch routing](intra-routing-recall/external-dispatch.md) | The keyword-bearing prompt resolves EXTERNAL_DISPATCH at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-R02 | [Parallel detached routing](intra-routing-recall/parallel-detached.md) | The keyword-bearing prompt resolves PARALLEL_DETACHED at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-R03 | [Cross-AI handback routing](intra-routing-recall/cross-ai-handback.md) | The keyword-bearing prompt resolves CROSS_AI_HANDBACK at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-R04 | [Agent dispatch routing](intra-routing-recall/agent-dispatch.md) | The keyword-bearing prompt resolves AGENT_DISPATCH at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-R05 | [Cross-repo routing](intra-routing-recall/cross-repo.md) | The keyword-bearing prompt resolves CROSS_REPO at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-R06 | [Templates routing](intra-routing-recall/templates.md) | The keyword-bearing prompt resolves TEMPLATES at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| intra-routing-recall | CO-R07 | [Patterns routing](intra-routing-recall/patterns.md) | The keyword-bearing prompt resolves PATTERNS at the documented INTENT_SIGNALS weight and that RESOURCE_MAP bundles the expected resource set. | single |
| stress | cli-opencode-EC-001 | [EC-001 -- cli-opencode authentication failure](stress/auth-failure.md) | Hermetic operator check for cli-opencode:EC-001: retains cli-opencode authentication diagnostics in bounded lineage output. | single |
| stress | cli-opencode-EC-002 | [EC-002 -- cli-opencode model or balance failure](stress/model-or-balance.md) | Hermetic operator check for cli-opencode:EC-002: retains cli-opencode model-or-balance diagnostics in bounded lineage output. | single |
| stress | cli-opencode-EC-003 | [EC-003 -- cli-opencode rate limit](stress/rate-limit.md) | Hermetic operator check for cli-opencode:EC-003: retains cli-opencode rate-limit diagnostics without retry delay. | single |
| stress | cli-opencode-EC-004 | [EC-004 -- cli-opencode timeout](stress/timeout.md) | Hermetic operator check for cli-opencode:EC-004: times out and terminates the captured cli-opencode process. | single |
| stress | cli-opencode-EC-005 | [EC-005 -- cli-opencode stdin closure](stress/stdin-hang.md) | Hermetic operator check for cli-opencode:EC-005: closes stdin for the headless cli-opencode process. | single |
| stress | cli-opencode-EC-006 | [EC-006 -- cli-opencode child spec gate](stress/child-spec-gate.md) | Hermetic operator check for cli-opencode:EC-006: passes child gate variables through the full cli-opencode runtime. | single |
| stress | cli-opencode-EC-007 | [EC-007 -- cli-opencode sandbox or permission](stress/sandbox-permission.md) | Hermetic operator check for cli-opencode:EC-007: forwards the asserted cli-opencode sandbox and permission flags. | single |
| stress | cli-opencode-EC-008 | [EC-008 -- cli-opencode missing transport](stress/transport-missing.md) | Hermetic operator check for cli-opencode:EC-008: fails before cli-opencode execution when its transport is unavailable. | single |
| stress | cli-opencode-EC-009 | [EC-009 -- cli-opencode budget rejection](stress/budget-rejection.md) | Hermetic operator check for cli-opencode:EC-009: rejects an over-budget cli-opencode lineage before process spawn. | single |
| stress | cli-opencode-EC-010 | [EC-010 -- cli-opencode partial lineage death](stress/partial-lineage-death.md) | Hermetic operator check for cli-opencode:EC-010: reports a signal-killed cli-opencode lineage as failed. | single |
| stress | cli-opencode-EC-011 | [EC-011 -- cli-opencode orphan cleanup](stress/orphan-cleanup.md) | Hermetic operator check for cli-opencode:EC-011: terminates the captured detached cli-opencode process group after timeout. | single |
| stress | cli-opencode-EC-012 | [EC-012 -- cli-opencode worktree collision](stress/worktree-collision.md) | Hermetic operator check for cli-opencode:EC-012: runs cli-opencode from each isolated worktree cwd. | single |
| stress | cli-opencode-EC-013 | [EC-013 -- cli-opencode node modules integrity](stress/node-modules-integrity.md) | Hermetic operator check for cli-opencode:EC-013: preserves independent worktree node_modules boundaries during cli-opencode dispatch. | single |
| stress | cli-opencode-EC-014 | [EC-014 -- cli-opencode self invocation](stress/self-invocation.md) | Hermetic operator check for cli-opencode:EC-014: blocks recursive cli-opencode fan-out before process spawn. | single |
| external-dispatch | CO-007 | [External dispatch from OpenCode into OpenCode (use case 1)](external-dispatch/from-opencode-into-opencode.md) | An OpenCode-originated dispatch routes to use case 1 and the session calls Code Graph search. | single |
| integration-patterns | CO-021 | [Cross-AI orchestration handback (use case 3)](integration-patterns/cross-ai-orchestration-handback.md) | An OpenCode-originated dispatch routes to use case 3 and runs the spec-kit trigger index lookup. | single |

Scenarios: 75 across 14 categories. Next free ID: CO-060.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator running on a non-OpenCode runtime (Claude Code, Copilot or raw shell), OR an in-OpenCode operator with explicit parallel-session keywords.
2. The orchestrator decides whether to delegate to OpenCode CLI via cli-opencode, picks the right model + agent + effort + format + spawn directory and constructs a Role -> Context -> Action -> Format prompt per the prompt quality card.
3. The operator captures both the dispatch command and the user-visible outcome (JSON event stream parsed, `tool_use` events surfaced, final `text` response).
4. The scenario passes only when the dispatch is sound, the OpenCode output matches the expected signals and the returned result would satisfy a real user.

### Command notation

- CLI commands shown as `opencode run [args] "<prompt>"` (the canonical non-interactive invocation).
- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `As @<agent>: <instruction>` when the prompt-time inline routing pattern is used (per `references/agent-delegation.md` §5).
- `->` separates sequential steps.
- All `opencode run` invocations MUST pipe to a `.jsonl` file with `2>&1` to capture both the JSON event stream and any stderr.
- File references inside dispatched prompts use `@/absolute/path` or `@./relative/path` notation (`sk-code` baseline compatible).
- Memory Epilogue references use `<!-- MEMORY_HANDBACK_START -->` / `<!-- MEMORY_HANDBACK_END -->` HTML comment delimiters.

### Run order

1. Probe runtime capacity at start - confirm OpenCode CLI version, provider auth, MCP server registration and budget headroom.
2. Reserve one external-AI conductor (Claude Code, Copilot or raw shell) for use cases 1 and 3. Never use OpenCode itself as the conductor for those.
3. Saturate remaining worker slots only when scenarios are non-destructive AND independent.
4. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
5. Run parallel detached scenarios (CO-026, CO-027, CO-028) in a dedicated wave with isolated port range (e.g., 4096-4299) to avoid port collisions with other workloads.
6. After each wave, save context and evidence (JSON event streams, session ids, ratio computations), then begin the next wave.
7. Record utilization table, per-feature file references and evidence paths in the final report.
8. No scenario passes `--share` (`run` has no such flag, see the [install reference](../references/install-and-versions.md)). The playbook validates session creation only.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP`
> outcome and reason are recorded into
> `cli-opencode/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Rules

### Preconditions

1. Working directory is project root and contains `.git/`.
2. OpenCode CLI is installed and on PATH: `command -v opencode` returns a non-empty path. If absent, install via `brew install opencode` (macOS) or `curl -fsSL https://opencode.ai/v2/install | bash`.
3. OpenCode 2 is pinned at 2.6.7 ([install reference](../references/install-and-versions.md)). Drift is handled per `references/cli-reference.md` §9.
4. The default model resolves: `opencode models --standalone` must list the `opencode-go/` prefix for `opencode-go/deepseek-v4.1-flash`, and `opencode auth list` must show `OpenCode Go`. The `opencode-go/` route is the default route and needs its own login first (`opencode auth login opencode-go`) on a fresh machine. Multi-provider scenarios additionally need: direct Kimi For Coding credentials when exercising `kimi-for-coding/k2p7`.
5. The active runtime for use case 1 and 3 scenarios is NOT OpenCode itself. Confirm by checking no `OPENCODE_*` env vars other than `OPENCODE_API_KEY` are set. Use case 2 scenarios (CO-026, CO-027, CO-028) explicitly include the parallel-session keywords required to permit the dispatch from inside OpenCode.
6. The skill's reference and asset files exist at `.skilled/skills/system-cli-orchestration/cli-opencode/{references,assets}/` so prompt-quality, template and routing scenarios resolve.
7. The `code_mode` MCP server is registered in `opencode.json` and the `system-skilled-advisor` plugin is loaded, so use case 1 (CO-006) can call `spec_kit_skill_advisor_status` and reach Code Mode's manuals. Use case 3 (cross-AI handback) scenarios additionally need `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` present on disk.
8. The operator's repo root resolves via `REPO_ROOT="$(pwd)"` (run from the project root). `run` has no directory flag, so it starts in the directory instead (`cd <path> && opencode run ...`).
9. Destructive scenarios (CO-026, CO-027, CO-028) MUST follow strict sandboxing and recovery rules. Each MUST run with its working directory set to `/tmp/co-share-sandbox-NNN/` (where NNN is the scenario ID). Each MUST NOT run inside the operator project tree. No scenario passes `--share`. Recovery is mandatory after every run (pass or fail): remove the sandbox tmpdir via `rm -rf /tmp/co-share-sandbox-NNN/` and confirm the capture files are outside the project tree.

### Evidence

- Full command transcript including the exact `opencode run` invocation with all flags
- The user request that triggered the delegation
- The orchestrator-side reasoning for model + agent + effort + format + spawn directory selection
- The Role -> Context -> Action -> Format prompt actually dispatched (not just paraphrased)
- OpenCode JSON event stream captured to file (`.jsonl`)
- Exit code from `opencode run`
- Session id captured from the `sessionID` field of the event stream
- The final `text` event summary
- The final user-facing outcome and a PASS, FAIL or SKIP verdict with rationale
- For the destructive scenarios (CO-026, CO-027, CO-028), capture the sandbox directory value and confirm the dispatch transcript contains no `--share` invocation

### Review

For each executed scenario, check:

1. Preconditions were satisfied (especially `OPENCODE_*` env unset for use cases 1 and 3, `OPENCODE_API_KEY` aside, parallel-session keywords present for use case 2 and the project MCP servers registered).
2. Prompt and command sequence were executed as written, with the documented model + agent + effort + format + spawn directory.
3. Expected signals are present in the captured JSON event stream (`step_start`, `tool_use`, `text` and `step_finish` events, with the session id in `sessionID`).
4. Evidence is complete and readable, including stderr captured via `2>&1` when documented.
5. Outcome rationale is explicit and references the user-visible deliverable (final summary, `tool_use` payloads, captured `sessionID`).

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output, self-invocation guard tripped when it should not have, parallel-session keywords missing when needed or critical check failed
- `SKIP`: a specific sandbox or runtime blocker prevents execution, and each `SKIP` must name the blocker

Feature verdict rules:
- `PASS`: all mapped scenarios for feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`

Hard rule: any critical-path scenario `FAIL` (CO-001 base invocation, CO-008 self-invocation refusal, CO-013 general agent route or CO-026 parallel detached session) forces the feature verdict to `FAIL` and blocks release.

Keep global verdict logic in the root playbook. Put feature-specific acceptance caveats in the matching per-feature files.

## Release

Release is `READY` only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is complete: every root-index ID maps to exactly one scenario file.
4. No unresolved blocking triage item remains.
5. Self-invocation guard has been tested at least once (CO-008) and refused correctly.
6. The cross-repo nested guard (CO-031) has confirmed cross-repo alone does NOT bypass the self-invocation refusal.

## Automated test cross-reference

Adjacent cross-AI skills follow the same pattern. `cli-claude-code` has manual playbook only coverage, with cross-AI delegation pattern parallels (generate-review-fix, structured output, agent routing). Validator support: the shared `validate_document.py` validates this root playbook structurally but does not recurse into category folders.
