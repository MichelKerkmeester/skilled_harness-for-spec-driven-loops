---
title: "Goal: Phase 4: per-part-cursor"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "per part cursor goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/004-per-part-cursor"
    last_updated_at: "2026-12-13T02:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the part cursor and recorded the gates"
    next_safe_action: "Coordinator review, merge and the whole-suite gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: per-part-cursor

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A long message that fails part way resumes at the part that failed and sends nothing twice.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The queue stays at-most-once: an uncertain part is `unknown`, never resent. |
| D2 | v1 entries migrate at read time only; nothing rewrites an entry until its state changes. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "part cursor"` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t migration` exits 0.
- [x] `npx vitest run --no-coverage tests/queue-property.vitest.ts` exits 0.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | baseline on `BASE` = `f8cef094476` (the integration head holding 001, 002, 003 and 005): the 9 channel test files 294 passed, exit 0, and the 5 more files that import the changed modules 275 passed, exit 0. `npm run typecheck` exit 0 |
| Measured behavior | Done | measured: re-run 2026-12-13 on `BASE`. Same three findings with line drift from the merged siblings: the field at line 77 (was 75), the one-entry comment at line 1003 (was 875), the `parts` search exit 1 |
| Drain time | Inconclusive | drain time of one pass over 500 one-part entries with an in-memory transport, five rounds per process, `BASE` and the build interleaved: `BASE` medians 1465, 3444 and 11285 ms, build medians 1674 and 4991 ms. Load average was 5 to 16 from parallel builders, so the spread between runs of one build is larger than 10% and NFR-P01 cannot be settled here. A one-part entry makes the same two entry writes as before |
| Build | Done | Schema 2 with `parts`, read-time migration, `SendCursor` on the four network transports, resume from the first part that did not land, derived `platformMessageIds` |
| Final gates | Done | The 14 targeted files on the final state: 583 passed (569 plus 14 new), exit 0. `npm run typecheck` exit 0. The six drain defect tests fail on `BASE`'s library files |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The tasks name `npx vitest run --no-coverage` for the baseline and the close. The builder brief forbids the whole suite in a build worktree, because parallel full runs filled the disk, and the coordinator runs it once at merge. This build ran the 14 files that touch or import the changed modules before and after. The fourth completion criterion above waits for that merge gate |
| A crash between two parts | NFR-R01 says the next drain resumes without a duplicate. A drain that dies after a part lands leaves the next part marked `sending`, because it cannot know whether that post went out, so the sweep ends it and the entry `unknown` and posts nothing. The landed parts stay recorded and nothing is posted twice. Resuming there would break decision D1 |
| A stale listed copy | Found while building: the drain sent from its listed copy of an entry, so another drain's landed parts between the list and the claim would have been posted again. The drain now takes the entry as the claim re-read it. A test fails without that line |
| Review | No P0 or P1. Seven P2 findings closed in the follow-up commit, listed in `implementation-summary.md` under Review fixes. NFR-R01 is amended to the at-most-once ending (decision P007) |
| Error flags with a cursor | With a cursor, a transport's error describes the failing part only. So a 429 or a plain refusal after landed parts is now a back-off or `failed`, where before it was `unknown`. A send with no cursor keeps the old flags |
<!-- /ANCHOR:log -->
