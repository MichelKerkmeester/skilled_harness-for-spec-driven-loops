# Iteration 10: Per-runtime test approach, the risk register, and closing the environment question

## Focus

Turn the plan into something testable per runtime, rank the risks with mitigations, and close the last open inference: whether an environment variable exported in the launching shell actually reaches hook processes. This completes key question 6 and key question 3.

## Actions Taken

1. Read the core test's request fixtures to see how the environment is injected.
2. Read the Claude adapter test's subprocess harness and its env scrubbing.
3. Read the hooks README configuration section for the documented environment channels.
4. Ranked the risks found across iterations 1-9 with a mitigation each.

## Findings

1. Core-level tests inject an `env` object straight into the gate request and reference exported constants rather than string literals: `env: { [core.CHILD_SESSION_ENV]: '0' }` and `env: { [core.ENFORCE_ENV]: '1' }`. A command-only test therefore needs the flag exported as `core.COMMAND_ONLY_ENV` and three fixtures, flag-on, flag-off, and flag-on plus child session. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:124] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:164]

2. The Claude adapter test spawns the real hook through `spawnSync` with an env built from `process.env` and then deletes every gate variable (`DISABLED_ENV`, `ENFORCE_ENV`, `CHILD_SESSION_ENV`, `SYSTEM_SPEC_FOLDER`, `CLAUDE_PROJECT_DIR`) before applying overrides. Per-runtime end-to-end proof is therefore a two-line change per adapter test: scrub the new variable, then add the exported case. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs:42] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs:51]

3. The environment channel is a documented contract, not an inference: the hooks README states that flags resolve from the live environment and the config file, that the environment always wins, and that a flag can be set inline, for a session, or in the shell profile. That closes the sandbox-enablement question with repository evidence. [SOURCE: .skilled/hooks/README.md:203]

4. Per-runtime test matrix for the flag: core fixtures for the policy, the Claude and Codex adapter tests for the two payload shapes that already exist, the Pi extension vitest for the third, and two new files for OpenCode and Vibe, whose plugins have no gate test today. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts]

5. Ranked risk register, highest first:
   - **A. The switch file is gitignored**, so a team-wide default cannot ride `.skilled/hooks/hook-flags.env`. Mitigation: document the export in the runtime launch path and, if a durable default is required, add a second committed defaults file to the resolver. [SOURCE: .gitignore:391]
   - **B. The manifest twin.** `agents-md.json` holds its own Gate 3 body and an older disagreeing variant. Mitigation: regenerate after the wording change and treat `agents-md-check.cjs` as the proof. [SOURCE: .skilled/commands/doctor/assets/agents-md-manifest.json:1012]
   - **C. `/speckit:complete` binds nothing.** Mitigation: land R6 before the flag is enabled anywhere. [SOURCE: .skilled/commands/speckit/complete.md:48]
   - **D. A file-settable flag is agent-writable.** An agent could silence its own gate by editing the switch file. Mitigation: accepted for asking, never for enforcement, and document that `SYSTEM_SPEC_GATE_ENFORCE` stays process-only. [SOURCE: .skilled/hooks/README.md:213]
   - **E. Two runtimes have no gate test.** Mitigation: R7 adds them; until then the delivery change is unverified there. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs]
   - **F. Hermes has no adapter.** Mitigation: scope the change to the five wired runtimes and record Hermes as out of scope for this flag rather than as a gap in the work. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md:54]

6. The flag-on early return should be observable, because it deliberately writes no gate state: the core already owns a bounded warning log sized by `SYSTEM_SPEC_GATE_WARNING_LOG_MAX_BYTES`, so one `command-only` row per suppressed turn gives `/doctor` something to show without touching session state. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:78] [INFERENCE: the early return writes no state, so without a log row a suppression leaves no trace]

7. With this iteration every key question has an answer: the origin and flag surface (iterations 1, 2 and 4), the root-doc passages (5), per-runtime reach and env reading (3 and 10), the rollout (8), and the command audit with the ranked plan, tests and risks (6, 7, 9 and 10). The convergence reference nominates STOP when all key questions are answered. [SOURCE: .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md:44]

## Ruled Out

- A separate test harness for the flag per runtime. The existing spawn harness already scrubs and overrides gate env, so extending it is cheaper and proves the real adapter path.
- Treating Hermes as a sixth test target. There is no adapter, so there is nothing to test; the honest scope is five runtimes.

## Dead Ends

- Searching for a runtime-side env-forwarding test: none exists, and the documented configuration contract is the available evidence. Recorded rather than pursued.

## Edge Cases

- Ambiguous input: "test approach per runtime" could mean unit, integration or manual. Resolved as the existing test layer per runtime plus one manual smoke step, and stated that way.
- Contradictory evidence: none.
- Missing dependencies: none remaining; the env-forwarding question is closed by the documented contract.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs
- .skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts
- .skilled/hooks/README.md
- .skilled/commands/doctor/assets/agents-md-manifest.json
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md
- .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md

## Assessment

- New information ratio: 0.5
- Questions addressed: the per-runtime test approach, the risk register, and how each runtime reads the flag
- Questions answered: How does each runtime (Claude Code, OpenCode, Codex, Pi, Mistral Vibe, Hermes) reach the spec-gate hook, and how would each read the flag? and What is the ranked implementation plan with file-level changes, per-runtime test approach and risks?

## Reflection

- What worked and why: the two test files answered the test-approach question with their own idioms rather than a design opinion, and the README's configuration paragraph turned a flagged inference into a documented contract in one read.
- What did not work and why: nothing failed. The risk register is judgment, so each risk carries its source or is marked as accepted rather than proven.
- What I would do differently: read the existing tests before writing any plan that prescribes tests. The harness shape decides what is cheap.

## Recommended Next Focus

Synthesis. No open key question remains, so the loop's next action is the synthesis pass rather than another research iteration.
