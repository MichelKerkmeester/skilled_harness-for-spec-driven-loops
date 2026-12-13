# Iteration 3: Gap 3 (one existing folder mentioned in passing binds) and Gap 4 (menu-shaped answer to an unrelated question binds)

## Focus

Two binding-heuristic gaps that decide whether a session gets bound to a folder it never chose. Gap 3 is recorded in packet 003 as "one existing folder mentioned in passing still binds": a first prompt that quotes exactly one real packet path, such as a review report about that packet, binds the session. Gap 4 is recorded in packet 002 as "a menu-shaped answer to a non-placement spec question still binds": the question "Which spec folder should I validate?" answered with `A) specs/x` reads as a placement answer.

Read together because both are acceptance tests on text, and the previous iteration's next-focus predicted they would turn out to be one defect or two.

## Actions Taken

1. Read both recorded limitations so the symptom statements came from the packets, not the dispatch prompt. [SOURCE: specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding/implementation-summary.md:127] [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:147]
2. Read the trigger-turn self-binding branch in the classify path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2299]
3. Read `extractSpecFolderCandidate`, `folderOfSpecPath`, and `countFolderReferences` end to end.
4. Read the typed-rebind shape gate and compared it with the trigger-turn acceptance rule.
5. Read the question-intent regex, the path-label regex, and the canonical choice constants, then traced the binder's callers.

## Findings

1. **Gap 3 root cause: the trigger-turn self-binding accepts on cardinality, not on intent.** The branch binds when `candidatePath && countFolderReferences(prompt, dir) <= 1`, so a prompt naming exactly one existing folder binds whether or not the prompt is choosing it. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2299] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2300]

2. **A review report is indistinguishable from a choice at that test, because the count only counts folders that exist.** `countFolderReferences` adds one for the deduplicated quoted paths plus one per bare token that `acceptPriorAnswerBinding` resolves and that exists on disk, so a report about a live packet always yields exactly one. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1559] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1567]

3. **The intent test gap 3 needs already exists in the same file and the trigger path does not call it.** `extractTypedRebindPath` rejects a text containing a question mark, requires exactly one spec path, and then requires the leftover words to match an answer shape such as `use specs/...` or `option b specs/...`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1431] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1436] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1421] The trigger branch instead calls `extractSpecFolderCandidate`, which returns the first path-like match with no shape test at all. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1511]

4. **So gap 3's proper fix is reuse, not new logic: gate the trigger-turn candidate on the typed-rebind shape.** Passing the prompt through `extractTypedRebindPath` keeps `countFolderReferences <= 1` as the ambiguity check and adds the missing "is this a choice" check, which is what makes a review report stop binding. [INFERENCE: the two tests are complementary, one rejects ambiguity and the other rejects mention, and only the second is absent from the trigger path]

5. **Gap 4 root cause: the question-intent test is keyword presence.** `bindQuestionToolAnswer` rejects only when `!SPEC_QUESTION_TEXT_REGEX.test(questionText)`, and that regex matches any text containing `spec folder`, `packet`, `gate-3`, or `document`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:550] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:584] "Which spec folder should I validate?" therefore passes, exactly as the limitation says.

6. **The stated intent of that regex and its behaviour disagree in the file's own comment.** The comment says the regex exists "so that an answer to any other question is never read as a spec-folder choice", while the pattern matches a question that merely mentions the folder. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:548] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:549]

7. **Gap 4's second half: the answer test is shape only and never compares against the gate's own choices.** Acceptance requires `QUESTION_TOOL_PATH_LABEL_REGEX` to see an A-to-C label and one spec path, or a typed-rebind shape, but the gate ships four canonical choice strings whose label text would be a positive test. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:554] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:608] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:155] A menu that answers "Which folder should I validate?" with `A) specs/x` names the folder but quotes none of those four labels, so a label comparison would reject it where the current shape test accepts.

8. **Both gaps are one defect class, and both fixes are already present as unused helpers.** Gap 3 infers intent from path count and gap 4 infers it from keyword presence, while the file already holds the answer-shape regex (finding 3) and the canonical choice labels (finding 7). [INFERENCE: this makes gaps 3 and 4 the cheapest pair in the set to fix properly, because the proper fix reuses a tested artifact in both cases rather than introducing a heuristic]

