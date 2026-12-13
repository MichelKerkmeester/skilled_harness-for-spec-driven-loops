# Deep Research Strategy - Session Tracking

## 1. OVERVIEW

### Purpose

Persistent brain for this fan-out lineage. Records what to investigate, what worked, what failed, and where to focus next. Read by the executor at every iteration. Machine-owned sections are rewritten by `reduce-state.cjs`.

### Usage

- **Init:** this file is written with Topic, Key Questions, Known Context, and Research Boundaries from config.
- **Per iteration:** the executor reads Next Focus, writes iteration evidence, and the reducer refreshes What Worked/Failed, answered questions, carried-forward questions, ruled-out directions, and Next Focus.

---

## 2. TOPIC

How to properly fix eight open spec-gate gaps, one ranked fix per gap with the root cause confirmed against the code. Shared code: `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`. Recorded state: Known Limitations in `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md` (gaps 2, 4, 5, 7, 8), `specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding` (gap 3), `specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter` (gap 6), and the decision-capture packet `018-auto-record-bound-packet` (gap 1).

For each gap the deliverable is: the confirmed root cause with `file:line`, the proper fix (not a symptom patch), its blast radius and callers, the test that would prove it, and a rank by value over risk. Research only, no implementation.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Gap 1: why does a session that moves into a linked worktree lose auto-record because the Stop hook reads the main checkout, and what fixes the state root resolution?
- [x] Gap 2: which runtimes are excluded from packet-detection auto-bind because their classify hook relays a deferral, and where is that branch decided?
- [x] Gap 3: what makes a first prompt containing one real packet path, or a review report naming one existing packet, bind the session when it should not?
- [x] Gap 4: what makes a menu-shaped answer to an unrelated spec question bind as a placement answer, and how should the answer be qualified?
- [x] Gap 5: why does a Cursor session bind only from a typed reply, and what would let a Cursor question tool answer reach the gate?
- [x] Gap 6: how does the agent-report prompt filter recognize a report wrapper, and what happens when the wrapper name changes or belongs to another runtime?
- [x] Gap 7: where do containment and binding checks assume POSIX separators, and what is the portable replacement?
- [x] Gap 8: which registration tests carry stale counts, what are the real counts, and what makes the assertion self-maintaining?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS

- Not implementing any of the eight fixes; this run produces researched fixes with evidence, not patches.
- Not re-litigating whether the gaps exist; the recorded limitations are accepted as the problem statement and are only checked against the code.
- Not changing the gate's requirement set, thresholds, or the shared validator's symlink policy beyond what a named gap requires.
- Not producing a Windows port plan beyond the containment and binding helpers gap 7 names.

---

## 5. STOP CONDITIONS

