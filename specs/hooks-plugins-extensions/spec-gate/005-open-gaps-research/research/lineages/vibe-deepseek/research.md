# Fixing the Eight Open Spec-Gate Gaps: Confirmed Root Causes, Proper Fixes, and a Ranked Order

Fan-out lineage `vibe-deepseek` of packet `005-open-gaps-research`. Research only: nothing in this document was implemented, and no file outside this lineage directory was modified.

## 1. Executive Summary

Eight limitations were recorded across four packets and presented as follow-up work. Reading the code against each one produced three outcomes rather than eight equal defects.

- **Six are confirmed code defects** with a specific root cause at a specific line: gaps 1, 2, 3, 4, 6 and 7.
- **One is blocked on a capability no probe has observed** rather than on fixable code: gap 5, where Cursor exposes no answer channel and this checkout has no Cursor reader to add one to.
- **One is not a defect at all**: gap 8's two registration counts are stale in the recorded limitation, while both assertions and their inputs agree at this revision.

Two of the recorded limitations are also incomplete rather than merely imprecise. Gap 2 is wider than recorded, because the mutation-time advisory sets the same delivery marker the deferral path sets, so detection is lost in every runtime after the first advisory, not only in deferral runtimes. Gap 7 is wider than recorded, because the prompt path-matching regexes are POSIX-only too, so on Windows a prompt naming a packet is never recognized as naming one.

The recommended order is gap 2, gap 1, gap 3, gap 6, gap 4, gap 7, gap 5, gap 8, ranked by operator pain removed against files and adapter surface touched and proving-test availability.

## 2. Research Scope and Method

Five iterations, one focus each, all evidence read from this checkout:

1. Gaps 1 and 7, the state-root and path-resolution pair.
2. Gaps 2 and 5, the runtime answer-channel pair.
3. Gaps 3 and 4, the binding-heuristic pair.
4. Gaps 6 and 8, the prompt-provenance and test-drift pair.
5. Ranking, test surfaces, and cross-gap sequencing.

Every finding is cited to a repository path and line. Where a conclusion is derived rather than read, it is marked as an inference. Where the recorded limitation and the code disagree, both sides are stated and the code is given as the evidence, not the record.

## 3. Findings by Gap

### 3.1 Gap 1: linked worktrees skip auto-record

