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
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase in worktree 735-r022-004"
    next_safe_action: "Coordinator review, merge and the whole suite on the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-004"
      parent_session_id: null
    completion_pct: 95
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

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/delivery.vitest.ts tests/host-check.vitest.ts tests/systemd-backend.vitest.ts)` prints 0 failed.
- [x] A golden `tunnel:intake` systemd unit exists under `runtime/tests/fixtures/systemd/`.
- [x] `rg -n "Hosting on one Linux VM" .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints one line.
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
| Baseline | Done | 18 targeted files at `3dde91c9091`: 738 passed, 0 failed. The brief bars the whole suite in a builder worktree |
| Build | Done | Worktree `735-r022-004`: 19 targeted files 756 passed, 0 failed after the golden rewrite, typecheck exit 0 |
| Whole suite | Open | The coordinator's gate at merge, so the fourth completion criterion stays open here |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | T001, T009 and CHK-021 name the whole suite. The builder brief forbids running it in a builder worktree, so the targeted files stand in and the coordinator runs the whole suite at merge |
| Files outside the table | `label.ts` (the `intake` tunnel label), `first-run-setup.ts` (wiring the host group into the walk), `bots.cjs` (`--port` and `--tunnel` on `schedule install tunnel:intake`), the golden CLI output, the schedule command assets, `USER-GUIDE.md` (a sentence that said the intake tunnel was the operator's own) and `tests/README.md` |
| `systemd-render.ts` unchanged | The unit is rendered from the job's property list, so the plist renderer's change is all the systemd side needed |
| Its own named tunnel | `tunnel:intake` runs `skilled-bots-intake`, not the WhatsApp `skilled-bots` tunnel: two connectors of one named tunnel would split its traffic between two listeners |
<!-- /ANCHOR:log -->
