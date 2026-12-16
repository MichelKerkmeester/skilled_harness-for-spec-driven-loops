# Iteration 5: Test surfaces, cross-gap sequencing, and the ranked fix plan

## Focus

All eight gaps carry a confirmed root cause after four iterations, so this last pass takes the risk side rather than a ninth root cause. Three questions: which existing test could prove each fix, which fixes change each other's behaviour, and what order by value over risk the evidence supports.

The dispatch bound this run to `max-iterations` with a cap of five, and the convergence signal has been above the threshold on every iteration, so this pass is a real widening rather than an early synthesis: it reads test files and cross-gap interactions that no earlier iteration touched.

## Actions Taken

1. Enumerated the gate test surfaces and found the single core suite, plus the Stop-hook suite.
2. Read the existing detection tests to see what shape they assume about the worktree.
3. Read the existing linked-root auto-record test and checked which entry point it uses.
4. Searched the gate suite for any Windows or `path.win32` case.
5. Read the prompt path-matching regexes, which iteration 1 did not cover, to bound gap 7's real surface.

## Findings

1. **Gap 1's proving test cannot enter through `autoRecordDecisions`, because the existing linked-root test already does and that is why the defect is invisible.** The suite's "symlinked project root" case calls `autoRecordDecisions(linkedRoot, 'linked', transcriptPath, { env: {} })`, passing one root to the capture-queue read and the gate-state read at once. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts:1086] The Stop hook's real boundary is that those two roots differ, so the proving test must enter at the Stop entry point with `CLAUDE_PROJECT_DIR` at the main checkout and `input.cwd` at the worktree.

2. **Gap 1's test is also the only way to prove the capture-queue half of the defect.** Because finding 4 of iteration 1 showed the queue read fails first with `nothing_pending`, a test that asserts on the gate-state message alone would pass under a partial fix. The proving test must assert the recorded row lands, not the reason string. [INFERENCE: asserting the reason would accept a fix that only moves the state anchor and leaves the queue split]

3. **Gap 2's tests already encode the worktree-only constraint, so the suite will not notice the fix unless the constraint is exercised directly.** The detection tests build a worktree root and a candidate packet and assert an `auto-bound` warning-log line. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3514] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3588] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3626] The proving test is the same scenario run twice, once with a delivered marker already on the state and once from a non-worktree root, since those are the two conjuncts the fix removes.

4. **Gap 7's surface is larger than iteration 1 recorded: the prompt parsers are POSIX-only too.** `SPEC_PATH_REGEX` matches `specs` with a literal forward slash and a class that excludes a backslash, and `folderOfSpecPath` splits on `/`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1375] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1540] So on Windows a prompt naming a packet is not recognized as naming one, which breaks trigger-turn binding and the count rule before any containment check runs. Gap 7 therefore spans four functions, one regex and one hook line, not the nine lines iteration 1 scoped.

5. **Gap 7's proving test is platform-bound, which constrains the fix shape rather than the test.** A `path.relative`-based rewrite is correct on the platform it runs on but cannot be exercised by this repo's suite on a POSIX runner, and the suite contains no `path.win32` case at all. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932] The shape that is provable here is explicit separator normalization before comparison, which a POSIX test can assert with Windows-shaped input; the trade-off is that a POSIX path whose filename contains a backslash would then compare as if it were a separator. [INFERENCE: no such filename exists in the tree, but the gate would misread one]

6. **Gap 6 has a design fork the evidence cannot settle, and the fork should be stated rather than hidden.** A runtime-keyed wrapper registry is provable and cheap, because `operatorTextOf` has one caller and no runtime argument today. A structural detector for an unknown wrapper is not provable, because no sample of a renamed wrapper exists anywhere in the tree and the recorded limitation itself notes that recent transcripts contain none. [SOURCE: specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md:127] [INFERENCE: the registry removes the code change per runtime but does not close the rename case, so gap 6's fix should ship as the registry plus a documented residual]

7. **Gap 1 and gap 2 must be sequenced, not fixed together, because gap 1's fix moves the ground gap 2 stands on.** Detection is gated on `isLinkedWorktree(dir)` in addition to the delivery marker, so if gap 1's fix anchors gate state at the shared common directory, the worktree predicate stops distinguishing one state root from another and the detection condition has to be re-derived. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2526] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:943] Fixing gap 2 first, as a one-line removal, keeps the two changes independently provable.

