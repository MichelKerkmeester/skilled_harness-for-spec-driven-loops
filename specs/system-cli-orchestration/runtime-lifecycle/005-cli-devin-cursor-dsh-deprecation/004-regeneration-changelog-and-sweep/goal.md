---
title: "Goal: Phase 4: regeneration-changelog-and-sweep"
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
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/004-regeneration-changelog-and-sweep"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "5c2a7f10-004d-4a0e-9a11-747dec1d3f00"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Phase 4: regeneration-changelog-and-sweep

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Every derived layer, changelog entry and residue check for the Devin, Cursor and DeepSeek Harness removal is rebuilt from its source, recorded and verified so the parent packet can close.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Regenerate every derived artifact with its own generator; never hand-edit a served copy, contract, index or graph |
| D2 | Write one changelog entry per touched skill at the next version in its own folder, and keep every released entry as written |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/bin/compiled-route-sync.cjs --check` prints `all ... served copies match their authored files` and exits 0, and `--verify` prints `move-simulation OK: all 8 hubs resolve; 0 reads under .opencode/specs`
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`
- [ ] `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs --check --quiet` exits 0
- [ ] `python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_graph_compiler.py --validate-only` prints `VALIDATION PASSED: all metadata files are valid`, and `rg -c '"cli-devin"' .skilled/skills/system-skilled-advisor/runtime/scripts/skill-graph.json` prints 0
- [ ] `test -f .skilled/changelog/skilled/v4.2.3.0.md && test -f .skilled/skills/system-cli-orchestration/changelog/v2.1.4.0.md && test -f .skilled/skills/system-deep-loop/changelog/v2.3.0.4.md && test -f .skilled/skills/system-spec-kit/changelog/v2.18.1.0.md && test -f .skilled/skills/system-skilled-advisor/changelog/v2.1.4.0.md && test -f .skilled/skills/system-skilled-bots/changelog/v1.0.1.0.md` exits 0, and `for f in .skilled/changelog/skilled/v4.2.3.0.md .skilled/skills/system-cli-orchestration/changelog/v2.1.4.0.md .skilled/skills/system-deep-loop/changelog/v2.3.0.4.md .skilled/skills/system-spec-kit/changelog/v2.18.1.0.md .skilled/skills/system-skilled-advisor/changelog/v2.1.4.0.md .skilled/skills/system-skilled-bots/changelog/v1.0.1.0.md; do python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py "$f" || exit 1; done` exits 0
- [ ] `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area all` prints `residue area=all hits=0` and exits 0
- [ ] `for s in deep-loop bots advisor cli-dispatch hooks speckit doctor git-hooks sk-git-hooks; do node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/suite-gate.cjs "$s" || exit 1; done` prints nine `new_failures=0` lines, and `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation --recursive --strict --quiet | head -1` prints `RESULT: PASSED`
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
| Planning docs authored | Done | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and `goal.md` written on 2026-12-13 |
| Strict validation | Done | `validate.sh ... --strict --quiet` printed `RESULT: PASSED` |
| Derived layers regenerated | Pending | `node .skilled/bin/compiled-route-sync.cjs --check` |
| Changelog entries written | Pending | The six paths named in `spec.md` section 3 |
| Residue sweep | Pending | `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area all` |
| Independent review | Pending | `../scratch/review-round-<n>.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Implementation summary scaffold | Its unfilled value tokens were replaced with pending-state text so strict validation passes before the phase runs. The summary makes no implementation claim. |
| Generated metadata | `repair-derived.cjs --apply` refreshed `description.json` and `graph-metadata.json` after the planning docs were authored, as the spec-authoring card directs. |
<!-- /ANCHOR:log -->
