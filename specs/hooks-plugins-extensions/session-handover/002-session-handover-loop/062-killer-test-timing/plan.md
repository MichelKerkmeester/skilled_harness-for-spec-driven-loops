---
title: "Implementation Plan: Phase 62: killer-test-timing"
description: "Add explicit margins to nine tests in one test file, keep every default and every existing assertion untouched, and prove the margins with the full file run plus the stall probes from both repair runs."
trigger_phrases:
  - "killer test timing plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 62: killer-test-timing

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (CommonJS), Node.js |
| **Framework** | The node:test runner over repository hook tests |
| **Storage** | Plain files in a per-test tmp sandbox |
| **Testing** | `node --test` |

### Overview
Two repair runs add explicit margins to nine tests in `.skilled/hooks/session-handover/tests/killer.test.cjs`, plus comments that state the margin rule. The first run hardened five tests. The operator asked on 2026-12-23 to do all other open work, so the second run hardened the four tests the first run left open. idleMs 1500 sits below the default timeoutMs of 3000 where transcript changes must keep the target alive. idleMs 5000 sits above the timeoutMs in the lock tests, so they always exit by timeout. The full file run proves 66 pass and 0 fail, and the stall probes from both runs prove what the margins change.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `node --test .skilled/hooks/session-handover/tests/killer.test.cjs` prints `tests 66`, `pass 66` and `fail 0`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Test call-site margins. No library change.

### Key Components
- **Nine test call sites in `killer.test.cjs`**: carry an explicit margin so a test-process stall cannot flip them.
- **Comments at the edit sites**: state the rule that idleMs stays below timeoutMs where changes must keep the target alive and above it for lock or record tests.

### Data Flow
A test starts a target and a touch timer that updates the transcript mtime every 100 ms, then runs the killer out of process. The killer polls the mtime every 100 ms and declares idle when it is unchanged for idleMs inside the timeoutMs deadline. A larger idleMs means a stall must last longer before the killer reads the transcript as idle and signals the target. The two in-process re-arm tests run `main()` in the test process, so their timeoutMs deadline is the margin that a stall cannot push past.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup reads the working tree diff and both repair run reports. Implementation records the nine margins the diff carries. Verification reruns the test file, records the second run's stall proof and validates this packet.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run `node --test .skilled/hooks/session-handover/tests/killer.test.cjs` from the repository root and read the pass and fail counts. The first run proved its margin with a 900 ms stall probe against the old and new idleMs and with a no-touch copy of the journal folder test. The second run proved its four margins with a 1200 ms busy-loop stall at the hurt moment in each test: the old values printed pass 0 and fail 4, and the new values printed pass 4 and fail 0 under the identical stall. Those probe outputs are recorded in `tasks.md` and `implementation-summary.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Node.js. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a CI run fails on one of the nine tests with the margins in place. Remove the margin arguments and the comments from `.skilled/hooks/session-handover/tests/killer.test.cjs`. The change is uncommitted, so the working tree diff holds the whole repair.
<!-- /ANCHOR:rollback -->

---