**Root cause.** A project-directory precedence inversion between the hooks that write gate state and the hook that reads it. The write-path hooks resolve the directory as `payload?.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd()`, while the Stop hook resolves it as `process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs:30] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:19] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:878] When a session moves into a linked worktree, `payload.cwd` is the worktree and `CLAUDE_PROJECT_DIR` still names the main checkout, so the two families anchor on different roots. `resolveGuardPaths` anchors the state dir at `findRepoRoot(projectDir)`, which returns the worktree for the write path and the main checkout for the Stop hook, and `readGateState` fails open to an empty object on the missing file. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:943] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1001] The guard then rejects with `not_bound_packet`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:184] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:259]

A second mismatch hides behind the first: `autoRecordDecisions` also loads `capture-core.mjs` and calls `pendingRecords(projectDir, sessionId)` with the same stale root, so a worktree session returns `nothing_pending` before the bound-packet guard is reached. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:228] A fix that only moves the state anchor leaves the answers queued silently.

**Proper fix.** One shared project-directory resolver used by all three hooks, plus an explicit decision on the state anchor: the worktree root (today's behaviour) or the repository's shared common directory. The shared directory is the coherent choice, because it makes the session's gate state survive a move between worktrees, and the existing `worktree-binding.json` already records which worktree a session bound from. The capture-queue read must move with it.

**Blast radius and callers.** Three hook files, two independent state roots, and every later reader of gate state. Moving the anchor relocates existing per-session state, and the read path must keep failing open for a session whose state stays behind.

**Proving test.** Enter at the Stop entry point with `CLAUDE_PROJECT_DIR` at the main checkout and `input.cwd` at a linked worktree, and assert the decision row is recorded. The suite cannot prove it today: its linked-root case calls `autoRecordDecisions(linkedRoot, ...)` with one root for both reads, which is exactly the boundary the defect crosses. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts:1086]

**Rank.** 2.

### 3.2 Gap 2: detection skips deferral runtimes

**Root cause.** One boolean does two jobs. Detection runs only inside `if (tool !== 'bash' && undelivered)`, where `undelivered` is the inverse of the once-per-session notice-delivery marker. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524] The marker exists so a text notice does not repeat, so any runtime forced to relay text must set it and thereby loses detection. Three adapters relay a deferral and set it: DSH with channel `classify-deferral`, OpenCode with `system-deferral`, and Pi with `classify-deferral` only when the runtime reports no UI. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:96] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js:253] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:49]

Two facts make the exclusion wider than recorded. The core's own mutation-time advisory sets the same marker through the `observe()` it returns, and every adapter calls it, so detection is also lost in Claude, Codex, Cursor, Devin and dialog-Pi after the first advisory. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2648] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs:45] And detection is worktree-only, because the candidate is computed as `isLinkedWorktree(dir) ? detectCandidatePacket(dir) : null`, so a session in the primary working tree has no detection path in any runtime. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2526]

**Proper fix.** Remove the `undelivered` conjunct from the detection condition and leave the marker doing its own job. The freshness guard detection needs is already there and independent: the candidate spec's mtime must predate `state.askedAtMs`, and both containment checks must pass. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2537] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2544] The worktree-only predicate is a separate decision and should be settled with gap 1, not inside this change.

**Blast radius and callers.** One condition in one function, reaching every runtime. The failure mode of over-reach is an auto-bind the operator did not choose, which the mtime guard and the two containment checks bound.

**Proving test.** The existing detection scenario run twice: once with a delivered marker already on the state, and once from a non-worktree root. The current tests build a worktree root and assert an `auto-bound` warning line, so both conjuncts are already exercised in the accepting direction. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3514] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3588]

**Rank.** 1.

### 3.3 Gap 3: one existing folder mentioned in passing binds

**Root cause.** The trigger-turn self-binding accepts on cardinality rather than intent. It binds when a candidate path exists and `countFolderReferences(prompt, dir) <= 1`, and the count includes every bare token that resolves to an existing folder, so a review report about a live packet always yields exactly one. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2300] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1567]

The intent test already exists in the same file and the trigger path does not call it: `extractTypedRebindPath` rejects a question mark, requires exactly one path, and then requires an answer shape. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1431] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1436]

**Proper fix.** Pass the trigger-turn prompt through the typed-rebind shape gate and keep the count as the ambiguity check. The two tests answer different questions, one rejects ambiguity and the other rejects mention, and only the second is missing.

**Blast radius and callers.** One call site in the classify path.

**Proving test.** A core test whose prompt is a report quoting one existing packet, expecting the gate to stay open. The shape gate is already tested on the typed-rebind path, so the new case is a variant rather than new machinery.

**Rank.** 3.

### 3.4 Gap 4: a menu-shaped answer to an unrelated question binds

**Root cause.** The question-intent test is keyword presence. The binder rejects only when `SPEC_QUESTION_TEXT_REGEX` finds no `spec folder`, `packet`, `gate-3` or `document` word, so "Which spec folder should I validate?" passes. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:550] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:584] The file's own comment states the intent the pattern does not deliver: that an answer to any other question is never read as a spec-folder choice. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:548]

The answer test is shape only: an A-to-C label plus any spec path passes, and the gate's four canonical choice labels are never compared. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:554] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:608] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:155]

**Proper fix.** Two positive tests where there are two negative ones: the question must be a placement question, and the answer must select one of the four canonical choice labels or name a path with an answer shape. Both artifacts already exist in the file.

**Blast radius and callers.** The biggest of the cheap fixes: seven adapter answer modules import the binder, so a stricter label test can stop a legitimate binding in a runtime whose menu wording differs. Per-runtime fixtures are a prerequisite.

**Proving test.** Fixtures for each runtime's real menu wording, then the validate-style question answered `A) specs/x`, expecting rejection. The existing menu parity test is 55 lines and is not a fixture set. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1]

**Rank.** 5.

### 3.5 Gap 5: Cursor binds only from a typed reply

**Root cause.** A missing adapter, not a failing one. `question-tool-answers.mjs` ships readers for Claude, Codex, Devin, OpenCode, Pi, DSH and Vibe, and none for Cursor, so even an answer that reached a hook could not become a question/answer pair. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:74] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:218] Cursor's two adapters expose no answer channel between them: classify deliberately emits no question, enforce speaks only the permission envelope, and prebind reads `SYSTEM_SPEC_FOLDER` or `SYSTEM_SPEC_GATE_ENFORCE`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-classify.mjs:22] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs:37] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-prebind.mjs:76]

**Proper fix.** None can be called proper until a Cursor event carrying a question result is observed. The honest action is to document typed-reply binding as the supported Cursor path and stop implying parity.

**Blast radius and callers.** One reader plus one adapter event, once such an event exists.

**Proving test.** A recorded Cursor question-result payload. No probe fixture exists in this checkout.

**Rank.** 7.

### 3.6 Gap 6: the report filter knows one wrapper

**Root cause.** The filter is one literal wrapper name behind a guard that refuses to run without it. `AGENT_REPORT_BLOCK_REGEX` hard-codes `<task-notification>`, and `operatorTextOf` returns the prompt unchanged unless it contains that substring, so a renamed wrapper is not partially filtered, it is not filtered at all. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:917] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:928] That one literal guards every prompt-driven decision, because `classifyIntent` binds `operatorTextOf(prompt)` once and the open, answer, self-binding and report-only branches all read that variable. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2207]

The function cannot branch on runtime because its signature takes no runtime, and the layout it encodes is Claude's. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:913] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:926] A second, separate prompt sanitizer exists with disjoint assumptions and is not called from this path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:897]

**Proper fix.** A runtime-keyed wrapper registry with `operatorTextOf(text, runtimeKey)`, plus a documented residual for an unknown wrapper name. The registry removes the code change per runtime; it does not close the rename case, and no sample of a renamed wrapper exists in the tree to design against.

**Blast radius and callers.** One production caller at `2207`, plus test re-exports.

**Proving test.** A prompt wrapped in a second known tag, and a prompt naming the first tag in prose, both classified correctly.

**Rank.** 4.

### 3.7 Gap 7: POSIX paths only

**Root cause.** A literal separator in the one shared containment predicate, plus eight more assumptions in the exemption function, plus the prompt parsers. `isPathWithin` tests `candidate.startsWith(parent + '/')`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891] `isExemptTargetPath` adds the leading-slash absolute test, the trailing-slash strip, the slice by project length, and literal `specs/`, `.git/`, `node_modules/`, `/dist/` comparisons with a `split('/')`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1960] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1963] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1988] `SPEC_PATH_REGEX` matches a literal forward slash with a class that excludes a backslash, and `folderOfSpecPath` splits on `/`, so on Windows a prompt naming a packet is not recognized before any containment check runs. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1375] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1540] One more instance lives outside the core: the auto-record bound-path standing-in rule is gated on `boundPath.includes('/')`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:193]

**Proper fix.** Normalize separators before every comparison and use `isAbsolute` instead of a leading-slash test. A `path.relative` rewrite is correct on the platform it runs on but is not exercisable by this repository's POSIX suite, and the suite holds no `path.win32` case at all. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:932] Normalization is provable here with Windows-shaped input; its cost is that a POSIX filename containing a backslash would compare as if the backslash were a separator.

**Blast radius and callers.** Four functions, one regex, one hook line, and every containment decision in the gate.

**Proving test.** The exempt-path and containment cases fed Windows-shaped input on a POSIX runner.

**Rank.** 6.

### 3.8 Gap 8: two registration tests carry stale counts

**Root cause.** A stale record, not a defect. The registration test computes `bindingCount` from `hook-registry.json` and asserts `toBe(124)`, and the registry computes 124 over 37 hooks. [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:142] [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:143] The parity test expects ten SessionStart entries and the committed settings carry ten. [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:105] [SOURCE: .claude/settings.json] No test file in the runtime carries the number 119 the limitation names.

The remaining real issue is brittleness: both are bare literals, so a pinned total fails whenever any unrelated feature adds a binding. The suite was not executed in this run, so the claim is that the assertions' inputs agree, not that the tests pass.

**Proper fix.** Correct the recorded limitation and, optionally, derive the counts instead of pinning literals.

**Blast radius and callers.** Two test files and one document.

**Proving test.** None needed; the assertions are self-checking.

**Rank.** 8.

## 4. Ranked Fix Order

Value is operator pain removed. Risk is files touched times adapter surface times proving-test availability.

1. **Gap 2** — one condition removed, largest live benefit, existing test file to extend, freshness guard retained.
2. **Gap 1** — high pain, three files, and a state-anchor decision that must be settled before either hook is edited.
3. **Gap 3** — the worst failure the gate can produce is a silent wrong binding, and the fix reuses a tested helper at one call site.
4. **Gap 6** — one caller, protects all four prompt decisions, with the rename case left as documented residual.
5. **Gap 4** — medium value and the highest risk of the cheap fixes, because seven adapters share the binder and the fixtures do not exist yet.
6. **Gap 7** — zero value on the platforms this repository runs on today, and a surface that grew to four functions, one regex and one hook line.
7. **Gap 5** — blocked on a protocol capability no probe has observed, which ranks below a Windows-only fix because it cannot be finished.
8. **Gap 8** — not a defect; correct the record and do not spend a fix slot.

## 5. Cross-Gap Interactions and Sequencing

- **Gap 1 before gap 2 would move gap 2's ground.** Detection is gated on `isLinkedWorktree` as well as the delivery marker. If gap 1 anchors state at the shared common directory, the worktree predicate stops distinguishing one state root from another and the detection condition has to be re-derived. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2526] Fixing gap 2 first keeps both changes independently provable.
- **Gap 6 and gap 3 filter the same text and neither covers the other.** A pasted review report is prose rather than a wrapper, so gap 6 cannot reach it, and a report that survives gap 6 still reaches gap 3's folder count. Both fixes are needed and each is provable alone.
- **Gap 7 touches gap 3 and gap 4's inputs.** If the prompt parsers stay POSIX-only, the binding fixes cannot be exercised on a Windows path even after the containment fix lands.

## 6. Contradictions and Corrections to the Recorded State

- **Gap 8's recorded counts are stale.** The record says 119 bindings and nine SessionStart entries and that both tests fail. The tree asserts 124 and ten, and both inputs agree. The record is corrected here; the tree is not.
- **Gap 2's Vibe clause cannot be confirmed.** `runtime/hooks/vibe/` holds only `completion-evidence-post-agent.cjs`, and no Vibe spec-gate adapter records a deferral marker. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/vibe/completion-evidence-post-agent.cjs] Either the Vibe gate hook lives outside this checkout or the limitation's Vibe clause is stale. Left unresolved deliberately, because the missing half is a checkout question rather than a code question.
- **Gap 2's and gap 7's recorded scopes are too narrow.** Both are wider than the limitations describe, for the reasons in 3.2 and 3.7.

## 7. What Is Not Covered

- No fix was implemented, and no test suite was executed. Gap 8's verdict rests on computed inputs.
- Four proving tests need fixtures that do not exist: a Windows-shaped input case for gap 7, per-runtime menu fixtures for gap 4, a second-wrapper sample for gap 6, and a Cursor question-result sample for gap 5.
- The shared validator's symlink handling, recorded as limitation 3 of packet 002, was not investigated because it is outside the eight gaps.
- Typeed answers keep their pre-existing behaviour on the multi-folder path, recorded as limitation 2 of packet 003.

## 8. Eliminated Alternatives

- **Tightening the folder count instead of adding an intent test for gap 3.** Any cardinality rule treats a report naming three folders as ambiguous, which is a different failure, and the count answers "which folder", never "is this a choice".
- **Requiring an exact match against the gate's own question text for gap 4.** The question is rendered into adapter envelopes and models reword it, so an exact-text test would reject legitimate answers in every dialog runtime.
- **Stripping report blocks to fix gap 3.** That is gap 6's filter, and a pasted review report is prose rather than a wrapper.
- **Setting `undelivered` always true to restore detection.** That re-emits the deferral text every turn, which is the repeat the marker exists to prevent.
- **Rewriting the report regex to match any tag name.** That would strip operator text that mentions a tag, which is the failure the line-anchored close tag avoids.
- **Assuming Cursor's classify hook runs under the CLI.** Its own comment and the prebind comment both say the classification event is not delivered under the CLI.
- **Treating gap 5 as a bug in `bindQuestionToolAnswer`.** The binder is generic over a question/answer pair, so the defect is upstream in the missing reader.
- **Treating gap 8 as a failing test to repair.** Both assertions compare against values their inputs satisfy, so an edit would be churn on a green assertion.
- **Ranking gap 7 above the binding gaps on "paths are foundational".** Its value on current platforms is zero and its surface grew during the research.

## 9. Divergence Map

- Saturated directions: none. Five iterations covered eight distinct gaps with different files, and no direction was retried.
- Pivots taken: none.
- Failed pivots: none.
- Remaining frontier: the four missing fixtures named in section 7, plus the Vibe adapter question in section 6.

## 10. Open Questions

1. Where does the Vibe spec-gate adapter live, if it exists in a different checkout, and does it record a deferral marker?
2. Should gate state anchor at the worktree or the repository's shared common directory? This is a design decision that gap 1's fix depends on and that the evidence supports but does not settle.
3. What do the real per-runtime menu labels look like, which gap 4's stricter answer test needs?
4. Does a renamed agent-report wrapper exist in any transcript, which would decide whether gap 6 can be closed properly rather than partially?

## 11. References

- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` — the shared gate core, 2665 lines, source for gaps 2, 3, 4, 6, 7 and part of 1.
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs` — the per-runtime answer readers, source for gap 5.
- `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts` — the Stop hook, source for gap 1 and part of gap 7.
- `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs`, `spec-gate-classify.mjs` — the write-path projectDir precedence.
- `.skilled/skills/system-spec-kit/runtime/hooks/{dsh,opencode,pi,cursor,devin,codex}/` — the adapters behind gaps 2 and 5.
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` and `gate-3-menu-parity.test.mjs` — the gate test surface.
- `.skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts` — the auto-record test surface.
- `.skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts` and `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json` — gap 8's first assertion.
- `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts` and `.claude/settings.json` — gap 8's second assertion.
- `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:133-148` — recorded limitations 5, 8, 10, 12 and 13.
- `specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding/implementation-summary.md:124-129` — recorded limitation for gap 3.
- `specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md:124-130` — recorded limitations for gap 6.
- This lineage's iterations 1 to 5 under `iterations/`, and the per-iteration deltas under `deltas/`.

## 12. Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 5 of 5
- Questions answered: 8 of 8
- Remaining questions: 0
- Convergence threshold: 0.05, with per-iteration ratios of 0.93, 0.94, 0.94, 0.95 and 0.94, so the loop never converged and the cap ended it
- Findings recorded: 43
- Divergence summary: no saturated direction and no pivot; the run spent each iteration on a distinct gap pair and the last on ranking and test surfaces
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
