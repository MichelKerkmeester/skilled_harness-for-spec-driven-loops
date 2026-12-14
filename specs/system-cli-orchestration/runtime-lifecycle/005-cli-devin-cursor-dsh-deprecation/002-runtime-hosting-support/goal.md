---
title: "Goal: Phase 2: runtime-hosting-support"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "runtime hosting support goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "deepseek-v4-1-flash"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-runtime-hosting-support"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: runtime-hosting-support

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Skilled's hook tree and tooling no longer check, launch, mirror or document Cursor, Devin or DeepSeek Harness.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Within each listed folder, this phase removes or cleans the runtime's files together, READMEs, assets and tests included, because the residue checker measures a folder path and `.skilled/hooks/cli-dispatch` stays phase 001's |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area hooks` prints `residue area=hooks hits=0` and exits 0
- [ ] The same checker with `--area tooling` prints `residue area=tooling hits=0` and exits 0
- [ ] `find .skilled/hooks -mindepth 2 -maxdepth 2 -type d \( -name cursor -o -name devin -o -name dsh \) -not -path './.skilled/hooks/cli-dispatch/*'` prints no line
- [ ] `.skilled/skills/system-spec-kit/runtime/hooks` lists no cursor, devin or dsh folder and `.skilled/skills/system-spec-kit/runtime/cli` lists no `dsh` folder
- [ ] The five suites named in `plan.md` section 5 report no failure outside the baseline recorded at phase start, minus the deleted cases
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support --strict --quiet` prints `RESULT: PASSED`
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
| Phase documents | Done | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and this directive authored |
| Initial inventory | Done | `--area hooks` printed `hits=2219` and `--area tooling` printed `hits=641` on 2026-12-13 |
| Hook adapter folders | Pending | 52 folders counted on 2026-12-13 |

### Deviations and findings

| Item | Note |
|------|------|
| Doctor and pre-commit baselines | Both suites ran past the 10-minute planning timeout, so T002 records their first run at phase start |
| hooks vitest baseline | The tree printed 15 failed and 490 passed of 505 over 9 files on 2026-12-13, all 15 failures in the Pi session-handover suite |
<!-- /ANCHOR:log -->
