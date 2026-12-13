# Iteration 1: Omega agent definition format and authoring flow vs the bots BOT.md, checker and create mode

## Focus

Q1. Map Omega's agent definition (`omega.agent.json`, `schemas/`, `product-boundary.json`) and its authoring flow (`omega init`, `omega validate`), then compare them with the bots `BOT.md` parser and checker (`runtime/lib/definition.ts`, `runtime/lib/contract.ts`) and the create mode (`skilled-bot-creation/`). For each gap, check whether 020 phases 003 (definition-checks) and 009 (author-loop) or the deep-loop Omega study (009) and recs build (010) already cover it.

Interpretation: "definition format" is read as the machine contract for one agent or bot plus the tooling that writes and checks it. Runtime adapters, tools, sandbox enforcement and learning behaviour are only noted where the definition declares them. Their behaviour is deferred to Q2 to Q4.

## Actions Taken

1. Read the Omega root spec, `product-boundary.json` and the `agent-spec.schema.json` property list and `$defs`.
2. Read the Omega CLI README authoring section, the `init` scaffold file list and the `validate` unknown-field test.
3. Read the bots `BotDefinition` type, the unknown-key and near-key logic, `contract.ts`, the template and the create mode `SKILL.md`.
4. Read the 020/003 and 020/009 specs for scope.
5. Grepped the deep-loop 009 study and listed the 010 children for agent-spec, scaffold and guardrail coverage.

## Findings

1. **Omega publishes its agent definition as a JSON Schema contract, and bots has none.** `agent-spec.schema.json` is draft 2020-12 with `additionalProperties: false`. It requires `id`, `name`, `instructions` and `model`, and calls itself the "Portable Omega agent contract for SDKs, builders, CLIs, workers, and generated language bindings" [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json:1-13]. The bots `BOT.md` contract lives only in TypeScript, as the `BotDefinition` interface and its parse functions [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:95-138], plus prose comments in the template [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:2-41]. A grep for `$schema` or "json schema" across bots `runtime/lib`, `scripts` and `assets` found only an unrelated hit in `channel-teams.ts`. `contract.ts` versions the `--json` read-verb payload (`PAYLOAD_CONTRACT = 2`), not the definition [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/contract.ts:16-17]. Neither 020/003 nor 020/009 adds a schema: their scope is refusals, collecting parse, `--bot`/`--json` and recipe re-check [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/003-definition-checks/spec.md:85-89] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/009-author-loop/spec.md:87-91]. **Candidate:** generate a JSON Schema for the `BOT.md` frontmatter from the `definition.ts` key constants and test it against the parser, so editors and LLM authors get completion and pre-checks. Effort M. Risk low-medium: a hand-kept schema drifts from the parser, so it must be generated or covered by a parity test.

2. **Omega is laxer than bots on unknown keys, and its own schema and CLI disagree. Do NOT take this behaviour.** The schema sets `additionalProperties: false` [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json:7]. `omega validate`, however, reports a misspelt `handofs` only as a warning ("ignored at run time") and still passes [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/validate-unknown-fields.test.ts:6-9,36-42]. Bots refuses unknown keys as `unknown-key`, with a did-you-mean hint within edit distance 2 [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:184-188,342-363], and 020/009 extends near-key hints to top-level keys [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/009-author-loop/spec.md:91]. Bots is already stricter, and that fits a headless bot better, because an ignored key there fails silently. Contradiction inside Omega (schema says reject, CLI says warn): recorded, not resolved, and it does not change the bots recommendation.

