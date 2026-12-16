# Iteration 4: Gap 6 (report filter knows one wrapper) and Gap 8 (two registration tests carry stale counts)

## Focus

The last two gaps. Gap 6 is the agent-report prompt filter: it knows one wrapper, so a renamed block would let an agent report reach the gate, and other runtimes are not covered. Gap 8 is the recorded claim that two registration tests carry stale counts, that they failed on main before this work and still fail.

Paired because they are the two gaps whose recorded state is itself in question: gap 6's limitation describes coverage, gap 8's limitation asserts a test outcome that this iteration could check directly.

## Actions Taken

1. Read the report-filter regex, its guard clause, and its caller in the classify path.
2. Read `sanitizePromptForClassify` and compared the two prompt-shaping functions.
3. Located the two registration assertions the limitation names and read the exact expressions.
4. Computed the values those assertions compare against, from the same inputs the tests read.
5. Read both recorded limitation blocks so the claims being tested came from the packets.

## Findings

1. **Gap 6 root cause: the filter is one literal wrapper name, and the function refuses to run without that literal.** `AGENT_REPORT_BLOCK_REGEX` hard-codes `<task-notification>` in both its open and close branches. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:917] `operatorTextOf` returns the prompt unchanged unless it literally contains that substring, so a renamed wrapper is not partially filtered, it is not filtered at all. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:928]

2. **That one literal is the single gate in front of every prompt-driven decision.** `classifyIntent` assigns `const prompt = operatorTextOf(safeRequest.prompt)` and every later branch reads that variable: the open decision, the folder-answer acceptance, the trigger-turn self-binding, and the report-only early return. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2207] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2215] A wrapper the regex does not know therefore reaches all four decisions unfiltered, not just the bind decision.

3. **The filter encodes one runtime's layout and cannot branch, because it takes no runtime argument.** The comment states the rule assumes Claude writes each tag on a line of its own, and the signature is `operatorTextOf(text)`, so the function has no way to select a different wrapper for a different runtime. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:913] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:926] Covering other runtimes is therefore a signature change, not a regex change.

4. **The blast radius of gap 6 is one call site, which makes it cheap to fix and cheap to test.** `operatorTextOf` is called only from `classifyIntent` and only re-exported for tests, so widening it to `(text, runtimeKey)` with a wrapper registry touches one production caller. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2207]

5. **Prompt shaping is split across two functions with disjoint assumptions, so a wrapper-only fix would leave the other half in place.** `sanitizePromptForClassify` independently truncates at a `\nDirectives:` marker and keeps only the text after the last `[user]` marker, and it is not called from the classify path that uses `operatorTextOf`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:897] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:899] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:901] Any proper fix to prompt provenance has to decide which of the two is the sanitizer of record.

6. **Gap 8's first half is stale as recorded: the assertion pins 124 and the registry counts 124.** The test computes `bindingCount` from `hook-registry.json` and asserts `toBe(124)`, not the 119 the limitation names. [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:142] [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:143] No test file in the runtime carries the number 119.

7. **Running the same expression the test runs yields 124, over 37 hooks, so that assertion's inputs currently agree.** [INFERENCE: the assertion holds at this revision, because it parses the same registry with the same expression; I did not execute the vitest run in this iteration]

8. **Gap 8's second half is stale as recorded too: the parity test expects 10 SessionStart entries and the committed settings carry 10.** The limitation says 9, while `EXPECTED_HOOK_COUNTS.SessionStart` is 10 and the assertion compares the matcher group's `hooks` array against that map. [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:105] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:165] The committed `.claude/settings.json` holds one SessionStart matcher group with ten hook entries tuning the same portable wrapper.

9. **So gap 8 is not an open defect; it is a stale record plus a brittleness pattern.** Both numbers are bare literals, which is why a record written against an older revision disagrees with them, and a pinned total fails whenever any unrelated feature adds a binding regardless of whether the rendered files are correct. [INFERENCE: gap 8 should rank last by value, because its user-visible risk is zero and its only remaining work is correcting the record and optionally deriving the count instead of pinning it]

## Ruled Out

- **Treating gap 8 as a failing test to repair.** Both assertions compare against values their inputs currently satisfy, so an edit would be churn on a green assertion. Whatever is red in the full runtime suite, it is not these two numbers at this revision.
- **Rewriting `AGENT_REPORT_BLOCK_REGEX` to match any tag name.** A regex that accepts any `<...>` wrapper would strip legitimate operator text that mentions a tag, which is the failure the line-anchored close tag exists to avoid.
- **Extending the filter by adding a second literal beside the first.** That keeps the wrapper name in code and repeats gap 6's defect for the next runtime.

## Dead Ends

- Searching the runtime test trees for the literal 119 returned nothing, which settles that the recorded number refers to no assertion in the tree rather than to an assertion that moved.
- Looking for a runtime-keyed wrapper table elsewhere in the hooks tree found none: `operatorTextOf` is the only wrapper filter, so gap 6's fix introduces the registry rather than extending one.

## Edge Cases

- Ambiguous input: none. Both gaps name a concrete artifact.
- Contradictory evidence: yes, and resolved by direct comparison. The recorded limitation says the two registration tests fail on 119 and 9, while the tree asserts 124 and 10 and its inputs agree with those values. The tree wins, and the resolution is stated in findings 6 and 8 rather than smoothed over.
- Missing dependencies: the vitest suite was not executed, because this run must not run repo builds or test suites from inside a lineage. Findings 7 and 9 are marked as inference for that reason.
- Partial success: gap 8's verdict rests on computed inputs rather than an executed run, so the record says "inputs agree" and never "the test passes".

## Sources Consulted

- specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md:124-130
- specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:146
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:897-907
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:909-930
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2206-2216
- .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:135-143
- .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json
- .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:102-107
- .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:162-166
- .claude/settings.json

## Questions Answered

- Gap 6: how does the agent-report prompt filter recognize a report wrapper, and what happens when the wrapper name changes or belongs to another runtime?
- Gap 8: which registration tests carry stale counts, what are the real counts, and what makes the assertion self-maintaining?

## Questions Remaining

None of the eight recorded gaps is unanswered. What remains open is the fifth iteration's job: ranking the eight by value over risk and naming the proving test for each.

## Assessment

- New information ratio: 0.95
- Questions addressed: gap 6, gap 8
- Questions answered: gap 6, gap 8

## Reflection

- What worked and why: computing the numbers the two assertions compare against, instead of reading the limitation and accepting it, is what turned gap 8 from an open defect into a stale record. A recorded claim about a test outcome is checkable without running the test, and checking it first would have saved the two gaps before it any doubt about their own recorded state.
- What did not work and why: the first attempt to find the advisor parity test looked in the spec-kit runtime tree, where it does not live; the test belongs to the advisor skill's own runtime. The limitation named the test by behaviour rather than by path, and that cost one dead-end search.
- What I would do differently: for every remaining gap, verify the recorded claim against its artifact before designing a fix, because this iteration found two of eight claims stale and the synthesis would otherwise have carried them into the ranking.

## Recommended Next Focus

The final iteration should rank all eight by value over risk and give each one the test that would prove it. The material to rank is already on disk: gap 3 and gap 4 reuse helpers that exist, gap 7 touches nine lines in one function plus one line in a hook, gap 1 spans three files and two independent state roots, gap 2 spans one condition plus the adapters' marker writes, gap 5 is blocked on a protocol capability, and gap 6 and gap 8 are cheap but gap 8 carries no user-visible value. Gap 8's own ranking evidence is that its recorded numbers are stale, which argues for correcting the record before ranking a fix for it.
