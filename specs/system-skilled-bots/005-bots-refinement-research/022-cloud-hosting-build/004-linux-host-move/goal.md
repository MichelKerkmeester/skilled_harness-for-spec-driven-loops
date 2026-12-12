---
title: "Goal: Phase 4: linux-host-move"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "linux host move goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/004-linux-host-move"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-004"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: linux-host-move

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let bots run unchanged on one always-on Linux VM, with chat delivery, GitHub events through the intake tunnel and a host check.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The host is one always-on Linux VM with zero inbound ports; the tunnel is its only public side. |
| D2 | macOS behaviour does not change: desktop delivery keeps osascript there. |
| D3 | Nothing here touches a real VM; the soak and the reboot drill are operator checks. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/delivery.vitest.ts tests/host-check.vitest.ts tests/systemd-backend.vitest.ts)` prints 0 failed.
- [ ] A golden `tunnel:intake` systemd unit exists under `runtime/tests/fixtures/systemd/`.
- [ ] `rg -n "Hosting on one Linux VM" .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints one line.
- [ ] The whole bots vitest suite reports 0 failed.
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
| Baseline | Pending | Recorded by the first setup task before any edit |
| Build | Pending | Built in worktree `*-r022-004` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The builder records any deviation from the directive here |
<!-- /ANCHOR:log -->
