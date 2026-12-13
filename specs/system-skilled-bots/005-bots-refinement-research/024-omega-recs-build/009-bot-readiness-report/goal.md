---
title: "Goal: Phase 9: bot-readiness-report"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bot readiness report goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report"
    last_updated_at: "2026-12-13T08:27:42Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: bot-readiness-report

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let an operator see, for every bot of a checkout and before any run is refused, each thing that keeps it from running unattended and the command that fixes it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The report only joins checks bots already has. No readiness rule is copied into the new module. |
| D2 | The report is read-only: it writes no file, spends no executor call and runs no probe or fix. |
| D3 | No secret value is read or shown. The secret leg reads the vault index and the keychain program path only. |
| D4 | It ships as `bots status --ready` with its own JSON document. `bots status` and `bots status --json` without it stay unchanged. |
| D5 | The host leg is the 022/004 `host` group, read as it is merged, so this phase waits for that merge. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/readiness.vitest.ts)` prints 0 failed, with one case per gap kind.
- [ ] A stored fake secret value appears in no readiness output, and the state root is unchanged after a read, both pinned by passing tests.
- [ ] `bots status --ready` exits 1 while any gap is open and 0 once none is, pinned by a passing CLI test.
- [ ] The targeted suites in `plan.md` section 2 print 0 failed and typecheck exits 0.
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
| Phase planned | Done | Spec docs written 2026-12-13 from HEAD `3dde91c9091` |
| 022/004 merged | Pending | T001 checks it and records the host check's name |
| Baseline | Pending | Recorded by T002 before any edit |
| Build | Pending | Built in its own numbered worktree off `worktrees/679-bots-claude-code-dark-match` |

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research named an amendment to 022/004. The parent packet made it this child instead, which keeps 022/004's scope as written. |
| Level | `recommend-level.sh --loc 550 --files 11` recommends Level 1. The packet stays Level 2 as scaffolded, because it reads the vault and extends a CLI contract. |
<!-- /ANCHOR:log -->
