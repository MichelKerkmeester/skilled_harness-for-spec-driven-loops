---
title: "Goal: Upgrade and rollback test"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/006-upgrade-and-rollback-test"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-006-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Upgrade and rollback test

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Before a release we know that a host with open work survives the update and the way back.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The drill judges and never repairs. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node .skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs --from v4.2.2.2` exits 0 on Linux with seven kinds of data in its report. Evidence: the loop step trial-drill is verified in loop-state.jsonl on 2026-12-26 and its check runs `upgrade-drill.cjs --from v4.2.2.2` in a Debian container. The drill refuses to pass without all seven kinds, listed in Bots-upgrade-and-rollback-drill-on-Linux.log:530-543.
- [x] With one changed schema number in a scratch copy it exits 1 and names the kind. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:561-567 shows the seven planted fault cases passing and upgrade-drill.vitest.ts:135-145 asserts exit 1 with the kind named.
- [x] Its report has two rows for each kind on the way back, one with and one without the backup. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:530-543 shows one rollback-without-backup row and one rollback-with-backup row for each kind.
- [x] With `--image` it exits 0 on two images with the same volumes. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:569 shows the two image case passing and upgrade-drill.vitest.ts:214-228 asserts exit 0 on two images over the same volumes.
- [x] The drill job in `bots-runtime.yml` is green within ten minutes. Open until the operator approves a push. Evidence: GitHub run 52014112671 on commit dd2a3cf713b ran the drill job in 6 minutes 57 seconds and it passed.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/006-upgrade-and-rollback-test --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Build | Done | Landed in the loop step land-drill, the job is green in GitHub run 52014112671 on commit dd2a3cf713b |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
