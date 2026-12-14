# Iteration 1: Gap 1 (linked-worktree auto-record) and Gap 7 (POSIX-only containment)

## Focus

Two gaps that share a root defect class: a path or state-root decision made in more than one place and drifting between callers. Gap 1 is the recorded limitation that a session moving into a linked worktree never auto-records decision-capture answers and instead waits for `/speckit:save`. Gap 7 is the recorded limitation that the spec-gate core assumes POSIX separators, so containment checks fail on Windows paths.

Chosen because strategy Next Focus bound them together, and because both fixes land in the same two files, which keeps the evidence within one read budget.

## Actions Taken

1. Read the recorded limitations so the symptom statement was not taken from the dispatch prompt alone. [SOURCE: specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:140]
2. Read `resolveGuardPaths`, `isLinkedWorktree`, and the worktree-binding read/write helpers end to end. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:939]
3. Differenced the projectDir resolution in the three Claude hooks that participate in the gate (`spec-gate-enforce.mjs`, `spec-gate-classify.mjs`, `session-stop.ts`).
4. Read the whole auto-record chain from the Stop entry point through `autoRecordDecisions` to `isSessionBoundPacket`.
5. Read `isPathWithin` and every caller, then counted the remaining POSIX assumptions inside `isExemptTargetPath`.

## Findings

1. **Gap 1 root cause is a projectDir precedence inversion, not a worktree-detection gap.** The write-path hooks resolve the project directory with the hook payload first: `payload?.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd()`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs:30] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:19] The Stop hook resolves the same value with the environment variable first: `process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:878] When a session moves into a linked worktree, `payload.cwd` is the worktree and `CLAUDE_PROJECT_DIR` still names the main checkout, so the two hook families anchor on different roots for the same session.

2. **The two anchors then write and read different gate state directories.** `resolveGuardPaths` anchors the state dir at `findRepoRoot(projectDir)`, so the write path stores session state under the worktree's own `.skilled/skills/.state/spec-gate`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:943] The state dir is derived from `RUNTIME_STATE_RELATIVE_PATH`, which is the repo-relative `.skilled/skills/.state`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:72] The Stop hook asks the same helper for the main checkout's state dir instead, and `readGateState` fails open to an empty object on a missing file. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1001]

3. **The auto-record guard rejects on that empty state, which is exactly the recorded symptom.** `isSessionBoundPacket` returns false whenever `state.status !== 'satisfied'`, and `autoRecordDecisions` then returns `{status: 'skipped', reason: 'not_bound_packet'}` so the answers stay queued for a save. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:184] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:259]

4. **A second independent mismatch compounds gap 1: the decision-capture queue is also read from the stale root.** `autoRecordDecisions` loads `capture-core.mjs` from `join(projectDir, '.skilled', ...)` and calls `pendingRecords(projectDir, sessionId)` with the same env-first directory. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:228] A worktree session that queued answers wrote them under the worktree, so the main-checkout read finds `pending.length === 0` and returns `nothing_pending` before the bound-packet guard is even reached. Fixing only the gate-state anchor would still leave this silent early exit.

5. **Gap 7 root cause is a literal separator test in the one shared containment predicate.** `isPathWithin` returns `candidateAbsolute === parentAbsolute || candidateAbsolute.startsWith(\`${parentAbsolute}/\`)`, so a Windows candidate never matches its parent. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891] Its six call sites are the packet-child check, the specs-root check, the three-way packet/spec containment check, and the two exemption checks. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1680] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1972]

6. **Gap 7 is wider than `isPathWithin`: `isExemptTargetPath` carries eight more POSIX assumptions in one function.** The absolute-path test is `filePath.startsWith('/')`, the trailing-separator strip is `replace(/\/+$/, '')`, the project-relative slice is `absolute.slice(projectDirReal.length + 1)`, and the exemption comparisons are literal `'specs/'`, `'.git/'`, `'node_modules/'`, `'/dist/'` strings, plus a `split('/')` on the runtime-state path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1960] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1963] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1974] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1988] A Windows port touches all of them, and patching only the predicate named in the limitation would leave every exemption misclassified.

