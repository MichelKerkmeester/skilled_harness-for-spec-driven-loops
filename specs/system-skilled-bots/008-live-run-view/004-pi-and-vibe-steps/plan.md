---
title: "Implementation Plan: Phase 4: pi-and-vibe-steps"
description: "Add Pi and Vibe to the step recorder of phase 003. Vibe streams its history on stdout. Pi appends to its session file."
trigger_phrases:
  - "pi and vibe steps plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: pi-and-vibe-steps

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript run by `tsx`, one CommonJS test stub |
| **Framework** | None. Bots runtime libraries, Pi 1.11.0, Vibe 3.2.4 |
| **Storage** | `events.jsonl` in the run folder, read-only tail of the Pi session file |
| **Testing** | Vitest in `runtime/`, `tsc` typecheck |

### Overview
Vibe gets `--output streaming`, so its `stdout.log` becomes one JSON entry per line and the recorder of phase 003 reads it like the other streams. Pi keeps its command line and the recorder tails its session file instead of `stdout.log`. Tests use stubs. Two paid runs check the real CLIs before any limit is lifted.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 003 passes strict validation and its `run-steps` tests pass
- [ ] Baseline of `npm test` and `npm run typecheck` in `runtime/` is written down

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npm test` and `npm run typecheck` in `runtime/` exit 0 with no new failure against the baseline
- [ ] Docs updated (spec/plan/tasks and the files table)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Reader per runtime.

Paths: `B` is `.skilled/skills/system-skilled-bots/runtime/lib`. Line numbers are those at commit 88e52e0408b. Phases 001 and 003 move them.

### Key Components
- **Vibe reader** (`B/run-steps.ts`): one stream entry to records. `message` with role `assistant` gives `say`. Other roles give nothing. `reasoning` gives `thinking`: `text` if set, else the joined `summary` as form `summary`, else form `withheld`. `effect` gives `tool`, or `plan` when `detail.kind` is `todo`. State `completed` is `ok`, but `display.success` false is `failed`. `failed` is `failed`, `blocked` and `skipped` are `denied`, anything else is `ended`. `shell` output comes from `state.output.output`. `file_edit` builds a patch from `oldString` and `newString` or from each of `changes`. `file_write` gives the path only. `previousContent` is never read. Other known types (`checkpoint`, `notice`, `callback`, `agent_result`) give nothing.
- **Pi reader** (`B/run-steps.ts`): entries of type `message`. Role `assistant` gives `thinking` (`redacted` or empty is `withheld`), `say`, one `running` `tool` per `toolCall` block and a `usage` with scope `step`. Ids are `<entry id>:<block index>` and the tool call id. A `stopReason` of `error`, `aborted` or `length` adds a `note`. Role `toolResult` closes the tool by `toolCallId`: `isError` gives `failed`, `details.patch` gives the file patch, else the text content is the output. No exit code is guessed. Roles `system` and `user` and all other entry types give nothing and are not counted as unread.
- **`run` record**: the recorder writes it at start for both kinds. A reopened Pi file is read past its header, so the header cannot be the trigger.
- **Pi session lookup** (`B/run-steps-recorder.ts`): `findPiSessionFile(home, cwd, sessionId)` returns the file in `<home>/.pi/agent/sessions/--<path>--/` whose name ends in `_<sessionId>.jsonl`, or null. `<path>` is the real path of `cwd` without its first separator, with `/`, `\` and `:` turned into `-`. The recorder calls it each tick until it finds the file.
- **Vibe argument and answer** (`B/dispatch.ts`): add `--output streaming` where phase 003 adds the arguments of the other kinds, next to `withSessionArgs` (lines 329 and 1351). `readVibeStreamFinalText(output)` returns the joined text blocks of the last assistant `message` whose `outcome.type` is not `discarded`, or null. Phase 003 gives `outputFormat` with the one value `codex-json`. Add the value `vibe-stream` to that type in `dispatch.ts` and in `run-record.ts`, let `withLiveStepArgs` return it for Vibe and let `runAnswerText` call the new reader for it. Null then means `answer-unreadable`, so the rule in `runner.ts` that fails a clean `codex-json` run without an answer must also cover `vibe-stream`. `finalAnswerText` does not change, because the login probe reads plain text through it.
- **Recorder input** (`B/run-steps-recorder.ts`): `startStepRecorder` of phase 003 takes `stdoutLog`. Add one optional field for the Pi source with the home folder, the working folder, the session id and the start offset. Without it the recorder reads `stdoutLog` as before.

### Data Flow
Vibe: child to `stdout.log`, recorder tail, Vibe reader, redaction and cutting, `events.jsonl`. Pi: child to its session file, the same recorder tail on that file, Pi reader, the same steps.

### Stall rules (`B/runner.ts`)
1. Before `dispatchHeadless` (line 2809), for a Pi run that reopens a session, look up the file and keep its size as the start offset. Read it on the main thread. A worker could start after Pi appended.
2. In the control timer (lines 2710 to 2757), for Pi, add the session file size to the growth test. Keep the output ceiling on the `stdout.log` size alone. Do not judge a stall until the file was seen, and count from that moment.
3. Set `stallMs` to null for Vibe without the streaming argument and for Pi or Vibe with a sandbox provider on. Those children write nothing until they end.

### What must not change
The Pi command line. The Vibe export check (`B/dispatch.ts`, `validateVibeCompletion` call, and `keepVibeExport`). The run cost of both kinds. The session id rule (`sessionIdFor`). The login probe. The deep-loop files. The `events.jsonl` shapes.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `finalAnswerText` | Returns raw stdout for text kinds | unchanged, the login probe uses it | `npx vitest run tests/dispatch.vitest.ts` |
| `runAnswerText` of phase 003 | Reads the answer by the recorded format | update for `vibe-stream` | T007 test |
| `readRunAnswer` in `runner.ts` | Reads old logs for `runs show` | update through the recorded format | T007 test with a text log |
| `scanRunOutput` in `runner.ts` | Redacts `stdout.log` | update only if T009 fails | T009 test |
| `scanToolResults` | Says `no-tool-results-in-stream` for text kinds | unchanged result, also for `vibe-stream`. Any other reason would block a standing grant | `npx vitest run tests/tool-result-scan.vitest.ts` |
| Provider outage check in `executor-audit.ts` | Reads stderr and error-like stdout lines | unchanged. A 429 on stderr still counts | `npx vitest run tests/dispatch.vitest.ts` |
| `STALL_UNJUDGED_KINDS` in `definition.ts` | One set refuses three keys (lines 767 to 793) | split after the live check | T016 |
| Sandbox dispatch in `sandbox.ts` | Builds its own command | follow what phase 003 did for sandboxed runs | `npx vitest run tests/sandbox.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the names of phase 003 and the baseline. Implementation adds the Vibe path and then the Pi path. Verification runs the two paid runs, then lifts the limits, then runs the whole gate.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Vibe and Pi readers: one happy path and one edge case each | Vitest, entries written inline |
| Integration | Vibe question, unreadable answer, switch off, Pi tail, resume offset, missing file, secret, stall rules | Vitest with `buildCommand` children and the Vibe stub |
| Manual | One paid run per CLI, by the lead | `bots run` and `bots show --follow` on a scratch checkout |

