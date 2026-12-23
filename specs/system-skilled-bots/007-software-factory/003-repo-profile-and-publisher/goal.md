---
title: "Goal: Repo profile and publisher"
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
    packet_pointer: "system-skilled-bots/007-software-factory/003-repo-profile-and-publisher"
    last_updated_at: "2026-12-22T22:07:39Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-22"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Repo profile and publisher

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Start each factory bot with nothing it does not need and turn a finished run into one checked commit on one pull request or a refusal with a reason word.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Merging and approving a pull request stay with a person. |
| D2 | The push names the exact commit id and never carries a force option. |
| D3 | A factory secret lives in the login keychain and a vault row with the backend `file` is refused. |
| D4 | A bot leaves the locked start only with `locked_start: false` in its `BOT.md` and the publisher refuses its work. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run tests/factory-` in `system-skilled-bots/runtime` exits 0 with one planted test for each guard rule and each row of the kill table.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/runtime` and in `system-deep-loop/runtime` exit 0 with no test lost against the count taken before the first edit.
- [ ] Tests show that read-only Claude runs and Codex bot runs start locked while Claude runs that may write and deep-loop Codex runs keep their commands.
- [ ] Tests show that a killed `publish` finishes on the next start with no second branch, commit, pull request or comment and no push token file left.
- [ ] `check` accepts the example profile in `factory/README.md` and that file names the App permissions and the command that stores the key in the keychain.
- [ ] Live and waiting for the operator: one hand-made `open` job and one `comment` job, each started twice on the scratch repository, leave one pull request and one comment.
- [ ] Live and waiting for the operator: `scratch/locked-launch.md` holds a `go` for the reviewer run and the reach run and one `lock-config` row.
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
| Code, tests and documents | Pending | Status in `spec.md` reads Draft |
| Live steps | Waiting | Needs the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
