---
title: "Goal: Container disk warning"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/001-container-disk-warning"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-001-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Container disk warning

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The host check says no before data is lost, and says which volume to mount.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The check warns and never stops a run or an install. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run tests/host-check.vitest.ts` in `.skilled/skills/system-skilled-bots/runtime` passes with a case each for `overlay`, `fuse.fuse-overlayfs`, `fakeowner` and btrfs at `/` in a container. Evidence: host-check.vitest.ts:184 and :191 and :198 and :209 hold the four cases and the file passed with 20 tests at Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1114 and Bots-runtime-vitest-suites--macos-latest--1-.log:1377.
- [x] In a container without a volume `bots setup --check` prints `host:state-root` as failed, and with a named volume as done. Evidence: scratch/t006-no-volume.txt:22 prints failed without a volume and scratch/t007-named-volume.txt:22 prints done for ext4 on the named volume.
- [x] The failed row names a mounted volume as the fix. Evidence: host-check.vitest.ts:219 expects the mounted volume fix and scratch/t006-no-volume.txt:22 prints it.
- [x] `npm run typecheck` in `.skilled/skills/system-skilled-bots/runtime` exits 0. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:330 runs typecheck and :333 starts the next group under bash -e.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/001-container-disk-warning --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Approval of the build | Done | The operator approved the build of all open bots work on 2026-12-26 |
| Build | Done | Landed in commit `d30b210516b` and recorded in `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
