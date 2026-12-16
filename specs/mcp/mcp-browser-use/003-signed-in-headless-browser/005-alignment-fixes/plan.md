---
title: "Implementation Plan: Phase 5: alignment-fixes"
description: "Fix each in-scope alignment finding in the Skilled scratch clone, prove the script and doctor fixes with their test suites, and prove the docs with each package validator before the operator approves the push."
trigger_phrases:
  - "alignment fixes plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: alignment-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash, Node.js for the doctor's JSON checks, JSON metadata, Markdown |
| **Framework** | None |
| **Storage** | None, the advisor probe uses a scratch SQLite copy |
| **Testing** | The two shell suites, the catalog and playbook validators, `validate.sh --strict` |

### Overview
Fix the script and doctor findings first, because they carry behavior and tests. Then add the router vocabulary, advisor signals and docs for every mode the route touches, bump each changed skill by one patch step, and reconcile the phase 1 to 4 docs. Each fix is proven by the suite or validator that owns its surface.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `headless-profile.test.sh` prints `36 passed, 0 failed` and `mcp-doctor.test.sh` prints `25 passed, 0 failed`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Fix in place.

### Key Components
- **`headless-profile.sh`**: owns the browser lifecycle, so every failure path fix lands there.
- **`mcp-doctor.sh`**: owns the Peekaboo row and its PASS, WARN and SKIP states.
- **Hub `hub-router.json` and three `graph-metadata.json` files**: carry the words that route a prompt to the right skill.

### Data Flow
A prompt reaches the advisor, which scores it against graph-metadata signals and picks a skill. The hub router then picks a mode by its vocabulary classes, and the mode's docs point at `headless-profile.sh` and the `chrome_devtools_headless` manual.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `headless-profile.sh` | Starts, stops and reports the headless browser | update | `headless-profile.test.sh` 36 passed |
| `mcp-doctor.sh` `diagnose_peekaboo` | Reports the Peekaboo manual | update | `mcp-doctor.test.sh` 25 passed |
| Hub router and graph metadata | Route prompts to the hub and its modes | update | advisor probes on a scratch database, `generate-router-intent-signals.cjs --check` |
| Mode catalogs, playbooks, READMEs | Describe what each mode can do | update | each package validator |
| `.skilled/bin/lib/compiled-routing` manifest | Compiled hub routing | regenerated | the compiled-routing guard reads fresh |

Required inventories:
- Same-class producers: `rg -n 'die "' headless-profile.sh` lists every exit path, each covered by a test.
- Consumers of changed symbols: `rg -n 'headless-profile|chrome_devtools_headless|peekaboo' .skilled README.md` lists every doc that names the route or the manual.
- Matrix axes: two profile models (clone, agent) by six commands, plus the four doctor states (PASS, WARN, SKIP registered, SKIP off macOS).
- Algorithm invariant: a pid is signaled only when its command line names the profile's data folder.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reads the findings and checkpoints the tree, Implementation fixes the script, doctor, routing and docs, and Verification runs both suites, the validators and the alignment check.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `headless-profile.sh` commands and failure paths, `diagnose_peekaboo` states | `headless-profile.test.sh`, `mcp-doctor.test.sh` |
| Integration | Advisor routing, release coverage, graph freshness | `skill_advisor.py` on a scratch database, `check-release-coverage.cjs`, `skill-graph-freshness.cjs --strict` |
| Manual | Code Mode tool names for the two new scenarios | Code Mode `list_tools` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Skilled advisor database | Internal | Green | Copied read-only to the scratchpad for the probes |
| Operator approval for the push | External | Yellow | The fixes stay local until it arrives |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A suite or validator fails after the push, or a probe steals another skill's prompt.
- **Procedure**: Revert the pushed commit. Before the push, `checkpoint-162528.patch` in the run folder restores the tree as it was before the fast-forward.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The alignment run's fix plan | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | The Skilled push and the Product Owner re-pin |
<!-- /ANCHOR:phase-deps -->

---
