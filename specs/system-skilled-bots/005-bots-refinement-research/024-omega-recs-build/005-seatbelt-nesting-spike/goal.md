---
title: "Goal: Phase 5: seatbelt-nesting-spike"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "seatbelt nesting spike goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 5: seatbelt-nesting-spike

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Learn on macOS, with stub executors only, whether a seatbelt write-confining wrapper can let a gate-only bot kind write inside its roots and nowhere else, and ship that wrapper off by default only if it can.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The build runs no real executor and no model. The live per-kind nesting probe is the operator's step, and no acceptance row needs it. |
| D2 | The wrapper lives at the bots dispatch seam. Neither `executor-audit.ts` nor `executor-config.ts` is edited, and `posture.ts` keeps reading only `sandboxSurface` and the preventive flag from deep-loop. |
| D3 | The `seatbelt` key in `bots/config.json` is `off` unless set to `required`. With it absent, every verdict and command line is as before. |
| D4 | `required` fails closed: off macOS or with no `sandbox-exec`, a gate-only write posture is refused, never run unconfined. |
| D5 | Only cli-claude-code, cli-opencode, cli-devin and cli-pi may be wrapped, only for `workspace-write`. Kinds that sandbox themselves are never wrapped. |
| D6 | A home path joins the per-kind writable table only from probe evidence. Settings files, `.git/hooks` and `.git/config` stay denied. |
| D7 | If the spike cases fail, ADR-001 says stop and the ship half is not built. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/seatbelt.vitest.ts)` prints 0 failed with no darwin case skipped. Evidence: 0 failed in the 2026-12-21 whole suite. The one skipped case is the timing case.
- [x] `decision-record.md` holds ADR-001 with a Status, a ship or stop verdict and a probe table with a row per kind. Evidence: ADR-001 reads Accepted with a ship verdict, and the live run of 2026-12-21 filled the rows.
- [x] On ship, the posture, dispatch and repo-config suites print 0 failed and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0. Evidence: the three files passed in the 2026-12-21 whole suite, `npm run typecheck` exit 0.
- [x] `git diff --name-only | rg 'system-deep-loop'` prints nothing. Evidence: commits `a5a04df3ded`, `2eb14589a30` and `20fba1382dc` touch no `system-deep-loop` file.
- [x] Every row of `acceptance-criteria.md` reads `Met`, or `Waived` by ADR-001. Evidence: every row in `acceptance-criteria.md` reads Met.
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
| Phase planned | Done | Spec docs written 2026-12-13. A planning probe in a temp folder showed confinement, exit 71 on nesting, equal pids and the `/tmp` symlink trap (spec Measured Behavior) |
| Baseline | Done | Before any edit, from the worktree root with a throwaway HOME and state root: `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` printed `Test Files 3 passed (3)` and `Tests 77 passed (77)`, 0 failed, exit 0. `npm --prefix $R run typecheck` exited 0 on Node v26.13.0. Host: `sw_vers -productName` printed `macOS` and `/usr/bin/sandbox-exec` is executable |
| Build | Done | Built in its own numbered worktree off this branch: the wrapper, the `seatbelt` key, the posture and dispatch wiring, and ADR-001's ship verdict with the spike cases recorded there. The live per-kind run is the row below |
| Operator probe | Done 2026-12-21 | All three remaining kinds start, do not nest and are confined. OpenCode and Pi need home paths, see the probe table in `decision-record.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Wrapper seam | The research put the edit in deep-loop's `executor-audit.ts`. At HEAD the bots dispatch seam rewrites the command before the audited spawn, so the plan keeps the edit bots-side |
<!-- /ANCHOR:log -->
