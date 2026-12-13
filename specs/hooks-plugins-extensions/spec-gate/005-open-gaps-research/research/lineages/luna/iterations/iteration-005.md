# Iteration 5: Windows containment and registration-count claims

## Focus
Trace the Windows containment failure and verify the two registration-count claims against their current test assertions and authoritative registration data for Gaps 7 and 8. Executed at 2026-12-13 13:14 UTC after the reducer selected this focus.

## Findings
1. **Gap 7 — containment uses POSIX separator concatenation throughout the shared path gate.** `isPathWithin()` checks equality or `candidate.startsWith(parent + "/")`; on Windows the resolved paths use backslashes, so an in-root child does not match that prefix. This helper is used by scaffold phase-child containment, spec-root detection, real-path packet and `spec.md` containment, and mutation exemptions. The exemption path also recognizes absolute inputs with `startsWith('/')`, trims only `/`, then slices and classifies relative paths with `/`. Proper fix: centralize containment and relative-path classification on the active path implementation, use `relative(parent, candidate)` with explicit same-root and parent-escape checks, and keep the existing realpath/symlink checks around it. Audit all separator-dependent branches in `isExemptTargetPath`, not only `isPathWithin`. Blast radius: packet detection/binding, phase-child acceptance, and write enforcement across every runtime. Proving tests: unit-test same path, child, sibling-prefix, parent escape, drive-letter, UNC, and mixed-separator cases with `path.posix` and `path.win32`; add a Windows integration case for realpath and exemption behavior. **Rank pending final comparison.** [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891-1910,1956-1981] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1709-1742] [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:142]
2. **Gap 8 — the recorded stale-count values conflict with the current checkout.** The Known Limitations entry says `hook-registration-sync.vitest.ts` pins 119 bindings and the advisor parity test expects 9 SessionStart hooks, but the current assertions are 124 and 10. The current registry count is 124, and the checked-in Claude settings currently have 10 SessionStart handlers. This confirms the historical report named two static expected-count assertions, but does not confirm the failure still reproduces here; no tests were run in this research-only pass. Proper resolution: compare the two suites' failure output against the current canonical registry and settings on the target baseline. Do not change their expectations from the old 119/9 values; if a target run still fails, fix the actual drift it reports. Blast radius: only the two test contracts and their registration data, with no production code change indicated by the current files. Proving test: run both named test files against the target baseline and report the registry binding count and actual SessionStart array length alongside each failure. **Rank pending final comparison; no current code edit is justified.** [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:146] [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:142-144] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:102-106,162-166] [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json:1-2] [SOURCE: .claude/settings.json:180-186]

## Ruled Out
- The present test files do not retain literal expectations of 119 bindings or 9 SessionStart hooks; their current pins are 124 and 10.

## Dead Ends
- No Windows execution was available in this source-only pass. POSIX-host string tests alone cannot establish native Windows realpath behavior.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: the prior Known Limitations entry reports stale counts of 119 and 9, while the current test assertions and registration data show 124 and 10.
- Missing dependencies: Windows runtime verification and test execution were not part of this research-only pass.
- Partial success: the POSIX separator cause and its callers are confirmed; the historical registration-test failure is not reproduced or attributable from current source alone.

## Sources Consulted
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891-1910,1956-1981`
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1709-1742`
- `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:142,146`
- `.skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:142-144`
- `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:102-106,162-166`
- `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json:1-2`
- `.claude/settings.json:180-186`

## Assessment
- New information ratio: 1.0
- Questions addressed: Gaps 7 and 8: Which path containment primitive is POSIX-specific, and which registration tests retain stale expected counts?
- Questions answered: Gap 7's shared separator-dependent containment path and callers are confirmed; Gap 8's named tests are verified, but their reported stale values no longer match current source.

## Reflection
- What worked and why: reading the containment helper with each caller exposed that the risk extends beyond one prefix check into relative-path classification; comparing the stale-count report to both test assertions and registration artifacts surfaced the present-state contradiction.
- What did not work and why: current source cannot explain the earlier test failures, and this pass did not run tests or check out the earlier baseline.
- What I would do differently: pair the two test failures with the exact source revision and failure output before proposing any further change to their expected values.

## Recommended Next Focus
Run phase synthesis at the five-iteration cap, rank the eight gap fixes by expected value over risk, and preserve the unresolved host/runtime evidence limits for Gaps 5 and 8.