8. **Gap 6 and gap 3 both filter prompt text, and neither fix covers the other's input.** Gap 6 removes a wrapper the regex knows; gap 3 rejects a prompt that mentions one folder without choosing it. A pasted review report is prose rather than a wrapper, so gap 6 cannot reach it, and a report that survives gap 6 still reaches gap 3's count. [SOURCE: specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md:128] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2300] Both fixes are needed and each is provable on its own, so the interaction is a sequencing note rather than a dependency.

9. **The value-over-risk order is gap 2, gap 1, gap 3, gap 6, gap 4, gap 7, gap 5, gap 8, using value as operator pain removed and risk as files touched times adapter surface times test-harness availability.** Gap 2 wins on the smallest diff with the largest live benefit, gap 1 is second on high pain but three files and a state-root decision, and gap 8 loses because its recorded numbers are stale and it protects no operator. [INFERENCE: the ordering weighs a working fix today over a latent platform fix, which is why gap 7 sits below four gaps with no Windows impact claimed]

## Ranked Fix Plan

1. **Gap 2, rank 1.** Root cause: the `undelivered` conjunct at `spec-gate-core.mjs:2524`. Fix: drop it so detection reads only its own freshness guard, and keep the marker for notice delivery. Blast radius: one condition in one function, but every runtime. Proving test: the existing detection scenario run twice, once with a delivered marker and once from a non-worktree root. Value: auto-bind returns to four runtimes. Risk: low, because the mtime guard and both containment checks remain.
2. **Gap 1, rank 2.** Root cause: the projectDir precedence inversion across `spec-gate-enforce.mjs:30`, `spec-gate-classify.mjs:19` and `session-stop.ts:878`. Fix: one shared resolver used by all three, plus a decision on whether gate state anchors at the worktree or the shared common directory. Blast radius: three hook files and two independent state roots. Proving test: a Stop-entry test with env at the main checkout and cwd at a linked worktree, asserting the row is recorded. Value: answers stop waiting for a manual save. Risk: medium, because the anchor decision changes where existing state lives and must keep failing open.
3. **Gap 3, rank 3.** Root cause: the count-only acceptance at `spec-gate-core.mjs:2300`. Fix: pass the trigger-turn prompt through `extractTypedRebindPath` and keep the count as the ambiguity check. Blast radius: one call site. Proving test: a core test whose prompt is a report quoting one existing packet, expecting the gate to stay open. Value: high, because a silent wrong binding is the worst failure the gate can produce. Risk: low, because the shape gate is already tested on the typed-rebind path.
4. **Gap 6, rank 4.** Root cause: the single literal wrapper at `spec-gate-core.mjs:917` behind the early return at `928`. Fix: a runtime-keyed wrapper registry with `operatorTextOf(text, runtimeKey)`, and a documented residual for an unknown wrapper name. Blast radius: one caller at `2207`. Proving test: a prompt wrapped in a second known tag, and a prompt naming the first tag in prose, both classified correctly. Value: protects all four prompt decisions. Risk: low for the registry, unquantified for the rename case.
5. **Gap 4, rank 5.** Root cause: the keyword intent test at `spec-gate-core.mjs:550` plus the shape-only answer test at `554`. Fix: require a placement question and compare the answer against the four canonical choice labels at `155`. Blast radius: seven adapter answer modules. Proving test: per-runtime fixtures for the real menu wording, then the validate-style question answered `A) specs/x`, expecting rejection. Value: medium. Risk: highest of the cheap fixes, because a stricter label test can stop legitimate bindings in a runtime whose menu wording differs.
6. **Gap 7, rank 6.** Root cause: the literal separator in `isPathWithin:1891` plus the eight assumptions in `isExemptTargetPath:1960-1992` plus `SPEC_PATH_REGEX:1375` and the `boundPath.includes('/')` guard at `session-stop.ts:193`. Fix: normalize separators before every comparison and use `isAbsolute` instead of a leading-slash test. Blast radius: four functions, one regex, one hook line. Proving test: the exempt-path and containment cases fed Windows-shaped input on a POSIX runner. Value: zero on the platforms this repo runs on today. Risk: medium and easy to underestimate, because the fix reinterprets every containment decision at once.
7. **Gap 5, rank 7.** Root cause: no Cursor reader in `question-tool-answers.mjs` and no answer channel in Cursor's two adapters. Fix: none can be called proper until a Cursor event carrying a question result is observed, so the honest action is to document typed-reply binding as the supported Cursor path and stop implying parity. Blast radius: one reader plus one adapter event. Value: Cursor parity. Risk: blocked, which is why it ranks below a Windows-only fix.
8. **Gap 8, rank 8.** Root cause: a stale record, not a defect, since the two assertions pin 124 and 10 and their inputs agree. Fix: correct the recorded limitation and, optionally, derive the counts instead of pinning literals. Blast radius: two test files and one document. Proving test: none needed; the assertions are self-checking. Value: none for an operator. Risk: none, which is exactly why it should not consume a fix slot.

