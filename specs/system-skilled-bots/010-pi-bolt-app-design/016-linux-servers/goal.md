---
title: "Goal: Phase 16: linux-servers"
description: "The durable directive of phase 16 and the criteria that decide when it is done."
trigger_phrases:
  - "linux servers goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/016-linux-servers"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 016, both suites pass on Linux"
    next_safe_action: "None. A release of the Linux app waits for the operator"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "9181bdfa-f96c-4f6d-b8df-f453db3676c3"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 16: linux-servers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the bots app and runtime work on Linux servers as they do on macOS, proven by both suites there.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A failure is repaired where it is caused. A test changes only when the program is right. |
| D2 | The Linux app is one static file, so it starts on every distribution. |
| D3 | A command test drives the systemd route on Linux and the launchd route on macOS. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run` and `cargo test` in a Debian container with a user without root rights print no failed test.
- [x] The static app prints its version in an Alpine container, which has another C library.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/016-linux-servers --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/016-linux-servers/acceptance-criteria.md` prints nothing.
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
| Asked for | Done | Operator, 2026-12-25: "Make sure it works perfect on linux", "As most servers are linux" |
| Prebuilt app | Done | Operator, 2026-12-25: "Yes, add them". A release waits for its own yes |
| Build | Done | Commit `b0664f423dd`. Linux: runtime 6,088 passed, 0 failed, 44 skipped, app 1,961 passed, 0 failed, 2 ignored. macOS: runtime 6,121 passed, 0 failed, 11 skipped, app 1,961 passed, 0 failed, 2 ignored |

### Deviations and findings

| Item | Note |
|------|------|
| Two faults of the program | Two quick messages in one chat could be sent in the wrong order. Two refusals in one millisecond were both told, though the pause allows one |
| A test that ended every process of the account | `kill -TERM -14321` of procps 4.0.2 means `-1`. It stopped the container twice. The test now passes `--` first |
| A test that failed once on GitHub | Two requests shared a millisecond. Commit `eb9029dd0ee` repairs it, and `scratch/coarse-clock.cjs` now forces that case |
| Docker is updated | 4.103.0 since 2026-12-25, after the operator chose "Restart and update now" |
| The old repository name | The download checked the build against a name the repository no longer has. It uses the new one |
| Two copies of a design file | The CI step that compares them was red since they had drifted apart. They are equal again |
<!-- /ANCHOR:log -->