- All eight gaps carry a confirmed root cause with `file:line`, a fix with blast radius and callers, the proving test, and a value-over-risk rank.
- An iteration cap of 5 is reached first (this run sets `stopPolicy: max-iterations`), and the gaps still open are recorded honestly as unresolved.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Gap 1: why does a session that moves into a linked worktree lose auto-record because the Stop hook reads the main checkout, and what fixes the state root resolution?
- Gap 2: which runtimes are excluded from packet-detection auto-bind because their classify hook relays a deferral, and where is that branch decided?
- Gap 3: what makes a first prompt containing one real packet path, or a review report naming one existing packet, bind the session when it should not?
- Gap 4: what makes a menu-shaped answer to an unrelated spec question bind as a placement answer, and how should the answer be qualified?
- Gap 5: why does a Cursor session bind only from a typed reply, and what would let a Cursor question tool answer reach the gate?
- Gap 6: how does the agent-report prompt filter recognize a report wrapper, and what happens when the wrapper name changes or belongs to another runtime?
- Gap 7: where do containment and binding checks assume POSIX separators, and what is the portable replacement?
- Gap 8: which registration tests carry stale counts, what are the real counts, and what makes the assertion self-maintaining?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- differencing the same one-line expression across the three hooks that share it turned a vague "worktree" symptom into a precedence inversion in one step. Reading the whole auto-record chain afterwards was what exposed the second, independent `pendingRecords` mismatch, which a narrower read would have missed and would have let a partial fix look complete. (iteration 1)
- enumerating the marker writers rather than reading the detection block alone is what produced finding 3. The limitation framed the problem as a classify-hook behaviour, and following one symbol instead of one file showed a second writer reaching the same flag. (iteration 2)
- searching the file for an existing intent test before proposing one turned finding 3 from "add a shape test" into "call the shape test that is already here and already tested". Reading the typed-rebind path first was what made that visible, and it is the difference between a proper fix and a parallel heuristic. (iteration 3)
- computing the numbers the two assertions compare against, instead of reading the limitation and accepting it, is what turned gap 8 from an open defect into a stale record. A recorded claim about a test outcome is checkable without running the test, and checking it first would have saved the two gaps before it any doubt about their own recorded state. (iteration 4)
- reading the existing tests to find which entry point they use turned gap 1 from "add a test" into "the suite tests the wrong boundary". That is a cheaper lever than any code change and it would have been missed by reading only production code, which is what the four earlier iterations did. (iteration 5)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- looking for an existing shared projectDir resolver found none, so the first fifteen minutes of intent to "reuse the helper" was wasted. The codebase has no such helper to reuse, which is itself the finding. (iteration 1)
- the instinct to look for a Vibe adapter across the repo produced two 120-second timeouts and no evidence, because a recursive grep over `.skilled` is too large to finish. Bounded directory reads answered the same question honestly, as "not present in this checkout". (iteration 2)
- the first pass assumed gap 3 and gap 4 would share a fix, and finding 9 shows they share only a defect class. The blast radius differs by an order of magnitude, so ranking them together would have been wrong. (iteration 3)
- the first attempt to find the advisor parity test looked in the spec-kit runtime tree, where it does not live; the test belongs to the advisor skill's own runtime. The limitation named the test by behaviour rather than by path, and that cost one dead-end search. (iteration 4)
- the first ranking attempt put gap 7 third on a "foundations first" instinct. Counting its actual surface and its zero current-platform value moved it to sixth, and the correction is finding 4 rather than a footnote. (iteration 5)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### **Assuming Cursor's classify hook runs under the CLI.** Its own comment states Cursor does not deliver the prompt-classification event under the CLI, and the prebind hook comment repeats it, so no typed-reply binding can be attributed to that path without a probe. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: **Assuming Cursor's classify hook runs under the CLI.** Its own comment states Cursor does not deliver the prompt-classification event under the CLI, and the prebind hook comment repeats it, so no typed-reply binding can be attributed to that path without a probe.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Assuming Cursor's classify hook runs under the CLI.** Its own comment states Cursor does not deliver the prompt-classification event under the CLI, and the prebind hook comment repeats it, so no typed-reply binding can be attributed to that path without a probe.

### **Assuming the worktree binding was missing.** `writeWorktreeBindingIfLinked` and `readValidatedWorktreeBinding` already exist and already bridge worktrees, including a real-path revalidation of the stored path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1062] The binding is not the defect; the anchor the reader and writer disagree on is. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: **Assuming the worktree binding was missing.** `writeWorktreeBindingIfLinked` and `readValidatedWorktreeBinding` already exist and already bridge worktrees, including a real-path revalidation of the stored path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1062] The binding is not the defect; the anchor the reader and writer disagree on is.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Assuming the worktree binding was missing.** `writeWorktreeBindingIfLinked` and `readValidatedWorktreeBinding` already exist and already bridge worktrees, including a real-path revalidation of the stored path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1062] The binding is not the defect; the anchor the reader and writer disagree on is.

### **Extending the filter by adding a second literal beside the first.** That keeps the wrapper name in code and repeats gap 6's defect for the next runtime. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: **Extending the filter by adding a second literal beside the first.** That keeps the wrapper name in code and repeats gap 6's defect for the next runtime.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Extending the filter by adding a second literal beside the first.** That keeps the wrapper name in code and repeats gap 6's defect for the next runtime.

### **Fixing gap 3 by stripping report blocks from the prompt.** That is gap 6's filter, and the limitation itself says a pasted review report is prose rather than a wrapper, so a wrapper filter cannot reach it. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: **Fixing gap 3 by stripping report blocks from the prompt.** That is gap 6's filter, and the limitation itself says a pasted review report is prose rather than a wrapper, so a wrapper filter cannot reach it.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Fixing gap 3 by stripping report blocks from the prompt.** That is gap 6's filter, and the limitation itself says a pasted review report is prose rather than a wrapper, so a wrapper filter cannot reach it.

