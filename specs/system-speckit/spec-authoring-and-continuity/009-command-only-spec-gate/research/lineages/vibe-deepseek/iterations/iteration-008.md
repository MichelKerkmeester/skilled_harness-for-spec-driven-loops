# Iteration 8: Rollout — vendoring, Barter overlays, and how a sandbox turns the flag on

## Focus

Establish how a change reaches a downstream repository, whether the flag can default ON for Barter coder, and what mechanism actually enables it in a sandbox test. This is key question 4.

## Actions Taken

1. Listed `barter/ai-speckit/` and located its vendored `.skilled/` tree and its `hook-flags.env` pair.
2. Read Barter's `overlays/README.md` (vendoring and overlay model) and the head of `overlay-manifest.json`.
3. Diffed Barter's active `hook-flags.env` against its `.example` to see which switches are set.
4. Checked `.gitignore` for the flags file and queried the overlay manifest for hook-flag entries.
5. Read the `/doctor:overlay` router contract and the `hook-wiring-check.cjs` module header.

## Findings

1. The vendored tree holds one upstream Skilled commit imported by `git archive`, and a new release arrives by copying the tree again, which replaces every vendored file at once with no merge base. Any edit made inside the vendored tree disappears on the next copy, which is why every deliberate divergence lives in `overlays/` and is re-applied by `overlay-engine.cjs`. [SOURCE: barter/ai-speckit/overlays/README.md:17]

2. Barter's overlay folder is the only durable divergence surface: `framework/` holds sources for destinations under `.skilled/`, `root/` holds sources for everything outside it, `overlay-manifest.json` maps them with `strictWrites: true`, and `sync-state.json` records the hash last applied per destination. Enabling the flag by editing the vendored gate is therefore the one approach the model forbids. [SOURCE: barter/ai-speckit/overlays/README.md:33] [SOURCE: barter/ai-speckit/overlays/overlay-manifest.json:8]

3. Barter's live switch file is not empty and not gate-related: it is 14 lines carrying `SYSTEM_LIVE_SYNC_DISABLED=1`, `SYSTEM_GIT_HOOKS_CHECK_DISABLED=1` and two session-handover enable flags set to `0`, with no `SYSTEM_SPEC_GATE_*` line at all. Barter developers therefore run the gate exactly as upstream ships it. [SOURCE: barter/ai-speckit/.skilled/hooks/hook-flags.env:1]

4. The switch file is gitignored in the source repository, at `.gitignore:391`, which is what the file's own header promises ("hook-flags.env is gitignored, so your choices stay local"). That makes it the wrong channel for a team-wide default: a per-developer file is neither carried by a re-pin nor shared with a colleague. A durable Barter-wide ON needs either a committed file the resolver reads or a process-environment setting documented in Barter's setup. [SOURCE: .gitignore:391] [SOURCE: .skilled/hooks/hook-flags.env:7]

5. The resolver reads exactly one config file: `configPath()` returns `HOOK_FLAGS_CONFIG` when set, otherwise `.skilled/hooks/hook-flags.env`. A committed default layered under the local file is therefore a resolver change, not a configuration change, and that is the file-level cost of making the flag default ON for a downstream team. [SOURCE: .skilled/hooks/shared/hook-flags.cjs:156]

6. Applying overlays is an operator step by design: `/doctor:overlay` pins `execution_mode` to INTERACTIVE, states that no `:auto` or `:confirm` suffix is supported, refuses to run a writing target before the operator has read the engine's report, and never runs one without a yes. Rollout to Barter cannot ride a command's auto mode. [SOURCE: .skilled/commands/doctor/overlay.md:33]

7. The sandbox test mechanism is the runtime's own environment: every adapter passes `env: process.env` into the core, so the flag takes effect when it is exported in the shell that launches the runtime, and no hook-side plumbing is required. The read-only verifications available are `/doctor:env list` for the inventory and `hook-wiring-check.cjs`, which is a read-only `/doctor` diagnostic that names the runtime and the file to repair when a prompt hook entry is missing or unreadable. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:39] [SOURCE: .skilled/commands/doctor/scripts/hook-wiring-check.cjs:7]

## Ruled Out

- Enabling the flag by patching Barter's vendored `.skilled` tree: replaced wholesale on the next re-pin.
- Relying on `hook-flags.env` alone for a team-wide default, because the file is gitignored and per-developer.
- Automating the rollout through `/doctor:overlay`: it is INTERACTIVE-only and gates every write on a yes.

## Dead Ends

- Querying the overlay manifest for an existing hook-flags entry: there is none, so Barter has no precedent for overlaying a switch file and the plan must create the pattern or avoid it.

## Edge Cases

- Ambiguous input: "ON in sandboxes to test it works per available CLI runtime" could mean per-developer local testing or an automated harness. Resolved as the exported-environment test, because that is the only channel every adapter already reads.
- Contradictory evidence: none.
- Missing dependencies: the four runtimes' launch wrappers were not read here, so whether each one forwards a shell export to hook processes is inferred from the adapters reading `process.env`, not proven per runtime. Named as the next verification.
- Partial success: none.

## Sources Consulted

- barter/ai-speckit/overlays/README.md
- barter/ai-speckit/overlays/overlay-manifest.json
- barter/ai-speckit/.skilled/hooks/hook-flags.env
- barter/ai-speckit/.skilled/hooks/hook-flags.env.example
- .gitignore
- .skilled/hooks/shared/hook-flags.cjs
- .skilled/commands/doctor/overlay.md
- .skilled/commands/doctor/scripts/hook-wiring-check.cjs

## Assessment

- New information ratio: 0.87
- Questions addressed: What rollout path takes the flag from OFF in the Skilled source to ON in sandboxes and then into Barter coder overlays, and how is it tested per runtime?
- Questions answered: that question at the mechanism level, with the per-runtime env forwarding left open

## Reflection

- What worked and why: reading Barter's overlay README explained the whole delivery model in one screen, and diffing its live switch file against the example produced a precise statement of today's state. The gitignore check then converted "use hook-flags.env" from a plan step into a named risk.
- What did not work and why: the overlay manifest query assumed an `entries` key and returned zero, so no entry-level claim could be made. The README's structure section carried the needed facts instead.
- What I would do differently: read a manifest's own schema example before querying it by a guessed key.

## Recommended Next Focus

Write the ranked implementation plan: order the file-level changes the eight iterations established, state the per-runtime test approach from the existing test surface plus the env-export mechanism, and rank the risks, in particular the gitignored switch file, the duplicated Gate 3 body in the manifest, and `/speckit:complete`.
