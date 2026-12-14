# Iteration 3: Prompt and answer intent checks

## Focus
Trace the first-prompt self-binding and unrelated menu-answer paths for Gaps 3 and 4, following the refreshed strategy.

## Findings
1. **Gap 3 root cause and fix:** the trigger-turn branch extracts the first spec path and binds when it resolves and the prompt names at most one distinct folder; it does not check whether that path is assigned as the destination for the current work, so a review report that mentions exactly one existing packet satisfies the same checks [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2291-2308] [SOURCE: specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding/implementation-summary.md:65,127]. Proper fix: require positive placement intent that links the current task to the candidate folder, while retaining path validation and distinct-folder counting; a reference-only prompt must leave the gate open. Blast radius is shared `classifyIntent()` and every runtime classify adapter. Proving test: a mutation prompt quoting one real packet only in a reviewer report stays open, while an otherwise equivalent explicit “use this packet for the change” prompt binds; preserve the current explicit self-binding and multiple-folder controls [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1841-1865,1903-1915,1921-1939]. Value/risk: high value, low-to-moderate risk; final rank pending comparison.
2. **Gap 4 root cause and fix:** `SPEC_QUESTION_TEXT_REGEX` accepts any question containing terms such as “spec folder,” “packet,” “Gate 3,” or “documentation,” then `bindQuestionToolAnswer()` accepts a menu-shaped answer with one valid path. Thus “Which spec folder should I validate?” passes the broad topic regex even though it asks which folder to operate on, not where current work belongs [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:548-584,596-612]. The existing test rejects “Which logo color?” but accepts “Which spec folder?” and does not cover the validation wording [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3377-3394,3416-3424]. Proper fix: classify question intent as a destination choice, using both the question and its header, and bind only when that intent is present; do not solve this with a denylist of verbs such as “validate.” Blast radius is the shared answer binder and question-tool readers for Claude, Codex, Devin, DSH, OpenCode, Pi, and Vibe. Proving test: reject the exact validation question and leave state unchanged, while accepting the real Gate 3 destination question including the header-only “Spec folder” case. Value/risk: high value, moderate compatibility risk across answer-tool adapters; final rank pending comparison.

## Ruled Out

## Dead Ends

## Edge Cases
- Ambiguous input: none; each gap maps to a distinct code path.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none; source inspection confirmed both causes and suitable regression cases, but no tests were run because this is research only.
- Workflow conflict carried from iteration 2: the live convergence `--record-blocked-stop` branch stages an event file under the OS temporary directory, outside the lineage; convergence was run read-only and the deviation is recorded in progressive synthesis. [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:2195-2216]

## Sources Consulted
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:548-612,2291-2308`
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1841-1865,1903-1915,1921-1939,3377-3394,3416-3424`
- `specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding/implementation-summary.md:61-65,127-128`
- `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:90`
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:238`
- `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-answer.mjs:10-24`
- `.skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-answer.mjs:11-26`
- `.skilled/skills/system-spec-kit/runtime/hooks/devin/spec-gate-answer.mjs:10-29`
- `.skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs:118-123`
- `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts:122`
- `.opencode/plugins/system-spec-gate.js:321`
- `.vibe/plugins/repo-guards/spec-gate-answer.mjs:46`
- `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:2195-2216`

## Assessment
- New information ratio: 1.0
- Questions addressed: Gaps 3 and 4 prompt-intent and answer-provenance checks.
- Questions answered: Why a unique cited packet path can bind on a trigger turn; why a menu answer to a non-placement spec-folder question can bind.

## Reflection
- What worked and why: The core decision branches, known-limitations records, and current tests line up on the missing intent checks and reveal the exact untested negative cases.
- What did not work and why: No test was run; this pass is source research only and the requested test designs are recorded for implementation.
- What I would do differently: Run the two negative cases first during implementation, then add the positive controls that protect legitimate destination answers.

## Recommended Next Focus
Trace Cursor question-answer capture and the agent-report wrapper filter for Gaps 5 and 6, including every runtime that shares the answer helper or prompt sanitizer.
