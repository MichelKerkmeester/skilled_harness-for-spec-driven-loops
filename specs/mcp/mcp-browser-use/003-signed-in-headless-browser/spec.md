---
title: "Feature Specification: Signed-in headless browser for the browser-use hub and its three modes"
description: "Give the browser hub and its three modes a signed-in browser with no window, so agent browsing never changes a screen the user is looking at, and ship a Peekaboo manual with it."
trigger_phrases:
  - "signed in headless browser phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser"
    last_updated_at: "2026-12-16T16:00:00Z"
    last_updated_by: "claude"
    recent_action: "Phases 1 to 4 closed, phase 5 opened for the alignment fixes"
    next_safe_action: "Finish and verify phase 005-alignment-fixes, then push Skilled and re-pin Product Owner"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "70dd3d6b-e101-4709-926b-185b30d8c18c"
      parent_session_id: null
    completion_pct: 80
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->
<!-- CONTENT DISCIPLINE: PHASE PARENT
  FORBIDDEN content (do NOT author at phase-parent level):
    - merge/migration/consolidation narratives (consolidate*, merged from, renamed from, collapsed, X→Y, reorganization history)
    - migrated from, ported from, originally in
    - heavy docs: plan.md, tasks.md, decision-record.md, implementation-summary.md — these belong in child phase folders only
  REQUIRED content (MUST author at phase-parent level):
    - Root purpose: what problem does this entire phased decomposition solve?
    - Sub-phase list: which child phase folders exist and what each one does
    - What needs done: the high-level outcome the phases work toward
-->

# Feature Specification: Signed-in headless browser for the browser-use hub and its three modes

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-16 |
| **Branch** | `publish` (scratch clone of Skilled main) |
| **Parent Spec** | None |
| **Parent Packet** | scaffold/003-signed-in-headless-browser |
| **Predecessor** | `002-aside-2-0-alignment` |
| **Successor** | None |
| **Handoff Criteria** | Every phase child validates strictly, and Skilled main and the Product Owner vendor copies carry the change |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Every signed-in route in the browser hub uses a visible window: the Aside app, Chrome's live instance and Bladebro's real-browser lanes. An agent window can therefore open on a screen the user is looking at, and the operator ruled that no such screen may change. Moving the window to another Desktop is no fix, because macOS refuses a silent cross-Space move while System Integrity Protection is on. Skilled also shipped no Peekaboo manual for macOS screen work.

### Purpose
Agents run signed-in browser work in a headless browser that shows no window, and Skilled users can find, set up and check that route and Peekaboo from shipped files.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A tested script that starts a signed-in headless browser, Aside from a profile copy and Chrome from an agent profile.
- The route and its rules in the browser hub and each of its three modes.
- The `chrome_devtools_headless` and `peekaboo` Code Mode manuals, the Peekaboo install steps and a doctor check.
- The Skilled commit and the Product Owner vendor re-pin.

### Out of Scope
- Hiding a visible window on another Desktop, ruled out by live tests.
- Routing changes in the hub, since the headless route is a way to run a mode, not a new mode.
- Using Peekaboo to set up a browser, which the hub forbids.

### Files to Change
Audit summary only. Each child's `spec.md` lists its own files.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` | Create | 001-headless-profile-test | The headless signed-in browser script |
| `.skilled/skills/mcp-browser-use/SKILL.md` and the three mode `SKILL.md` files | Modify | 002-hub-and-mode-rules | The route, its rules and each mode's tool detail |
| `.skilled/skills/mcp-browser-use/mcp-chrome-devtools/INSTALL-GUIDE.md` and manuals snapshot | Modify | 002-hub-and-mode-rules | The headless manual entry |
| `.utcp_config.json`, `.skilled/skills/mcp-code-mode/` docs, `.skilled/commands/doctor/scripts/mcp-doctor.sh` | Modify | 003-peekaboo-code-mode | Two manuals, Peekaboo setup and the doctor row |
| AI Systems `.utcp_config.json` and Product Owner `vendor.json` | Modify | 004-publish-and-repin | Headless manual and two re-pinned packages |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-headless-profile-test/ | Live route probes and the headless script | Complete |
| 2 | 002-hub-and-mode-rules/ | The route in the hub and its three modes | Complete |
| 3 | 003-peekaboo-code-mode/ | Peekaboo and headless manuals, doctor row | Complete |
| 4 | 004-publish-and-repin/ | Skilled push and Product Owner re-pin | Complete |
| 5 | 005-alignment-fixes/ | Close the gaps the alignment check found after the push | In Progress |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-headless-profile-test | 002-hub-and-mode-rules | The script passes shellcheck and a live cycle | `validate.sh --strict` on phase 1 prints RESULT: PASSED |
| 002-hub-and-mode-rules | 003-peekaboo-code-mode | The hub checks pass | `parent-skill-check.cjs` prints OK |
| 003-peekaboo-code-mode | 004-publish-and-repin | The doctor suites pass | `mcp-doctor.test.sh` prints `21 passed, 0 failed` |
| 004-publish-and-repin | 005-alignment-fixes | Skilled main and both vendor pins carry the feature | `vendor-sync.py status --local` reports every entry matching |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Where does Bladebro's default agent lane place its window on macOS? UNKNOWN, and the Bladebro mode says not to rely on it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
