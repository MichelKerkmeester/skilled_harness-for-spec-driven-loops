---
title: "Goal: Phase 4: recipe-smoke-and-acceptance"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "recipe smoke and acceptance goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/004-recipe-smoke-and-acceptance"
    last_updated_at: "2026-12-13T08:27:23Z"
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
# Goal: Phase 4: recipe-smoke-and-acceptance

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Prove every shipped bots recipe survives one real run through the codex stub with the network off, and let an author check one bot against its own expected outcome, only when asked.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The smoke reads the recipe folders from disk and lives in its own test file. It never edits `recipe-gate.vitest.ts`, which the deep-loop track also edits. |
| D2 | The smoke never skips for want of a network guard. It uses `sandbox-exec`, then `unshare -rn`, then a Node preload guard, and prints which one ran. |
| D3 | A recipe that starts a `/deep:*` workflow is smoked for admission only. No output is compared with a recording. |
| D4 | An acceptance stub runs only through `bots run <id> --acceptance --yes`, after a cost line. No schedule, drain, chain, checker or create mode ever runs one. |
| D5 | Every test uses fakes: the stub executor on `PATH`, a fake secret, a 127.0.0.1 listener. No paid API, real credential, real message or real host. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/recipe-smoke.vitest.ts)` prints 0 failed, with one passing case per recipe folder and a `network-off:` line.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] Every row of `acceptance-criteria.md` reads `Met`.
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
| Phase planned | Done | Spec docs written 2026-12-13 against HEAD `3dde91c9091` |
| Baseline | Pending | Recorded by T001 before any edit |
| network-off probe | Pending | Recorded by T002, one result per mode |
| Build | Pending | Built in worktree `*-r024-004` |

### Deviations and findings

| Item | Note |
|------|------|
| Smoke file | The research scoped rank 12 to `recipe-gate.vitest.ts` and the test support. The plan uses a new `recipe-smoke.vitest.ts` instead, so the deep-loop track's edit of the gate's `SHIPPED` list cannot conflict with it. |
| Runtime change | The research said rank 12 needs no new `runtime/lib` seam, which holds. Rank 13 does need one: an optional prompt on the manual request, at the queued-prompt line in `runner.ts`. |
| `/doctor:bots` | The research named `/doctor:bots` or `bots run` as the runner of a stub. `/doctor:bots` stays read-only, so it only checks the stub's shape. |
<!-- /ANCHOR:log -->
