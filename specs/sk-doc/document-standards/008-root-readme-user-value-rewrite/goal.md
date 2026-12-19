---
title: "Goal: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "root readme user value rewrite goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-doc/document-standards/008-root-readme-user-value-rewrite"
    last_updated_at: "2026-12-19T07:41:10Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "root-readme-user-value-rewrite"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** Make the root README tell each reader what every feature does for them and when to use it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Marketing voice within the Human Voice Rules: benefit-led and concrete, no hype words and no claim the repository does not back |
| D2 | Technical specifics move out to the linked READMEs. Headings and anchors stay so inbound links keep working |
| D3 | DeepSeek V4.1 Flash at high effort through OpenCode Go is the fact checker |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [ ] `hvr_scan.py README.md` prints `hard blockers: 0` and a ceiling of at least 85
- [ ] `validate_document.py README.md` prints `VALID` with no issue beyond the baseline section-order warning
- [ ] The DeepSeek fact-check report has every error fixed or rejected with file evidence
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG
<!-- FILL: Record each step with its command output. Keep this table current. GOOD: T001 Done. `ls logs/archive | wc -l` printed 3. WEAK: Progress is good. -->

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Draft rewrite | In Progress | Scratchpad draft scans 0 hard blockers, 100/100 ceiling |

### Deviations and findings

| Item | Note |
|------|------|
| None | None |
<!-- /ANCHOR:log -->
