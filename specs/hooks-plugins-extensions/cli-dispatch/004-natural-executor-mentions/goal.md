---
title: "Goal: Natural executor mentions in the Pi dispatch gate"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "natural executor mentions goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/cli-dispatch/004-natural-executor-mentions"
    last_updated_at: "2026-12-16T09:05:17Z"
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
# Goal: Natural executor mentions in the Pi dispatch gate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A Pi operator who asks for an executor the way a person would, such as `use Claude Code` or `have codex review it`, gets that dispatch, while paths, quotes, negations and talk about the hooks still never authorize one.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A single bare word (`claude`, `codex`, `opencode`, `pi`, `vibe`) authorizes only right after an intent verb. Multi-word names authorize wherever a canonical name does. Operator choice, 2026-12-16, with broad verb coverage |
| D2 | Canonical `cli-*` tokens keep today's behavior exactly |
| D3 | Implementation runs on DeepSeek V4.1 Flash at max through cli-pi, one change per brief, with no native Claude agents |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx tsx scratch/probe.ts` prints `mismatches=0/22` and exits 0
- [x] The two dispatch suites print `2 passed` with a test count above 384 and no failures
- [x] `rg -n "Name the matching executor" .skilled/hooks/cli-dispatch .skilled/skills/system-cli-orchestration` prints nothing
- [x] `validate.sh <packet> --strict` prints `RESULT: PASSED`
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
| Baseline | Done | Probe `mismatches=9/22`, suites `384 passed (384)` |
| Briefs 1 to 5 | Done | Each diff read and rerun by the conductor. Final: probe `mismatches=0/22`, suites `Tests  428 passed (428)`, `git diff --check` exit 0, stale grep empty |
| Natural executor mentions build | Done | probe 0/22, suites 428/428, validate --strict PASSED |

### Deviations and findings

| Item | Note |
|------|------|
| Playbook code span | Brief 5 nested backticks inside a single-backtick span on both `- Prompt:` lines. The conductor fixed it inline to a double-backtick span |
| Route | cli-mistral-vibe refuses anything but `vibe 3.2.1` and 3.2.4 is installed, and cli-opencode escalates on 2.5.1 against its 2.3.2 pin, so the DeepSeek work runs through cli-pi `opencode-go/deepseek-v4.1-flash --thinking max` |
<!-- /ANCHOR:log -->
