# Iteration 2: The seam where a command signal would enter the gate, and why no signal reaches it today

## Focus

Read the request path of `spec-gate-core.mjs` (the `classifyIntent` request shape and the persisted gate state) and every deployed adapter, to identify the exact seam a command-only mode would use and whether any command-invocation signal already arrives there. This narrows key question 1 into an implementable seam.

## Actions Taken

1. Read `classifyIntent`'s doc block and request type at `spec-gate-core.mjs:2260-2300`.
2. Read the Claude `spec-gate-classify.mjs` and `spec-gate-enforce.mjs` adapters end to end.
3. Grepped for command-signal plumbing (`SPECKIT_COMMAND`, `commandName`, `command-context`, `active-command`, `slashCommand`) across hooks and the spec-kit runtime.
4. Grepped for `classificationOptions` consumers across every adapter tree and the Vibe plugin directory.
5. Grepped the gate state fields (`askedAtMs`, `detectionAttemptedForAskedAtMs`, `questionDelivered*`) and the write path.

## Findings

1. The seam is `classifyIntent(request)`, which accepts `{ prompt, reportWrappers, sessionID, projectDir, env, classificationOptions }` where `classificationOptions` is `{ executionMode, boundSpecFolder, commandContract }`. That object is the only intended entry point for a command-aware decision and it already exists in the shipped core. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2275]

2. No deployed adapter passes `classificationOptions`. The only occurrences in the adapter trees and the Vibe plugin directory are the core's own doc comment, its destructuring and its call to `classifyPrompt`. The Claude prompt adapter sends exactly `{ prompt, reportWrappers, sessionID, projectDir, env, runtimeLabel }`, so `CommandContract` is unreachable at runtime today. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:35]

3. The mutation adapter is where the question is actually delivered, and it carries no prompt at all: the Claude enforce hook forwards only `{ tool, filePath, toolInput, sessionID, projectDir, env, runtimeKey }` to `runEnforceGate`, and acknowledges delivery only after the notice is on the wire. So any command signal must either be persisted from the prompt event or be re-derivable at mutation time. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs:34]

4. The gate already persists per-session state across those two events: `writeGateStateAtomic` stores `{ status, askedAtMs }` when the gate opens, and later merges `detectionAttemptedForAskedAtMs` and the `questionDelivered*` marker fields. A persisted command signal would ride the same record, which is what makes a two-event design workable. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2426] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:381]

5. No command-invocation environment variable or context file exists anywhere in the hook layer. Greps for `SPECKIT_COMMAND`, `SKILLED_COMMAND`, `active-command`, `command-context` and `slashCommand` returned only unrelated hits (`folder-detector.ts` naming a CLI for an error message, `generate-command-routers.cjs` naming a router file, and a Pi test helper). [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/spec-folder/folder-detector.ts:981]

6. One command signal does exist in the repository, but only for Claude transcripts: slash commands are stored as `<command-name>/speckit:plan</command-name>` with sibling `<command-message>` and `<command-args>` tags, and repo code already parses or filters exactly those tags in the session-handover reader, the ask-surface guard and the content filter. That is a reusable, tested marker for "a command was invoked", and it is transcript-side, not prompt-side. [SOURCE: .skilled/hooks/ask-surface-guard/claude/ask-surface-stop.test.mjs:107] [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/lib/content-filter.ts:273]

7. Because hooks are separate processes spawned by the runtime, an environment variable exported inside a command's own bash step cannot reach a later hook. The command signal therefore has to come from prompt or transcript content, or from a session-state file the command writes. A bare `export SKILLED_COMMAND=...` in a command document is not a viable transport. [INFERENCE: based on the adapter request shapes in findings 2 and 3, which read only the runtime payload and `process.env` of the hook process]

## Ruled Out

- Reusing `CommandContract` as-is to mean "no command invoked". It is a positive declaration from a command that already bound a folder, and it is unreachable because no adapter constructs it.
- Using an env var exported by the command document as the command signal, for the process-isolation reason in finding 7.

## Dead Ends

- Searching for an `active-command` or `command-context` marker file: none exists, so a marker-file transport would be new machinery, not reuse. Recorded rather than pursued further.

## Edge Cases

- Ambiguous input: "command" could mean the slash-command invocation or the command document's own workflow. Resolved as the invocation, because that is what a turn either is or is not.
- Contradictory evidence: none.
- Missing dependencies: the UserPromptSubmit `prompt` field's exact contents for a slash command are not evidenced in this repository; the transcript-tag evidence is adjacent, not identical. Recorded as an open sub-question for the runtime iteration.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs
- .skilled/hooks/ask-surface-guard/claude/ask-surface-stop.test.mjs
- .skilled/skills/system-spec-kit/runtime/cli/lib/content-filter.ts
- .skilled/hooks/session-handover/lib/context-usage.cjs
- .skilled/skills/system-spec-kit/runtime/cli/spec-folder/folder-detector.ts

## Assessment

- New information ratio: 0.89
- Questions addressed: How does the Gate 3 spec-folder question originate today, and which flag surface can carry a command-only mode through the spec-gate hook? (seam half)
- Questions answered: none fully; the seam is now established but the transport for the command signal is open

## Reflection

- What worked and why: reading the two Claude adapters verbatim settled both the classify and the enforce contracts in one pass, and grepping for `classificationOptions` proved reachability rather than assuming it from the type definition.
- What did not work and why: the first command-signal grep guessed at marker names (`SPECKIT_COMMAND`, `commandName`). The signal the repository actually uses is the `<command-name>` tag family, which only surfaced when searching for tag literals.
- What I would do differently: search for the payload shapes other hooks already parse (tags, frontmatter) before inventing vocabulary to search for.

## Recommended Next Focus

Two candidates were equally plausible and the narrower one is chosen: read how `system-spec-gate.js` (OpenCode), `spec-gate-classify.ts` (Pi) and the Vibe plugin build their requests, to see whether any of them can pass a command marker the core could consume, and record the Codex adapter's payload limits. Deferred: the AGENTS.md and CLAUDE.md wording, which depends on the answer.
