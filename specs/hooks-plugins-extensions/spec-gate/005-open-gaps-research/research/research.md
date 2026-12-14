# Deep Research: How to Properly Fix Eight Open Spec-Gate Gaps

## 1. Executive Summary

Seven of the eight gaps have a code-confirmed root cause, and one is already closed. Gap 8's two registration tests pass on main at `1c459a21195` (12/12 and 41/41), so its fix is a correction to the recorded limitation. Gap 5 cannot be fixed properly until a real Cursor question-tool event is captured, so it is blocked rather than ranked on a fix.

The ranked plan puts the two silent false-binding gaps and the lost-answer gap first: gap 3, then gap 1, then gap 4. Gap 2 follows, with a fix that keeps detection a one-time attempt per session. Gap 6 and gap 7 are cheap or latent, and gap 5 waits on evidence.

Two lineages produced the research: GPT-6 Luna at max effort on the fast tier through cli-codex, and DeepSeek Flash at max through cli-mistral-vibe, five iterations each. They agreed on every root cause. They disagreed on three fixes, and the orchestrator checked each disagreement against the code before this synthesis (section 10). Two DeepSeek proposals were rejected there: one would break an existing self-binding test, and one would put up to 2.5 seconds of git work on every write.

## 2. Research Question

How should each of eight open spec-gate gaps be fixed properly, meaning at the producer rather than at the symptom? For each gap: the confirmed root cause with `file:line`, the fix, its blast radius and callers, the test that would prove it, and a rank by value over risk. Research only, no implementation.

## 3. Scope and Method

- Shared code: `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` plus the runtime adapters under `.skilled/skills/system-spec-kit/runtime/hooks/`, `.opencode/plugins/` and `.vibe/plugins/repo-guards/`.
- Recorded state: Known Limitations in `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md`, packets 003 and 004 in the same track, and `decision-capture/001-decision-capture/018-auto-record-bound-packet`.
- Fan-out: two lineages, `luna` (cli-codex, `gpt-6-luna`, effort max, tier fast) and `vibe-deepseek` (cli-mistral-vibe, `deepseek-flash`, row effort max), stop policy `max-iterations`, both 5/5 iterations, both exit 0.
- Orchestrator verification: reads of the core and adapters, and two test runs. Every rank below rests on a claim the orchestrator checked, not on a lineage assertion alone.

## 4. Gap 1: Linked Worktrees Skip Auto-Record

