# Iteration 3: Runtime adapter shapes and where a per-runtime command signal could come from

## Focus

Compare the five deployed spec-gate adapters (Claude, Codex, OpenCode, Pi, Vibe) on the two contracts that matter for a command-only mode: what they pass at classification time and what they can pass at mutation time. Identify per-runtime command-signal sources and the existing test surface. This extends key question 1 into key question 3.

## Actions Taken

1. Grepped every adapter for `runClassifyGate`, `runEnforceGate`, `prompt`, `classificationOptions` and `command`.
2. Read the OpenCode transport helpers (`extractPrompt`, `fetchLastUserPromptViaClient`) at `system-spec-gate.js:40-100`.
3. Read `.vibe/hooks.toml` registrations for the three Vibe spec-gate hooks.
4. Enumerated spec-gate tests across `.skilled`.
5. Read the Pi classify adapter's prompt sanitisation call.

## Findings

1. All five adapters share one contract and it is prompt-in, no-prompt-out: Claude passes `{prompt, reportWrappers, sessionID, projectDir, env, runtimeLabel}`, Codex passes `{prompt, sessionID, projectDir, env, runtimeLabel}`, Pi passes a sanitised `event.text`, Vibe passes `core.sanitizePromptForClassify(prompt)`, and OpenCode recovers a prompt through its own transport. None passes `classificationOptions`, so the command seam is unreachable in all five. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-classify.mjs:24] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:42] [SOURCE: .vibe/plugins/repo-guards/spec-gate-classify.mjs:62]

2. Vibe registers three separate hooks for the gate, and one of them owns the deny opt-in: `spec-gate-classify` runs on `pre_agent`, `spec-gate` on `pre_tool`, and `spec-gate-answer` separately so that a composer failure cannot open the gate. A command-only flag therefore has to be honoured in the Vibe plugin as well as in the shared core. [SOURCE: .vibe/hooks.toml:8] [SOURCE: .vibe/hooks.toml:34] [SOURCE: .vibe/hooks.toml:137]

3. OpenCode is the only adapter that can read session history at prompt time. Its `experimental.chat.system.transform` input is `{ sessionID?, model }` with no prompt field, so it calls `ctx.client.session.messages({ path: { id: sessionID }, query: { directory, limit: 20 } })` and takes the last user-authored text. That is the one place where a transcript-side command marker is reachable today, and it means OpenCode could support a command signal without new plumbing. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js:82]

4. The gate already contains a prompt-text tag parser, which is the natural home for a command marker: Claude's adapter passes `reportWrappers: ['task-notification']` and the core strips those blocks before classification, so the core is already in the business of reading tags in operator text and deciding which spans count. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:18]

5. The test surface is per-runtime and uneven. `runtime/tests/hooks/` holds `spec-gate-core.test.mjs`, `spec-gate-claude.test.mjs`, `spec-gate-codex.test.mjs` and `gate-3-menu-parity.test.mjs`, `runtime/tests/` holds `spec-gate-pi-extension.vitest.ts`, and `runtime/cli/tests/gate-3-classifier.vitest.ts` covers the classifier. No OpenCode or Vibe spec-gate test file exists, so a flag that changes delivery behaviour would be untested on two of the five runtimes unless tests are added. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts]

6. Codex's adapter is the thinnest of the five: it forwards `payload.prompt`, `payload.session_id` and `cwd` and nothing else, so on Codex the only possible command signal is whatever text the runtime puts in `prompt`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-classify.mjs:17]

## Ruled Out

- A single uniform command-signal source across runtimes. Findings 3 and 6 show the transports differ too much: OpenCode has a client history API, Codex has only prompt text, Vibe has three separate hook surfaces.
- Adding the flag check to each adapter instead of the core. Five copies of one policy, and the core already owns the environment read.

## Dead Ends

- Looking for a Vibe or OpenCode gate test to extend: none exists, so the plan has to add them rather than modify them.

## Edge Cases

- Ambiguous input: "how each runtime reads the flag" can mean the hook process environment or the runtime payload. Resolved as the hook process environment, because every adapter already passes `env: process.env`.
- Contradictory evidence: none.
- Missing dependencies: Hermes still has no adapter, so it stays out of the five-runtime matrix and is carried as an open question.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,opencode,pi}/{spec-gate-classify*,spec-gate-enforce*,system-spec-gate.js}
- .vibe/plugins/repo-guards/spec-gate-classify.mjs
- .vibe/plugins/repo-guards/spec-gate.mjs
- .vibe/hooks.toml
- .skilled/skills/system-spec-kit/runtime/tests/hooks/
- .skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts

## Assessment

- New information ratio: 0.82
- Questions addressed: How does each runtime reach the spec-gate hook, and how would each read the flag? (first half: reachability and transports)
- Questions answered: none fully

## Reflection

- What worked and why: one grep loop over the six adapter files produced the whole comparison table, because each adapter funnels through the same two core functions. That is the cheapest possible cross-runtime evidence.
- What did not work and why: the assumption that each runtime has a gate test file was wrong; the find returned four test files for five runtimes plus the classifier, which changes the plan's test section rather than its design.
- What I would do differently: enumerate the test files before designing the verification approach, not after.

## Recommended Next Focus

Read `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`, `.skilled/hooks/README.md` and `.skilled/commands/doctor/env.md` to establish how a new gate flag is registered, documented and surfaced by `/doctor:env`, and whether that command can show a flag that is not a hook concern.
