---
title: "Goal: Cloud hosting build for system-skilled-bots"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cloud hosting build goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive and the loop decision"
    next_safe_action: "Run the loop: build-001, build-002, build-003 and build-006 are ready first"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Cloud hosting build for system-skilled-bots

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make system-skilled-bots work like a hosted coding agent on one always-on Linux VM, with headless logins, recorded cost and App-authored pull requests, and every later stage of the cloud hosting research built and switched off.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Cap: at most 3 rounds. No-progress exit: stop, report every open item and finding as a follow-up in the parent spec.md, and leave unmerged branches in place. |
| D2 | Build and review items write only their own worktree `*-r022-NNN`, never this checkout; only the coordinator's merge items change this checkout. |
| D3 | The host is one always-on Linux VM. The hosted model is Claude Code cloud sessions plus scheduled tasks. GPT runs only on the GPT provider, never DevPass. No executor gets a bypass or skip-permission mode. |
| D4 | Operator-only actions (a VM, a GitHub App, terms, secrets, any spend) are not loop items; children build against stubs and fakes until the operator acts. |
| D5 | Ranks 10, 11 and 12 ship switched off; the operator's named trigger turns each on. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-vendor-sandbox-spike | `001-vendor-sandbox-spike/goal.md` |
| 002-headless-executor-logins | `002-headless-executor-logins/goal.md` |
| 003-run-cost-capture | `003-run-cost-capture/goal.md` |
| 004-linux-host-move | `004-linux-host-move/goal.md` |
| 005-host-deploy-routine | `005-host-deploy-routine/goal.md` |
| 006-github-app-tokens | `006-github-app-tokens/goal.md` |
| 007-push-and-pr-step | `007-push-and-pr-step/goal.md` |
| 008-vendor-sandbox-delegate | `008-vendor-sandbox-delegate/goal.md` |
| 009-approval-narrowing | `009-approval-narrowing/goal.md` |
| 010-credential-gateway | `010-credential-gateway/goal.md` |
| 011-egress-allowlist | `011-egress-allowlist/goal.md` |
| 012-team-roles | `012-team-roles/goal.md` |
| 013-shared-state-lease | `013-shared-state-lease/goal.md` |
| 014-executor-bridge | `014-executor-bridge/goal.md` |
| 015-own-run-sandboxes | `015-own-run-sandboxes/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build` prints `"stop":"done"`.
- [ ] The HEAD of each worktree `*-r022-001` to `*-r022-015` is an ancestor of HEAD in the `679-bots-claude-code-dark-match` worktree.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` reports 0 failed in the `679-bots-claude-code-dark-match` worktree.
- [ ] `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` both exit 0.
- [ ] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build --strict --recursive` prints `RESULT: PASSED` on every line.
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
| Packet planned | Done | Fifteen children and `loop.md` written 2026-12-12; `loop.cjs check` prints `ok:true` |
| Loop | Pending | First ready items: build-001, build-002, build-003, build-006 |

### Deviations and findings

| Item | Note |
|------|------|
| Wave 4 built switched off | The research starts ranks 10 to 12 only on a named trigger; the brief asks for every rank to be planned. Decision D011 records the trade |
<!-- /ANCHOR:log -->
