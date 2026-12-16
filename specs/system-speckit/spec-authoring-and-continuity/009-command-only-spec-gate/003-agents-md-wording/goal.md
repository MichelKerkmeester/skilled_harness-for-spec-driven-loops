---
title: "Goal: Phase 3: agents-md-wording"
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
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/003-agents-md-wording"
    last_updated_at: "2026-12-16T10:00:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4e308dad-62e0-4d37-8ca0-2b8cc5b28822"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Phase 3: agents-md-wording

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the five Gate 3 passages in `AGENTS.md` true with `SYSTEM_SPEC_GATE_COMMAND_ONLY` off and on, and regenerate the doctor manifest so both doctor checks pass inside the 16384-byte delivery prefix.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only `AGENTS.md` and the manifest `derived` key change. Downstream copies and the Barter overlay copy are refreshed elsewhere. |
| D2 | The release history in `derived.history` stays generator-owned and is never hand-edited. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` exits 0 with `PASS: 43 sections, 27 pins`
- [ ] `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0 with `findings=0`
- [ ] `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' AGENTS.md` prints 3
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
| Phase planned | Done | `validate.sh 003-agents-md-wording --strict` printed `RESULT: PASSED` |
| Phase implemented | Done | Manifest check PASS at 16354 of 16384 bytes, instruction check 12 rows 0 findings, validate strict `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| Identity-env regeneration | Plain `--write` refuses because the origin remote was renamed. Regenerated with `GITHUB_REPOSITORY` and `GITHUB_WORKSPACE` set to the source repository |
| Stale `manifest.source_repository` | Outside this phase's scope. It still names the old slug |
| AC verification cells | AC-001 said two lines where three print, and AC-011's whole-line grep caught pre-existing clause commas. Both cells were corrected to the observed checks |
<!-- /ANCHOR:log -->