## Ruled Out

- **Ranking gap 7 above the binding gaps because "paths are foundational".** Its value on the platforms this repo runs on is zero, and its surface grew in finding 4, so the ordering would trade a live binding hazard for a latent one.
- **Ranking gap 4 with gap 3 because they share a defect class.** Finding 9 of iteration 3 measured the blast radius difference, and finding 5 here confirms the adapter fixtures do not exist yet.
- **Treating gap 8 as a fix to schedule at all.** Findings 6 and 8 of iteration 4 show both numbers are current, so the remaining work is a document correction.

## Dead Ends

- Searching the gate suite for a Windows or `path.win32` case returned nothing, so gap 7 has no existing harness to extend and a normalization test would be new coverage rather than a variant. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932]
- Looking for a per-runtime menu fixture for gap 4 found a menu parity test that is 55 lines long, which is too thin to serve as the fixture set the stricter label test needs. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1]

## Edge Cases

- Ambiguous input: none. The ranking criterion is stated explicitly so a reader can re-rank with a different weighting rather than guess at the one used.
- Contradictory evidence: none new in this iteration. The two contradictions recorded earlier (the Vibe clause in iteration 2, the stale counts in iteration 4) are carried forward unresolved and resolved respectively, and neither changes the order.
- Missing dependencies: no Windows runner and no Cursor probe exist in this checkout, so gaps 7 and 5 are ranked on their absence rather than on measured behaviour.
- Partial success: the ranked plan is complete for all eight gaps, but four of the eight proving tests require fixtures that do not exist yet, which is stated per item rather than assumed.

## Sources Consulted

- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3514-3626
- .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1
- .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts:1058-1100
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1375-1377
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1540
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1960-1992
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524-2526
- specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md:127-128

## Questions Answered

None open. The eight recorded gaps were answered in iterations 1 to 4, and this iteration answers the ranking question the topic also asks.

## Questions Remaining

The four proving tests that need fixtures: a Windows-shaped input case for gap 7, per-runtime menu fixtures for gap 4, a second-wrapper sample for gap 6, and a Cursor question-result sample for gap 5. None exists in this checkout, and each is named in the ranked plan as the prerequisite for its proof.

## Assessment

- New information ratio: 0.94
- Questions addressed: cross-gap ranking, test surfaces, sequencing
- Questions answered: the rank by value over risk, and the proving test for each gap

## Reflection

- What worked and why: reading the existing tests to find which entry point they use turned gap 1 from "add a test" into "the suite tests the wrong boundary". That is a cheaper lever than any code change and it would have been missed by reading only production code, which is what the four earlier iterations did.
- What did not work and why: the first ranking attempt put gap 7 third on a "foundations first" instinct. Counting its actual surface and its zero current-platform value moved it to sixth, and the correction is finding 4 rather than a footnote.
- What I would do differently: read the test surface in iteration 1, not iteration 5. Half of what made the four root-cause iterations confident was knowing no test existed to contradict them, and that fact was discovered last.

## Recommended Next Focus

Nothing further inside this lineage: all eight gaps carry a root cause, a fix with blast radius, a proving test, and a rank. The next action belongs outside research. Fix gap 2 first because it is a one-condition removal with an existing test file to extend, then gap 1 with the anchor decision settled before either hook is edited.