7. **One POSIX assumption lives outside the core, in the auto-record guard.** The bound-path standing-in rule is gated on `boundPath?.includes('/')`, so a Windows bound path never qualifies as a candidate and the real-path comparison is skipped. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:193] [INFERENCE: this is the same defect class as finding 6, and a fix that only converts `isPathWithin` would leave the auto-record path Windows-broken in a second place]

## Ruled Out

- **Assuming the worktree binding was missing.** `writeWorktreeBindingIfLinked` and `readValidatedWorktreeBinding` already exist and already bridge worktrees, including a real-path revalidation of the stored path. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1062] The binding is not the defect; the anchor the reader and writer disagree on is.
- **Treating gap 1 as a `session-stop.ts` bug alone.** The precedence line is where the symptom becomes visible, but the write path and the Stop hook both call one helper, so the divergence is a contract defect across three files rather than a single-line typo.

## Dead Ends

- Searching for a `worktree` module the Stop hook could import to reconcile roots produced nothing: the only worktree knowledge in the core is the binding file helpers, so any fix must create the shared resolver rather than reuse one.

## Edge Cases

- Ambiguous input: none. Both gaps carry a recorded limitation and a dispatch statement, and the two agree.
- Contradictory evidence: none. The limitation text says auto-record is skipped and the code says `not_bound_packet`, which is the same claim.
- Missing dependencies: `node_modules` under the deep-loop runtime was not needed; no external URL was needed because every claim resolved against local source.
- Partial success: none. Both gaps reached a confirmed root cause inside the read budget.
- Artifact hygiene note: the first config write was addressed with the repository-relative form while the working directory was already the lineage directory, which created a nested `vibe-deepseek/specs/...` copy. The canonical config was then written at the lineage root and is the file the gateway authorized. The nested copy holds no state and is not read by the reducer, but it is left in place because destructive cleanup is banned in this run.

## Sources Consulted

- specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:133-148
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:72
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:939-1110
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1680
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891-1912
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1956-1995
- .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:174-200
- .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:208-292
- .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:870-884
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs:30
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:19
- .skilled/skills/system-spec-kit/runtime/hooks/lib/workspace/repo-root.mjs:1-14

## Questions Answered

- Gap 1: why does a session that moves into a linked worktree lose auto-record because the Stop hook reads the main checkout, and what fixes the state root resolution?
- Gap 7: where do containment and binding checks assume POSIX separators, and what is the portable replacement?

## Questions Remaining

Six of eight gaps are untouched: gap 2 (deferral runtimes), gap 3 (single real path binding), gap 4 (menu-shaped answer), gap 5 (Cursor), gap 6 (report wrapper), gap 8 (stale registration counts).

## Assessment

- New information ratio: 0.93
- Questions addressed: gap 1, gap 7
- Questions answered: gap 1, gap 7

## Reflection

- What worked and why: differencing the same one-line expression across the three hooks that share it turned a vague "worktree" symptom into a precedence inversion in one step. Reading the whole auto-record chain afterwards was what exposed the second, independent `pendingRecords` mismatch, which a narrower read would have missed and would have let a partial fix look complete.
- What did not work and why: looking for an existing shared projectDir resolver found none, so the first fifteen minutes of intent to "reuse the helper" was wasted. The codebase has no such helper to reuse, which is itself the finding.
- What I would do differently: for gap 7, count every separator assumption in the exemption function before writing the finding, because the limitation names one predicate and the fix surface is nine lines in the same file.

## Recommended Next Focus

Gap 2 and gap 5: both are about which runtimes can deliver an answer to the gate at all. Gap 2 is the recorded exclusion of DSH, OpenCode, Vibe and Pi-without-a-dialog from detection because their classify hook relays a deferral, and gap 5 is the Cursor case where no question tool has been seen returning an answer. Read the delivery gate in the core (`shouldDeliverGate3Deferral`) together with each runtime's classify hook to find whether the exclusion is a behaviour of the core or of the adapters.
