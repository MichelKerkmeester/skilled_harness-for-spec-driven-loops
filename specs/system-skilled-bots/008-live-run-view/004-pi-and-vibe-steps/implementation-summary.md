---
title: "Implementation Summary"
description: "Pi and Vibe bots show their steps while they work and take the limits that two paid runs support."
trigger_phrases:
  - "pi and vibe steps implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/004-pi-and-vibe-steps"
    last_updated_at: "2026-12-22T14:06:35Z"
    last_updated_by: "builder"
    recent_action: "Lifted the limits the two paid runs support"
    next_safe_action: "Run the whole gate from the final state"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-pi-and-vibe-steps"
      parent_session_id: null
    completion_pct: 0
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
| **Spec Folder** | 004-pi-and-vibe-steps |
| **Completed** | Not closed, waits for the final gate |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can follow a Pi bot and a Vibe bot while they work, as you can the other three runtimes. Both kinds now also take a stall bound and Vibe takes an output cap.

### Phase 4: pi-and-vibe-steps

Vibe runs with `--output streaming`, so its log holds one JSON entry per step. The runner reads the final answer and a question from that stream. Pi keeps its command line. The recorder reads the session file Pi writes, from the size it had before the child started.

Two paid runs showed that both files grow while the bot works. `stall_minutes` is therefore allowed for `cli-pi` and `cli-mistral-vibe` and `max_output_mib` for `cli-mistral-vibe`.

### Files Changed

Paths start at `.skilled/skills/system-skilled-bots/` unless they start with `specs/`.

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/run-steps.ts` | Modified | Readers for Vibe and Pi |
| `runtime/lib/run-steps-recorder.ts` | Modified | Finds and follows the Pi session file |
| `runtime/lib/dispatch.ts`, `runtime/lib/run-record.ts` | Modified | Vibe stream argument, its answer reader and the format `vibe-stream` |
| `runtime/lib/runner.ts` | Modified | Pi start offset, stall rules and `answer-unreadable` for Vibe |
| `runtime/lib/definition.ts` | Modified | One set of refused kinds per limit |
| `runtime/tests/run-steps.vitest.ts`, `runtime/tests/definition.vitest.ts`, `runtime/tests/run-logic-review.vitest.ts`, `runtime/tests/fixtures/stub-executor/vibe-stub.cjs` | Modified | Tests and the Vibe stub |
| `USER-GUIDE.md`, `ARCHITECTURE.md`, `skilled-bot-creation/references/bot-definition.md`, `feature-catalog/runs/run-control-and-recovery.md` | Modified | The limits as they are now |
| `manual-testing-playbook/run-control/stall-watchdog-and-progress.md`, `manual-testing-playbook/manual-testing-playbook.md` | Modified | The external variant expects `max_output_mib-unsupported` |
| `assets/bot-template.txt` | Modified | Its comments still said both kinds write nothing until they end. The files table of `spec.md` does not name it |
| `specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md` | Modified | Where the steps of Pi and Vibe come from |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The readers and stall rules were built and tested with stubs. The operator then started one paid run per CLI with `../scratch/live-proof.sh`. The limits changed only after both runs were read. The test for the allowed keys failed before that change and passes after it.

Nothing is committed yet. The whole suite runs in the final gate.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One set of refused kinds per limit | The three limits no longer refuse the same kinds. Pi shows steps in its session file but not in `stdout.log`, so it can be judged for a stall and not capped |
| `stuck_repeats` stays refused for both | Pi prints no failed tool to stdout. The judge read the denied tool of the paid Vibe run as neither an error nor a success |
| `native` stays refused for all three | It shows nothing until it ends |
| Edit `bot-template.txt` too | AC-012 asks that no document keeps the old sentence |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `definition`, `run-logic-review`, `run-steps`, `run-control`, `runner-hardening`, `isolation` and `runner` suites | 300 passed, 1 failed, 1 skipped. The failure was the timing test `cleaning cost grows in line with the text` on a busy machine. `run-steps.vitest.ts` alone then gave 42 passed, 0 failed |
| `run-steps.vitest.ts` with the Vibe, Pi and `stall` tests | 18 passed, 24 skipped by the filter |
| `definition`, `run-logic-review` and `run-steps` suites, run again at the close | 118 passed, 0 failed |
| `npm run typecheck` | Exit 0 after the last code change of this phase. At the close it exits 2 with one error, in `tests/standing-permission.vitest.ts`, a new test of another builder for a function that does not exist yet |
| `rg 'write nothing until'` over the `.md` and `.txt` files of the skill | No hit |
| Whole suite | Waits for the final gate |

### Paid Runs

Both runs were asked to read three files one at a time. Times are the runner's own arrival times, in UTC.

| Fact | Pi, `gpt-6-luna` | Vibe, `deepseek-flash` |
|------|------------------|------------------------|
| Run | `20261222T204031Z-b2617fdc` | `20261222T205217Z-6b024f74` |
| Exit and end | 0, `completed` | 0, `completed` |
| Counts | run 1, task 1, thinking 4, tool 6, usage 4, say 1, end 1 | run 1, task 1, say 3, tool 4, thinking 3, end 1 |
| Thinking text arrived | Yes, twice as short headings (`text`). Twice `withheld` | Yes, three times in full (`text`) |
| Final answer came through | Yes, from stdout | Yes, from the stream. `bots runs show` prints it |
| Steps arrived before the end | Yes. First tool 13.4 s before `end` | Yes. First tool 8.7 s before `end` |
| Growth during the run | Records at six different times from 20:40:45.753 to 20:40:58.687 | Records at ten different times from 20:52:24.883 to 20:52:32.991 |
| Size of `stdout.log` | 59 bytes, the answer alone | 26,218 bytes |

Vibe tried one shell command first. Its approval policy denied it and the step shows as `denied`.

### Not Measured

- `bots show --follow` for Pi during the run. Its output file was written again at 21:51:59 local time, after the run. The times above come from `events.jsonl`. The follow file of the Vibe run was written during its run.
- A stall or an output cap that ends a real Pi or Vibe run. Only the tests show that.
- A long command, a file edit, a question to the operator and a reopened session with the real CLIs.
- A run in a sandbox. Pi with another provider than OpenAI and Vibe with another model.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A long command looks silent.** Pi and Vibe write a tool's result when the tool ends. Set `stall_minutes` longer than the longest command of the bot.
2. **Some runs are not judged for a stall.** These are a Pi run whose session file is never found, a Vibe run with `live_steps: false` and both kinds in a sandbox. The time budget still ends them.
3. **The Vibe log is larger.** It holds tool output and can hold the earlier text of a changed file, so a small `max_output_mib` is reached sooner.
<!-- /ANCHOR:limitations -->

---


