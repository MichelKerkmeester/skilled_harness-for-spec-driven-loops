# Iteration 2: Deferral runtimes bypass detected-packet binding

## Focus
Trace why DSH, OpenCode, Vibe, and Pi without a dialog do not auto-bind a detected packet, following strategy.md's Next Focus.

## Findings
1. **Gap 2 root cause and fix:** the shared core gates linked-worktree detection behind the generic `undelivered` question marker, while the DSH, OpenCode, Vibe, and headless Pi classify adapters persist that same marker when they send a deferral; the first mutation therefore skips `detectCandidatePacket()` even though no human question was delivered [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524-2526] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:91-97] [SOURCE: .opencode/plugins/system-spec-gate.js:249-258] [SOURCE: .vibe/plugins/repo-guards/spec-gate-classify.mjs:70-78] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:49-67] [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:139]. Proper fix: separate “deferral delivered” from “mutation question delivered” and track the one-time detection attempt independently, so the first eligible mutation still checks the candidate while an unsuccessful check does not replay the deferral or question. Blast radius includes the shared core's persisted gate-state markers, detection/enforcement flow, the four deferral adapters and their tests; other adapters share the core and need regression coverage. Proving test: in a linked-worktree fixture, classify through each no-dialog adapter so it records the deferral, then assert the first eligible Write auto-binds a valid changed packet; add the no-candidate case to assert the deferral is not duplicated, and retain dialog-runtime detection coverage. Existing core coverage confirms the current no-deferral path [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3549-3596]. Value/risk: high value, moderate cross-runtime state risk; final rank pending comparison with all gaps.

## Ruled Out
- No implementation alternatives were exercised; the recommendation avoids clearing the shared delivery marker because that could replay a notice on later mutations. [INFERENCE: based on the marker's repeat-suppression contract in .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:442-460 and detection guard at :2524-2526]

## Dead Ends
- None established in this iteration.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none.
- Missing dependencies: none; the initial Pi test-path guess was resolved by locating the runtime test file.
- Partial success: none; source inspection confirmed the cause and existing baseline coverage, but no implementation or runtime test was run because this is research only.

## Sources Consulted
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:427-460,2524-2558`
- `.skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:74-97`
- `.opencode/plugins/system-spec-gate.js:238-258`
- `.vibe/plugins/repo-guards/spec-gate-classify.mjs:70-78`
- `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:42-67`
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3549-3596`
- `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:139`
- `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json`
- `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs`

## Assessment
- New information ratio: 1.0
- Questions addressed: Gap 2 runtime capability and detection condition.
- Questions answered: Which shared marker condition blocks detection in runtimes that relay a deferral.

## Reflection
- What worked and why: Comparing the core's detection guard against each no-dialog adapter's marker write showed the state collision directly.
- What did not work and why: The first Pi test-path guess did not exist; listing the runtime test tree identified the correct suite without relying on the guessed path.
- What I would do differently: Start with the shared state-marker helper and then validate every adapter's channel, rather than broad searching runtime names first.

## Recommended Next Focus
Trace the first-prompt self-binding and unrelated menu-answer paths for Gaps 3 and 4, including the classifier's intent and answer-provenance checks.
