---
title: "Implementation Plan: Phase 2: hub-and-mode-rules"
description: "Document the headless signed-in route in the browser hub, its three modes and the Chrome DevTools manuals, then raise each version and refresh the activation manifest. The hub's structure, admission and drift checks prove it."
trigger_phrases:
  - "hub and mode rules plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: hub-and-mode-rules

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown and JSON |
| **Framework** | Skilled parent-hub layout: hub `SKILL.md`, mode packets, registry and router |
| **Storage** | None |
| **Testing** | `parent-skill-check.cjs`, `compiled-route-admission.cjs`, `compiled-route-manifest.cjs freshness`, `verify_alignment_drift.py`, `validate_document.py` |

### Overview
Write the headless route into the hub and each mode, in the words phase 1 measured. Raise the versions, write the changelog entries and regenerate the activation manifest. The hub checks prove the structure still holds.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `parent-skill-check.cjs .skilled/skills/mcp-browser-use` prints `OK: parent-skill-check` and `freshness` prints `"fresh":true`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Hub documentation update

### Key Components
- **Hub `SKILL.md`**: carries the route, the capability row and the two rules every mode inherits.
- **Mode `SKILL.md` files**: each says how its own tools reach the headless browser.
- **Activation manifest**: its policy hash follows the hub's version, so it is regenerated.

### Data Flow
An agent reads the hub, then the selected mode. Both point at `shared/scripts/headless-profile.sh` and the `chrome_devtools_headless` manual.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
<!-- FILL: Name each surface the change touches. Write `not a consumer` when it does not read the change. Write `N/A` or delete the whole addendum when no fix surface applies. GOOD: `scripts/rotate-logs.sh`: owns the deletion. Action: update. WEAK: Various files. -->

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/skills/mcp-browser-use/SKILL.md` | Hub contract | update | `rg -n 'leaves the screens alone'` prints one line |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/mcp-browser-use/manifest.json` | Policy hash of the hub | update, by regeneration | `freshness` prints `"fresh":true` |
| `.skilled/skills/mcp-browser-use/leaf-manifest.json` | Lists mode leaves | unchanged | No leaf was added, and the file holds no hash |
| `.skilled/skills/mcp-browser-use/hub-router.json` signals | Mode routing | unchanged except version | `generate-router-intent-signals.cjs --check --hub mcp-browser-use` prints RESULT: PASSED |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup records the HEAD baseline of the hub and shared README. Implementation writes the sections, versions, changelogs and manifest. Verification runs the hub checks and doc validation. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Structure | Hub registry, router, versions | `parent-skill-check.cjs`, `generate-router-intent-signals.cjs --check` |
| Routing | Admission and manifest freshness | `compiled-route-admission.cjs`, `compiled-route-manifest.cjs freshness` |
| Docs | Changed docs and changelogs | `validate_document.py --blocking-only`, `check_changelog_shape.py`, `verify_alignment_drift.py` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 1 | Internal | Green | The docs would describe an untested script |
| Compiled-routing scripts | Internal | Green | The manifest could stay stale |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

- **Trigger**: a hub check fails after the edit and cannot be fixed in scope.
- **Procedure**: before commit, run `git checkout --` on the changed hub and mode files and the manifest, and delete the four new changelog entries.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES
<!-- FILL: Draw the phase order in the fence, then fill the table with depends-on and blocks. Write `N/A` with one reason, or delete the whole section. GOOD: Setup to Implementation to Verification. Verification blocks close. WEAK: Phases depend on each other. -->

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 1 complete | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---

