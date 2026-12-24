---
title: "Implementation Summary"
description: "Nine killer tests in killer.test.cjs now carry explicit margins, so a CI run fails on the killer tests only when the killer is wrong and not when the test process stalls. The full file passes 66 of 66."
trigger_phrases:
  - "killer test timing implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/062-killer-test-timing"
    last_updated_at: "2026-12-23T22:13:41Z"
    last_updated_by: "documenter"
    recent_action: "Recorded the second run that hardened the four remaining stall-sensitive tests"
    next_safe_action: "Operator reviews the diff and commits it, and watches the CI run on the landed commit"
    packet_purpose: "Purpose: Keep the killer tests honest when the test process stalls, so a CI run fails only when the killer is wrong."
    blockers: []
    key_files:
      - ".skilled/hooks/session-handover/tests/killer.test.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-062-killer-test-timing"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "The CI run on the landed commit is still open."
    answered_questions:
      - "The test at line 1080 could pass even when a stall ended its target. Hardened in the second run with idleMs 5000 and a target-alive assertion."
      - "The tests at lines 2075, 2143 and 2209 could also fail on a stall. Hardened in the second run after the operator asked on 2026-12-23 to do all other open work."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 062-killer-test-timing |
| **Completed** | 2026-12-23 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A CI run failed on the killer tests because a stalled test process read as an idle transcript. Nine tests in `.skilled/hooks/session-handover/tests/killer.test.cjs` now name their margins explicitly, so a CI run fails only when the killer is wrong and not when the machine stalls. The full file passes 66 of 66.

### Phase 62: killer-test-timing

`runKiller()` defaults to idleMs 300 with timeoutMs 3000, and the killer polls the transcript mtime every 100 ms. The affected tests touch the transcript every 100 ms, so a stall of about 200 ms stops the touches long enough for the out-of-process killer to declare idle and SIGTERM the target. The test then signals a dead process and fails with `Error: kill ESRCH`. That is what the CI run hit on `killer times out on a journal folder whose newest segment keeps changing`, and a rerun went green because the stall did not repeat.

The first repair run gave five tests explicit idleMs margins. The operator asked on 2026-12-23 to do all other open work, so a second run hardened the four tests the first run left open. The three tests that prove transcript changes keep the target alive take idleMs 1500, below the default timeoutMs of 3000. The lock tests take idleMs 5000, above their timeoutMs, so they always exit by timeout. The two in-process re-arm tests take a 5000 ms deadline instead of 700 ms, with idleMs 200 kept. The vanish test takes idleMs 2000, below its default timeoutMs of 3000. Comments at the edit sites state the rule. No assertion was removed or weakened, the `runKiller()` defaults are untouched, and the diff is 17 insertions and 8 deletions in one file.

| Test (line in `killer.test.cjs`) | Old value | New value |
|------|------------|------------|
| `killer times out on an active transcript, unarms and releases its lock` (836) | idleMs 300 (default) | idleMs 1500, below the default timeoutMs 3000 |
| `killer times out on a journal folder whose newest segment keeps changing` (871) | idleMs 300 (default) | idleMs 1500, below the default timeoutMs 3000 |
| `killer keeps watching the remaining segment after the first one is removed` (903) | idleMs 300 (default) | idleMs 1500, below the default timeoutMs 3000 |
| `a second killer respects the lock held by the first killer` (937) | idleMs 300 (default), both killers | idleMs 5000, both killers, above the default timeoutMs 3000 |
| `killer leaves a lock that a contender claimed while it supervised` (1026) | idleMs 300 (default) | idleMs 5000, above its timeoutMs 1500 |
| `killer removes its own lock when no contender claimed it` (1080) | idleMs 300 (default) | idleMs 5000, above its timeoutMs 400, plus a target-alive assertion |
| `killer hop cap leaves a re-armed record for the same handoff alone` (2075) | `--idle-ms 200 --timeout-ms 700` | `--idle-ms 200 --timeout-ms 5000` |
| `killer stale branch leaves a re-armed record for the same handoff alone` (2143) | `--idle-ms 200 --timeout-ms 700` | `--idle-ms 200 --timeout-ms 5000` |
| `killer records a timeout when the transcript vanishes while it waits` (2209) | idleMs 300 (default) | idleMs 2000, below the default timeoutMs 3000, `waitForExit(killer, 2500)` unchanged |

