# Deep Research Synthesis

## Scope and ranking method

This research checked all five iteration files against the shared spec-gate code, runtime adapters, registration data, and existing tests. No implementation changes or tests were run. The ranks weigh the severity and reach of each failure against the number of shared callers, compatibility risk, and unresolved host behavior. False session bindings rank ahead of missing convenience behavior; a gap with no current source-confirmed failure ranks last.

## Ranked fixes by value over risk

### Rank 1 — Gap 3: require placement intent before binding a quoted path

**Confirmed root cause.** On a trigger turn the shared classifier extracts a spec path and binds when it resolves and is the only distinct folder named. It does not check whether the operator designated that folder as the destination for current work, so a report that merely cites one real packet can bind the session. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2291-2308] [SOURCE: specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding/implementation-summary.md:65,127]

**Proper fix.** Require positive placement intent that links the task to the candidate folder. Preserve path validation and distinct-folder checks, and leave the gate open for reference-only mentions.

**Blast radius and callers.** The change is in shared `classifyIntent()` and affects all runtime classify adapters.

**Proof test.** A mutation prompt whose reviewer report mentions one existing packet must stay open. An otherwise equivalent prompt that explicitly assigns the work to that packet must bind. Keep existing multiple-folder and explicit self-binding controls. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1841-1865,1903-1915,1921-1939]

**Value/risk.** Very high value because it prevents a false session association. Risk is low to moderate because the intent check is shared but can preserve current path-validation behavior.

### Rank 2 — Gap 4: distinguish destination questions from other spec-folder questions

**Confirmed root cause.** `SPEC_QUESTION_TEXT_REGEX` accepts broad topic words such as “spec folder,” “packet,” “Gate 3,” or “documentation.” `bindQuestionToolAnswer()` then accepts one menu-shaped path. This makes “Which spec folder should I validate?” look like a placement question. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:548-584,596-612]

**Proper fix.** Classify the question and its header as a destination choice, and bind only when that intent is present. Avoid a verb denylist that would leave other non-placement questions open to the same error.

**Blast radius and callers.** The shared binder serves the Claude, Codex, Devin, DSH, OpenCode, Pi, and Vibe question-answer readers. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:54-63,238-247] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-answer.mjs:10-24] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-answer.mjs:11-26] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/devin/spec-gate-answer.mjs:10-29] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs:118-123] [SOURCE: .opencode/plugins/system-spec-gate.js:321] [SOURCE: .vibe/plugins/repo-guards/spec-gate-answer.mjs:46]

**Proof test.** The exact validation question with `A) specs/x` must leave state unchanged. A real Gate 3 destination question must bind, including the header-only “Spec folder” case. Existing tests accept a broad “Which spec folder?” and reject an unrelated logo-color question but omit the validation wording. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3377-3394,3416-3424]

**Value/risk.** Very high value because this also prevents false bindings. Risk is moderate because intent classification is shared by seven answer readers and must preserve valid destination wording.

### Rank 3 — Gap 1: use one authoritative project-root resolver for Gate 3 and Stop

**Confirmed root cause.** The Claude classifier selects payload `cwd` before `CLAUDE_PROJECT_DIR`, while the Stop hook selects the environment value before `input.cwd`. Gate state can therefore live under the linked worktree while Stop looks in the main checkout and leaves the answer queued. The core already persists linked-worktree binding state, so missing persistence is not the cause. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:19] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:174,878] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:939] [SOURCE: specs/hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet/implementation-summary.md:127]

**Proper fix.** Centralize session project-root resolution and make the session payload's `cwd` authoritative for both gate and decision-capture state, using environment and process roots only as fallbacks.

**Blast radius and callers.** The selected root feeds pending-answer reads, gate validation, the save lock, decision writes, consumed-key writes, and the Stop nudge. Claude Stop is direct; Cursor sessionEnd, Devin Stop, and Pi shutdown proxy to the same compiled Stop adapter. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/session-end.ts:38] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/devin/session-stop.ts:32] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/session-stop-context.ts:29]

**Proof test.** In a real linked worktree, provide `cwd` for the worktree and `CLAUDE_PROJECT_DIR` for the main checkout. A queued answer must produce one worktree decision and leave main-checkout state untouched. Include the missing-`cwd` fallback case. Existing Stop coverage tests a symlinked root, not conflicting roots. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts:1071]

**Value/risk.** High value because it prevents delayed or misdirected decision capture. Risk is low to moderate across the root-selection callers.

### Rank 4 — Gap 2: separate deferral delivery from mutation-question delivery and detection

