# Iteration 1: Linked-worktree auto-record root

Recorded at: 2026-12-13T12:48:11Z

## Focus
Identify why decision capture leaves answers queued when a Claude session works in a linked worktree and stops there, and trace the root each path uses.

## Actions Taken
1. Read the bound-packet implementation summary and decision record for the known limitation and its intended contract.
2. Compared the Claude prompt classifier, Stop hook project-root selection, and the spec-gate resolver.
3. Checked the Stop hook and core worktree tests, then traced the linked-worktree-capable lifecycle adapters and manual Save fallback.
4. Classified the parent packet pre-init mutation as outside this lineage's write boundary and skipped that mutation.

## Findings
1. **Gap 1 — linked-worktree auto-record.** The classifier takes payload.cwd before CLAUDE_PROJECT_DIR, so the gate state is rooted in the active worktree; resolveGuardPaths() then anchors state beneath the repository root it finds. The Stop hook reverses that precedence and takes CLAUDE_PROJECT_DIR before input.cwd. Its bound-packet check reads gate state from that selected project root, so a main-checkout environment value makes Stop miss the worktree's satisfied gate and leave answers queued. This matches the packet's recorded limitation. The proper fix is to centralize session project-root resolution and make the session payload's cwd authoritative for both gate and decision-capture state, with environment/process fallbacks only when it is absent. The selected root feeds pending-answer reads, gate validation, save-lock loading, decision writes, consumed-key writes, and the Stop nudge. Claude Stop is direct; Cursor sessionEnd, Devin Stop, and Pi shutdown proxy to the same compiled Stop adapter. Prove the fix with an end-to-end real linked-worktree Stop test where cwd names the worktree and CLAUDE_PROJECT_DIR names the main checkout: a bound gate and queued answer in the worktree must produce one worktree decision row while main-checkout state stays untouched; include the no-cwd fallback control. Existing Stop coverage exercises a symlinked root, not conflicting main/worktree roots. The value is high and the implementation risk is low to moderate; assign its final ordinal after comparing all eight fixes. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:19] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:174] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:878] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:939] [SOURCE: specs/hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet/implementation-summary.md:127] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts:1071] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/session-end.ts:38] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/devin/session-stop.ts:32] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/session-stop-context.ts:29]

## Questions Answered
- Gap 1: Which workspace root owns a bound spec packet when a session moves into a linked worktree, and what root do the Save and Stop paths read?

## Questions Remaining
- Which capability or runtime condition prevents DSH, OpenCode, Vibe, and Pi without a dialog from auto-binding a detected packet?
- Which prompt-intent and answer-provenance checks let one quoted path or an A/B/C menu answer bind an unrelated session?
- Which Cursor capture and agent-report wrapper checks are missing, and what shared hook contracts do they affect?
- Which path containment primitive is POSIX-specific, and which registration tests retain stale expected counts?

## Ruled Out
- The gate has no linked-worktree persistence path. The core writes a separate worktree-binding.json for linked worktrees and tests that later-session binding survives sweeps; the failure is Stop resolving a different repository root.
- A missing source dependency. An initial capture-core path guess failed, then file discovery located the actual queue implementation under .skilled/hooks/decision-capture/lib/capture-core.mjs; the follow-up read succeeded.

## Dead Ends
None. The competing root-selection paths identify the failing seam.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none; the current code paths agree with the recorded limitation.
- Missing dependencies: none after correcting the initial capture-core path.
- Partial success: phase_init late-init would write to the parent spec.md, outside the lineage. That mutation was skipped under the write boundary, and this conflict is recorded here. Research and lineage initialization completed.

## Sources Consulted
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:19
- .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:174
- .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:878
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:939
- .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts:1071
- .skilled/skills/system-spec-kit/runtime/hooks/cursor/session-end.ts:38
- .skilled/skills/system-spec-kit/runtime/hooks/devin/session-stop.ts:32
- .skilled/skills/system-spec-kit/runtime/hooks/pi/session-stop-context.ts:29
- specs/hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet/implementation-summary.md:127
- specs/hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet/decision-record.md:37
- .skilled/commands/speckit/save.md:15
- .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js:1051

## Assessment
- New information ratio: 1.0.
- Questions addressed: Gap 1 workspace-root selection and Stop/Save fallback.
- Questions answered: Gap 1 linked-worktree auto-record root mismatch.

## Reflection
- What worked and why: Comparing the prompt and Stop adapters exposed a precedence mismatch, and the core confirms the gate uses the repository root derived from that input.
- What did not work and why: One guessed capture-core path was stale; the repository file listing resolved it immediately.
- What I would do differently: Add the conflicting environment and payload roots to the real-worktree Stop regression, rather than relying on symlink-root coverage.

## Recommended Next Focus
Trace Gap 2 through the runtime capability checks and the detection call sites for DSH, OpenCode, Vibe, and Pi without a dialog.
