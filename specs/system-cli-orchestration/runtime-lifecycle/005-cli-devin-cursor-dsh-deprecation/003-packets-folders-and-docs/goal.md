---
title: "Goal: Phase 3: packets-folders-and-docs"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packets folders and docs goal"
  - "phase 3 packets folders and docs goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/003-packets-folders-and-docs"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-packets-folders-and-docs"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: packets-folders-and-docs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Skilled ships five executors and five runtimes, and no live document names Devin, Cursor or DeepSeek Harness.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The five surviving modes are `cli-opencode`, `cli-claude-code`, `cli-codex`, `cli-pi` and `cli-mistral-vibe`; no other mode joins them |
| D2 | Derived hub surfaces are regenerated with their own scripts, never hand-shaped row by row |
| D3 | The five surviving `cli-*` packets keep their own dispatch contracts; this phase removes names from them and changes no behavior |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area docs` prints `residue area=docs hits=0` and exits 0
- [ ] `ls -d .devin .cursor .dsh .skilled/skills/system-cli-orchestration/cli-{devin,cursor,deepseek-harness}` prints `No such file or directory` six times
- [ ] `node -e "console.log(require('./.skilled/skills/system-cli-orchestration/mode-registry.json').modes.length)"` prints `5`
- [ ] `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-cli-orchestration` prints `3b: mode-registry.json declares 5 modes` and `OK: parent-skill-check`
- [ ] `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py --package system-cli-orchestration` prints `PASS: 0 violations`
- [ ] `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-cli-orchestration/manual-testing-playbook` prints `violations=0`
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
| Planning docs authored | Done | This packet's `validate.sh --strict --quiet` printed `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| `implementation-summary.md` filled | The plan said to leave it untouched, but strict validation at `Status: Planned` treats its scaffold tokens as errors. It was filled as a planning record that claims no delivery, following the repository's planned-packet convention |
| Derived metadata repaired | `repair-derived.cjs --apply` re-derived `graph-metadata.json` (synopsis, status, source fingerprint) and normalised the packet pointer. `description.json` kept its folder label |
<!-- /ANCHOR:log -->
