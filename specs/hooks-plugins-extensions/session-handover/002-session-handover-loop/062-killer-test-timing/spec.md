---
title: "Feature Specification: Phase 62: killer-test-timing"
description: "A CI run failed on the killer tests when a stalled test process read as an idle transcript. Nine tests in killer.test.cjs now carry explicit margins, so a CI run fails only when the killer is wrong and not when the machine stalls."
trigger_phrases:
  - "killer test timing"
  - "phase 62 killer test timing"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 62: killer-test-timing

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/822-killer-test-timing` |
| **Parent Spec** | ../spec.md |
| **Phase** | 62 of 62 |
| **Predecessor** | 061-hapimatic-lessons |
| **Successor** | None |
| **Handoff Criteria** | The killer test file prints tests 66, pass 66 and fail 0 with the nine explicit margins in place, and this packet validates strict. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 62** of the Keep the killer tests honest when the test process stalls specification.

**Scope Boundary**: The nine tests in `.skilled/hooks/session-handover/tests/killer.test.cjs` that a test-process stall can flip, plus the comments that state the margin rule. The repair does not change the `runKiller()` defaults or `lib/killer.cjs`, and it removes no assertion.

**Dependencies**:
- `.skilled/hooks/session-handover/lib/killer.cjs`, the killer under test, and the `runKiller()` helper in the same test file. `runKiller()` defaults to idleMs 300 with timeoutMs 3000.

**Deliverables**:
- Explicit margins on the nine tests at lines 836, 871, 903, 937, 1026, 1080, 2075, 2143 and 2209 of `killer.test.cjs`.
- Comments at the edit sites that state the margin rule.
- The stall and no-touch probe evidence from the first run and the stall proof from the second run, recorded in `tasks.md` and `implementation-summary.md`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A CI run failed on `killer times out on a journal folder whose newest segment keeps changing` with `Error: kill ESRCH` at `process.kill`, and a rerun of the same job went green. The cause is timing and not logic. `runKiller()` defaults to idleMs 300, the affected tests touch the transcript every 100 ms, and the killer polls every 100 ms and declares idle when the transcript mtime is unchanged for idleMs inside its timeoutMs deadline. A stall of about 200 ms stops the touches long enough for the out-of-process killer to declare idle and SIGTERM the target. The test then signals a process that no longer exists. The first repair run hardened five tests. A second run found four more tests the same stall could flip, and the operator asked on 2026-12-23 to do all other open work.

### Purpose
Give the nine stall-sensitive tests explicit margins, so a CI run fails on the killer tests only when the killer is wrong and not when the test process stalls.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node --test .skilled/hooks/session-handover/tests/killer.test.cjs
✔ killer removes its own lock when no contender claimed it (464.955667ms)
✔ killer hop cap leaves a re-armed record for the same handoff alone (245.496875ms)
✔ killer stale branch leaves a re-armed record for the same handoff alone (236.405459ms)
✔ killer records a timeout when the transcript vanishes while it waits (1222.69775ms)
ℹ tests 66
ℹ pass 66
ℹ fail 0
```
This is the second run's full file pass, exit 0. The run printed 66 test lines in all, and this block quotes the four tests the second run hardened plus the summary. The orchestrating session ran the file again after that and read tests 66, pass 66 and fail 0 once more.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Give the test at line 836 (`killer times out on an active transcript, unarms and releases its lock`) an explicit idleMs of 1500, below its default timeoutMs of 3000.
- Give the tests at lines 871 and 903 (the journal folder test that failed CI and the remaining-segment test) an explicit idleMs of 1500.
- Give both killers in the test at line 937 (`a second killer respects the lock held by the first killer`) an idleMs of 5000, above the default timeoutMs of 3000.
- Give the test at line 1026 (`killer leaves a lock that a contender claimed while it supervised`) an idleMs of 5000, above its timeoutMs of 1500.
- Give the test at line 1080 (`killer removes its own lock when no contender claimed it`) an idleMs of 5000, above its timeoutMs of 400, plus a target-alive assertion.
- Raise the deadline in the tests at lines 2075 and 2143 (the hop cap and stale branch re-arm tests) from `--timeout-ms 700` to `--timeout-ms 5000`, with `--idle-ms 200` kept.
- Give the test at line 2209 (`killer records a timeout when the transcript vanishes while it waits`) an idleMs of 2000, below its default timeoutMs of 3000.
- Add the comments at the edit sites that state the margin rule.
- The first run hardened the five tests at lines 836, 871, 903, 937 and 1026. The operator asked on 2026-12-23 to do all other open work, so the second run hardened the four tests at lines 1080, 2075, 2143 and 2209.

