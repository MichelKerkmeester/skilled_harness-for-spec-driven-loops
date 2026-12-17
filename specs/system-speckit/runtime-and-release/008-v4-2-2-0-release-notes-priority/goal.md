---
title: "Goal: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "v4 2 2 0 release notes priority goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/runtime-and-release/008-v4-2-2-0-release-notes-priority"
    last_updated_at: "2026-12-17T20:55:01Z"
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
# Goal: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the v4.2.2.0 changelog and its GitHub release body lead with the changes the operator rates as primary.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Order: loops first, then command-only mode, then handover and spec kit, with CLI removals and Obsidian after them. |
| D2 | Publish by pushing Skilled main and replacing the release body. The tag `v4.2.2.0` does not move. |
| D3 | Barter's v4.2.2.0 notes keep command-only mode first, then loops, and are republished. The root README drops internals that belong in the detailed READMEs. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `check_changelog_shape.py .skilled/changelog/skilled/v4.2.2.0.md` prints `PASS`.
- [x] `gh release view v4.2.2.0 --json body` shows `## Dynamic Deep Loops` as the first feature H2.
- [x] `validate.sh` on this packet with `--strict` prints `RESULT: PASSED`.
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
| Changelog rewrite | Done | Shape check PASS, body built at 69,654 bytes |
| Barter notes and README trim | Done | Barter `10884d45f30` pushed with ruleset 12215787 back to `active`, Barter release body equals the build. README `94f08876adb`, 8,899 to 8,536 words |
| Publish | Done | `da767f652d0` pushed to origin/main, `gh release edit v4.2.2.0` exit 0, live body leads with `## Dynamic Deep Loops`, tag still on `22456f53aa0` |

### Deviations and findings

| Item | Note |
|------|------|
| None | None |
<!-- /ANCHOR:log -->