3. **Omega's `init` scaffolds a whole proof kit with the spec. The bots create mode writes one file.** `omega init` writes `omega.agent.json` plus a capabilities manifest, workflow, blueprint, a smoke `omega.eval.json`, a simulation (operator rehearsal), `.omega/first-run.json`, a first-run evidence template, `AGENTS.md`, README, `.env.example` and a scaffold self-check script [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/init-command.ts:233-250]. The smoke eval is generated from the brief, with an expected-output check [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/init-command.ts:166-178]. The bots create mode copies the template or a recipe to `bots/<id>/BOT.md` and stops [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:10,50-53]. The checker cannot run there, because the mode grants no Bash [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:68]. 020/009 adds a scoped check after recipe instantiation, but no smoke run or acceptance fixture [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/009-author-loop/spec.md:89,94]. **Candidate:** an optional per-bot acceptance stub written beside `BOT.md`, such as a manual-trigger dry-run input plus an expected-output or `postcheck` line, that `/doctor:bots` or the run mode can execute once. Bots already has `postcheck` and `until_check` hooks to reuse [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:121-124] [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:13-22]. Effort M. Risk medium (cost of a real run). Not covered by 020/003 or 020/009.

4. **Omega's first-run proof ceremony orders validate, then eval, then release, and records evidence refs without secrets.** The generated `AGENTS.md` and README tell the author to start from `.omega/first-run.json` and to record trace, eval, simulation and release refs in `.omega/first-run-evidence.json`, "never store secret values there" [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/init-command.ts:455-470,732-737]. Bots has a `first-run-setup.ts` module [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:1], but this iteration did not read it. Whether it already records a per-bot proof trail is UNKNOWN. The next step is to read `first-run-setup.ts` and `setup-steps.ts` (Q2 or Q5).

5. **Omega's spec declares a tool deny-list and staged guardrails. Bots declares only a coarse posture.** AgentSpec has `deniedTools`, which "wins over tools and toolAccess" [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json:117-125]. It also has `guardrails[]`, each with `severity` info/warn/block, a builtin `secrets`/`pii`/`pattern` and `stages` input/output/tool_call/tool_result [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json:758-808]. The bots `Posture` holds isolation, sandbox, secrets and apps [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:86-92]. Bots ships `injection-scan.ts` and `secret-matcher.ts` modules (directory listing), but whether they can be configured per bot is UNKNOWN. **Candidate (deferred to Q3):** an optional per-bot `guardrails` key on output and delivery stages (block a secret or pattern before a notice or PR goes out). Not in 020/003 or 020/009 scope.

6. **Omega's sandbox policy is a declared field set. The bots template pushes the sandbox choice into the executor kind.** `SandboxPolicy` holds mode none/local/docker/remote, `network` none/egress/full, `egressAllowlist`, `commandAllowlist`/`commandDenylist`, `secretEnv`, `inheritEnv`, `timeoutMs` and `maxOutputBytes` [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json:675-757]. The bots template refuses `native` and says only cli-codex, cli-cursor and cli-deepseek-harness can write, while the others need `sandbox: read-only` [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:26-28]. The comparison of `network`/egress and output-size caps against bots `isolation.ts` is deferred to Q3 (inferred gap, not confirmed).

7. **Omega declares a learning policy in the definition. Bots has only a memory on/off switch.** `LearningPolicy.mode` is off/candidate/supervised/automatic, with `minConfidence`, `promoteAfter`, `scopes` and `reviewRequiredFor` [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json:635-674]. The root example uses `candidate`, `promoteAfter: 2` and review for `safety`/`procedure` [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/omega.agent.json:18-24]. Bots has `memory: boolean` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:105-106] and a separate `skill-proposal.ts` module. **Candidate (Q4):** a declared `learning` mode per bot that gates skill proposals (candidate → promote after N verified runs → human review). Deferred.

8. **Omega's per-tool reliability disposition has only a partial bots parallel.** `ReliabilityPolicy` sets `default` and `perTool` to `forgiving` or `fail_fast` [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json:613-634]. Bots has run-level booleans, `recovery` and `retryTimeout` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:109-114]. Bots drive CLI executors, not individual tools [INFERENCE: based on the `runtime.kind` cli-* executor model in bot-template.txt:26-29], so a per-tool disposition has no seam there. Low value: do NOT take it.