### Out of Scope
- Changing the `runKiller()` defaults or `lib/killer.cjs` - the repair changes test call sites only.
- Removing or weakening any assertion - none was removed or weakened.
- Committing the change - the working tree holds the edit uncommitted.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/tests/killer.test.cjs` | Modify | Explicit margins on nine tests plus the margin comments. 17 insertions and 8 deletions. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/hooks/session-handover/tests/killer.test.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The nine stall-sensitive tests carry explicit margin values that a stall cannot flip: idleMs 1500 where transcript changes must keep the target alive, idleMs 5000 in the lock tests where the timeout path must be deterministic, a 5000 ms deadline in the two in-process re-arm tests, and idleMs 2000 in the vanish test. | `git diff` on `killer.test.cjs` shows idleMs 1500 at the `runKiller()` calls in the tests at lines 836, 871 and 903, idleMs 5000 at lines 937 (both killers), 1026 and 1080, `--timeout-ms 5000` at lines 2075 and 2143, and idleMs 2000 at line 2209. |
| REQ-002 | No assertion is removed or weakened and the `runKiller()` defaults stay untouched. | The diff holds 17 insertions and 8 deletions in `killer.test.cjs` only, all of them margin arguments, the margin comments and one added target-alive assertion at line 1080. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The full test file passes with the margins in place. | `node --test .skilled/hooks/session-handover/tests/killer.test.cjs` exits 0 and prints tests 66, pass 66 and fail 0. |
| REQ-004 | A stall that ended the target before the change no longer fails the journal folder test. | The first run's stall probe (a 900 ms busy loop in the line 871 test) printed EXIT:1 with `Error: kill ESRCH` at the old idleMs and EXIT:0 with pass 1 at idleMs 1500. |
| REQ-005 | The journal folder test still proves something when nothing touches the transcript. | The first run's no-touch copy (touchTimer removed, idleMs 1500) printed EXIT:1 with `Error: kill ESRCH`, so the killer declares idle at 1500 ms and signals. |
| REQ-006 | This packet validates strict. | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` on this folder with `--strict` prints RESULT: PASSED. |
| REQ-007 | A 1200 ms stall that failed all four newly hardened tests at their old values no longer fails them. | The second run's stall probe (a 1200 ms busy loop at the hurt moment in each of the four tests) printed exit 1 with pass 0 and fail 4 at the old values, and exit 0 with pass 4 and fail 0 at the new values under the identical stall. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/hooks/session-handover/tests/killer.test.cjs` exits 0 with tests 66, pass 66 and fail 0.
- **SC-002**: The nine edited tests pass, and the deadline still governs how long each test runs.
- **SC-003**: `validate.sh` on this packet with `--strict` prints RESULT: PASSED.
- **SC-004**: The known limits stay recorded as open: the margins hold for a stall of about one second and a much longer stall can still flip a test, the in-process residual risk stays, and the CI run on the landed commit is still open.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The `runKiller()` defaults in the test harness (idleMs 300, timeoutMs 3000) | A future default change silently moves every test that relies on them | The nine repaired tests now name their margins explicitly, so a default change no longer moves them |
| Risk | A stall longer than the new margins still ends the target | A very slow CI machine can still fail a test | The margins tolerate a stall of about one second. A much longer stall can still flip a test. That means the machine stalls, not that the killer is wrong |
| Risk | idleMs 5000 above timeoutMs means the lock tests never exercise the idle branch | The idle path loses coverage in those tests | That is the intent. A lock test asserts the lock, and the timeout path is now deterministic |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- The CI run on the landed commit is still open. This packet does not claim it passed.
<!-- /ANCHOR:questions -->

---