**Confirmed root cause.** Detection is gated on the generic question-delivery marker. DSH, OpenCode, Vibe, and headless Pi write that same marker when relaying a deferral, so the first mutation skips candidate detection even though no human question was delivered. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524-2558] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:74-97] [SOURCE: .opencode/plugins/system-spec-gate.js:238-258] [SOURCE: .vibe/plugins/repo-guards/spec-gate-classify.mjs:70-78] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:42-67] [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:139]

**Proper fix.** Track deferral delivery, mutation-question delivery, and the one-time detection attempt independently. Do not clear the shared marker, which would allow a later mutation to replay the notice.

**Blast radius and callers.** The shared persisted gate-state markers and detection/enforcement flow plus DSH, OpenCode, Vibe, and headless Pi adapters. Other adapters share the core and need regression coverage.

**Proof test.** For each no-dialog adapter, relay the deferral, then assert the first eligible linked-worktree mutation binds a valid candidate. Add a no-candidate case proving there is no duplicate prompt, and retain dialog-runtime detection coverage. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:3549-3596]

**Value/risk.** High value across four runtimes. Risk is moderate because the persisted marker contract and cross-runtime enforcement flow change.

### Rank 5 — Gap 7: use platform-aware containment throughout path classification

**Confirmed root cause.** `isPathWithin()` appends `/` to the parent while Windows resolved paths use backslashes. Related logic in `isExemptTargetPath()` also detects absolute paths, trims roots, slices relative paths, and classifies path segments with POSIX `/`. These helpers are used for scaffold-child containment, spec-root detection, real-path packet/`spec.md` validation, and mutation exemptions. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891-1910,1956-1981] [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:142]

**Proper fix.** Centralize containment and relative-path handling on the active path implementation. Use `relative(parent, candidate)` with explicit same-root and parent-escape checks, and audit all separator-dependent branches in `isExemptTargetPath()` while retaining realpath and symlink checks.

**Blast radius and callers.** Packet detection/binding, phase-child acceptance, and write enforcement across every runtime. Existing path coverage focuses on symlink and case-canonicalization behavior, not Windows separators. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:1709-1742]

**Proof test.** Exercise same path, child, sibling-prefix, parent escape, drive-letter, UNC, and mixed separators with `path.posix` and `path.win32`. Add Windows integration coverage for native realpath and exemptions.

**Value/risk.** High value for Windows users and security-sensitive containment. Risk is moderate because containment is shared by binding and enforcement, with platform-specific filesystem behavior to preserve.

### Rank 6 — Gap 6: pass operator provenance from runtime adapters instead of filtering one wrapper in the core

**Confirmed root cause.** `operatorTextOf()` strips only `<task-notification>` blocks, and `runClassifyGate()` calls it for all classify requests. A renamed Claude wrapper reaches classification. Current tests construct the exact wrapper only. DSH and Pi select the latest user text and strip history/advisor layers, not a source-tagged report. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:897-929,2206-2217] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:2025-2116] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:74-89] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:22-29]

**Proper fix.** Have runtime adapters pass normalized operator-authored text or explicit prompt-source metadata to the shared core. Parse Claude report provenance at its adapter boundary with old and renamed wrapper fixtures; retain role/source metadata in runtimes that provide it. Keep Gate 3 policy centralized while removing runtime wrapper names from shared policy.

**Blast radius and callers.** Shared classify request contract plus Claude, Codex, Cursor, Devin, DSH, Pi, OpenCode, and Vibe classify callers; DSH/Pi history sanitization needs compatibility coverage.

**Proof test.** Old and renamed Claude report-only payloads leave state unchanged, mixed operator text still classifies, and structured DSH/Pi inputs retain only the operator turn.

**Value/risk.** Moderate value because the failure depends on host-wrapper changes but can re-open false classifications. Risk is moderate to high due the shared request contract.

### Rank 7 — Gap 5: probe Cursor question-result delivery, then add a real payload reader only if delivered

**Confirmed root cause.** `.cursor/hooks.json` registers `postToolUse`, but the adapter handles only `Write` and `Shell` before approving other tools. Cursor's classifier passes only the prompt to `runClassifyGate`, and the shared question-answer reader has no Cursor parser. This confirms the local omission. Whether Cursor delivers a question-tool result to `postToolUse` is UNKNOWN; the generic `tool_output` contract does not establish that, and the recorded probe observed no answer. [SOURCE: .cursor/hooks.json:110-124] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/post-tool-use.mjs:103-149] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-classify.mjs:16-24] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:73-87,157-247] [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:144] [SOURCE: https://cursor.com/docs/agent/hooks]

