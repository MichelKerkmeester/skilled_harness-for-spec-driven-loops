---
title: "Feature Specification: Phase 3: peekaboo-code-mode"
description: "Skilled shipped no Peekaboo manual and no Code Mode entry for the headless browser, and the doctor did not report either. This phase adds both manuals, the install steps and a Peekaboo doctor check."
trigger_phrases:
  - "peekaboo code mode"
  - "phase 3 peekaboo code mode"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: peekaboo-code-mode

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `publish` (scratch clone of Skilled main) |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-hub-and-mode-rules |
| **Successor** | 004-publish-and-repin |
| **Handoff Criteria** | `mcp-doctor.test.sh` passes and `/doctor:mcp` prints the Peekaboo row |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Signed-in headless browser for the browser-use hub and its three modes specification.

**Scope Boundary**: `.utcp_config.json`, the `mcp-code-mode` docs and changelog, `mcp-doctor.sh` and the `system-skilled-doctor` version and changelog.

**Dependencies**:
- Phase 2 complete, so the `chrome_devtools_headless` entry matches the docs that name it.

**Deliverables**:
- Two shipped manuals, a Peekaboo install section, a sixteen-manual catalog and a doctor row that never warns.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
External Skilled users had no Code Mode manual for Peekaboo, so they had no shipped route to macOS screenshots and window control. The shipped config also lacked `chrome_devtools_headless`, and `/doctor:mcp` said nothing about either. The operator chose to "Still ship it" as its own phase.

### Purpose
A Skilled user on macOS can register Peekaboo and the headless manual from shipped files, and the doctor says whether Peekaboo is set up.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->

```text
$ git show HEAD:.utcp_config.json | jq ".manual_call_templates | length"
14
$ git show HEAD:.utcp_config.json | jq -r ".manual_call_templates[].name" | rg -c "peekaboo|chrome_devtools_headless"
exit=1
$ git show HEAD:.skilled/commands/doctor/scripts/mcp-doctor.sh | rg -c "peekaboo"
exit=1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Add the `peekaboo` and `chrome_devtools_headless` manuals to `.utcp_config.json` as pure insertions.
- Add a Peekaboo section to the `mcp-code-mode` INSTALL-GUIDE with the entry, the two macOS permissions and the doctor pointer.
- List sixteen manuals in the tool catalog.
- Add `diagnose_peekaboo` to `mcp-doctor.sh`.
- Raise `mcp-code-mode` to 1.0.21.0 and `system-skilled-doctor` to 2.0.2.0, each with a changelog entry.

### Out of Scope
- Using Peekaboo for browser setup - the hub forbids it, because it can switch Desktops and move the pointer.
- Granting the macOS permissions - only the user can grant Screen Recording and Accessibility.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.utcp_config.json` | Modify | Two manual entries |
| `.skilled/skills/mcp-code-mode/INSTALL-GUIDE.md` | Modify | Peekaboo section, 1.0.5.0 |
| `.skilled/skills/mcp-code-mode/references/tool-catalog.md` | Modify | Sixteen manuals, 1.0.4.0 |
| `.skilled/skills/mcp-code-mode/SKILL.md` | Modify | Version 1.0.21.0 |
| `.skilled/skills/mcp-code-mode/changelog/v1.0.21.0.md` | Create | Changelog entry |
| `.skilled/commands/doctor/scripts/mcp-doctor.sh` | Modify | `diagnose_peekaboo` |
| `.skilled/skills/system-skilled-doctor/SKILL.md` | Modify | Version 2.0.2.0 |
| `.skilled/skills/system-skilled-doctor/changelog/v2.0.2.0.md` | Create | Changelog entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `.utcp_config.json` lists 16 manuals, among them `peekaboo` and `chrome_devtools_headless`, and the diff adds lines only. |
| REQ-002 | `mcp-doctor.test.sh` prints `21 passed, 0 failed` and `doctor-mcp-contract.test.cjs` reports 0 failures. |
| REQ-003 | `diagnose_peekaboo` prints PASS when the manual is registered and SKIP when it is missing, never WARN. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `shellcheck -x mcp-doctor.sh` exits 0. |
| REQ-005 | The INSTALL-GUIDE Peekaboo section names the entry, Screen Recording, Accessibility and `peekaboo permissions --no-remote`. |
| REQ-006 | Both changelog entries pass `check_changelog_shape.py`, and both SKILL.md files pass `validate_document.py --blocking-only`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `jq '.manual_call_templates | length' .utcp_config.json` prints 16, up from 14 at HEAD.
- **SC-002**: `/doctor:mcp` on this Mac prints `[PASS] peekaboo manual registered`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `@steipete/peekaboo@4.9.10` on npm | The manual cannot start | The version is pinned, and the doctor row only checks registration |
| Risk | A new doctor warning flips the exit code on every Mac without Peekaboo | High | A missing manual prints SKIP, never WARN |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- FILL: Name one measurable limit per line. Write `N/A` and one reason when the packet runs no service, or delete the whole section. GOOD: The option adds under 5 ms to a run. WEAK: Performance is good. -->
<!-- /ANCHOR:nfr -->

### Performance
N/A: the doctor row reads one JSON file and starts no server.

### Security
- **NFR-S01**: Neither manual carries a credential, and both `env` blocks are empty.

### Reliability
- **NFR-R01**: The doctor's exit code is the same with or without Peekaboo registered.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES
<!-- FILL: Name the empty input, the maximum input and the failure path. One line each. Write `N/A` with one reason, or delete the whole section. GOOD: Empty input: an empty `logs/archive/` deletes nothing and exits 0. Maximum: `--keep 3` over 10,000 archives keeps the newest 3. Failure path: a missing `--keep` value exits 2 with usage. WEAK: Handle edge cases. -->

- Empty input: a project with no `.utcp_config.json` prints SKIP for the row.
- Maximum input: a config with every manual registered prints PASS and the permission step.
- Failure path: off macOS the row prints SKIP with `Peekaboo runs on macOS only`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT
<!-- FILL: Score each row with the number the change earns. The total must match the level. Write `N/A` with one reason, or delete the whole section. GOOD: Scope 6/25: one option in `scripts/rotate-logs.sh`. Total 18/100. WEAK: Complexity is medium. -->

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Eight files, one doctor function |
| Risk | 8/25 | Doctor exit code must not change |
| Research | 4/20 | Peekaboo's permissions were checked in phase 1 |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- None.
<!-- /ANCHOR:questions -->

---


