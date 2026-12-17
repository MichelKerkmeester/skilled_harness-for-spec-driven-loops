---
title: "Goal: Command-only spec gate flag"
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
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate"
    last_updated_at: "2026-12-16T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Met all five completion criteria after phase 006 closed"
    next_safe_action: "None. The epic is Complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "670c1523-e1d2-4c31-8b60-b2560370f240"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Command-only spec gate flag

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Ship one opt-in switch, `SYSTEM_SPEC_GATE_COMMAND_ONLY`, under which ordinary turns never raise Gate 3 and each spec-kit command asks for and binds its own folder in its setup, off in the Skilled source and on in sandboxes and the Barter coder.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No tracked Skilled file turns the switch on. The source default stays off, and sandboxes turn it on by environment or by their own `hook-flags.env`. |
| D2 | The hook only suppresses. It does not detect slash commands, and each command's own setup asks for the folder. |
| D3 | `SYSTEM_SPEC_GATE_ENFORCE` keeps its process-environment-only reading, and the switch never changes how it is read. With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The answer binders keep accepting a folder answer with the switch on. |
| D4 | Every reworded passage stays true with the switch off and on, and no command gains a second folder-binding step. |
| D5 | The scope is five runtimes: Claude Code, Codex, OpenCode, Pi and Mistral Vibe. Hermes is out, because it was removed. |
| D6 | Barter changes go through its overlay sources and `/doctor:overlay` with the operator's yes. No push happens without the operator's go-ahead. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-hook-core-flag | `001-hook-core-flag/goal.md` |
| 002-flag-registry-and-docs | `002-flag-registry-and-docs/goal.md` |
| 003-agents-md-wording | `003-agents-md-wording/goal.md` |
| 004-command-wording | `004-command-wording/goal.md` |
| 005-runtime-tests | `005-runtime-tests/goal.md` |
| 006-sandbox-and-barter-rollout | `006-sandbox-and-barter-rollout/goal.md` |
| 007-alignment-fixes | `007-alignment-fixes/goal.md` |
| 008-deep-loop-phased-folder | `008-deep-loop-phased-folder/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate --recursive --strict` prints `RESULT: PASSED`
- [x] `node --test tests/hooks/*.test.mjs` run from `.skilled/skills/system-spec-kit/runtime` exits 0 with `# fail 0`
- [x] `node --test .vibe/plugins/repo-guards/tests/spec-gate.test.mjs` and `env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node .opencode/plugins/tests/system-spec-gate.test.cjs` each exit 0
- [x] `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0
- [x] `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` prints nothing, and `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1' barter/ai-speckit/overlays/framework/hooks/hook-flags.env` prints one line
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
| Phase plan authored | Done | Seven children planned, phase 007 added for the alignment fixes |
| Phases 003 and 004 closed, 005 part done | Done | 003 and 004 validate strict RESULT: PASSED, Claude 18/18 Codex 19/19 OpenCode 17/17 |
| Epic closed | Done | Phase 006 closed on 2026-12-16. Recursive strict validate printed RESULT: PASSED for the parent and all seven children, hooks tests 236 pass 0 fail 3 skipped, Vibe 9/9, OpenCode 17/17, agents-md-check STATUS=OK findings=0, and the Barter flag is on at pin d6b07b99438 |

### Deviations and findings

| Item | Note |
|------|------|
| Delivery helpers instead of `gate3EmissionBlocked()` | That helper also guards the two answer binders, so phase 001 checks the switch in the three delivery helpers directly and leaves the binders accepting. |
<!-- /ANCHOR:log -->
