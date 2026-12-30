---
title: "Tasks: Phase 4: live-lookup-on-every-runtime"
description: "Tasks for the live lookup test on five runtimes and the repairs it led to."
trigger_phrases:
  - "live lookup on every runtime tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: live-lookup-on-every-runtime

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the live harness (`scratch/hop.sh`). Verify: a run ends with `finished <runtime>`.
- [x] T002 [P] Write the scorer (`scratch/score.mjs`). Verify: it prints `lookupReplyHasFact` and `answered` for a finished run.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

`H` is `.skilled/hooks/session-handover`. `S` is `.skilled/hooks/shared`.

- [x] T003 Start helper scripts with Node under a compiled Pi (`H/pi/session-handover.ts`, `.skilled/hooks/goal/pi/goal-context.ts`, `.skilled/skills/system-spec-kit/runtime/hooks/pi/lib/claude-hook-adapter.ts`, `.skilled/skills/system-skilled-advisor/hooks/lib/skill-advisor-cli-fallback.ts`). Verify: `rg -c "versions.bun"` prints a count for each file.
- [x] T004 Pair Vibe tool calls with their results (`S/session-readers/vibe.mjs`). Verify: `node --test S/tests/session-readers/vibe-reader.test.mjs` reports 0 failed.
- [x] T005 Offer the lookup when a note names no folder (`H/lib/relaunch-core.cjs`). Verify: the test "claim prints the history lookup section when the note names no folder" passes.
- [x] T006 Leave the injected instruction file out (`S/session-readers/codex.mjs`). Verify: `node --test S/tests/session-readers/injected-text.test.mjs` reports 0 failed.
- [x] T007 Read Codex's own session id and refuse another (`H/bin/session-handover.cjs`). Verify: the test "prepare refuses a session id that is not the running Codex session" passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run three counted handovers per runtime (`scratch/hop.sh`). Verify: `node scratch/score.mjs <run>` prints `answered` true for each.
- [x] T009 Run the affected suites on Linux. Verify: every failure also occurs without this change or passes when run alone.
- [x] T010 Update the hook documents (`H/handoff-protocol.md`, `H/runtime-behavior.md`, `S/session-readers/README.md`, `.skilled/commands/speckit/handoff.md`). Verify: `rg -n CODEX_THREAD_ID .skilled/commands/speckit/handoff.md` prints lines.
- [x] T011 Align the code with the style rules (`H/lib/relaunch-core.cjs`, `H/bin/session-handover.cjs`). Verify: `rg -c resolveOperatorInstruction .skilled/hooks/session-handover` prints nothing.
- [x] T012 Raise the hang limit of the wrapper tests (`H/tests/skilled-loop-wrapper-harness.cjs`). Verify: the full handover suite on Linux reports 0 failed.
- [x] T013 Correct the documents the alignment review names. Verify: `node .opencode/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` prints `0 broken`.
- [x] T014 Route both missed handover questions (`.skilled/skills/system-spec-kit/graph-metadata.json`). Verify: `node .skilled/bin/skill-advisor.cjs advisor_recommend` names `system-spec-kit` first for each, and the routing test files report 0 failed.
- [x] T015 Make two plugin test files independent of load and environment (`.opencode/plugins/tests/`). Verify: `AI_SESSION_CHILD=1 node --test` on each file reports 0 failed.
- [x] T016 Remove the unused import. Verify: `npm --prefix .skilled/skills/system-spec-kit/runtime run check` exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Each runtime has three counted live runs that pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



