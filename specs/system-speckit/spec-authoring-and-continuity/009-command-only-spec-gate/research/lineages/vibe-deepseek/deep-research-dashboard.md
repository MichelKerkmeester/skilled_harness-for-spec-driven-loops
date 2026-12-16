---
title: Deep Research Dashboard
description: Auto-generated reducer view over the research packet.
---

# Deep Research Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active research packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Topic: Command-only spec gate as a feature flag. Barter developers using the Skilled-based Barter coder (nested repo barter/ai-speckit, which vendors Skilled with overlays and its own .skilled/hooks/hook-flags.env) want AI agents to never ask whether to create a spec folder during ordinary conversation. The Gate 3 spec-folder question should only appear when a command with spec-kit integration is manually triggered (/speckit:plan, /speckit:complete, /deep:research, /deep:review, /deep:loop, /create:*, and any other spec-integrated command), following that command's interactive setup flow. Without a command, agents assume no spec folder. Research: (1) how to make this a feature flag across the spec-gate hook (system-spec-kit/shared/gate-3-classifier.ts, runtime/hooks, hook-flags.env, ENV-REFERENCE.md, /doctor:env), AGENTS.md / CLAUDE.md Gate 3 and §6 wording (which must read the flag smartly, not hard-code either behavior), and every runtime (Claude Code, OpenCode, Codex, Pi, Mistral Vibe, Hermes); (2) the rollout: flag OFF by default in the Skilled source, ON in sandboxes to test it works per available CLI runtime, then how Barter coder enables it through its overlays; (3) an audit of all current commands (speckit:*, deep:*, create:*, doctor:*, design:*, bots:*, prompt:*, local-alignment) for correct interactive setup logic (:auto/:confirm, consolidated question protocol) and for spec-kit integration that is either required, optional or absent, and whether each would still bind a spec folder correctly when the flag is on. Deliver a ranked implementation plan with file-level changes, test approach per runtime, and risks.
- Started: 2026-12-16T05:25:52.000Z
- Status: COMPLETE
- Iteration: 10 of 20
- Session ID: fanout-vibe-deepseek-1797398725448-bgat9i
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: converged

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Where the Gate 3 spec-folder question originates, and which flag surface can carry a command-only mode | gate-flag-architecture | 0.86 | 7 | complete |
| 2 | The seam where a command signal would enter the gate, and why no signal reaches it today | gate-seam | 0.89 | 7 | complete |
| 3 | Runtime adapter shapes and where a per-runtime command signal could come from | runtime-parity | 0.82 | 6 | complete |
| 4 | How a new gate flag is registered, documented and surfaced | flag-registration | 0.85 | 5 | complete |
| 5 | The AGENTS.md Gate 3 and section 6 wording that must read the flag | root-doc-wording | 0.90 | 6 | complete |
| 6 | Command audit, part 1: the speckit and deep families | command-audit | 0.88 | 9 | complete |
| 7 | Command audit, part 2: create, design, bots, prompt, doctor and the alignments | command-audit | 0.86 | 7 | complete |
| 8 | Rollout: vendoring, Barter overlays, and how a sandbox turns the flag on | rollout | 0.87 | 7 | complete |
| 9 | The ranked implementation plan, file by file | implementation-plan | 0.45 | 10 | insight |
| 10 | Per-runtime test approach, the risk register, and closing the environment question | verification-and-risk | 0.50 | 7 | complete |

