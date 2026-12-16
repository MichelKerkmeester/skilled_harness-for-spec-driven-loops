# Iteration 9: The ranked implementation plan, file by file

## Focus

Assemble the ranked plan from the eight iterations of evidence: which files change, in what order, and why that order. This is the first half of key question 6.

## Actions Taken

1. Re-read the core's two entry points and the early-return pattern they already use for `DISABLED_ENV` and `isChildSession`.
2. Re-read the convergence reference to confirm that answering every key question is itself a STOP condition, which the plan does not depend on.
3. Ordered the changes by the risk each removes, using the findings from iterations 1-8.

## Findings

1. **R1, the core switch (foundation).** Add one constant and one early return in `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`: `SYSTEM_SPEC_GATE_COMMAND_ONLY`, read beside `DISABLED_ENV`, returning `{ status: 'closed', question: null }` from `classifyIntent` before any prompt classification, exactly as `isChildSession` already returns before any state read. `evaluateMutation` then sees a closed gate and allows, so no second branch is needed. The resolver call goes through `hook-flags` so the file and environment layers stay consistent. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2292] [INFERENCE: derived from the existing `DISABLED_ENV` and child-session early-return pattern in the same function]

2. **R2, the flag registration.** Register `SYSTEM_SPEC_GATE_COMMAND_ONLY` as a named switch in `.skilled/hooks/shared/hook-flags.cjs` (and its `.mjs`, `.ts` and `.sh` mirrors) so `isFlagOn` resolves it, add the commented line to `.skilled/hooks/hook-flags.env.example` and to the local `.skilled/hooks/hook-flags.env` block, and document it in `.skilled/hooks/README.md`'s non-concern paragraph. Without the named-switch registration the flag reads as dead code to a grep, which the reference itself warns about. [SOURCE: .skilled/hooks/shared/hook-flags.cjs:311] [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:72]

3. **R3, the reference row.** Add the `SYSTEM_SPEC_GATE_COMMAND_ONLY` row to `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` with the unset default, the type, and the core as source. This one row is what makes `/doctor:env` list the flag, because that command parses the reference at invocation and keeps no inventory of its own. [SOURCE: .skilled/commands/doctor/env.md:54]

4. **R4, the root-doc wording.** Change five passages in `AGENTS.md`: the Gate 3 opening gains the flag sentence, section 6's universal requirement becomes conditional, VIOLATION RECOVERY and the Memory Save Rule hard block gain the flag case, and the Consolidated Question Protocol names the command-owned question. Then regenerate `.skilled/commands/doctor/assets/agents-md-manifest.json` with `agents-md-manifest.cjs`, because that manifest carries its own Gate 3 body and already holds an older variant that disagrees. [SOURCE: AGENTS.md:235] [SOURCE: .skilled/commands/doctor/assets/agents-md-manifest.json:1012]

5. **R5, the command attribution line.** Change `.skilled/commands/speckit/assets/speckit-plan.yaml:362`, which currently says the spec folder question is Gate 3 and is still put when no folder is bound, to say the question belongs to the command's own setup under the flag. It is a one-line change with a large behavioural effect. [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:362]

6. **R6, the `/speckit:complete` gap.** Add a folder-binding step to `.skilled/commands/speckit/complete.md`, which today names no spec folder and assumes a packet is bound. Without it the flag turns a silent gate into an unbound run of the completion workflow. [SOURCE: .skilled/commands/speckit/complete.md:48]

7. **R7, the tests.** Extend `spec-gate-core.test.mjs` with the flag-on, flag-off and flag-plus-child-session cases; add the flag to the Claude, Codex and Pi adapter tests; and add the missing OpenCode and Vibe plugin tests, because those two runtimes have no gate test today and the flag changes what their plugins deliver. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs]

8. **R8, the rollout.** Ship the flag OFF in the source, document the sandbox enable as an export in the shell that launches the runtime, and give Barter coder a documented enablement step plus an overlay note, accepting that `hook-flags.env` is gitignored and therefore per-developer. [SOURCE: .gitignore:391] [SOURCE: barter/ai-speckit/overlays/README.md:17]

9. The order matters in one direction only: R1 and R2 must land together, because a core that reads a flag no resolver registers is a silent no-op, and R3 must land with R2 or `/doctor:env` cannot explain it. R4 and R5 must land after R1, because a root doc that promises the new behaviour before the hook has it would be false. R6 is independent and can ship first as a pure gap fix. [INFERENCE: ordered from the resolver dependency in findings 1-3 and the behavioural dependency in findings 4-5]

10. The plan deliberately does not touch `system-spec-kit/shared/gate-3-classifier.ts`. The classifier is a pure function over prompt text with an options object and no environment access, and iteration 2 showed the `CommandContract` option it already accepts is never constructed by an adapter. A future command-detection step would be added at the core, passing a populated `commandContract`, not by editing the classifier. [SOURCE: .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts:892]

## Ruled Out

- Making the flag an exact-`1` process-environment-only switch like `SYSTEM_SPEC_GATE_ENFORCE`. Enforcement grants or removes write authority and must stay locked down; asking is a preference, and a team needs a durable way to set it. The trade-off is named in the risk register instead.
- Splitting the flag per runtime. Five adapters read the same core, so one flag covers all five; a per-runtime flag would add surfaces without adding capability.

## Dead Ends

- Looking for an existing "command mode" precedent to copy in the hook layer: none exists beyond the unreachable `CommandContract` option, so this flag is new surface rather than a switch flip.

## Edge Cases

- Ambiguous input: "ranked" could mean by effort, by risk, or by dependency. Resolved as dependency-first, then risk removed per unit effort, and stated in finding 9.
- Contradictory evidence: none new; the manifest twin and the `/speckit:complete` gap are carried forward from iterations 7 and 6.
- Missing dependencies: the per-runtime proof that a shell export reaches hook processes is still inference, carried to the test iteration.
- Partial success: none.

## Sources Consulted

- AGENTS.md
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
- .skilled/hooks/shared/hook-flags.cjs
- .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md
- .skilled/commands/doctor/env.md
- .skilled/commands/doctor/assets/agents-md-manifest.json
- .skilled/commands/speckit/assets/speckit-plan.yaml
- .skilled/commands/speckit/complete.md
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs
- .gitignore
- barter/ai-speckit/overlays/README.md

## Assessment

- New information ratio: 0.45
- Questions addressed: What is the ranked implementation plan with file-level changes, per-runtime test approach and risks? (file-level changes and order)
- Questions answered: none yet; the test approach and risk register are the next iteration

## Reflection

- What worked and why: ordering by dependency fell out of one fact, that the core reads the resolver, so R1 and R2 are one unit. Everything else could then be ranked by what it unblocks rather than by size.
- What did not work and why: nothing failed, but the plan is only as good as the untested assumption that each runtime forwards its launching shell's environment to hook processes. That is stated as inference rather than folded into the plan as fact.
- What I would do differently: name the verification that would falsify the plan's central assumption before writing the plan, not after.

## Recommended Next Focus

Write the per-runtime test approach and the risk register: the concrete test files and commands per runtime, the falsifying test for the environment-forwarding assumption, and the ranked risks including the gitignored switch file, the manifest twin, `/speckit:complete`, and the agent-writable flag.
