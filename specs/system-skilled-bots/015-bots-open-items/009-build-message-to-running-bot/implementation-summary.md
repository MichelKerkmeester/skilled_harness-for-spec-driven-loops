---
title: "Implementation Summary: Build a message to a running bot"
description: "The state of the phase build message to running bot: landed on main with passing shards and open validation for the lead."
trigger_phrases:
  - "build message to running bot implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/009-build-message-to-running-bot"
    last_updated_at: "2026-12-27T00:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the phase record from code and log evidence"
    next_safe_action: "Lead runs validate.sh on this folder and ticks the validation boxes"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-build-message-to-running-bot"
      parent_session_id: null
    completion_pct: 90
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
| **Spec Folder** | 009-build-message-to-running-bot |
| **Completed** | Not yet |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An operator can now steer a running Pi bot. The verb is `bots steer <bot> --message <text>`. It also takes `--run-id` and `--follow-up` and `--conversation` and `--json`. The verb picks one live run first. It refuses when several runs live and no run id is named. It then lists the run ids. A refused steer writes nothing.

An accepted steer appends one human line to the named conversation. It writes one steer line beside the lease of the picked run. At most twenty lines pend per run. The verb and the runner each check the text for a stored secret before any send. A refusal names a fixed reason word. It never repeats a secret value.

The runner polls steer lines on its control tick. It polls before the early return for a bot with neither bound. Dispatch rewrites a known Pi print command to RPC shape. The receipt args carry `--mode rpc` once. No prompt stands in argv. The first stdin line is a prompt command with the initial prompt text. Dispatch holds stdin open in the audited runner. The stdout watcher credits a delivered steer only from a later user start. It closes stdin on the settled line after one last poll.

A delivered steer gets a delivered acknowledgment beside the lease. Every other steer gets one queued chat request at run end. That request carries the same conversation id. Its key is `chat:<message id>`. The drain renders the conversation block for it. A slash steer is not forwarded live. It falls back to the next run. A bot child call to the verb meets `child-write-refused` with nothing written.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Keep open flag and input ready callback in the async runner only |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts` | RPC argument rewrite and pure steer and settled line helpers |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts` | Steer file and selection and offset reader and acknowledgment writer |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | RPC transform and stdout watcher and delivered ids and final poll at settled |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Steer poll on the control tick and holder pass and fallback sweep |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | Module map rows name the steer request |
| `.skilled/bin/bots.cjs` | Steer verb and both usage lines and child refusal record |
| `.skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts` | CLI only record for steer |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt` | Golden help blocks refreshed |
| `.skilled/skills/system-skilled-bots/runtime/tests/steer.vitest.ts` | New stand-in cases for dispatch and runner behaviour |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-steer.vitest.ts` | New CLI cases for the verb |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit-steer-input.vitest.ts` | New cases for kept open stdin |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Workers built the parts in separate copies. A second model reviewed the build. The lead landed it on `main`. This copy sits at commit `359c7b07da2`. The GitHub logs in evidence ran on commit `dd2a3cf713b` with the same bots code. No test ran in this copy.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Pi first version only | The plan gives Pi source proof and a clean shutdown path on stdin end |
| Fallback enqueue | A late message stays useful in the next run with no loss |
| Narrow gate at read-only host runs with live steps | Only those runs register a holder and a sandboxed run registers none |
| One last poll at the settled line | A line that lands just before settled still gets offered to the program |
| Credit only from a later user start after a response | The late first user start carries the opening prompt and must not credit a steer |
| Stand-in cases in `steer.vitest.ts` and `cli-steer.vitest.ts` | The cases group by the new surface instead of the older dispatch and runner files |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Code checks named in `tasks.md` | `rg` lines stand at `executor-audit.ts:284` and `run-steps.ts:824` and `run-control.ts:218` and `dispatch.ts:335` and `runner.ts:3213` and `bots.cjs:331` |
| Type check | Ubuntu shard 1 log line 331 runs the runtime typecheck with no error line after it |
| Stand-in tests | Ubuntu shard 3 log line 714 shows `steer.vitest.ts` passed with 30 tests and macos shard 3 log line 843 shows the same file passed |
| CLI tests | Ubuntu shard 3 log line 1245 shows `cli-steer.vitest.ts` passed with 12 tests |
| Runner and CLI suites | Ubuntu shard 2 log line 1067 shows `run-control.vitest.ts` passed and line 1136 shows `cli-logic.vitest.ts` passed and ubuntu shard 3 log line 762 shows `runner.vitest.ts` passed |
| Help and owner suites | Ubuntu shard 1 log line 1443 shows `cli-verb-aliases.vitest.ts` passed and ubuntu shard 2 log line 893 shows `command-assets.vitest.ts` passed and line 1266 shows `cli-golden-output.vitest.ts` passed |
| One live run with Pi | The run read the message while it worked and followed it, `scratch/live-run.txt` |
| Acceptance rows | All ten rows in `acceptance-criteria.md` are `Met` with proof in the Verification cells |
| `validate.sh --strict` on this folder | Not run by this closer. The lead runs it and ticks the validation boxes |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Two checklist items stay open.** T007 names `rg` strings that print nothing in `runner.ts` and `request-drain.ts`. The final poll stands in `dispatch.ts:1837` instead. CHK-002 gives no timing proof that the stand-in cases stood before the first code change. CHK-012 finds refusal texts with no next step past the reason word. Manual verification has no record in this folder.
2. **Only Pi was proven live.** `scratch/live-run.txt` shows one real Pi run that read a message and followed it. Claude Code and Codex would each need a live run outside this phase.
<!-- /ANCHOR:limitations -->

---