**Root cause (confirmed).** The Claude Stop hook resolves its project root as `process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:878]. The spec-gate classify and enforce hooks put the payload first, `payload?.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd()` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:19] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs:30]. `resolveGuardPaths` anchors gate state at the repository root of whatever directory it is handed [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:939]. So in a linked worktree the gate state lands in the worktree, while Stop reads the main checkout's state. There `readGateState` fails open to `{}`, `isSessionBoundPacket` returns false, and auto-record skips with `not_bound_packet` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:174] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:259].

**A correction to one lineage.** DeepSeek claimed the decision-capture queue is also read from the wrong root. The orchestrator found the reverse. The Claude capture writer is env-first as well, `process.env.CLAUDE_PROJECT_DIR || payload?.cwd` [SOURCE: .skilled/hooks/decision-capture/claude/decision-capture-posttooluse.mjs:53], so the queue writer and the Stop reader agree today, and only the gate state is split. The consequence for the fix matters more than the error: flipping Stop alone to cwd-first would create the queue split DeepSeek described.

**Proper fix.** Add one shared session-root resolver that both hook families import. It makes the payload `cwd` authoritative and keeps the environment and `process.cwd()` as fallbacks. Apply it to the Stop hook, to the spec-gate classify and enforce hooks, and to the decision-capture post-tool writer in the same change, so gate state, the capture queue and the consumed keys share one root.

**Blast radius.** The Stop adapter and its proxies: Cursor sessionEnd, Devin Stop and Pi shutdown call the same compiled adapter [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/session-end.ts:38] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/devin/session-stop.ts:32] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/session-stop-context.ts:29]. Also the capture writer, the save lock, decision writes, consumed-key writes and the Stop nudge. Queued answers that already sit in the main checkout's queue would no longer be found from a worktree session, a one-time migration case to decide.

**Proving test.** The existing linked-root test passes one root to both reads, which is why it never caught this [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts:1086]. The new test enters at the Stop entry point with `CLAUDE_PROJECT_DIR` set to a main checkout and `input.cwd` set to a real linked worktree. It captures an answer through the capture hook, binds the gate in the worktree and asserts that one decision row lands in the worktree packet, not merely that the reason string changed. A control with no `cwd` keeps the env fallback.

## 5. Gap 2: Detection Skips Deferral Runtimes

**Root cause (confirmed).** Detection runs only while `undelivered` is true, `!gate3DeliveryMarker(state) || gate3EmissionAlwaysOn(environment)` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524-2526]. The no-dialog adapters set that marker when they relay the deferral on the classify turn: DSH [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:96], OpenCode [SOURCE: .opencode/plugins/system-spec-gate.js:257], Vibe [SOURCE: .vibe/plugins/repo-guards/spec-gate-classify.mjs:77] and Pi when `!ctx.hasUI` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:49-67]. The first mutation then finds the marker set and skips `detectCandidatePacket()`. One marker does two jobs: it stops a notice repeating, and it also gates detection.

**A correction to one lineage.** DeepSeek reported that no Vibe spec-gate adapter exists in this checkout. It does, at `.vibe/plugins/repo-guards/spec-gate-classify.mjs`, and it records `classify-deferral`. The recorded limitation's Vibe clause is accurate.

**Proper fix.** Separate the two jobs. Keep the delivery marker for notice repetition, and add a per-session `detectionAttemptedAtMs` field. Detection runs on the first eligible non-bash mutation while the gate is open and that field is unset, whatever the delivery marker says. It sets the field whether or not it binds, so a failed detection never runs again and never replays a notice.

**Why not drop the conjunct.** DeepSeek proposed deleting `undelivered` from the condition outright. That would run detection on every write while the gate stays open. Detection can take 1,500 ms on top of the 1,000 ms worktree check [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:140], so it would add up to about 2.5 seconds to each write. The `undelivered` gate was also the only thing bounding that cost. DeepSeek's second proposal, dropping the `isLinkedWorktree` conjunct so the main checkout can auto-bind, is a requirement change and not part of fixing this gap.

**Blast radius.** The persisted gate-state shape in the core, the detection branch, and the regression suites of all four deferral adapters. Dialog runtimes keep their current behavior because their first mutation already runs detection once.

**Proving test.** In a linked-worktree fixture, drive each no-dialog adapter's classify turn so it records the deferral. Then assert that the first eligible Write auto-binds the single changed packet. A no-candidate case asserts that detection runs once, the deferral is not duplicated and the second Write does not shell out to git. The existing detection tests stay as the dialog-path control [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3549-3596].

## 6. Gap 3: One Real Path in a First Prompt Still Binds

**Root cause (confirmed).** The trigger-turn self-bind takes the first spec path from `extractSpecFolderCandidate` and binds when `countFolderReferences(prompt, dir) <= 1` and the folder exists [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2297-2315]. Cardinality stands in for intent, so a review report about exactly one live packet passes the same test as "use this packet".

**Why not reuse the typed-rebind shape.** DeepSeek proposed gating the trigger turn on `extractTypedRebindPath`. That helper requires every leftover word to match an answer shape such as `use option b` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1421-1445]. The existing self-bind test uses the prompt `fix the login bug, use <folder>` [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1841-1865]. Its leftover words, "fix the login bug use", fail that shape, so the proposal would remove the feature the branch exists for.

**Proper fix.** Require a placement cue bound to the path itself rather than to the whole prompt: a destination phrase directly before the path, such as `use`, `in`, `under`, `into`, `put it in`, `bind to`, or `for this work`. Keep the existing count as the ambiguity check, and keep path validation as it is. A prompt that only mentions the path, such as a heading, a citation or a report line, leaves the gate open, and the question is asked as usual.

**Blast radius.** One branch in `classifyIntent`, shared by every runtime's classify adapter.

**Proving test.** A prompt carrying a pasted review report that quotes one existing packet stays open. The existing `fix the login bug, use <folder>` case still binds. The multiple-folder controls stay green [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1903-1939].

## 7. Gap 4: A Menu-Shaped Answer to an Unrelated Question Binds

**Root cause (confirmed).** `bindQuestionToolAnswer` rejects only when `SPEC_QUESTION_TEXT_REGEX` fails, and that regex matches any mention of "spec folder", "packet", "gate 3" or "document" [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:550] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:574-612]. The answer test checks shape only, an A-to-C label plus one path [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:554]. So "Which spec folder should I validate?" answered `A) specs/x` binds.

**Proper fix.** Classify the question and its header as a destination choice: where the work, change or documentation goes. Accept a positive signal from the gate's own canonical choice labels when an option quotes one [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:155-158]. Avoid a verb denylist such as rejecting "validate", which would leave the next non-placement wording open to the same error. Avoid exact matching against `GATE_3_QUESTION` too, because models reword it.

**Blast radius.** The shared binder serves seven answer readers: Claude, Codex, Devin, DSH, OpenCode, Pi and Vibe [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:74-247]. A stricter test that rejects one runtime's real menu wording silently stops binding there, and the current menu parity test is too thin to protect against that [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs:1].

**Proving test.** First capture one real answered Gate 3 payload per runtime as a fixture, and confirm that each still binds. Then add the validate-style question answered `A) specs/x` and assert that state is unchanged, plus the header-only "Spec folder" case [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3377-3424].

## 8. Gaps 5 and 6: Cursor Answers and the Report Wrapper

**Gap 5 root cause (confirmed locally).** `question-tool-answers.mjs` has readers for seven runtimes and none for Cursor. Cursor's `postToolUse` is registered, but its adapter handles only `Write` and `Shell` [SOURCE: .cursor/hooks.json:110-124] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/post-tool-use.mjs:103-149]. What is not confirmed is whether Cursor delivers a question-tool result to that event at all, so no proper fix can be written yet. **Fix:** capture one redacted live Cursor question-tool event first. If it reaches `postToolUse`, add a Cursor reader that feeds the shared binder. If it does not, document typed replies as the supported Cursor path and stop implying parity. **Proving test:** replay the captured event so that a placement answer binds and a non-question tool leaves state unchanged.

**Gap 6 root cause (confirmed).** `operatorTextOf` returns the prompt unchanged unless it contains the literal `<task-notification>`, then strips only that tag's blocks [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:917-929]. `classifyIntent` runs every later decision on its output: open, answer, self-bind and the report-only early return. A renamed wrapper reaches all four. **Fix:** move provenance to the adapter boundary. Each adapter passes operator-authored text, or source metadata where the runtime gives it (DSH and Pi already select the last user turn), and the Claude adapter owns a small list of known report wrappers with fixtures for each. The core keeps the Gate 3 decision and loses the wrapper name. An unknown future wrapper stays a documented residual, because no sample of a renamed wrapper exists [SOURCE: specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md:127]. **Proving test:** old-wrapper and second-wrapper report-only prompts leave state unchanged, and mixed operator text still classifies. A prompt that names the tag in prose is not stripped.

## 9. Gaps 7 and 8: Windows Paths and Registration Counts

**Gap 7 root cause (confirmed).** `isPathWithin` checks `candidate.startsWith(parent + '/')` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891-1893]. `isExemptTargetPath` tests absoluteness with `startsWith('/')`, trims only `/`, and classifies with `'specs/'`, `'.git/'`, `'/dist/'` and a `split('/')` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1958-1993]. The mutation line counter repeats the `startsWith('/')` test [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2155], and so does detection's `startsWith(root + '/')` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1860]. `SPEC_PATH_REGEX` matches forward slashes only [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1375], and the Stop hook's bound-path rule needs `includes('/')` [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:193]. **Fix:** one containment helper built on `path.relative(parent, candidate)`, rejecting an empty-or-`..`-led result or an absolute one, plus `path.isAbsolute`. Relative classification runs on a separator-normalized form. Prompt paths are normalized to `/` before matching. The realpath and symlink checks stay around it. **Proving test:** table tests through `path.win32` and `path.posix` for same path, child, sibling prefix, parent escape, drive letter, UNC and mixed separators. A native Windows run is the only proof of realpath behavior and none exists here. **Value:** zero on the platforms this repo runs on today, so the rank is low despite the wide surface.

**Gap 8 (closed, verified by run).** The recorded limitation names 119 bindings and 9 SessionStart entries [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:146]. The tests now pin 124 and 10, and their inputs agree [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:142-144] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:105]. The orchestrator ran both on main at `1c459a21195`: `hook-registration-sync.vitest.ts` passed 12/12 and `settings-driven-invocation-parity.vitest.ts` passed 41/41. **Fix:** correct the limitation entry. Deriving the counts instead of pinning literals is an optional hardening, not a fix.

## 10. Lineage Disagreements and Orchestrator Verification

| Point | Luna | DeepSeek | Verified outcome |
|---|---|---|---|
| Gap 2 fix | Separate the deferral marker from a one-time detection attempt | Drop the `undelivered` conjunct, and the worktree conjunct too | Luna's shape kept. Dropping the conjunct puts up to ~2.5 s of git work on every write while the gate is open |
| Gap 2 Vibe clause | Vibe adapter cited | "No Vibe adapter in this checkout" | DeepSeek wrong. `.vibe/plugins/repo-guards/spec-gate-classify.mjs:77` records `classify-deferral` |
| Gap 3 fix | Positive placement intent, unspecified form | Reuse `extractTypedRebindPath` | DeepSeek's form breaks the existing `fix the login bug, use <folder>` self-bind test. A path-bound placement cue is the concrete form |
| Gap 1 queue root | Payload cwd authoritative everywhere | Queue read from the stale root, a second defect | Queue writer and reader are both env-first today, so the queue is not split now. The fix must move the writer too, or it creates the split |
| Gap 8 | Unverified, no run | Inputs agree, no run | Both tests ran green on main |
| Ranking | 3, 4, 1, 2, 6, 5, 7, 8 (approx.) | 2, 1, 3, 6, 4, 7, 5, 8 | See section 11. Ranks are orchestrator judgment over the verified causes |

## 11. Recommendations

Value is operator harm removed; risk is shared callers times compatibility exposure times missing test harness. The ranks are judgment over verified causes, and a different weighting of silent wrong binding against lost answers would swap ranks 1 and 2.

1. **Gap 3: path-bound placement cue on the trigger turn.** A silent wrong binding is the worst output the gate can produce. One branch, existing tests to extend, low risk.
2. **Gap 1: one session-root resolver across Stop, the spec-gate hooks and the capture writer.** Answers stop waiting for a manual save in worktree sessions, which is the repo's normal working mode. Medium risk because state moves, and it needs the migration decision for already-queued answers.
3. **Gap 4: destination-intent check for question-tool answers.** Also a silent wrong binding, but it is reached only when the model asks a spec-folder question that is not Gate 3. Fixtures for seven runtimes come first, which makes it the riskiest of the cheap fixes.
4. **Gap 2: one-time detection attempt, independent of the deferral marker.** Restores auto-bind for DSH, OpenCode, Vibe and headless Pi. Moderate risk in the shared state shape. Land it after gap 1, because gap 1 moves the state root that detection reads.
5. **Gap 6: adapter-owned report provenance.** Cheap and contained, but the trigger, a host renaming its wrapper, has not happened.
6. **Gap 7: separator-agnostic containment.** Wide surface, zero present value. Do it when Windows support is a goal.
7. **Gap 5: capture a Cursor question-tool event first.** Blocked on evidence, so no code fix is proper yet.
8. **Gap 8: correct the recorded limitation.** Already green. A documentation edit.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Gap 2: delete the `undelivered` conjunct | Runs detection (up to ~2.5 s of git) on every write while the gate is open, and drops the only cost bound | `spec-gate-core.mjs:2524-2526`, 002 limitation 6 | vibe-deepseek 2, 5; orchestrator |
| Gap 2: force `undelivered` true | Re-emits the deferral on every turn | `spec-gate-core.mjs:442-460` | vibe-deepseek 2 |
| Gap 2: drop the `isLinkedWorktree` conjunct | A requirement change to main-checkout auto-bind, not this gap | `spec-gate-core.mjs:2526` | orchestrator |
| Gap 3: gate on `extractTypedRebindPath` | Rejects `fix the login bug, use <folder>`, the existing self-bind case | `spec-gate-core.mjs:1421-1445`, `spec-gate-core.test.mjs:1841-1865` | orchestrator |
| Gap 3: tighten the folder count | Answers "which folder", never "is this a choice" | `spec-gate-core.mjs:2300` | vibe-deepseek 3 |
| Gap 3: strip report blocks | A pasted report is prose, not a wrapper | 004 summary:128 | vibe-deepseek 3, 5 |
| Gap 4: exact match against `GATE_3_QUESTION` | Models and adapters reword it | `spec-gate-core.mjs:160` | vibe-deepseek 3 |
| Gap 4: denylist verbs such as "validate" | Leaves the next non-placement wording open | `spec-gate-core.mjs:550` | luna 3 |
| Gap 6: regex for any tag name | Strips operator prose that mentions a tag | `spec-gate-core.mjs:917` | vibe-deepseek 4 |
| Gap 6: add a second literal beside the first | Repeats the defect for the next wrapper | `spec-gate-core.mjs:917` | vibe-deepseek 4 |
| Gap 1: fix only the Stop precedence | Splits the capture queue from its writer | `decision-capture-posttooluse.mjs:53`, `session-stop.ts:878` | orchestrator |
| Gap 1: add worktree persistence | It already exists | `spec-gate-core.mjs:1062-1098` | luna 1, vibe-deepseek 1 |
| Gap 5: invent a Cursor payload parser | No observed payload shape exists | 002 limitation 10 | luna 4 |
| Gap 8: edit the pinned counts | Both assertions are green | test runs on main | luna 5, vibe-deepseek 4; orchestrator |

## Divergence Map

- Saturated directions: root causes for gaps 1, 2, 3, 4, 6 and 7. Both lineages reached the same code lines independently.
- Pivots taken: none. Convergence mode was default and the stop policy was max-iterations, so both lineages ran 5/5 without a Council pivot.
- Divergent outcomes: the gap 2 and gap 3 fix shapes and the gap 1 queue claim, settled in section 10.
- Remaining frontier: Cursor question-tool delivery (gap 5), native Windows realpath behavior (gap 7), and per-runtime Gate 3 answer fixtures (gap 4).

## 12. Open Questions

1. Does Cursor deliver a question-tool result to `postToolUse`? Resolve this with one live, redacted capture.
2. For gap 1, should answers already queued in the main checkout migrate to the worktree root, or be read from both for one release?
3. For gap 4, what is each runtime's real Gate 3 menu wording? Fixtures are needed before the binder tightens.
4. For gap 7, is Windows a supported target at all? If not, the gap can be recorded as out of scope.

## 13. Cross-Gap Sequencing

- Gap 1 before gap 2: gap 1 moves the state root that gap 2's detection branch and its new attempt field live in.
- Gaps 3 and 6 are independent and both needed. A report that survives the wrapper filter still reaches the self-bind count.
- Gaps 3 and 4 share a defect class, intent inferred from surface features, but not a fix. One is a prompt-side cue and the other a question-side classifier.

## 14. Corrections to the Recorded State

- 002 limitation 12 (gap 8): the counts are now 124 and 10, and both tests pass. The entry is stale.
- 002 limitation 5 (gap 2): accurate, Vibe included. DeepSeek's contrary claim was wrong.
- Gap 1 summary: the queue is not split today, only the gate state is. A fix confined to the Stop hook would introduce a queue split.

## 15. Limitations of This Research

- No implementation, and no new tests. Proving tests are designs.
- No Windows host and no Cursor probe, so gaps 7 and 5 rest on code reading and on the absence of evidence.
- The orchestrator ran only the two gap 8 test files, not the full runtime suite.

## 16. References

- Lineage syntheses: `research/lineages/luna/research.md`, `research/lineages/vibe-deepseek/research.md`
- Lineage iterations: `research/lineages/luna/iterations/iteration-001.md` through `005`, `research/lineages/vibe-deepseek/iterations/iteration-001.md` through `005`
- Merged registry: `research/findings-registry.json`. Attribution: `research/fanout-attribution.md`
- Core: `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`
- Recorded state: `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md`, `003-quoted-path-self-binding`, `004-agent-report-prompt-filter`, `decision-capture/001-decision-capture/018-auto-record-bound-packet`

## 17. Lineage Attribution

| Lineage | Executor | Iterations | Gaps covered | Exit |
|---|---|---|---|---|
| luna | cli-codex `gpt-6-luna`, effort max, tier fast | 5/5 | 1–8 | 0, 47.5 min |
| vibe-deepseek | cli-mistral-vibe `deepseek-flash`, row effort max | 5/5 | 1–8 | 0, 14.8 min |

## Convergence Report
- Stop reason: maxIterationsReached (stop policy max-iterations, 5 per lineage)
- Total iterations: 10 across 2 lineages (luna 5, vibe-deepseek 5)
- Questions answered: 7 / 8 (gap 5 blocked on a Cursor capture)
- Remaining questions: 1 blocking (Cursor delivery), 3 non-blocking design questions in section 12
- Last 3 iteration summaries: vibe-deepseek 5: ranked plan (1.0); luna 5: gaps 7 and 8 (1.0); luna 4: gaps 5 and 6 (1.0)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
