---
title: "Skill Advisor: Command surface"
description: "Native command that returns prompt-safe skill recommendations with lane attribution, lifecycle metadata, fail-open freshness semantics and an optional compiled-routing enrichment."
version: 0.9.30.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "advisor_recommend"
  - "mcp recommend tool"
  - "native recommend"
  - "skill recommendation tool"
  - "compiledRoute enrichment"
---

# Skill Advisor: Command surface

[All features](feature-catalog.md) · [advisor_recommend Command](#advisor_recommend-command)

---

## advisor_recommend Command

Use `advisor_recommend` to ask which skill or command fits a prompt. It exposes the native scoring pipeline as a command that any runtime can call through the CLI front door. The answer carries prompt-safe attribution and lifecycle-aware redirects.

**Example:**

```text
node .skilled/bin/skill-advisor.cjs advisor_recommend --prompt "save this conversation context to memory" --options '{"topK":1,"includeAttribution":true,"includeAbstainReasons":true}' --format json
```

### How it works

#### The command and its envelope

- `handlers/advisor-recommend.ts` implements the command. `schemas/advisor-tool-schemas.ts` validates the input (Zod strict).
- The public response always includes the resolved `workspaceRoot` plus `effectiveThresholds`, which publishes the active `confidenceThreshold`, `uncertaintyThreshold` and `confidenceOnly` mode after request overrides are merged with defaults.
- Output also carries prompt-safe `recommendations[]`, optional `laneBreakdown[]` and the same entries as `laneContributions[]` when `includeAttribution: true`, lifecycle redirect metadata (`redirectFrom`, `redirectTo`, `status`), `freshness`, `trustState`, `generatedAt`, `cache`, optional `warnings` and optional `abstainReasons`.
- Fail-open states such as disabled or absent freshness still preserve `workspaceRoot` and `effectiveThresholds` in the envelope, so callers can inspect the resolved repository scope and active routing thresholds even when no recommendations are returned.
- The disabled envelope is built by `lib/advisor-disabled.ts`, which the handler and the CLI client both call.
- The client abstains in a fixed order:
  1. It calls `lib/advisor-disabled.ts` first, in the caller's own process, so the direct call abstains whenever the skill-advisor hooks are off.
  2. The switch rule is the one the adapters use: the canonical `SYSTEM_SKILL_ADVISOR_DISABLED`, its aliases such as `SYSTEM_SKILL_ADVISOR_HOOK_DISABLED` and `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED`, the master switch `SYSTEM_HOOKS_DISABLED`, any truthy value or a line in the flags file.
  3. The abstention happens before the call reaches a daemon and before the local scorer runs. A daemon that does answer reads only its own environment.
- The handler enforces sanitization at the envelope boundary (see `sanitizeSkillLabel()` in `lib/render.ts`) and never echoes prompt text into response metadata.
- Cache behavior is tied to generation (see [Generation-Tied Cache Invalidation](features--indexing-and-daemon.md#generation-tied-cache-invalidation)).
- The shadow comparison is part of the response, under `_shadow`. `advisor_recommend` writes it to no file.
- The caller-supplied `workspaceRoot` is bounded by `schemas/advisor-tool-schemas.ts`, which canonicalizes the path. It accepts the path only when it resolves under the repo root or under `os.tmpdir()` or the `/tmp` symlink form.
- It also accepts a path that sits in a project whose `.skilled` (or `.opencode`) links to this source tree, the way `/doctor:symlink` links one, meaning its realpath equals this source tree's own entry.
- The `SPECKIT_ADVISOR_WORKSPACE_ALLOWLIST` env var extends that set with extra colon-separated prefixes for CI or test runners, each canonicalized before it is trusted. The flag is unset by default, so the bounding logic stays repo-and-tmpdir-only unless an operator opts in.

#### Compiled-route enrichment

- Each recommendation can carry an optional `compiledRoute` field, the `compiledRoute` field of `AdvisorRecommendationSchema` in `schemas/advisor-tool-schemas.ts` (`z.record(z.string(), z.unknown()).optional()`).
- `enrichCompiledRoutes()` in `handlers/advisor-recommend.ts` attaches it only when at least one recommended `skillId` is both in the `COMPILED_ROUTING_HUBS` set (read from the compiled-routing hub registry `.skilled/bin/lib/compiled-routing/hub-registry.json`) and currently permitted by the tri-state `SPECKIT_COMPILED_ROUTING` flag (`compiledRoutingEnabledForHub()`, from `../lib/compiled-routing-flag.ts`). Otherwise the schema re-parse is skipped entirely and the output returns unchanged.
- When enrichment runs, `compiledRouteForRecommendation()` shells out to `.skilled/bin/compiled-route.cjs --hub <skillId> --prompt-stdin`, writes the prompt to its stdin and attaches the parsed result. The result may hold a `resources` list, which passes through unchanged.
- The front door runs from the request's `workspaceRoot`. A caller may name another checkout there, such as a worktree under the repository root. The handler first checks that the front door it would run reads `--prompt-stdin`.
- See [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) for the flag's phased-default and serving-status contract and each eligible hub's own `compiled-routing-and-legacy-fallback.md` catalog leaf for the hub-side directive this enrichment mirrors.

#### Command attachment

- When a recommendation gets a `compiledRoute`, `enrichCompiledRoutes()` also asks `attachCommand()` in `lib/command-attach.ts` for a slash command and sets the optional `command` field when one comes back (the `command` field of `AdvisorRecommendationSchema` in `schemas/advisor-tool-schemas.ts`, `z.string().min(1).optional()`).
- `attachCommand()` names a command only for a `route` decision with `selectionKind: 'single'` and exactly one target. It also requires the generated `MODE_COMMANDS` table to map that hub and `workflowMode` to a command.
- For `system-deep-loop` the prompt must type the same command or ask for the loop itself, which `LOOP_REQUEST` reads.
- `LOOP_REQUEST` reads a `LOOP_WORDING` phrase such as `multi-pass` or `deep review`.
- It reads iterative wording that says how the review or research runs (`ITERATIVE_ASK`), such as `iterative review` or `audit it iteratively`.
- It reads an iteration count such as `5 review iterations`.
- It reads a `LOOP_NAMES` name such as `research loop` behind a use verb such as `start`.
- When the hub's route defers or asks to clarify, `deferredLoopCommand()` still names a command if the prompt asks for the loop and carries exactly one `MODE_CUES` cue, so "run 5 review iterations on the parser" gets `/deep:review` though the router picked no mode.

#### Request options

- `options.includeCompiledRoute` is an optional boolean that defaults to true. When a caller passes `false` the handler skips `enrichCompiledRoutes()` on both the fresh and the cached return (the two `input.options?.includeCompiledRoute === false` checks in `handlers/advisor-recommend.ts`), so no `compiled-route.cjs` subprocess starts and no recommendation carries `compiledRoute` or `command`.
- The prompt hooks pass `true` (`hooks/lib/skill-advisor-cli-fallback.ts:262`), because the `command` field is derived from the compiled route. The OpenCode plugin does not pass the option and keeps receiving `compiledRoute`.
- The option is declared in the zod schema (the `options` of `AdvisorRecommendInputSchema` in `schemas/advisor-tool-schemas.ts`), the tool descriptor (`tools/advisor-recommend.ts:23`) and the CLI manifest (`skill-advisor-cli-manifest.ts:57`).
- `options.compiledRouteTopOnly` is an optional boolean that defaults to false. When a caller passes `true`, `enrichCompiledRoutes()` runs the route lookup for the first recommendation only and returns every later one unchanged, so only the top pick can carry `compiledRoute`. The first recommendation gets its `command` under every request shape.
- Each lookup is a `compiled-route.cjs` subprocess, so this saves one subprocess for each further eligible hub. The prompt hooks pass `true` with `includeCompiledRoute: true`, because the brief leads with the top pick.
- The option is declared in the zod schema (the `options` of `AdvisorRecommendInputSchema` in `schemas/advisor-tool-schemas.ts`), the tool descriptor (`tools/advisor-recommend.ts:24`) and the CLI manifest (`skill-advisor-cli-manifest.ts:58`).

#### The recommendation contract

- Each recommendation carries up to four optional fields that let a reader act on it without a second lookup. `kind` is `'skill'` or `'command'` and says which face the pick is, so a caller can tell a skill entry from a command row that scored as a candidate.
- `command` is the runnable slash string, such as `/speckit:save`. `policy` is `'run'`, `'start'` or `'ask'` and says how a caller may run that command.
- `ownerSkillId` names the skill that owns the command, which is the grouping key when several commands belong to one hub.
- All four stay optional in `AdvisorRecommendationSchema` so a response from a runtime that predates them still parses.
- `lib/command-attach.ts` is the single source for the values. Its generated `COMMAND_ROWS` block maps each id a scorer can return, whether the TypeScript id, the Python id or the entry id, to `{ command, policy?, mutating?, ownerSkillId }`.
- `commandRowFor(id)` reads that block with an own-key check so an inherited name such as `constructor` never resolves to a row.
- `mutating` is the class the renderer's child downgrade reads: `/doctor:env list` carries `read-only` and stays fully visible to a dispatched child, while `start`, `ask` and a writing `run` are marked as parent-named.
- `publicRecommendation()` in `handlers/advisor-recommend.ts` looks one up for the recommendation's own id and copies its `command`, its `policy` when present and its `ownerSkillId`. It also forwards the scorer's `kind`. An id with no row adds none of the three.
- A command attached through the compiled route takes its `policy` from `TRACKED_COMMANDS[command].policy`, the table keyed by runnable string that covers every tracked command. It takes no `ownerSkillId` because the recommendation already names the hub.
- `lib/render.ts` builds the brief label `<ownerSkillId or skill> → <command> (<policy>)` from the recommendation's own fields first and falls back to the generated row for anything omitted, so a hook that predates the fields still prints a runnable command.
- The CLI degraded path in `skill-advisor-cli.ts` emits a `kind: 'command'` entry with all four fields when the prompt, after any leading pasted reply is stripped, contains the row's bare slash command. Otherwise it emits the row's `ownerSkillId` as a `kind: 'skill'` entry so the fallback brief names a real skill instead of a raw row id.

### Limits

- `compiledRoute` is attached only for an eligible, flag-permitted hub that is genuinely serving compiled. It stays absent for every other combination: flag off, hub not in `COMPILED_ROUTING_HUBS`, legacy sentinel or probe failure.
- A result whose `servingAuthority` is `"legacy"` never surfaces the field, because a legacy sentinel is never surfaced as if it were a compiled decision.
- A subprocess failure is handled the same way: silently no `compiledRoute` field, with an optional debug-gated stderr breadcrumb via `SPECKIT_COMPILED_ROUTING_DEBUG`, so a probe failure degrades to exactly what an ineligible or flag-off recommendation already looks like.
- An older front door that does not read `--prompt-stdin` gets no call and the recommendation carries no `compiledRoute`, because it would route an empty prompt.
- A bundle, a multi-target route or a mode with no command leaves `command` off.
- A hub below the head leaves `command` off when the same command already ranks in the result through its own command row, because `enrichCompiledRoutes()` takes the `command` fields present in the result as the commands already offered. The head keeps its command even then, because every caller renders the head and at most one partner.
- A prompt that only names a topic such as research or review gets no deep-loop command. The same holds for `iterative` that describes the subject, as in "the iterative solver". Depth wording such as `thorough` or `in depth` gets none either, because it asks for care inside one pass.
- `attachCommand()` returns no command when the prompt refuses or asks about it. It returns no writing command when the prompt rules out a change. A read-only deep-loop run keeps its command under that wording.
- The ask or decline lead must sit right before the command. A command named after a history lead such as `ran`, `already ran`, `was running` or `undo what` is withheld too. A command named with no such lead is offered when its owner and route gates pass.
- `attachCommand()` also returns no command when the prompt asks for a correction inside an existing readme, catalog or playbook, because that request is not a call for a creation workflow.
- A prompt that matches `NO_EDIT_REQUEST` gets no command from any hub, because a reader who rules out a change is never handed work that writes. The one exception is a read-only deep-loop mode: a review or research run reads code and writes none, so "run a deep review of the parser but don't change anything" keeps `/deep:review`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Code | Implements the command, the envelope, `enrichCompiledRoutes()` and `publicRecommendation()`. |
| `.skilled/skills/system-skilled-advisor/runtime/lib/advisor-disabled.ts` | Code | The disable switch list, its lookup and the disabled envelope the handler and the CLI client both return. |
| `.skilled/skills/system-skilled-advisor/runtime/schemas/advisor-tool-schemas.ts` | Code | Validates input with Zod strict and declares `AdvisorRecommendationSchema` and `AdvisorRecommendInputSchema`. |
| `.skilled/skills/system-skilled-advisor/runtime/tools/` | Code | Holds the tool descriptor that declares the request options at `tools/advisor-recommend.ts:23` and `tools/advisor-recommend.ts:24`. |
| `.skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts` | Code | `attachCommand()`, the generated `MODE_COMMANDS` table and the `LOOP_REQUEST` gate that name the slash command for a single routed mode, plus `deferredLoopCommand()` for a deferred deep-loop route with one `MODE_CUES` cue. |
| `.skilled/skills/system-skilled-advisor/runtime/lib/compiled-routing-flag.ts` | Code | `COMPILED_ROUTING_HUBS` eligibility set, `DEFAULT_ON_HUBS` cohort and the tri-state flag parser the enrichment gate reads. |
| `.skilled/bin/compiled-route.cjs` | Code | Promoted CLI front door `compiledRouteForRecommendation()` shells out to. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts` | Test | Handler tests for the envelope, attribution, redirects, abstain reasons, the disable switches and cache behavior. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/advisor-disabled.vitest.ts` | Test | The switch names, the hooks' active-value rule (`1`/`true`/`yes`/`on`) and the envelope fields. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-advisor-cli-stale-daemon-retry.vitest.ts` | Test | The client abstains under the switch with no call to a warm daemon and no launcher. It still asks the daemon without the switch. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend-compiled-route-option.vitest.ts` | Test | `includeCompiledRoute: false` skips enrichment on fresh and cached returns. `compiledRouteTopOnly: true` looks up the first recommendation alone. A command that ranks through its own row is not offered again by its hub. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-privacy.vitest.ts` | Test | Privacy audit that keeps raw prompts out of envelope sources, metrics, stderr JSONL, health and cache keys. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Test | Bridge child-env allowlist forwarding, `buildNativeBrief` decision threading and `=0` cache-invalidation coverage for the `compiledRoute` enrichment. |
| `.skilled/bin/compiled-routing-flag-propagation.vitest.ts` | Test | Tri-state flag propagation coverage. |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/native-cli-tools/native-recommend-happy-path.md` | Playbook | Calls the command with attribution enabled and checks the envelope, `effectiveThresholds` and prompt safety. |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/native-cli-tools/ambiguous-brief-rendering.md` | Playbook | Checks that two close picks surface as ambiguous and that the brief does not overstate certainty. |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/native-cli-tools/lifecycle-redirect-metadata.md` | Playbook | Checks that `redirectFrom`, `redirectTo` and `status` lifecycle metadata surface through the command. |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/native-cli-tools/hub-command-attachment.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/native-cli-tools/command-offer-fit-gates.md` | Playbook | Scenario that names this feature |

### Related

- [advisor_status Command](features--cli-surface.md#advisor_status-command)
- [advisor_validate Command](features--cli-surface.md#advisor_validate-command)
- [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint)
- [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance): the `SPECKIT_COMPILED_ROUTING` flag entry this enrichment's gate reads.
