# Iteration 4: How a new gate flag is registered, documented and surfaced

## Focus

Establish the registration path for a new spec-gate flag: the resolver, the ENV-REFERENCE contract, the `/doctor:env` inventory, and the documented precedents for process-environment-only switches. This completes the flag-surface half of key question 1 and supplies the documentation steps the plan needs.

## Actions Taken

1. Read `.skilled/hooks/shared/hook-flags.cjs` function inventory (`isFlagOn`, `hookFlagDecision`, `fileConfig`, `configPath`, `switchAlias`).
2. Read `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` lines 60-100 (hook kill-switch preamble and table).
3. Read `.skilled/commands/doctor/env.md` router contract and workflow summary.
4. Grepped both doctor assets for their inventory source.

## Findings

1. `/doctor:env` builds its switch inventory at invocation time from two live sources: it parses both table shapes in `ENV-REFERENCE.md`, then adds every setting in `.env.example` that the reference does not document. The router explicitly keeps no inventory of its own. Documenting a new flag in `ENV-REFERENCE.md` is therefore the complete integration for the doctor surface, and skipping it makes the flag invisible there. [SOURCE: .skilled/commands/doctor/env.md:54] [SOURCE: .skilled/commands/doctor/env.md:9]

2. `ENV-REFERENCE.md` distinguishes two flag types in its Type column: a `truthy disable flag` that accepts `1`, `true`, `yes` or `on`, and a `disable flag (1)` that the surface reads as exact `1`. `SYSTEM_SPEC_GATE_DISABLED` is already the exact-`1` kind, so a second gate flag must either match that type or document the difference explicitly. [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:74] [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:76]

3. Two precedents exist for a flag that may not come from `hook-flags.env`. `SYSTEM_SPEC_GATE_ENFORCE` and `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` are documented in the hooks README as process-environment-only, and `SYSTEM_ENV_SECRET_GUARD_DISABLED` states the reason in the reference itself: "Read from the process environment only, never from `hook-flags.env`, which an agent can write." That rationale applies directly to a flag whose whole purpose is to stop the agent asking a question, because a file-writable switch would let the agent silence its own gate. [SOURCE: .skilled/hooks/README.md:213] [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:88]

4. Hook flag names are derived, not enumerated: `concernFlag()` builds `SYSTEM_<CONCERN>_DISABLED` from the concern slug and `CONCERN_CANONICAL` overrides six concerns, so the reference warns that grepping for a derived name finds nothing and that is expected rather than evidence the flag is dead. A new gate flag that is not a concern switch must be a named switch resolved through `isFlagOn`, or it will read as dead code to anyone grepping. [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:72] [SOURCE: .skilled/hooks/shared/hook-flags.cjs:311]

5. The resolver is testable without touching a real home directory: `configPath()` honours `HOOK_FLAGS_CONFIG`, the config is cached through `fileConfig()`, and `_resetConfigCache()` exists for test isolation. A per-runtime flag test can therefore point the resolver at a fixture file. [SOURCE: .skilled/hooks/shared/hook-flags.cjs:156] [SOURCE: .skilled/hooks/shared/hook-flags.cjs:211]

## Ruled Out

- Adding the flag only to `.env.example`. The doctor adds `.env.example` settings the reference omits, but the reference is the documented contract and the hooks README's concern table is what a reader checks first.
- Making the new switch a concern switch (`SYSTEM_SPEC_GATE_COMMAND_ONLY_DISABLED` style). The concern machinery exists to disable a whole hook, whereas this flag changes what the hook says, not whether it runs.

## Dead Ends

- Searching the doctor assets for a static flag list: the workflow reads the reference instead, so there is no list to edit.

## Edge Cases

- Ambiguous input: "surface the flag in /doctor:env" could mean listing it or writing it. `/doctor:env <VARIABLE>` both shows and, after an explicit yes, saves a preference, so a process-environment-only flag must be documented so the doctor explains it without offering a file write it cannot honour.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted

- .skilled/hooks/shared/hook-flags.cjs
- .skilled/hooks/README.md
- .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md
- .skilled/commands/doctor/env.md

## Assessment

- New information ratio: 0.85
- Questions addressed: How does the Gate 3 spec-folder question originate today, and which flag surface can carry a command-only mode through the spec-gate hook? (documentation half)
- Questions answered: none newly; the surface is now fully specified

## Reflection

- What worked and why: reading the doctor router rather than its YAML asset answered the integration question in one screen, because the router names its own data sources. The ENV-REFERENCE preamble then supplied both the type vocabulary and the security precedent.
- What did not work and why: nothing failed this iteration; the earlier assumption that a static flag registry existed was already ruled out in iteration 1 and did not need re-testing.
- What I would do differently: read the command router before a command's assets every time. The router states the inventory contract.

## Recommended Next Focus

Read `.skilled/AGENTS.md` or the root `AGENTS.md` Gate 3 section and section 6 wording, plus the CLAUDE.md mirror, to determine which passages must become flag-reading rather than fixed behaviour.
