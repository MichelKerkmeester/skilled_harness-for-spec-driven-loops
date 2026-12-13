# Iteration 4: Cursor answer capture and agent-report provenance

## Focus
Trace Cursor question-answer capture and the agent-report wrapper filter for Gaps 5 and 6, including every runtime that shares the answer helper or prompt sanitizer. Executed at 2026-12-13 13:09 UTC after the reducer selected this focus.

## Findings
1. **Gap 5 — Cursor has no question-answer adapter branch.** `.cursor/hooks.json` already registers `postToolUse`, but `cursor/post-tool-use.mjs` handles only `Write` and `Shell` before approving every other tool; the Cursor classifier sends only the prompt to `runClassifyGate`. The shared question-answer reader has no Cursor reader, while its existing runtime readers feed `bindQuestionToolAnswers`. This confirms the local omission. It does not confirm whether Cursor emits a question-tool result to `postToolUse`: the public hook contract documents a generic `tool_output`, while the prior probe recorded no observed question answer. Proper fix: capture a redacted Cursor question-tool event fixture first; if that event reaches `postToolUse`, add a Cursor-specific payload reader and route its normalized question/answer pair through the shared binder. If the event is not delivered, no hook-side answer-capture fix is supported and typed replies remain the available path. Blast radius: Cursor's post-tool adapter and its tests, with the shared answer reader/binder touched only if a real payload is observed. Proving test: replay the captured event and assert a valid placement answer binds, while a non-question tool and a result without an answer leave state unchanged. **Rank pending final comparison.** [SOURCE: .cursor/hooks.json:110-124] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/post-tool-use.mjs:103-149] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-classify.mjs:16-24] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:73-87,157-247] [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:144] [SOURCE: https://cursor.com/docs/agent/hooks]
2. **Gap 6 — report filtering depends on one literal wrapper in shared policy.** `operatorTextOf()` returns prompts unchanged unless they contain `<task-notification>`, then removes only blocks matching that tag; `runClassifyGate()` calls it for all classify requests. A renamed Claude wrapper therefore reaches classification, while the DSH and Pi adapters' history sanitizer only selects the latest user text and strips advisor/history layers. The current report tests construct only the exact `<task-notification>` wrapper. Proper fix: make each runtime adapter pass normalized operator-authored text or explicit prompt-source metadata into the shared core. Parse Claude report provenance at its adapter boundary with fixtures for old and renamed host wrappers; preserve structured role/source information in adapters that provide it. Keep the shared core responsible for the Gate 3 decision, not runtime-specific wrapper names. Blast radius: the shared classify request contract plus Claude, Codex, Cursor, Devin, DSH, Pi, OpenCode, and Vibe classify callers; DSH/Pi history sanitization needs compatibility coverage. Proving test: old and renamed Claude report-only payloads leave state unchanged, mixed operator text still classifies, and structured DSH/Pi inputs retain only the actual operator turn. **Rank pending final comparison.** [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:897-929,2206-2217] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:2025-2116] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:74-89] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:22-29]

## Ruled Out
- Missing Cursor hook registration is not the cause: `postToolUse` is already registered. The unresolved dependency is whether the host delivers a question-tool result to that event.

## Dead Ends
- No confirmed Cursor question-tool result was available to derive a payload parser from. Do not invent a Cursor payload shape.

## Edge Cases
- Ambiguous input: none in the selected code paths.
- Contradictory evidence: none.
- Missing dependencies: no captured Cursor question-tool result; the generic `postToolUse` contract does not establish that such a tool fires this event.
- Partial success: the adapter and wrapper-filter root causes are confirmed from local code and tests, but Cursor host delivery remains unknown.

## Sources Consulted
- `.cursor/hooks.json:110-124`
- `.skilled/skills/system-spec-kit/runtime/hooks/cursor/post-tool-use.mjs:103-149`
- `.skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-classify.mjs:16-24`
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:73-87,157-247`
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:897-929,2206-2217`
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:2025-2116`
- `.skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:74-89`
- `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:22-29`
- `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:144`
- `https://cursor.com/docs/agent/hooks`

## Assessment
- New information ratio: 1.0
- Questions addressed: Gaps 5 and 6: Which Cursor capture and agent-report wrapper checks are missing, and what shared hook contracts do they affect?
- Questions answered: the local Cursor adapter omission and shared literal-wrapper dependency are confirmed; Cursor question-tool delivery remains unknown.

## Reflection
- What worked and why: reading the registered Cursor event together with its adapter showed that the event exists but its result is not parsed; reading the shared classifier and current report tests showed the exact wrapper assumption and its coverage boundary.
- What did not work and why: no captured Cursor question-tool output was available, so the hook's ability to observe such answers cannot be established from the generic `tool_output` contract.
- What I would do differently: obtain one redacted live Cursor question-tool event before designing a parser, and add host-wrapper fixtures at the adapter boundary.

## Recommended Next Focus
Trace the Windows containment failure and verify the two registration-count claims against their current test assertions and authoritative registration data for Gaps 7 and 8.
