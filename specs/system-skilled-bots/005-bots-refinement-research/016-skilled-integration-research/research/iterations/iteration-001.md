# Iteration 1: Bot definition format, checker and create flow (Q1)

## Focus

Q1: what should improve in the BOT.md definition format, its checker (`bot-check.cjs`, run by `/doctor:bots`) and the create flow (`/bots:create`, the `skilled-bot-creation` mode, the template and recipes) so bots are easier to author correctly and harder to misconfigure. Interpretation chosen: the parse and check path for one BOT.md file, plus the author's edit-and-recheck loop. Deferred: the workflow-file (`*.workflow.yaml`) checks, the recipe instantiation script and each recipe's own content.

## Actions Taken

1. Read the state files (config, state log, strategy) and listed the hub, runtime lib and command folders.
2. Read `runtime/lib/definition.ts` in full (600 lines): the parser, field predicates, defaults and executor bounds.
3. Read the per-bot loop of `scripts/bot-check.cjs` (lines 280-410) and its CLI arguments, plus the definition-checker feature-catalog entry.
4. Read `runtime/lib/posture.ts` (the posture matrix and validation), `assets/bot-template.txt`, the create mode `SKILL.md`, `/doctor:bots` and the create-mode `bot-definition.md` reference.
5. Compared with two reference repos: Pi's subagent definition loader and Emdash's automation schemas.

## Findings

Ranked by impact on authoring correctness. Severity P1 means it produces a bot that looks valid to the parser yet can never run, or a silent misconfiguration.

1. **P1: The default runtime is one the runtime always refuses.** A BOT.md that omits `runtime` parses with `DEFAULT_RUNTIME = { kind: 'native' }` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:127] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:271], but posture validation refuses `native` outright as `executor-kind-native` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:95-96]. The template papers over this by setting `runtime: {kind: cli-codex}` and a comment saying native is refused [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:26-29]. The same file already applies the opposite principle to isolation: "Nothing picks a posture by itself, because an unattended run has nobody to ask" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:555-557]. **Recommendation:** make an absent `runtime` a named refusal (`runtime-undeclared`, with a hint listing the allowed `cli-*` kinds and the repository's `allowedExecutorKinds`) instead of a default that cannot pass. Effort S, risk low (only files that already fail the checker change their reason id).

2. **P1: Unknown runtime keys are accepted and then silently dropped.** The parser keeps every key past `kind` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:270-276] and its type comment says they "belong to the executor and pass through" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:54], and the template tells authors "Keys past kind (model and the like) go to the executor as written" [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:28]. In fact only `model`, `reasoningEffort` and `serviceTier` are forwarded [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:45] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:126]. A typo such as `reasoning_effort: high` or `modle:` passes the parser and the checker and is ignored at dispatch. That breaks the strict unknown-key policy the rest of the frontmatter follows [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:352-353]. **Recommendation:** refuse runtime keys outside `kind` plus `FORWARDED_RUNTIME_KEYS` as `unknown-key runtime.<key>`, and have the checker validate the forwarded values against `executorConfigSchema` the way it already does for `timeoutSeconds` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:591]. Fix the template comment to match. Effort S, risk low.

3. **P2: The parser stops at the first defect, so authors fix one error per recheck round.** `parseDefinition` returns at each failed field in sequence [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:340-450], and the checker `continue`s to the next file on the first parse refusal [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:286-289]. The module header promises a checker "can report every bad file instead of stopping at the first" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:8-9], which holds per file but not per field. The create mode has no Bash and cannot run the checker itself (finding 6), so each extra round costs a mode switch. **Recommendation:** add a collecting variant (for example `collectDefinitionRefusals(text)`) that runs every independent field predicate and returns all refusals; the runner keeps the first-refusal `parseDefinition`. Effort M, risk low (the predicates stay shared, so checker and runner cannot drift).

4. **P2: `spec_folder` is not validated anywhere, yet it is injected into the prompt as the authoritative spec-folder answer.** The parser checks only that it is a non-empty string [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:420-424], the checker's per-bot loop has no spec-folder check [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:300-398], and dispatch writes it verbatim as "Bound spec folder: ... Treat it as the answer to the spec folder question" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:614-616]. A misspelt or absolute path binds an unattended run to a folder that does not exist, and the value is not refused for line breaks either. **Recommendation:** the parser refuses absolute paths, `..` segments and control characters; the checker fails `spec-folder-missing` when the folder or its `spec.md` is absent in the checkout. Effort S, risk low.

5. **P2: An absent `delivery` silently sends nothing, including on failure.** Omitting `delivery` yields `targets: []` with no `onFailure` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:293], which delivery treats as a no-send [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:190]. The template's default is the same empty list [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:42-43], so there are two spellings of "send nothing" (`local-only` and an empty list). The checker reports delivery only when a target exists [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:362-369]. For a cron or event bot, nobody hears about a failed unattended run unless they open the status screen. **Recommendation:** an advisory `delivery-none` WARN (FAIL under `--strict`) for cron, event and queue bots with no targets and no `onFailure`, silenced by an explicit `local-only`. Effort S, risk low.

6. **P2: The check loop is outside the create mode and cannot be scoped to one bot or read by machine.** The create mode grants `[Read, Write, Edit, Grep, Glob]` and forbids running the checker [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:4] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:68]. `bot-check.cjs` takes only `<checkout-root> [--strict]` [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:447-452], and `/doctor:bots` rejects every argument but `--root` and `--strict` [SOURCE: .skilled/commands/doctor/bots.md:44]. A failure in another bot's folder fails the author's run, and the doctor workflow parses text lines rather than JSON. **Recommendation:** add `--bot <id>` (still running the cross-file id and alias uniqueness checks) and `--json`; have `/bots:create :auto` end by offering `/doctor:bots --bot <id>` as one command. Effort M, risk low.