9. **Blast radius differs sharply between the two even though the defect class matches.** Gap 3's fix touches one call site in the classify path, while gap 4's fix touches a binder that seven answer adapters import: claude, codex, devin, dsh, pi, opencode and vibe each ship a `spec-gate-answer` module that calls it. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-answer.mjs:24] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-answer.mjs:26] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/devin/spec-gate-answer.mjs:29] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs:119] A stricter label test that rejects one adapter's real menu wording would silently stop binding in that runtime, so gap 4 needs a per-runtime fixture before the test tightens.

## Ruled Out

- **Tightening the count instead of adding an intent test.** Any cardinality rule treats "the prompt mentions three folders in a review" as ambiguous, which is a different failure. The count answers "which folder", never "is this a choice".
- **Requiring an exact match against `GATE_3_QUESTION` for gap 4.** The gate's question is rendered into adapter-specific envelopes and models reword it, so an exact-text test would reject legitimate answers in every dialog runtime.
- **Fixing gap 3 by stripping report blocks from the prompt.** That is gap 6's filter, and the limitation itself says a pasted review report is prose rather than a wrapper, so a wrapper filter cannot reach it.

## Dead Ends

- Reading `folderOfSpecPath` for a report heuristic found none: it reduces a path to its packet folder by the `NNN-name` segment rule and has no notion of who wrote the surrounding text. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1538]

## Edge Cases

- Ambiguous input: none. Both gaps carry a recorded limitation that matches the dispatch statement.
- Contradictory evidence: mild, and recorded rather than resolved. Finding 6 notes that the file's own comment states an intent the regex does not deliver. This is a comment-versus-code mismatch inside one file, not two sources disagreeing about a fact, so it does not block the root cause.
- Missing dependencies: none. No probe fixture was needed for gaps 3 and 4 because both are decided by regexes readable in the tree. For finding 9, per-runtime choice-label fixtures would be needed before tightening gap 4, and no such fixture was located in this pass.
- Partial success: none.

## Sources Consulted

- specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding/implementation-summary.md:124-129
- specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:147
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:155-166
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:548-557
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:574-635
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1395-1443
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1511-1570
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2291-2320
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-answer.mjs:24
- .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-answer.mjs:26
- .skilled/skills/system-spec-kit/runtime/hooks/devin/spec-gate-answer.mjs:29
- .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs:119

## Questions Answered

- Gap 3: what makes a first prompt containing one real packet path, or a review report naming one existing packet, bind the session when it should not?
- Gap 4: what makes a menu-shaped answer to an unrelated spec question bind as a placement answer, and how should the answer be qualified?

## Questions Remaining

Two gaps are untouched: gap 6 (report wrapper filter) and gap 8 (stale registration counts).

## Assessment

- New information ratio: 0.94
- Questions addressed: gap 3, gap 4
- Questions answered: gap 3, gap 4

## Reflection

- What worked and why: searching the file for an existing intent test before proposing one turned finding 3 from "add a shape test" into "call the shape test that is already here and already tested". Reading the typed-rebind path first was what made that visible, and it is the difference between a proper fix and a parallel heuristic.
- What did not work and why: the first pass assumed gap 3 and gap 4 would share a fix, and finding 9 shows they share only a defect class. The blast radius differs by an order of magnitude, so ranking them together would have been wrong.
- What I would do differently: count the binder's call sites before reading its body for gap 4, because a seven-adapter import surface changes the fix from "tighten a regex" to "tighten a regex behind per-runtime fixtures".

## Recommended Next Focus

Gap 6 and gap 8, the two remaining gaps. Gap 6 is the agent-report prompt filter whose wrapper name is hard-coded, and the filter's regex is in this same file, so it pairs naturally with the prompt-text work of this iteration. Gap 8 is the pair of registration tests with stale counts, which needs the test files themselves rather than the gate core. If only one fits the budget, take gap 6 first because it shares a file with three of the four gaps already confirmed.
