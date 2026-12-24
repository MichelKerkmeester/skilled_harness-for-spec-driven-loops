---
title: "Tasks: Phase 62: killer-test-timing"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "killer test timing tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 62: killer-test-timing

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

The repair is uncommitted, so no commit names the verified state. The Verify clauses carry the evidence inline and no task appends a VERIFIED_AT marker.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the working tree diff and both repair run reports and confirm the repair touches one file (`.skilled/hooks/session-handover/tests/killer.test.cjs`). Verify: `git diff --stat` on the file printed 1 file changed, 17 insertions and 8 deletions, and `git status --short` lists no other hooks file.
- [x] T002 Confirm the nine edited tests and their old and new values against the diff (`.skilled/hooks/session-handover/tests/killer.test.cjs`). Verify: `git diff` shows idleMs 1500 added in the tests at lines 836, 871 and 903, idleMs 5000 on both killers in the test at line 937, idleMs 5000 beside timeoutMs 1500 in the test at line 1026, idleMs 5000 beside timeoutMs 400 plus a target-alive assertion in the test at line 1080, `--timeout-ms 5000` with `--idle-ms 200` kept in the tests at lines 2075 and 2143, and idleMs 2000 in the test at line 2209. Every old idleMs value was the `runKiller()` default of 300, and the old deadline in the two in-process tests was 700 ms.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Give the nine stall-sensitive tests explicit margins and add the margin comments (`.skilled/hooks/session-handover/tests/killer.test.cjs`, edits made by the two repair runs and recorded here). Verify: `git diff` shows the margin arguments at the nine tests, the margin comments and the added target-alive assertion at line 1080, and no assertion removed.
- [x] T004 Harden the four tests the first run left open, after the operator asked on 2026-12-23 to do all other open work (`.skilled/hooks/session-handover/tests/killer.test.cjs`, edit made by the second run and recorded here). Verify: the second run report records idleMs 5000 plus the target-alive assertion in the test at line 1080, `--timeout-ms 5000` with `--idle-ms 200` kept in the tests at lines 2075 and 2143, and idleMs 2000 with `waitForExit(killer, 2500)` unchanged in the test at line 2209.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Rerun the full test file from the repository root (`.skilled/hooks/session-handover/tests/killer.test.cjs`). Verify: the second run's `node --test .skilled/hooks/session-handover/tests/killer.test.cjs` exited 0 and printed tests 66, pass 66 and fail 0, and the orchestrating session ran the file again after that and read 66 pass and 0 fail once more.
- [x] T006 Record the stall proofs from both runs (`implementation-summary.md`). Verify: the first run report records the 900 ms stall probe at the old idleMs (EXIT:1, `Error: kill ESRCH`, pass 0 and fail 1) and at idleMs 1500 (EXIT:0, pass 1 and fail 0), and the no-touch copy at idleMs 1500 (EXIT:1, `Error: kill ESRCH`). The second run report records the 1200 ms stall probe at the old values (exit 1, pass 0 and fail 4) and at the new values under the identical stall (exit 0, pass 4 and fail 0).
- [x] T007 Fill the parent phase map row for phase 62 (`../spec.md`). Verify: `git diff` on the parent spec.md shows the row for 62 naming nine tests with status Complete, and the handoff row from 061-hapimatic-lessons still in place.
- [x] T008 Refresh the metadata pair with the repository script (`description.json` and `graph-metadata.json`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/dist/graph/migrate-generated-json.js --only specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/062-killer-test-timing` exited 0 and reported the folder migrated.
- [x] T009 Rebuild the trigger index with the repository command (`.skilled/skills/system-spec-kit/runtime/data/trigger-index.json`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` exited 0 and `git status --short` lists the regenerated index and its sidecar fixtures.
- [x] T010 Validate this packet strict (`.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/062-killer-test-timing --strict` prints RESULT: PASSED.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