### **Ranking gap 4 with gap 3 because they share a defect class.** Finding 9 of iteration 3 measured the blast radius difference, and finding 5 here confirms the adapter fixtures do not exist yet. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: **Ranking gap 4 with gap 3 because they share a defect class.** Finding 9 of iteration 3 measured the blast radius difference, and finding 5 here confirms the adapter fixtures do not exist yet.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Ranking gap 4 with gap 3 because they share a defect class.** Finding 9 of iteration 3 measured the blast radius difference, and finding 5 here confirms the adapter fixtures do not exist yet.

### **Ranking gap 7 above the binding gaps because "paths are foundational".** Its value on the platforms this repo runs on is zero, and its surface grew in finding 4, so the ordering would trade a live binding hazard for a latent one. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: **Ranking gap 7 above the binding gaps because "paths are foundational".** Its value on the platforms this repo runs on is zero, and its surface grew in finding 4, so the ordering would trade a live binding hazard for a latent one.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Ranking gap 7 above the binding gaps because "paths are foundational".** Its value on the platforms this repo runs on is zero, and its surface grew in finding 4, so the ordering would trade a live binding hazard for a latent one.

### **Requiring an exact match against `GATE_3_QUESTION` for gap 4.** The gate's question is rendered into adapter-specific envelopes and models reword it, so an exact-text test would reject legitimate answers in every dialog runtime. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: **Requiring an exact match against `GATE_3_QUESTION` for gap 4.** The gate's question is rendered into adapter-specific envelopes and models reword it, so an exact-text test would reject legitimate answers in every dialog runtime.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Requiring an exact match against `GATE_3_QUESTION` for gap 4.** The gate's question is rendered into adapter-specific envelopes and models reword it, so an exact-text test would reject legitimate answers in every dialog runtime.

### **Rewriting `AGENT_REPORT_BLOCK_REGEX` to match any tag name.** A regex that accepts any `<...>` wrapper would strip legitimate operator text that mentions a tag, which is the failure the line-anchored close tag exists to avoid. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: **Rewriting `AGENT_REPORT_BLOCK_REGEX` to match any tag name.** A regex that accepts any `<...>` wrapper would strip legitimate operator text that mentions a tag, which is the failure the line-anchored close tag exists to avoid.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Rewriting `AGENT_REPORT_BLOCK_REGEX` to match any tag name.** A regex that accepts any `<...>` wrapper would strip legitimate operator text that mentions a tag, which is the failure the line-anchored close tag exists to avoid.

### **Setting `undelivered` to always true to restore detection.** That would re-emit the deferral text on every turn, which is the repeat the marker exists to prevent. The two concerns have to be separated, not the flag forced. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: **Setting `undelivered` to always true to restore detection.** That would re-emit the deferral text on every turn, which is the repeat the marker exists to prevent. The two concerns have to be separated, not the flag forced.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Setting `undelivered` to always true to restore detection.** That would re-emit the deferral text on every turn, which is the repeat the marker exists to prevent. The two concerns have to be separated, not the flag forced.

### **Tightening the count instead of adding an intent test.** Any cardinality rule treats "the prompt mentions three folders in a review" as ambiguous, which is a different failure. The count answers "which folder", never "is this a choice". -- BLOCKED (iteration 3, 1 attempts)
- What was tried: **Tightening the count instead of adding an intent test.** Any cardinality rule treats "the prompt mentions three folders in a review" as ambiguous, which is a different failure. The count answers "which folder", never "is this a choice".
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Tightening the count instead of adding an intent test.** Any cardinality rule treats "the prompt mentions three folders in a review" as ambiguous, which is a different failure. The count answers "which folder", never "is this a choice".

### **Treating gap 1 as a `session-stop.ts` bug alone.** The precedence line is where the symptom becomes visible, but the write path and the Stop hook both call one helper, so the divergence is a contract defect across three files rather than a single-line typo. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: **Treating gap 1 as a `session-stop.ts` bug alone.** The precedence line is where the symptom becomes visible, but the write path and the Stop hook both call one helper, so the divergence is a contract defect across three files rather than a single-line typo.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Treating gap 1 as a `session-stop.ts` bug alone.** The precedence line is where the symptom becomes visible, but the write path and the Stop hook both call one helper, so the divergence is a contract defect across three files rather than a single-line typo.

