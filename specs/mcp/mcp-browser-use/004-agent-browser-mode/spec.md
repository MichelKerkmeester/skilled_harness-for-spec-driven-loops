---
title: "Feature Specification: Agent browser mode"
description: "The browser hub gets agent-browser as a fourth mode, second in the order after Aside, with automatic updates on this Mac."
trigger_phrases:
  - "agent browser mode"
  - "mcp-agent-browser mode"
  - "agent-browser auto update"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Agent browser mode

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | None |
| **Predecessor** | 003-signed-in-headless-browser |
| **Successor** | None |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The browser hub knows Aside, Bladebro and Chrome DevTools. A request that names `agent-browser` ends without a mode, and when Aside is not available the hub goes to Bladebro, a stealth browser, for ordinary work. Bots on Linux need the same tool, and today no skill describes it.

### Purpose
An AI agent can drive `agent-browser` by command and by eye and hand, as a mode of its own that comes right after Aside, on a version that stays current by itself on this Mac.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
`node .skilled/bin/compiled-route.cjs --hub mcp-browser-use --prompt "<request>"` on 2026-12-26, shortened to the action and the mode:
```text
use agent-browser to open example.com        defer   no mode
open this site and fill out the form on it   route   mcp-aside-devtools
use a stealth browser on this page           route   mcp-bladebro

$ which agent-browser
agent-browser not found
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the mode `mcp-agent-browser` to the hub: skill page, router, references, install and health scripts, feature catalog, test playbook and changelog, like its sibling Bladebro.
- Change the order everywhere to Aside, `agent-browser`, Bladebro, Chrome DevTools, for ties and for what takes over when a browser is not available.
- Teach work by eye and hand: take a picture, read the position from it, move, click, drag, scroll and type.
- Install `agent-browser` on this Mac and keep it current with a job, as Bladebro has, after a passed trial in a throwaway folder.
- Let one updater serve both browsers, because a second copy of a script of about 700 lines that swaps programs would have to be repaired twice.

### Out of Scope
- The browser inside the bots container, its closed network and the list of allowed sites - phase 012 of packet `014-bots-server-hosting` builds that and points at this mode
- A change of which browser owns stealth work, raw CDP, Lighthouse, traces, HAR export or the own Chrome of the user - Bladebro and Chrome DevTools keep them
- The cloud browsers, the dashboard and the plugins of `agent-browser` - nobody asked for them
- Steering the signed-in Chrome of the user - Chrome DevTools has that lane

### Files to Change

Paths without a leading folder are under `.skilled/skills/mcp-browser-use/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `mcp-agent-browser/` | Create | The packet of the mode |
| `shared/scripts/browser-auto-update.sh` | Create | The updater of Bladebro, with one small part per browser |
| `mcp-bladebro/scripts/auto-update.sh` | Modify | Calls the shared updater, so its job and its commands stay the same |
| `mode-registry.json`, `hub-router.json`, `ROUTER.md` | Modify | The mode, its signals, the order and its files |
| `leaf-manifest.json` | Modify | Generated again |
| `SKILL.md`, `README.md`, `description.json`, `graph-metadata.json` | Modify | Four modes and the new order |
| `mcp-aside-devtools/SKILL.md`, `mcp-bladebro/SKILL.md` | Modify | Who takes over from whom |
| `manual-testing-playbook/`, `changelog/` | Modify, Create | Routing cases and the release note |
| `.skilled/bin/lib/compiled-routing/009-parent-hub-rollout/010-mcp-browser-use/` | Modify | The compiled route of the hub and its cases |
| `.skilled/commands/doctor/assets/mcp-mutation-class-manifest.yaml` | Modify | The class of the two new scripts |
| `.skilled/skills/mcp-code-mode/README.md`, `.skilled/skills/README.txt` | Modify | They name the modes and the order |
| `.utcp_config.json` | Modify | The MCP server of `agent-browser`, only when the trial shows a use for it on this Mac |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A request that names `agent-browser` routes to `mcp-agent-browser` in both stages of the routing |
| REQ-002 | The order is Aside, `agent-browser`, Bladebro, Chrome DevTools in every file that states it, for ties and for taking over |
| REQ-003 | Stealth work still routes to Bladebro and Chrome-only work still routes to Chrome DevTools |
| REQ-004 | No run of the mode, its scripts or its updates shows a browser window or takes the focus on this Mac |
| REQ-005 | A new version runs only after the npm signatures and the attestation of its build passed, and a version that fails its test leaves the old one in place |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The skill lets an agent find a target in a picture and click it by position, proven on a page without labels |
| REQ-007 | The update job runs on this Mac at login and every six hours, and one command each goes back and stops it |
| REQ-008 | The updates of Bladebro behave as before the change, proven with all its trial cases |
| REQ-009 | The health check of the mode fails on a missing program, on a changed file and on Chromium without its sandbox |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Five requests, one per mode and one general, route as REQ-001 to REQ-003 say.
- **SC-002**: `agent-browser --version` on this Mac prints the newest release on npm, and the status of the updater names both jobs.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The checks prove an unchanged download from its publisher, never a harmless one | High | The documents say it plainly, and one command stops the updates |
| Risk | `agent-browser` starts Chromium with `--no-sandbox` in a container | High | The start script takes the flag out, the health check looks for it, and the trial measures what it does on macOS |
| Risk | The change of the shared updater breaks the live job of Bladebro | High | The job runs a copy of its own, which changes only when `install-job` runs again after all trials |
| Risk | The words "agent browser" also mean any browser an agent uses | Med | Only `agent-browser` with its hyphen and forms such as "use agent browser" route here, tried against other phrases |
| Dependency | Packet `014-bots-server-hosting`, phase 011 | The updater must be live first | This packet starts with the skill and changes the updater last |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A request that names no browser work still ends without a mode.
- Maximum input: Not relevant, a request picks one mode or an ordered few.
- Failure path: When `agent-browser` is missing, the mode says so and hands the request to Bladebro.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None. The operator set the order and asked for automatic updates on 2026-12-26, both quoted in `goal.md`.
<!-- /ANCHOR:questions -->
