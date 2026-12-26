---
title: "Goal: Agent browser mode"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/004-agent-browser-mode"
    last_updated_at: "2026-12-26T14:45:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the new mode"
    next_safe_action: "Start with the trial in a throwaway folder"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-mcp-browser-use-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Agent browser mode

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The browser hub has `agent-browser` as a mode of its own, second after Aside, and keeps it current on this Mac by itself.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The order is Aside, `agent-browser`, Bladebro, Chrome DevTools, for ties and when a browser is not available. |
| D2 | A request that names a browser, or work only one browser can do, still goes to that browser. |
| D3 | No browser start may show a window or take the focus, in trials, in the mode and in the update job. |
| D4 | The first install and the update job go live on this Mac only after the trial cases passed in throwaway folders and a second model found no P0 and no P1. |
| D5 | One updater serves Bladebro and `agent-browser`. The job of Bladebro keeps its own copy until all its trial cases passed again. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/mcp-browser-use` exits 0.
- [x] `compiled-route.cjs --hub mcp-browser-use` names `mcp-agent-browser` for "use agent-browser to open example.com".
- [x] `scratch/review.md` ends with `COUNTS p0=0 p1=0`.
- [x] `agent-browser --version` on this Mac prints the newest release on npm, and the status of the updater names its job.
- [x] `validate.sh specs/mcp/mcp-browser-use/004-agent-browser-mode --strict` prints `RESULT: PASSED`.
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
| Request | Done | The operator wrote on 2026-12-26 "Also start new track in mcp browse user parent track bew track for agents-browser. We want to make it a new dedicated mode" and "Auto priority of choice Aside - agents-browser - bladebro - chrome dev tools" |
| Updates | Done | The operator wrote on 2026-12-26 "Also make sure agent browser is auto updated on this mac" |
| Plan | Done | This folder |
| Trial on this Mac | Done | `scratch/trial-mac.txt`, without a window |
| Build | Done | `mcp-agent-browser/`, the hub wiring and the shared updater |
| Updater trials on Linux | Done | Six rounds. The last one passed all 42 cases on the committed scripts, `scratch/updates/` |
| Scripts and assets | Done | The operator wrote on 2026-12-26 "The scripts in agent browser mode dont align with sk code skilled" and "Also it has no assets or feature catalog while other modes do". The scripts follow the shell standards and `assets/` holds the Code Mode entry. The feature catalog was there already |
| Install on the Mac | Done | The operator chose "Install now (Recommended)" on 2026-12-26. Version 0.45.1, health check exit 0, job exit 0, `scratch/mac-install.txt` |
| More folders | Done | The operator chose "All three" on 2026-12-26: `examples/`, `mcp-servers/` and `benchmark/` |

### Deviations and findings

| Item | Note |
|------|------|
| Name | The operator wrote "agents-browser". The program is called `agent-browser`, so the mode is `mcp-agent-browser` |
| First install | `agent-browser` is not on this Mac. A program that is not there cannot be updated, so the request for updates is read as covering its first install |
| Windows by a project file | A file `agent-browser.json` in the working folder can switch windows on, and `AGENT_BROWSER_HEADED=false` does not stop it. So the mode starts every browser through a script of its own that forces the headless switch |
| A version nobody proved | Review 2 showed that an update kept an `agent-browser` without a record as the version to go back to. The updater now refuses it and names `install.sh`, `agent-browser-unrecorded-older.txt` |
| Left on purpose | Review 3 found a window of about two seconds in which a repair install does not see a new session. It concerns only a version without a record, and the new version is proved either way |
| Order in other files | The root `README.md` and seven files of `sk-code` still name Aside, Bladebro and Chrome DevTools only. They are not in the file list of this packet |
<!-- /ANCHOR:log -->