The reasons for the four second-run changes. In the line 1080 test a stall stops the 100 ms touch timer, and with idleMs 300 below the 400 ms deadline the killer read the frozen transcript as idle and SIGTERMed the target. The lock was still released by its owner, so every old assertion passed while the target was dead. IdleMs above the deadline makes the idle branch unreachable. In the tests at lines 2075 and 2143 `main()` runs in the test process and `waitForIdle` loops on `Date.now() < deadline`. A stall past 700 ms exited the loop into the timeout branch, which disarmed the still-original record and never ran the re-arm stub. Idle still fires at about 200 ms, so the tests stay fast (245 ms and 236 ms in the suite run). In the line 2209 test the unlink had to land within 300 ms of killer boot at idleMs 300 or the killer signaled instead of timing out. The library ends the killer at vanish plus one 100 ms poll plus the 1000 ms `TRANSCRIPT_MISSING_GRACE_MS`, about 1100 to 1200 ms, so the 2500 ms wait suffices.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/session-handover/tests/killer.test.cjs` | Modified | Explicit margins on nine tests plus the margin comments. Made by the two repair runs and uncommitted. 17 insertions and 8 deletions. |
| `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/062-killer-test-timing/` | Created | This packet. |
| `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/spec.md` | Modified | Phase map row 62. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The first run edited the five call sites and proved the change four ways. It ran the full file (EXIT:0, tests 66, pass 66, fail 0). It ran a stall probe with a 900 ms busy loop in the journal folder test: the old idleMs failed with `Error: kill ESRCH` and the new idleMs 1500 passed. It ran a no-touch copy with the touchTimer removed: the killer declared idle at 1500 ms and signaled, so the test still proves something. It probed the line 1080 test under a 900 ms stall and ran 91 stall runs across the in-process tests.

The operator then asked on 2026-12-23 to do all other open work. The second run hardened the four remaining tests and proved them. It ran the full file (EXIT:0, tests 66, pass 66, fail 0). It ran a stall probe with a 1200 ms busy loop at the hurt moment in each of the four tests: the old values exited 1 with pass 0 and fail 4, and the new values exited 0 with pass 4 and fail 0 under the identical stall. The diff grew to 17 insertions and 8 deletions. The orchestrating session ran the file again after the second run and read tests 66, pass 66 and fail 0 once more. Nothing was committed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Name margins explicitly at the nine call sites instead of changing the `runKiller()` defaults | The defaults serve the other tests in the file, and a default change would move tests the repair did not examine. |
| Use idleMs 1500 below timeoutMs where changes must keep the target alive | The test still proves that touches keep the target alive, and a stall up to about one second no longer reads as idle. |
| Use idleMs 5000 above timeoutMs in the lock tests | A lock test asserts the lock, so the timeout path is the deterministic one and no stall can flip the first killer into signaling. |
| Raise the deadline to 5000 ms in the two in-process re-arm tests | A stall past 700 ms exited the wait loop into the timeout branch, which disarmed the record and never ran the re-arm stub. |
| Give the vanish test idleMs 2000 | With idleMs 300 the unlink had to land within 300 ms of killer boot or the killer signaled instead of timing out. |
| Harden the four remaining tests in a second run | The operator asked on 2026-12-23 to do all other open work. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Full file run by the second run (`node --test .skilled/hooks/session-handover/tests/killer.test.cjs`) | PASS, EXIT:0, tests 66, pass 66, fail 0 |
| The four tests hardened by the second run in that run | PASS, 464.955667 ms, 245.496875 ms, 236.405459 ms and 1222.69775 ms |
| Final run checked by the orchestrating session | PASS, tests 66, pass 66, fail 0 |
| Second run stall probe at the old values (1200 ms busy loop at the hurt moment in each of the four tests) | FAIL as expected, EXIT:1, pass 0 and fail 4 |
| Second run stall probe at the new values (identical 1200 ms stall) | PASS, EXIT:0, pass 4 and fail 0 |
| Full file run by the first run | PASS, EXIT:0, tests 66, pass 66, fail 0, duration_ms 45051 |
| Full file run by this packet after the first run | PASS, EXIT:0, tests 66, pass 66, fail 0, duration_ms 44254.615416 |
| First run stall probe at the old idleMs 300 (900 ms busy loop in the line 871 test) | FAIL as expected, EXIT:1, `Error: kill ESRCH` at `process.kill`, pass 0 and fail 1 |
| First run stall probe at the new idleMs 1500 | PASS, EXIT:0, pass 1 and fail 0, 3083.269875 ms |
| First run no-touch copy at idleMs 1500 | FAIL as expected, EXIT:1, `Error: kill ESRCH`, pass 0 and fail 1, so the killer still declares idle and signals without touches |
| First run line 1080 probe under a 900 ms stall | killer-signal true, target alive false, test passes 3 of 3, so no old assertion observed the target. The second run added the target-alive assertion |
| First run in-process tests under stalls | 91 stall runs, 0 failures at the first run's stall sizes. The second run's 1200 ms stall did fail two of them at their old values, which is why they were hardened |
| Working tree scope | `git diff --stat` prints 1 file changed, 17 insertions and 8 deletions in `killer.test.cjs` only |
| `validate.sh` on this packet with `--strict` | PASS, RESULT: PASSED |
| CI run on the landed commit | OPEN, not claimed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The margins hold for a stall of about one second.** A much longer stall can still flip a test. The vanish test at line 2209 keeps about 700 ms of headroom between a worst-case delayed unlink and its 2000 ms idle window.
2. **A residual risk stays in the in-process five.** A pause inside the killer's poll body between its deadline check and idle check could still declare idle. Not reproducible in 91 runs and not reachable by a busy-loop stall, but not provably impossible.
3. **The CI run on the landed commit is still open.** This packet does not claim it passed.
4. **The repair is uncommitted.** The working tree holds the test edit, and no commit names the verified state, so the tasks carry their evidence inline instead of a VERIFIED_AT marker.
<!-- /ANCHOR:limitations -->

---