- iterationsCompleted: 10
- keyFindings: 77
- openQuestions: 0
- resolvedQuestions: 6

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 6/6
- [x] How does the Gate 3 spec-folder question originate today, and which flag surface can carry a command-only mode through the spec-gate hook?
- [x] Which AGENTS.md and CLAUDE.md Gate 3 and section 6 passages must change to read the flag instead of hard-coding either behavior?
- [x] How does each runtime (Claude Code, OpenCode, Codex, Pi, Mistral Vibe, Hermes) reach the spec-gate hook, and how would each read the flag?
- [x] What rollout path takes the flag from OFF in the Skilled source to ON in sandboxes and then into Barter coder overlays, and how is it tested per runtime?
- [x] Which commands carry spec-kit integration, and does each one still bind a spec folder correctly when the flag is on?
- [x] What is the ranked implementation plan with file-level changes, per-runtime test approach and risks?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ▇██▇▇▇▇▇████▇▇▇▇▄▁▁▂
- score sparkline: ▇██▇▇▇▇▇████▇▇▇▇▄▁▁▂
- Last 3 ratios: 0.87 -> 0.45 -> 0.50
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.50
- coverageBySources: {"other":59}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Reading the classifier as the place to add the flag. It is a pure function over prompt text with an options object; the session/gate state and the environment live in the core, so a flag check there would be untestable in isolation and would not see the file-or-environment precedence. (iteration 1)
- Searching the repository root for a Hermes runtime tree (`ls -d .hermes*`) returned nothing. Hermes coverage must come from another location or from the runtime-mirrors registry; that is deferred to the runtime-parity iteration rather than re-probed here. (iteration 1)
- Treating `CommandContract` as the existing implementation of command-only mode. It only suppresses the question when a command already bound a folder; it cannot say "this turn came from no command, so assume no folder". (iteration 1)
- Reusing `CommandContract` as-is to mean "no command invoked". It is a positive declaration from a command that already bound a folder, and it is unreachable because no adapter constructs it. (iteration 2)
- Searching for an `active-command` or `command-context` marker file: none exists, so a marker-file transport would be new machinery, not reuse. Recorded rather than pursued further. (iteration 2)
- Using an env var exported by the command document as the command signal, for the process-isolation reason in finding 7. (iteration 2)
- A single uniform command-signal source across runtimes. Findings 3 and 6 show the transports differ too much: OpenCode has a client history API, Codex has only prompt text, Vibe has three separate hook surfaces. (iteration 3)
- Adding the flag check to each adapter instead of the core. Five copies of one policy, and the core already owns the environment read. (iteration 3)
- Looking for a Vibe or OpenCode gate test to extend: none exists, so the plan has to add them rather than modify them. (iteration 3)
- Adding the flag only to `.env.example`. The doctor adds `.env.example` settings the reference omits, but the reference is the documented contract and the hooks README's concern table is what a reader checks first. (iteration 4)
- Making the new switch a concern switch (`SYSTEM_SPEC_GATE_COMMAND_ONLY_DISABLED` style). The concern machinery exists to disable a whole hook, whereas this flag changes what the hook says, not whether it runs. (iteration 4)
- Searching the doctor assets for a static flag list: the workflow reads the reference instead, so there is no list to edit. (iteration 4)
- Adding a flag check inside the Gate 3 block alone. Findings 1 and 3 show four other passages would re-introduce the question. (iteration 5)
- Editing a `CLAUDE.md` in this repository. It does not exist, and the embed engine is what produces the Claude copy in a target repository. (iteration 5)
- Searching `.skilled/bin` and `.skilled/scripts` for an AGENTS.md generator returned nothing; the generator lives in the doctor command's scripts, which is why the first search missed it. (iteration 5)
- Assuming `/speckit:plan` needs new setup logic for the flag. It already has both an asking path and an auto-create path; only the Gate-3 attribution line needs to change. (iteration 6)
- Counting spec-folder mentions as a proxy for integration quality. `/speckit:complete` scores zero while clearly operating on a packet, so the count is a triage signal only and each command's binding path has to be read. (iteration 6)
- Treating `:auto` as "the gate stays silent" evidence. `speckit-plan.yaml` says the gate question is still put when no folder is bound, which is the opposite. (iteration 6)
- Editing only `AGENTS.md` for the wording change, because the manifest carries a second Gate 3 body. (iteration 7)
- Looking for a runtime-specific AGENTS.md under `.opencode`, `.codex`, `.pi`, `.vibe` or `.hermes`: none exists, and the manifest plus the compose engine is the whole propagation mechanism. (iteration 7)
- Treating the whole `create/*` family as spec-integrated. Nine of thirteen commands take an output path, so only the four with a folder question belong in the flag's audit. (iteration 7)
- Automating the rollout through `/doctor:overlay`: it is INTERACTIVE-only and gates every write on a yes. (iteration 8)
- Enabling the flag by patching Barter's vendored `.skilled` tree: replaced wholesale on the next re-pin. (iteration 8)
- Querying the overlay manifest for an existing hook-flags entry: there is none, so Barter has no precedent for overlaying a switch file and the plan must create the pattern or avoid it. (iteration 8)
- Relying on `hook-flags.env` alone for a team-wide default, because the file is gitignored and per-developer. (iteration 8)
- Looking for an existing "command mode" precedent to copy in the hook layer: none exists beyond the unreachable `CommandContract` option, so this flag is new surface rather than a switch flip. (iteration 9)
- Making the flag an exact-`1` process-environment-only switch like `SYSTEM_SPEC_GATE_ENFORCE`. Enforcement grants or removes write authority and must stay locked down; asking is a preference, and a team needs a durable way to set it. The trade-off is named in the risk register instead. (iteration 9)
- Splitting the flag per runtime. Five adapters read the same core, so one flag covers all five; a per-runtime flag would add surfaces without adding capability. (iteration 9)
- A separate test harness for the flag per runtime. The existing spawn harness already scrubs and overrides gate env, so extending it is cheaper and proves the real adapter path. (iteration 10)
- Searching for a runtime-side env-forwarding test: none exists, and the documented configuration contract is the available evidence. Recorded rather than pursued. (iteration 10)
- Treating Hermes as a sixth test target. There is no adapter, so there is nothing to test; the honest scope is five runtimes. (iteration 10)

<!-- /ANCHOR:dead-ends -->
<!-- ANCHOR:divergent-pivots -->
## 6A. DIVERGENT PIVOTS
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergent-pivots -->
<!-- ANCHOR:next-focus -->
## 7. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 8. ACTIVE RISKS
- None active beyond normal research uncertainty.

<!-- /ANCHOR:active-risks -->
<!-- ANCHOR:blocked-stops -->
## 9. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
