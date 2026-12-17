---
title: "Feature Specification: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead"
description: "The v4.2.2.0 changelog and its GitHub release body led with CLI removals and the Obsidian retirement, while /deep:loop, command-only spec automation, handover and spec kit sat lower. This packet reorders the changelog so those lead and republishes the release body."
trigger_phrases:
  - "v4 2 2 0 release notes priority"
  - "reprioritize the v4 2 2 0 changelog"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The v4.2.2.0 changelog `.skilled/changelog/skilled/v4.2.2.0.md` is also the body of the published GitHub release `v4.2.2.0`. Its title and its first H2 sections lead with the Devin, Cursor and DeepSeek Harness removals and the Obsidian retirement. The changes the operator rates as primary, `/deep:loop`, the command-only spec automation switch, session handover and spec kit, sit lower, and the command-only switch has no H2 of its own.

### Purpose
A reader of the changelog or the release page meets loops first, then command-only mode, then handover and spec kit, with the removals after them.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ gh release view v4.2.2.0 --json body -q .body | grep -n '^## ' | head -9
61:## Why This Release
82:## What's New at a Glance
134:## Runtimes And CLI Bridges
181:## CLI Hub
197:## CLI Dispatch
301:## Obsidian Retirement
334:## Dynamic Deep Loops
417:## Cost Tracking
454:## Style Library
$ grep -n '^title' v4.2.2.0.before.md
2:title: "v4.2.2.0, Devin, Cursor and DeepSeek Harness Leave Skilled as /deep:loop Arrives"
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Retitle the changelog and rewrite its description and opening so loops and command-only mode lead.
- Add an H2 "Spec Automation Can Turn Off Outside Commands" holding the existing command-only H4.
- Reorder the H2 sections and the glance rows to the agreed priority.
- Commit, push Skilled main and replace the body of the GitHub release `v4.2.2.0`.
- Reorder the Barter `skilled-coder` v4.2.2.0 changelog the same way, keeping command-only mode first because Barter turns it on, and republish the Barter release.
- Trim the root README's recent additions that carry internals, linking the detailed READMEs instead.

### Out of Scope
- Changing any shipped code or the release tag - the tag stays where it is, only the release body changes.
- Rewording body bullets beyond one added command-only line - the content was already checked when the release shipped.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/changelog/skilled/v4.2.2.0.md` | Modify | Title, description, opening, section and glance order |
| `specs/system-speckit/runtime-and-release/graph-metadata.json` | Modify | Track metadata lists the new child |
| `barter/ai-speckit/overlays/framework/changelog/skilled-coder/v4.2.2.0.md` | Modify | Barter notes: loops and handover move ahead of the CLI removals |
| `README.md` | Modify | Cut benchmark, loop and advisor internals from the front page |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The changelog keeps its required shape | `check_changelog_shape.py` on the file prints `PASS` |
| REQ-002 | Dynamic Deep Loops is the first feature H2 and command-only mode has its own H2 | `grep -n '^## '` lists Dynamic Deep Loops, Cost Tracking, then Spec Automation Can Turn Off Outside Commands after the glance table |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The published release body matches the rebuilt changelog | `gh release view v4.2.2.0 --json body` equals the `build_release_notes.py` output |
| REQ-004 | The Barter changelog keeps its shape and puts Dynamic Deep Loops second | `check_changelog_shape.py` prints `PASS` and `grep -n '^## '` lists Spec Gate then Dynamic Deep Loops |
| REQ-005 | The README trim keeps every reference resolvable | `check_readme_references.py README.md` prints `unresolved=0` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `check_changelog_shape.py .skilled/changelog/skilled/v4.2.2.0.md` prints `PASS`.
- **SC-002**: The live release body's first feature H2 is `## Dynamic Deep Loops`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | GitHub release edit with the MichelKerkmeester token | Body stays old if blocked | The changelog in the repo stays the source, rerun the edit |
| Risk | The reorder drops an anchor or a bullet | Med | The reorder script asserted every anchor, H4 and `#c-` link, and the bullet set equals the original plus one line |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
