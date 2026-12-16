---
title: "Feature Specification: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals"
description: "Skilled shipped an Obsidian mode and two Code Mode manuals, obsidian and webflow, that nothing in the repository uses. They cost routing vocabulary, 115 mode files and a CM-018 scenario that tested a manual operators do not run."
trigger_phrases:
  - "retire obsidian and webflow manuals"
  - "retire the mcp obsidian mode and remove"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The `mcp-tooling` hub routed Obsidian vault requests to an `mcp-obsidian` mode whose Code Mode manual the operator removed. Skilled's shipped `.utcp_config.json` still carried that `obsidian` manual and a `webflow` manual nobody runs, so CM-018 tested Webflow and the install guide counted 16 manuals.

### Purpose
The hub runs five modes, the shipped config holds 14 manuals, and the Code Mode playbook tests Refero and Mobbin instead of Webflow.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/bin/compiled-route.cjs --hub mcp-tooling --prompt "create a note in my obsidian vault"
{"hubId":"mcp-tooling","action":"route","selectionKind":"single","targets":[{"backendKind":"cli-plus-mcp","packetId":"mcp-obsidian","packetKind":"workflow","skillId":"mcp-tooling","workflowMode":"mcp-obsidian"}],...}
$ python3 -c "import json;print(len(json.load(open('.skilled/skills/mcp-tooling/mode-registry.json'))['modes']))"
6
$ python3 -c "import json;print(len(json.load(open('.utcp_config.json'))['manual_call_templates']))"
16
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Delete the `mcp-obsidian` mode, its changelog link and its `.vibe` mirror, and remove it from every hub routing surface.
- Remove the `obsidian` and `webflow` manuals from `.utcp_config.json` and their keys from `.env.example`.
- Retarget CM-018 to Refero site search and add CM-030 for Mobbin collections.
- Repoint live references in sibling skills, and regenerate the derived manifests, route and graph files.
- Save a passing CM-001, CM-018 and CM-030 run.

### Out of Scope
- Changelogs, benchmark reports, specs and relocation ledgers - they are history and keep the old names.
- The sk-design `obsidian` colour style - it names a colour, not the mode.
- The five compiled-route test failures that predate this change - they cover other hubs.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/mcp-tooling/mcp-obsidian/` | Delete | The retired mode, 115 tracked files |
| `.skilled/skills/mcp-tooling/{SKILL,README,ROUTER}.md`, `mode-registry.json`, `hub-router.json`, `description.json`, `graph-metadata.json` | Modify | Five modes, version 1.10.4.0 |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/` | Modify and Delete | MT-010 and MT-H07 removed, counts updated |
| `.utcp_config.json`, `.env.example` | Modify | 14 manuals, obsidian and webflow keys gone |
| `.skilled/skills/mcp-code-mode/` | Modify | Install guide, tool catalog, CM-018, CM-030, version 1.0.25.0 |
| `.skilled/skills/mcp-tooling/mcp-notion/` | Modify | Migration docs stop naming the retired mode, version 0.1.6.0 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `mode-registry.json` lists five modes and the compiled route for "create a note in my obsidian vault" returns `defer`. |
| REQ-002 | `.utcp_config.json` lists 14 manuals with no `obsidian` or `webflow` entry. |
| REQ-003 | `compiled-route-guard.cjs` reports every hub fresh, and `compiled-route-sync.cjs --check` reports every served copy in sync. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | CM-018 calls `refero.refero_refero_search_sites` and CM-030 calls `mobbin.mobbin_list_collections`, and both pass live. |
| REQ-005 | Both playbooks pass `validate-playbook-package.cjs` with 0 violations. |
| REQ-006 | `git grep -i mcp-obsidian` outside history files names no live surface. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The Obsidian prompt above returns `"action":"defer"` from the compiled router.
- **SC-002**: The saved Code Mode run reports 3 PASS for CM-001, CM-018 and CM-030.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Refero and Mobbin OAuth sessions through `mcp-remote` | CM-018 and CM-030 cannot pass live | Both scenarios name the sign-in step, and a usage-limit error is a SKIP with its text |
| Risk | A peer commit lands while this change is open | Rebase conflicts in generated files | Rebase onto origin/main, then regenerate the trigger index and README manifest last |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A, the change removes files and runs no service.

### Security
- **NFR-S01**: `.env.example` carries no value, only empty key names.

### Reliability
- **NFR-R01**: N/A, no runtime path is added.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a prompt with no tool name still defers, as MT-004 checks.
- Maximum input: a prompt naming Obsidian and ClickUp routes to `mcp-click-up` alone.
- Failure path: a local config that keeps an `obsidian` entry still registers, because Code Mode reads the local file.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | About 160 files, most of them deletions in one folder |
| Risk | 8/25 | One routing mode removed, flagged as a breaking change |
| Research | 4/20 | The live tool names needed one `list_tools` call |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
