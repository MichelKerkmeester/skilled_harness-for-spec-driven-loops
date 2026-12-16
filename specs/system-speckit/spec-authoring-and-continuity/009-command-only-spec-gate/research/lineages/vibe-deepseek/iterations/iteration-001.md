# Iteration 1: Where the Gate 3 spec-folder question originates, and which flag surface can carry a command-only mode

## Focus

Locate the Gate 3 spec-folder question at its origin: the shared classifier, the runtime-neutral policy core, and the per-runtime adapters. Then identify the existing feature-flag surface that a command-only mode would join, and whether any command-invocation signal already reaches the classifier. This is key question 1.

## Actions Taken

1. Grepped the repository for `SYSTEM_SPEC_GATE`, filtering `dist/` and `node_modules`.
2. Read the spec-gate policy core header, its exported env constants, and its use of the shared classifier.
3. Read `gate-3-classifier.ts` type surface (lines 44-150) and `classifyPrompt` (lines 892-897).
4. Read the spec-gate README sections 1-3 and 6 (overview, how it works, runtime coverage, configuration).
5. Listed `.skilled/hooks/spec-gate/` and probed for a Hermes runtime directory.

## Findings

1. The spec-folder question is decided by one runtime-neutral policy core, `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` (2757 lines), which every adapter calls; the adapters only choose the delivery channel. The README states the concern key is `spec-gate`, its switch `SYSTEM_SPEC_GATE_DISABLED`, and the master switch `SYSTEM_HOOKS_DISABLED`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md:30]

2. Gate 3 is classified from prompt text alone. `classifyPrompt(prompt, options)` runs `classifyPromptCore(prompt)` over the FILE_WRITE, MEMORY_SAVE, RESUME and READ_ONLY trigger vocabularies and then applies `applyGate3Satisfaction`. Nothing in that path observes whether a slash command was invoked, so the topic's premise holds: today the question is prompt-content-triggered, not command-triggered. [SOURCE: .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts:892]

3. A command-awareness seam already exists but answers a different question. `CommandContract` carries `declaresAutonomousExecution`, `ownsSpecFolderSetup`, `allowedSpecFolderSources` and `writeBoundary`, and `applyGate3Satisfaction` honours it only when `executionMode === 'AUTONOMOUS'`, the contract declares autonomous execution, owns setup, and a prebound folder arrives from an allowed source. That is a "the command already bound a folder" path, not a "no command was invoked, so stay silent" path. [SOURCE: .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts:68-78] [SOURCE: .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts:691-702]

4. The flag surface is a two-layer mechanism. `hook-flags.env` (gitignored, copied from `hook-flags.env.example`) holds per-concern switches, and `.skilled/hooks/shared/hook-flags.{cjs,mjs,ts,sh}` resolves them with a real environment variable overriding the file. `SYSTEM_SPEC_GATE_DISABLED` is already declared there with the note that "deny is a separate opt-in, read from the process environment, not this file". [SOURCE: .skilled/hooks/hook-flags.env:46] [SOURCE: .skilled/hooks/hook-flags.env:12]

5. A value-normalisation split matters for any new flag. The shared hook-flag resolver treats `1`, `true`, `yes` and `on` as on, in any case, while the gate core compares its enforcement and child-session flags against exact `'1'`; `SYSTEM_SPEC_GATE_DISABLED` is documented as needing exactly `1` because the gate core reads only that value while `true`/`yes`/`on` reach only the hooks hub check. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md:115] [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:255]

6. Precedent exists for process-environment-only gate flags, which is the safest shape for a switch that must not be flipped by a stray file edit: `SYSTEM_SPEC_GATE_ENFORCE` and `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` are documented as process-environment-only and explicitly not settable from `hook-flags.env`. [SOURCE: .skilled/hooks/README.md:213]

7. The spec-gate is wired for five runtimes, not six. The README's runtime-coverage table names Claude, Codex, OpenCode, Pi and Vibe, with concrete entry files for each, and `.skilled/hooks/spec-gate/` holds exactly those five adapter folders. No Hermes spec-gate adapter or `Hermes` runtime directory appeared in the repository root, so the topic's sixth runtime has no gate path to gate. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md:54]

## Ruled Out

- Reading the classifier as the place to add the flag. It is a pure function over prompt text with an options object; the session/gate state and the environment live in the core, so a flag check there would be untestable in isolation and would not see the file-or-environment precedence.
- Treating `CommandContract` as the existing implementation of command-only mode. It only suppresses the question when a command already bound a folder; it cannot say "this turn came from no command, so assume no folder".

## Dead Ends

- Searching the repository root for a Hermes runtime tree (`ls -d .hermes*`) returned nothing. Hermes coverage must come from another location or from the runtime-mirrors registry; that is deferred to the runtime-parity iteration rather than re-probed here.

## Edge Cases

- Ambiguous input: the topic names both "the spec-gate hook" and "runtime/hooks"; the repository has both `.skilled/hooks/` (link-and-registry layer) and `.skilled/skills/system-spec-kit/runtime/hooks/` (real adapter files). Resolved by treating the latter as the implementation and the former as the registration layer, and citing both.
- Contradictory evidence: none.
- Missing dependencies: no Hermes directory; recorded as a finding with the narrow next step instead of guessing.
- Partial success: none, all planned actions returned evidence.

## Sources Consulted

- .skilled/hooks/hook-flags.env
- .skilled/hooks/README.md
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
- .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts
- .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md
- .skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,opencode,pi,vibe}
- .skilled/hooks/spec-gate/

## Assessment

- New information ratio: 0.86
- Questions addressed: How does the Gate 3 spec-folder question originate today, and which flag surface can carry a command-only mode through the spec-gate hook?
- Questions answered: same question, with one caveat recorded (the flag's value normalisation must be chosen deliberately)

## Reflection

- What worked and why: grepping the flag token `SYSTEM_SPEC_GATE` before reading any single file surfaced the canonical README in one step, and that README is the map of every adapter. Reading the type surface of the classifier rather than its 941-line body was enough to establish that no command signal exists.
- What did not work and why: the first survey assumed the skill lived at `system-spec-kit/` in the repo root, which does not exist; the real path is `.skilled/skills/system-spec-kit/`. One wasted call.
- What I would do differently: start every path-bearing search from `.skilled/skills/` and treat the repository root as holding runtime mirrors only.

## Recommended Next Focus

Read `spec-gate-core.mjs` around its request handling (lines 2270-2520) and `evaluateMutation` (line 2501) to identify the exact seam where a command-invocation signal would be read, then check whether any adapter already passes a command name or a command-completion marker into its request.