**Proper fix.** Capture a redacted Cursor question-tool event fixture first. If it reaches `postToolUse`, parse the observed question and answer shape in a Cursor-specific reader and route it through the shared binder. If the event is not delivered, no hook-side answer-capture fix is supported and typed replies remain the available path.

**Blast radius and callers.** Primarily the Cursor post-tool adapter and its tests; touch the shared answer reader/binder only if a real payload is observed.

**Proof test.** Replay the observed event and assert a valid placement answer binds, while a non-question tool and missing-answer output leave state unchanged.

**Value/risk.** Low-to-moderate value with low adapter risk, but the host capability is unknown. This uncertainty lowers its current priority.

### Rank 8 — Gap 8: reconcile the historical count failures against the target revision before editing tests

**Confirmed root cause.** The Known Limitations entry attributes failures to stale pins of 119 bindings and 9 SessionStart hooks. The current checkout instead pins 124 bindings and 10 SessionStart hooks; its registry has 124 bindings and the current Claude settings have 10 SessionStart handlers. The historical failure is not reproduced or attributable from these files alone, and no tests were run. [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:146] [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts:142-144] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:102-106,162-166] [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json:1-2] [SOURCE: .claude/settings.json:180-186]

**Proper fix.** Run the two named test files on the target baseline and reconcile their failure output with the current canonical registry and settings. Do not change expected values from the obsolete 119/9 report. If the suites fail for another shape or count, fix the actual drift they report.

**Blast radius and callers.** Only the two test contracts and their registration data. Current source does not justify a production code change.

**Proof test.** Run `hook-registration-sync.vitest.ts` and `settings-driven-invocation-parity.vitest.ts` on the target revision, reporting the registry binding count and actual SessionStart array length alongside failures.

**Value/risk.** Low value for runtime behavior and low change risk. It ranks last because the current source already shows 124/10 and the claimed failure remains unverified.

## Eliminated Alternatives

- Gap 1 is not missing linked-worktree persistence: the core writes `worktree-binding.json`; the mismatch is which root Stop reads. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:939] [SOURCE: specs/hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet/implementation-summary.md:127]
- Gap 2 is not a missing candidate detector: the shared detection path is skipped because deferral and question delivery share a marker. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524-2558]
- Gap 5 is not missing Cursor `postToolUse` registration; the event is already registered. The unknown is whether the host delivers a question-tool result to it. [SOURCE: .cursor/hooks.json:110-124]
- Gap 8's current test files do not contain the reported 119/9 pins; they contain 124/10.

## Divergence Map

The reducer reports no completed or failed pivots, no audited overrides, no saturated directions, and no remaining frontier. No divergence branch was required.

## Open Questions

- **UNKNOWN:** Does the installed Cursor host deliver a question-tool answer through `postToolUse`? Resolve with one redacted live event capture.
- **UNKNOWN:** Do the two registration tests still fail on the target baseline, and if so, what are their actual failure messages? Resolve by running those suites on that revision.
- Windows-native containment and realpath behavior remain to be verified on Windows CI.

## Convergence Report

- Stop reason: `maxIterationsReached`.
- Total iterations: 5.
- Strategy questions answered: 5 / 5.
- Remaining strategy questions: 0.
- Last three iterations: Gap 3 and 4 classifier intent (1.0); Gap 5 and 6 runtime adapters (1.0); Gap 7 and 8 path and test contracts (1.0).
- Convergence threshold: 0.05.
- The coverage graph had no question nodes, so graph convergence returned `CONTINUE`; the five-iteration cap was the actual stop gate. Research did not stop because the topic converged.

## Workflow and scope notes

- The convergence step used `--read-only` because the live blocked-stop path stages its event in the OS temporary directory, outside the lineage write surface. No convergence snapshot or observability row was persisted.
- The YAML resource-map step was skipped because its fan-out-only reducer calls `resolveArtifactRoot(specFolder)` and writes the packet-level `research/resource-map.md`, outside this lineage. The config says no resource map was present, so this synthesis has no map citation.
- The required reducer ran after each iteration. Source review showed that reducer internally stages short-lived gateway event files under the OS temporary directory and removes them before exit. Its persistent registry, strategy, and dashboard outputs remain inside the lineage.
- No code or test files were changed, and no tests were run.

## References

- Iteration 1: `iterations/iteration-001.md`
- Iteration 2: `iterations/iteration-002.md`
- Iteration 3: `iterations/iteration-003.md`
- Iteration 4: `iterations/iteration-004.md`
- Iteration 5: `iterations/iteration-005.md`