### **Treating gap 5 as a bug in `bindQuestionToolAnswer`.** The binder is generic over a question/answer pair and has no runtime knowledge, so the defect is upstream in the missing reader. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: **Treating gap 5 as a bug in `bindQuestionToolAnswer`.** The binder is generic over a question/answer pair and has no runtime knowledge, so the defect is upstream in the missing reader.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Treating gap 5 as a bug in `bindQuestionToolAnswer`.** The binder is generic over a question/answer pair and has no runtime knowledge, so the defect is upstream in the missing reader.

### **Treating gap 8 as a failing test to repair.** Both assertions compare against values their inputs currently satisfy, so an edit would be churn on a green assertion. Whatever is red in the full runtime suite, it is not these two numbers at this revision. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: **Treating gap 8 as a failing test to repair.** Both assertions compare against values their inputs currently satisfy, so an edit would be churn on a green assertion. Whatever is red in the full runtime suite, it is not these two numbers at this revision.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Treating gap 8 as a failing test to repair.** Both assertions compare against values their inputs currently satisfy, so an edit would be churn on a green assertion. Whatever is red in the full runtime suite, it is not these two numbers at this revision.

### **Treating gap 8 as a fix to schedule at all.** Findings 6 and 8 of iteration 4 show both numbers are current, so the remaining work is a document correction. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: **Treating gap 8 as a fix to schedule at all.** Findings 6 and 8 of iteration 4 show both numbers are current, so the remaining work is a document correction.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Treating gap 8 as a fix to schedule at all.** Findings 6 and 8 of iteration 4 show both numbers are current, so the remaining work is a document correction.

### Looking for a per-runtime menu fixture for gap 4 found a menu parity test that is 55 lines long, which is too thin to serve as the fixture set the stricter label test needs. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1] -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Looking for a per-runtime menu fixture for gap 4 found a menu parity test that is 55 lines long, which is too thin to serve as the fixture set the stricter label test needs. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for a per-runtime menu fixture for gap 4 found a menu parity test that is 55 lines long, which is too thin to serve as the fixture set the stricter label test needs. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1]

### Looking for a runtime-keyed wrapper table elsewhere in the hooks tree found none: `operatorTextOf` is the only wrapper filter, so gap 6's fix introduces the registry rather than extending one. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Looking for a runtime-keyed wrapper table elsewhere in the hooks tree found none: `operatorTextOf` is the only wrapper filter, so gap 6's fix introduces the registry rather than extending one.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for a runtime-keyed wrapper table elsewhere in the hooks tree found none: `operatorTextOf` is the only wrapper filter, so gap 6's fix introduces the registry rather than extending one.

### Reading `bindQuestionToolAnswer` in full for a Cursor branch was wasted: the function is runtime-agnostic, so a missing reader cannot be compensated there. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading `bindQuestionToolAnswer` in full for a Cursor branch was wasted: the function is runtime-agnostic, so a missing reader cannot be compensated there.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading `bindQuestionToolAnswer` in full for a Cursor branch was wasted: the function is runtime-agnostic, so a missing reader cannot be compensated there.

### Reading `folderOfSpecPath` for a report heuristic found none: it reduces a path to its packet folder by the `NNN-name` segment rule and has no notion of who wrote the surrounding text. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1538] -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Reading `folderOfSpecPath` for a report heuristic found none: it reduces a path to its packet folder by the `NNN-name` segment rule and has no notion of who wrote the surrounding text. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1538]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading `folderOfSpecPath` for a report heuristic found none: it reduces a path to its packet folder by the `NNN-name` segment rule and has no notion of who wrote the surrounding text. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1538]

### Searching for a `worktree` module the Stop hook could import to reconcile roots produced nothing: the only worktree knowledge in the core is the binding file helpers, so any fix must create the shared resolver rather than reuse one. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Searching for a `worktree` module the Stop hook could import to reconcile roots produced nothing: the only worktree knowledge in the core is the binding file helpers, so any fix must create the shared resolver rather than reuse one.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for a `worktree` module the Stop hook could import to reconcile roots produced nothing: the only worktree knowledge in the core is the binding file helpers, so any fix must create the shared resolver rather than reuse one.

