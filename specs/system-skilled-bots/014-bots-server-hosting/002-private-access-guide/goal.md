---
title: "Goal: Private access guide"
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
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/002-private-access-guide"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-002-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Private access guide

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** An operator opens the terminal app on the server from anywhere, with no port open to the internet and without losing the screen when the connection drops.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Tailscale and Mosh are optional guide steps. No verb of bots installs or sets them up. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `rg -c -i 'tailscale' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints 3 or more, and one of those lines holds the check from outside that SSH is closed. Evidence: the count printed 21 and .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:636 holds the outside check.
- [x] `rg -c -i 'mosh' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints 3 or more, with the UDP ports and the UTF-8 locale. Evidence: the count printed 24 and .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:703 names UDP 60000 to 61000 and line 652 names the UTF-8 locale.
- [x] `scratch/mosh-check.md` holds the version, colours, mouse, buttons and copying as seen in a container. Evidence: scratch/mosh-check.md:40 to 46 and 59 to 67 hold the container trial results.
- [x] `rg -n 'not run here' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` marks each step that needs a server or an account. Evidence: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:595 and 640 carry the not run here words at the head of each part.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/002-private-access-guide --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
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
| Approval of the build | Done | The operator approved the build of all open bots work on 2026-12-26 |
| Build | Done | Landed in the loop step land-access, evidence in `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
