---
title: "Feature Specification: Phase 2: hub-and-mode-rules"
description: "The browser hub and its three modes had no signed-in route that shows no window. This phase documents the headless route in the hub, each mode and the Chrome DevTools manuals."
trigger_phrases:
  - "hub and mode rules"
  - "phase 2 hub and mode rules"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: hub-and-mode-rules

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `publish` (scratch clone of Skilled main) |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 4 |
| **Predecessor** | 001-headless-profile-test |
| **Successor** | 003-peekaboo-code-mode |
| **Handoff Criteria** | The parent-skill check, admission check and drift check pass on the hub |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Signed-in headless browser for the browser-use hub and its three modes specification.

**Scope Boundary**: Documentation and metadata under `.skilled/skills/mcp-browser-use/`, plus the hub's activation manifest.

**Dependencies**:
- Phase 1 complete, so the script the docs describe exists and works.

**Deliverables**:
- A hub section, three mode sections, a Chrome DevTools manual entry, four changelog entries and a fresh activation manifest.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
The hub's signed-in routes all use a visible window: the Aside app, `chrome_devtools_live --autoConnect` and Bladebro's real-browser lanes. Nothing told an agent how to stay off the user's screens, and the shared folder said no shared helper existed.

### Purpose
An agent that reads the hub or any mode finds the headless signed-in route and the rule to use it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->

```text
$ git show HEAD:.skilled/skills/mcp-browser-use/shared/README.md | rg -n "No shared helper"
16:No shared helper exists yet. Add one here only when two or more mode packets need the same workflow-layer material. Never place per-mode logic in this folder.
$ git show HEAD:.skilled/skills/mcp-browser-use/SKILL.md | rg -c "headless"
exit=1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Add the subsection "Signed-in browsing that leaves the screens alone", a capability row and one ALWAYS and one NEVER rule to the hub `SKILL.md`.
- Add a no-window section to each mode: Aside, Bladebro and Chrome DevTools.
- Document the `chrome_devtools_headless` manual in the Chrome DevTools INSTALL-GUIDE and the manuals snapshot.
- List the helper in `shared/README.md`, raise the versions and write four changelog entries.
- Refresh the activation manifest after the version change.

### Out of Scope
- Routing changes - no alias, signal or tie-break moves, so the replay stays as recorded.
- The `.utcp_config.json` entries - phase 3 owns Code Mode config.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/mcp-browser-use/SKILL.md` | Modify | Section, capability row, two rules, version 1.2.2.0 |
| `.skilled/skills/mcp-browser-use/mode-registry.json`, `hub-router.json`, `description.json` | Modify | Version 1.2.2.0 |
| `.skilled/skills/mcp-browser-use/shared/README.md` | Modify | HELPERS table, version 1.0.1.0 |
| `.skilled/skills/mcp-browser-use/mcp-aside-devtools/SKILL.md` | Modify | "Headless Signed-In Runs", version 2.0.2.0 |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Modify | "No-Window Runs", version 1.2.3.0 |
| `.skilled/skills/mcp-browser-use/mcp-chrome-devtools/SKILL.md`, `INSTALL-GUIDE.md`, `assets/utcp-chrome-devtools-manuals.md` | Modify | Headless instance, versions 1.0.30.0, 1.0.8.0 and 1.0.6.0 |
| Four `changelog/` entries under the hub and its modes | Create | v1.2.2.0, v2.0.2.0, v1.2.3.0 and v1.0.30.0 |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/mcp-browser-use/manifest.json` | Modify | Regenerated policy hash |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The hub `SKILL.md` holds the headless subsection, the capability row and the rule never to switch Desktops, move the pointer or focus a window. |
| REQ-002 | Each mode `SKILL.md` holds its no-window section: "Headless Signed-In Runs", "No-Window Runs" and "Headless Instance (Signed In, No Window)". |
| REQ-003 | `parent-skill-check.cjs .skilled/skills/mcp-browser-use` prints `OK: parent-skill-check`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `compiled-route-admission.cjs --hub mcp-browser-use` prints `pass` and the activation manifest reads `"fresh":true`. |
| REQ-005 | `verify_alignment_drift.py --root .skilled/skills/mcp-browser-use` reports 0 findings. |
| REQ-006 | `validate_document.py --blocking-only` reports 0 issues on each changed doc, and each `SKILL.md` stays under 5000 words. |
| REQ-007 | The four changelog entries pass `check_changelog_shape.py`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `rg -c headless .skilled/skills/mcp-browser-use/SKILL.md` prints a number above 0. At HEAD it printed nothing.
- **SC-002**: The hub checks print `OK: parent-skill-check`, `8 pass, 0 drift` and `Findings: 0`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The compiled-routing scripts under `.skilled/bin/` | A version change could leave the manifest stale | Run `freshness` and `refresh` with the generator, never by hand |
| Risk | Docs promise a route that Bladebro cannot drive | Med | The Bladebro section records the two `no page target available` failures and names the script route instead |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- FILL: Name one measurable limit per line. Write `N/A` and one reason when the packet runs no service, or delete the whole section. GOOD: The option adds under 5 ms to a run. WEAK: Performance is good. -->
<!-- /ANCHOR:nfr -->

### Performance
N/A: the phase changes documentation and runs no service.

### Security
- **NFR-S01**: No doc names a cookie value, an account address or a home path.

### Reliability
N/A: no running service.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES
<!-- FILL: Name the empty input, the maximum input and the failure path. One line each. Write `N/A` with one reason, or delete the whole section. GOOD: Empty input: an empty `logs/archive/` deletes nothing and exits 0. Maximum: `--keep 3` over 10,000 archives keeps the newest 3. Failure path: a missing `--keep` value exits 2 with usage. WEAK: Handle edge cases. -->

- Empty input: a reader with no headless browser running is told to start one before the first call, because the manual fails to connect otherwise.
- Maximum input: Aside and Chrome both default to port 9333, and the docs say only one runs at a time.
- Failure path: Bladebro pointed at Aside fails with `no page target available`, and the docs name the script route.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT
<!-- FILL: Score each row with the number the change earns. The total must match the level. Write `N/A` with one reason, or delete the whole section. GOOD: Scope 6/25: one option in `scripts/rotate-logs.sh`. Total 18/100. WEAK: Complexity is medium. -->

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Eleven docs and metadata files, one manifest |
| Risk | 6/25 | Documentation only, routing unchanged |
| Research | 4/20 | Facts come from phase 1 |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- None.
<!-- /ANCHOR:questions -->

---