7. **P3: Mixed key casing, and unknown-key refusals carry no suggestion.** Top-level keys use snake case (`stall_minutes`, `spec_folder`) while nested keys use camel case (`onFailure`, `maxIterations`, `timeoutSeconds`) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:147-171] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:298] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:117-121]. An author who writes `on_failure` or `max_iterations` gets `unknown-key` with only the key name [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:283] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:299]. **Recommendation:** do not rename (that breaks existing bots); add a nearest-key suggestion ("did you mean onFailure?") to every `unknown-key` detail, covering casing swaps. Effort S, risk low.

8. **P3: The upper bounds of `maxIterations` and `maxDurationMinutes` are unchecked.** Budget values need only be positive integers [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:282-288], and only `timeoutSeconds` is checked against the executor schema [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:591-597]. `maxDurationMinutes: 100000` passes. **Recommendation:** an advisory WARN above a repository cap in `bots/config.json`, with a defined default. Effort S, risk low.

9. **P3: A declared `danger-full-access` sandbox is quietly downgraded when the checker runs.** Without the install-time grant, posture turns `danger-full-access` into `workspace-write` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:108]. The checker calls `validatePosture` with the default no-grant access and prints a PASS with the downgraded sandbox [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:327-330]. The author never sees that the declared value is not what runs. **Recommendation:** an INFO line, `sandbox-needs-grant`, that names the install flag. Effort S, risk low.

10. **P3: There is no top-level description field.** Pi's subagent loader requires `name` and `description` and uses the description to list agents [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/pi-main/packages/coding-agent/examples/extensions/subagent/agents.ts:90-96] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/pi-main/packages/coding-agent/examples/extensions/subagent/agents.ts:150-154]. BOT.md carries purpose only inside the optional `routine.what` [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:14-15], so a plain-trigger bot has no one-line purpose for status, the screen or advisor routing. **Recommendation (inferred value, unverified with status/TUI consumers):** add an optional `description` (at most one line, about 120 characters) that `routine.what` can stand in for. Effort S, risk low. Contrast: Pi silently skips a malformed agent file [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/pi-main/packages/coding-agent/examples/extensions/subagent/agents.ts:90], while BOT.md refuses by name. The bots model is stricter and should stay that way.

11. **P3: A doc comment is misplaced.** "The runtime block a definition gets when it declares none" sits above `STALL_UNJUDGED_KINDS`, not above `DEFAULT_RUNTIME` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:123-127]. Fold this into finding 1's change. Effort S, risk low.

## Ruled Out

- The checker importing runtime predicates instead of restating them is already done [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:317-330]. No drift risk to report there.
- Alias collisions are already covered: alias-equals-own-id, alias-equals-other-id and duplicate alias all fail [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:399-410].
- Emdash's automation API schemas (zod) cover run and deploy API payloads, not an authored definition file, so they add nothing beyond the "schema-driven" idea already in finding 3.

## Dead Ends

- Emdash's `runtimes/automations/api/schemas.ts` holds no automation-definition schema worth comparing. Do not revisit it for Q1.

## Edge Cases

- Ambiguous input: "checker" could mean `bot-check.cjs` or `bots workflow check`; this iteration covered the per-bot path. Workflow-file checks are deferred.
- Contradictory evidence: the template and `definition.ts:54` say every runtime key passes to the executor, but `posture.ts:45` forwards only three (finding 2). Code behavior is taken as the truth.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:1-600
- .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:39-130
- .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:280-452
- .skilled/skills/system-skilled-bots/assets/bot-template.txt:1-71
- .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:1-99
- .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:20-60
- .skilled/skills/system-skilled-bots/feature-catalog/definition/definition-checker.md
- .skilled/commands/doctor/bots.md:20-76
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:614-616
- .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:190
- reference repo pi-main/packages/coding-agent/examples/extensions/subagent/agents.ts:1-157
- reference repo emdash-main/packages/core/src/runtimes/automations/api/schemas.ts

## Assessment

- New information ratio: 0.91 (10 of 11 findings are fully new; finding 11 is partly folded into finding 1)
- Questions addressed: Q1
- Questions answered: none fully. Q1 still lacks the recipe instantiation path, the workflow-file checks and the `/bots:create` YAML.

## Questions Answered

None fully. Q1 is substantially covered for the BOT.md parser, checker and template.

## Questions Remaining

- Q1 (remainder): `recipe-instantiate.cjs` parameter safety, `bots-create-*.yaml` steps, the workflow-file checker invariants.
- Q2 to Q5: untouched.

## Reflection

- What worked and why: reading the shared predicate module first and then the checker's call sites showed where the two disagree (defaults against posture, pass-through against forwarding), because the checker imports and does not restate.
- What did not work and why: Emdash's automation API is an RPC surface rather than an authored file format, so it gave no authoring comparison.
- What I would do differently: pick reference repos that author agents as files (Pi subagents, Hermes or OpenMatter loop definitions) when comparing against BOT.md.

## Recommended Next Focus

Q2, the runtime core: `runner.ts`, `request-queue.ts`, `request-drain.ts`, `approval.ts` and `approval-ladder.ts`, and the daemon and cron install path (`installer.ts`, `plist-render.ts`, `systemd-render.ts`). Check reliability and safety under crash, overlap and stale-lease conditions. Close out the Q1 remainder (`recipe-instantiate.cjs`, the workflow-file invariants) in a later short pass.