`scratch/live-view/samples/sample-pi.jsonl` holds `--mode json` events, not session entries. Write the Pi test input from `docs/session-format.md` of the installed Pi.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 003 | Internal | Yellow, not built yet | This phase cannot start |
| Pi 1.11.0 and Vibe 3.2.4 logins | External | Green, not tested here | No live check, so no limit is lifted |

No new npm package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a Pi or Vibe run ends with a wrong result or is ended by a lifted limit while it works.
- **Procedure**: set `live_steps: false` for a fast stop of the Vibe argument and the steps. To undo the code, revert the commits of this phase. A `BOT.md` that set a newly allowed limit must drop that key first.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 003 | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close and phase 006 |
<!-- /ANCHOR:phase-deps -->

---

<!-- ANCHOR:effort -->
## L2: EFFORT ESTIMATION

| Phase | Complexity | Estimated Effort |
|-------|------------|------------------|
| Setup | Low | 3 tasks |
| Implementation | Med | 10 tasks |
| Verification | Med | 13 tasks, two of them paid runs |
| **Total** | | **26 tasks** |
<!-- /ANCHOR:effort -->

---

<!-- ANCHOR:enhanced-rollback -->
## L2: ENHANCED ROLLBACK

### Pre-deployment Checklist
- [ ] `git status` in the worktree shows no file of this phase that the files table does not name. Phase 005 may have changes there too
- [ ] `live_steps: false` gives the Vibe arguments of today

### Rollback Procedure
1. Set `live_steps: false` in the repository config.
2. Remove `stall_minutes` and `max_output_mib` from Pi and Vibe bots.
3. Revert the commits of this phase.
4. Run `npm test` in `runtime/`.

### Data Reversal
- **Has data migrations?** No
- **Reversal procedure**: none. Old code ignores `events.jsonl`.
<!-- /ANCHOR:enhanced-rollback -->