### Searching for a Vibe spec-gate adapter under `runtime/hooks/vibe/` and for a plugin tree under `.skilled/plugins` found neither. A repo-wide recursive grep for the deferral symbol that would have covered other locations hit the 120-second command ceiling twice and was abandoned in favour of the bounded directory checks. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Searching for a Vibe spec-gate adapter under `runtime/hooks/vibe/` and for a plugin tree under `.skilled/plugins` found neither. A repo-wide recursive grep for the deferral symbol that would have covered other locations hit the 120-second command ceiling twice and was abandoned in favour of the bounded directory checks.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for a Vibe spec-gate adapter under `runtime/hooks/vibe/` and for a plugin tree under `.skilled/plugins` found neither. A repo-wide recursive grep for the deferral symbol that would have covered other locations hit the 120-second command ceiling twice and was abandoned in favour of the bounded directory checks.

### Searching the gate suite for a Windows or `path.win32` case returned nothing, so gap 7 has no existing harness to extend and a normalization test would be new coverage rather than a variant. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932] -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Searching the gate suite for a Windows or `path.win32` case returned nothing, so gap 7 has no existing harness to extend and a normalization test would be new coverage rather than a variant. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching the gate suite for a Windows or `path.win32` case returned nothing, so gap 7 has no existing harness to extend and a normalization test would be new coverage rather than a variant. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932]

### Searching the runtime test trees for the literal 119 returned nothing, which settles that the recorded number refers to no assertion in the tree rather than to an assertion that moved. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Searching the runtime test trees for the literal 119 returned nothing, which settles that the recorded number refers to no assertion in the tree rather than to an assertion that moved.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching the runtime test trees for the literal 119 returned nothing, which settles that the recorded number refers to no assertion in the tree rather than to an assertion that moved.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- **Assuming the worktree binding was missing.** `writeWorktreeBindingIfLinked` and `readValidatedWorktreeBinding` already exist and already bridge worktrees, including a real-path revalidation of the stored path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1062] The binding is not the defect; the anchor the reader and writer disagree on is. (iteration 1)
- **Treating gap 1 as a `session-stop.ts` bug alone.** The precedence line is where the symptom becomes visible, but the write path and the Stop hook both call one helper, so the divergence is a contract defect across three files rather than a single-line typo. (iteration 1)
- Searching for a `worktree` module the Stop hook could import to reconcile roots produced nothing: the only worktree knowledge in the core is the binding file helpers, so any fix must create the shared resolver rather than reuse one. (iteration 1)
- **Assuming Cursor's classify hook runs under the CLI.** Its own comment states Cursor does not deliver the prompt-classification event under the CLI, and the prebind hook comment repeats it, so no typed-reply binding can be attributed to that path without a probe. (iteration 2)
- **Setting `undelivered` to always true to restore detection.** That would re-emit the deferral text on every turn, which is the repeat the marker exists to prevent. The two concerns have to be separated, not the flag forced. (iteration 2)
- **Treating gap 5 as a bug in `bindQuestionToolAnswer`.** The binder is generic over a question/answer pair and has no runtime knowledge, so the defect is upstream in the missing reader. (iteration 2)
- Reading `bindQuestionToolAnswer` in full for a Cursor branch was wasted: the function is runtime-agnostic, so a missing reader cannot be compensated there. (iteration 2)
- Searching for a Vibe spec-gate adapter under `runtime/hooks/vibe/` and for a plugin tree under `.skilled/plugins` found neither. A repo-wide recursive grep for the deferral symbol that would have covered other locations hit the 120-second command ceiling twice and was abandoned in favour of the bounded directory checks. (iteration 2)
- **Fixing gap 3 by stripping report blocks from the prompt.** That is gap 6's filter, and the limitation itself says a pasted review report is prose rather than a wrapper, so a wrapper filter cannot reach it. (iteration 3)
- **Requiring an exact match against `GATE_3_QUESTION` for gap 4.** The gate's question is rendered into adapter-specific envelopes and models reword it, so an exact-text test would reject legitimate answers in every dialog runtime. (iteration 3)
- **Tightening the count instead of adding an intent test.** Any cardinality rule treats "the prompt mentions three folders in a review" as ambiguous, which is a different failure. The count answers "which folder", never "is this a choice". (iteration 3)
- Reading `folderOfSpecPath` for a report heuristic found none: it reduces a path to its packet folder by the `NNN-name` segment rule and has no notion of who wrote the surrounding text. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1538] (iteration 3)
- **Extending the filter by adding a second literal beside the first.** That keeps the wrapper name in code and repeats gap 6's defect for the next runtime. (iteration 4)
- **Rewriting `AGENT_REPORT_BLOCK_REGEX` to match any tag name.** A regex that accepts any `<...>` wrapper would strip legitimate operator text that mentions a tag, which is the failure the line-anchored close tag exists to avoid. (iteration 4)
- **Treating gap 8 as a failing test to repair.** Both assertions compare against values their inputs currently satisfy, so an edit would be churn on a green assertion. Whatever is red in the full runtime suite, it is not these two numbers at this revision. (iteration 4)
- Looking for a runtime-keyed wrapper table elsewhere in the hooks tree found none: `operatorTextOf` is the only wrapper filter, so gap 6's fix introduces the registry rather than extending one. (iteration 4)
- Searching the runtime test trees for the literal 119 returned nothing, which settles that the recorded number refers to no assertion in the tree rather than to an assertion that moved. (iteration 4)
- **Ranking gap 4 with gap 3 because they share a defect class.** Finding 9 of iteration 3 measured the blast radius difference, and finding 5 here confirms the adapter fixtures do not exist yet. (iteration 5)
- **Ranking gap 7 above the binding gaps because "paths are foundational".** Its value on the platforms this repo runs on is zero, and its surface grew in finding 4, so the ordering would trade a live binding hazard for a latent one. (iteration 5)
- **Treating gap 8 as a fix to schedule at all.** Findings 6 and 8 of iteration 4 show both numbers are current, so the remaining work is a document correction. (iteration 5)
- Looking for a per-runtime menu fixture for gap 4 found a menu parity test that is 55 lines long, which is too thin to serve as the fixture set the stricter label test needs. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1] (iteration 5)
- Searching the gate suite for a Windows or `path.win32` case returned nothing, so gap 7 has no existing harness to extend and a normalization test would be new coverage rather than a variant. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932] (iteration 5)

