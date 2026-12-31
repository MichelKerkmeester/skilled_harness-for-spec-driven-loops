---
title: "Goal: Phase 2: cloud-mode"
description: "The cloud mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "cloud mode goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/002-cloud-mode"
    last_updated_at: "2026-12-30T19:27:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-cloud-mode"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: cloud-mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The cloud mode shows what it does and how to test it, without a paid run.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | New ids come from BOT-230 to BOT-259 and are never used again. |
| D2 | Every new scenario is free. It uses `cloud-fake-ssh.cjs`, `cloud-fake-docker.cjs` and `cloud-fake-claude.cjs`. |
| D3 | A page says only what the code does today. A planned page that the code speaks against is dropped with its reason in the log. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `find .skilled/skills/system-skilled-bots/skilled-bot-cloud/feature-catalog -mindepth 2 -name '*.md' | wc -l` prints at least 7, and `find .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l` prints at least 16. A worker that drops a planned page because the code or an existing page speaks against it records the reason in `goal.md` section 4.
- [x] Each new command block ran on the server with `cloud-fake-ssh.cjs`, `cloud-fake-docker.cjs` and `cloud-fake-claude.cjs` and printed what its page expects.
- [x] Each claim of a new page agrees with the code, checked by a second fresh run and by the lead.
- [x] `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0.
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
| Plan | Done | `spec.md`, `plan.md` and `tasks.md` are written |
| Work | Done | Three feature pages and the scenarios BOT-230 to BOT-237 |
| Review | Done | `scratch/review.md` ends with P0 0, P1 1, P2 1. The lead repaired both |

### Deviations and findings

| Item | Note |
|------|------|
| P1 of the review | The catalog index said every word that starts with `cloud` is refused in a bot run. Only the exact first word is |
| P2 of the review | The block of BOT-237 proves the end state and not the talk. The page says so now |
| Read of the lead, BOT-237 | The answer of the agent read `then a red line`, and `show` prints `second red line` |
| Read of the lead, BOT-233 | The page names the free disk it needs. It also said nothing is written before the refusal, and the package does stream into a temp file first |
| Exit status 7 | Added to the list of the playbook index |
| Fault in the code, not repaired here | `bots cloud` accepts `--repo` and ignores it, so `bots cloud list --repo <path>` reads the repository of the current folder. `runCloudVerb` in `.skilled/bin/bots.cjs` never passes it on. It is new behaviour and gets its own change |
<!-- /ANCHOR:log -->