9. **`product-boundary.json` is an open-core packaging fence and has no bots analogue to take.** It lists private paths and packages (accounts, billing, managed-runtime, server) and forbidden glob paths for hosted control-plane code [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/product-boundary.json:1-63]. Bots is a single open skill with no hosted tier, so do NOT take it [INFERENCE: based on the system-skilled-bots folder listing, which has no private or hosted package split].

10. **Neither deep-loop Omega artifact covers the definition format, so Q1 candidates have nothing to reuse from them.** A grep of the 009 `research.md` and `findings-plain-language.md` for `omega.agent.json|AgentSpec|agent-spec|omega init|scaffold|deniedTools|guardrail|first-run|unknown field|additionalProperties` returned no rows. Its recommendations R1 to R10 are about loop verification, scorer protection, citations, benchmarks and confinement [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:167-223]. The 010 build's 12 children are loop-specific (verify gate, runner rows, scorer isolation, citations, budgets, fan-out, executor guards and secrets, fixtures, benchmark labels, doc truth and scheduling), per the folder listing of `/Users/michelkerkmeester/worktrees/public/726-omega-recs-build/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/`. One possible later reuse: 010's `009-executor-guards-and-secrets` may bear on Finding 5 [INFERENCE: from the child name only; not read].

## Ruled Out

- Copying Omega's warn-only unknown-field behaviour (Finding 2): bots' hard refusal is safer for unattended runs.
- Per-tool reliability disposition (Finding 8): no per-tool seam in a CLI-executor bot.
- `product-boundary.json` (Finding 9): an open-core packaging fence, irrelevant to bots.

## Dead Ends

- The deep-loop 009/010 artifacts as a reuse source for the definition format: zero coverage (Finding 10). Candidate for "Exhausted Approaches" for Q1 only.

## Edge Cases

- Ambiguous input: "authoring flow" was read as scaffold plus validate. Omega Studio and blueprint builder UIs were deferred.
- Contradictory evidence: within Omega, the schema's `additionalProperties: false` conflicts with the CLI's warn-and-pass on unknown fields. Both are cited. The conflict is unresolved inside Omega and does not affect the bots recommendation.
- Missing dependencies: none. `first-run-setup.ts` and `isolation.ts` were not read within budget (UNKNOWN items in Findings 4 and 6).
- Partial success: none.

## Questions Answered

- Q1 is substantially answered. Gaps in bots: no published definition schema (F1), no scaffolded acceptance or smoke check for a new bot (F3), no declared guardrails or deny-list (F5) and no declared learning policy (F7). Bots is already stronger on unknown-key strictness (F2). F4 and F6 stay partially open (UNKNOWN bots-side status).

## Questions Remaining

- Q2, Q3, Q4 and Q5. Q1 follow-ups: whether bots `first-run-setup.ts` already records a proof trail (F4), and how bots `isolation.ts` compares with Omega's `SandboxPolicy` network and output caps (F6).

## Assessment

- New information ratio: 0.90 (9 of 10 findings fully new; F2 is partly known through 020/003 and 020/009).
- Questions addressed: Q1.
- Questions answered: Q1.

## Reflection

- What worked: reading the schema `$defs` index and the `init` file list gave the whole authoring surface in two reads. Bots `definition.ts` exports compare directly against it.
- What did not work: the Omega CLI README had few authoring details. The source and tests (`init-command.ts`, `validate-unknown-fields.test.ts`) were the real evidence.
- Next time: read bots `first-run-setup.ts`, `isolation.ts` and `skill-proposal.ts` up front, because Q1 candidates lean on them.

## Recommended Next Focus

Q2: Omega's runtime and execution model (`packages/agent-harness`, `runtime-adapter.schema.json`, `packages/memory`, `skills/`, `tools/`, `integrations/`) compared with bots `runner.ts`, `dispatch.ts`, `run-context.ts`, `memory.ts` and `skills.ts`. Fold in the F4 check of `first-run-setup.ts`.
