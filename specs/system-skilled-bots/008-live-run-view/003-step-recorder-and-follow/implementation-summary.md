---
title: "Implementation Summary"
description: "bots show --follow prints each step of a run while it goes, with known secrets removed."
trigger_phrases:
  - "step recorder and follow implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/003-step-recorder-and-follow"
    last_updated_at: "2026-12-22T22:10:00Z"
    last_updated_by: "claude-code"
    recent_action: "Wrote the evidence of the step recorder and follow"
    next_safe_action: "Remove the scratch folder of the paid runs, then run the final gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-step-recorder-and-follow"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-step-recorder-and-follow |
| **Completed** | Built 2026-12-22, not closed: task T058 and the final gate are open |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now run `bots show <bot> --follow` in any terminal and see each thinking summary, tool call, result and file change of a run as it happens. Stored secrets are removed before a step is written.

### Phase 3: step-recorder-and-follow

A Codex, Claude Code or OpenCode run writes `events.jsonl` in its run folder. A worker thread reads the raw output, cleans it, cuts it and numbers it, so the stop button is never held up. `--jsonl` prints the file as it is. A bot run itself cannot call the command. Set `live_steps: false` to get the old command line and no steps file.

Codex now prints JSON, so it writes its final answer to a file of its own. A run whose answer cannot be read fails as `answer-unreadable` and is never retried. The check that refuses prompts and messages now also knows the lines of a stored secret that has several lines.

### Files Changed

`spec.md` section 3 lists every file. Paths without a leading folder stand under `.skilled/skills/system-skilled-bots/`.

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/run-steps.ts`, `run-steps-recorder.ts`, `run-follow.ts` | Created | Readers and cleaning, the worker and file, the follower |
| `runtime/lib/runner.ts`, `dispatch.ts`, `sandbox.ts`, `gateway.ts`, `run-record.ts`, `request-drain.ts` | Modified | Recording a run and keeping the Codex answer |
| `runtime/lib/definition.ts`, `repo-config.ts`, `stuck-judge.ts`, `tool-result-scan.ts`, `secret-matcher.ts`, `run-control.ts` | Modified | The switch, the Codex side effects and the secret forms |
| `.skilled/bin/bots.cjs` and the two `bots-status` YAML files | Modified | `show --follow` |
| `runtime/tests/` | Created and modified | Tests, sample streams and stubs |
| Four contract files, two closed specs and the hub documents | Modified | The shapes and the new command |

Later phases of the packet (Pi and Vibe steps, step search) add to the same files.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Four units were built, merged and reviewed. The review fixed three serious faults: a signal during the wait for the recorder could turn a finished run into `runner-killed`, the message of a broken Codex turn could park a question and two modules imported each other. Then one paid run per CLI proved the steps with real models. The last test runs are in the table below.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Steps are cleaned and written by a worker thread | Cleaning in the runner's own loop would hold up the stop button |
| Codex writes its final answer to a file, with the last message as the second source | Its output is now JSON. With neither source the run fails by name, so no question is lost |
| A signal that arrives only while the runner waits for the recorder keeps the outcome | Without steps the run would already have been closed as completed |
| `live_steps: false` in `bots/config.json` or `BOT.md` turns steps off | It gives exactly the earlier command line |
| Secrets of several lines get the same handling in the prompt check as in the output cleaner | The operator decided it (Q006) |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline before the first change, whole runtime suite | 3566 passed, 10 skipped, 1 failed of 3577. The failure was a timeout in `delegate.vitest.ts` that passes alone |
| Whole suite after the units were merged, four shards (merge report) | 3672 passed, 0 failed, 10 skipped of 3682 |
| 17 test files of this phase, run again on 2026-12-22 on the uncommitted tree | 17 files passed, 528 tests passed, 3 skipped, exit 0 |
| `npm run typecheck`, 22:44 | Exit 0 |
| `run-steps`, `run-steps-runner`, `run-follow` and `cli-follow` test files, run again at 23:18 | 4 files passed, 80 tests passed, exit 0 |
| `npm run typecheck`, 23:20 | Fails with one error in `tests/standing-permission.vitest.ts`, an untracked file of later work that is not part of this phase |
| `git diff --stat` on `system-deep-loop` and on `runtime/package.json` | Prints nothing |

### Paid Runs

One run per CLI, started by `../scratch/live-proof.sh`. The counts are the records that `bots show <bot> --follow --jsonl` printed. "First tool" is the time between the first `tool` record and `end`, by the runner's own clock.

| Bot | Run and model | Exit and end | Counts | First tool | Thinking |
|-----|---------------|--------------|--------|------------|----------|
| `live-codex` | `20261222T202948Z-2e239371`, `gpt-6-luna` | 5, `awaiting-decision` | run 1, task 1, say 2, tool 2, usage 1, end 1 | 4.7 s before the end | None. The run reported 0 thinking tokens |
| `live-claude` | `20261222T203000Z-d43f5442`, `claude-sonnet-5-5` | 5, `awaiting-decision` | run 1, task 1, thinking 2, tool 2, say 1, usage 1, end 1 | 5.7 s before the end | A summary, twice, with 233 thinking tokens |
| `live-opencode` | `20261222T205207Z-c053735c`, `openai/gpt-6-luna` | 5, `awaiting-decision` | run 1, task 1, tool 1, usage 2, say 1, end 1 | 3.9 s before the end | None. Both steps reported 0 thinking tokens |

Not measured: what Codex and OpenCode show when the model does think. In these two runs it did not.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Sandbox runs show their steps at the end.** E2B and Daytona return their output only then. A delegated cloud run writes no steps.
2. **No thinking text from Codex or OpenCode was seen.** Both paid runs reported 0 thinking tokens.
3. **A stopped run can lose its last steps.** It gives the recorder 500 ms, and what is left stands behind a gap.
4. **A child can cut its own file short.** The review found that a child that makes `events.jsonl` read only leaves no `end` record.
5. **The prompt check has edges.** The review found that half a line, a short line alone or one encoded line of a stored secret still passes. An ordinary line of 16 or more characters that a stored secret also holds is refused.
<!-- /ANCHOR:limitations -->

---