<!-- /ANCHOR:ruled-out-directions -->

---

<!-- ANCHOR:divergence-frontier -->
## 10A. SATURATED DIRECTIONS AND DIVERGENCE FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergence-frontier -->

---

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT

Prior packet evidence exists and is the authoritative problem statement for this run.

### Bounded Context Snapshot

- Source pointers: `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` (2665 lines, the shared gate core); `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs`; `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md`.
- Recorded limitations: `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md` lines 133-148 (limitations 2, 4, 5, 7, 8, 10, 12, 13 map onto the gaps).
- Gap-specific packets: `specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding`, `specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter`, and the decision-capture packet `018-auto-record-bound-packet`.
- Reuse candidates: the existing helpers `isPathWithin`, the worktree-binding resolver, the report-wrapper filter, and the `question-tool-answers` normalizer are the fix surfaces rather than new modules.
- Constraints and risks: five iterations for eight gaps, so two gaps per iteration with the fifth reserved for cross-gap ranking. The gate code is read-only for this run.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 5
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 10 minutes
- Progressive synthesis: true
- research/research.md ownership: workflow-owned canonical synthesis output
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` through `--extend=N` and `--extend-minutes=M` (live)
- Deferred lifecycle branch: `fork` (not runtime-wired)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: packet `inbox.jsonl`
- Question conflict owner: reducer registry; `question_conflict` events surface inbox/registry disagreements for operator decision
- Canonical pause sentinel: `research/.deep-research-pause`
- Capability matrix: `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json`
- Capability matrix doc: `.skilled/skills/system-deep-loop/deep-research/references/guides/capability-matrix.md`
- Capability resolver: `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs`
- Current generation: 1
- Started: 2026-12-13T12:38:19.000Z
