---
title: "Implementation Plan: Phase 2: build-improver-mode"
description: "Add the sk-design-improver mode to the sk-design hub, with three vendored scripts, one scan wrapper and six guides. Workers write the files and the lead reviews, assembles and tests them."
trigger_phrases:
  - "build improver mode plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: build-improver-mode

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JSON and Node.js without packages |
| **Framework** | The parent-hub layout of `sk-design` |
| **Storage** | None |
| **Testing** | `node --test`, the parent hub gate and a routing replay |

### Overview
Add one mode folder to `sk-design` and register it on every hub surface. The detector, the wiring record and the page probe are the code of version 4.1.0 at commit cb36b17. Only issue numbers in comments were removed. A small `scan.cjs` calls the detector. Fixture tests prove the scripts, and replayed requests prove the routing.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The operator's scope decisions are in `spec.md` section 3
- [x] Each requirement names an observable result
- [x] The operator has chosen a worktree: `worktrees/833-sk-design-improver`

### Definition of Done
- [x] REQ-001 to REQ-008 pass
- [x] `node --test` on the mode's tests prints `fail 0`
- [x] `parent-skill-check.cjs .skilled/skills/sk-design` passes
- [x] `tasks.md` and `implementation-summary.md` state the result
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One mode packet under a parent hub.

### Key Components
- **Mode documents**: `SKILL.md`, `ROUTER.md` and `README.md` hold the workflow and the routing.
- **References**: the workflow, the report format, the fresh-eyes brief, the sign list, the review vocabulary and three mobile guides.
- **Vendored scripts**: `detect.js`, `record.js` and `dom-probe.js` at version 4.1.0 (commit cb36b17). Only issue numbers in comments were removed. The MIT notice stays.
- **`scan.cjs`**: calls the detector and refuses chart, diagram and board folders.
- **Hub wiring**: the registry, router, metadata, command and mirrors that make the mode reachable.

### Data Flow
A request reaches the hub through the advisor, and the hub router picks the mode. The mode reads the screen, scans it, agrees the change, records the wiring, edits, checks the wiring and reports.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup collects and reviews the worker files. Implementation assembles the mode and wires the hub. Verification runs one check per requirement.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Tests run once, after the wiring. `node --test` covers the scan, the wiring record and the equal sign lists. The page probe runs in a Linux container, because no browser starts on this Mac.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- Node.js, already present. No new package in the repository.
- A Linux container with Playwright for the page probe test.
- Mistral 5 Flash high through the Vibe CLI, which writes the files.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: requests that belong to `sk-code` reach the new mode, or the hub gate fails. Revert the commits of this phase, then rebuild the leaf manifest and the command mirrors.
<!-- /ANCHOR:rollback -->

---

