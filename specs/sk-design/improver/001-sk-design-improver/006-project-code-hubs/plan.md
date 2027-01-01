---
title: "Implementation Plan: Phase 6: project-code-hubs"
description: "Turn the code skills of the transcriber app and HolyArrs into parent hubs with a pinned copy of sk-code-frontend and prove the change with the parent skill check, the router tests and the repin check."
trigger_phrases:
  - "project code hubs plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: project-code-hubs

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JSON and bash with git |
| **Framework** | None, the parent hub pattern of the Skilled skill standard |
| **Storage** | None, files in the two project repositories |
| **Testing** | The parent skill check, the transcriber router tests, the HolyArrs skill check and the repin script check |

### Overview
This plan turns the code skill of each project into a parent hub with two surface modes. The present content moves to sk-code-app with git mv and sk-code-frontend becomes a pinned copy from Skilled with a repin script. It proves the change with the parent skill check, the router tests and `repin-frontend.sh --check`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `node .skilled/commands/doctor/scripts/parent-skill-check.cjs <copy of the hub under its skill name>` exits 0 in each repository
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Parent hub with pinned modes

### Key Components
- **mode-registry.json**: declares the two modes sk-code-app and sk-code-frontend in each hub, both packetKind surface
- **hub-router.json and ROUTER.md**: map a request to a mode at the hub root
- **sk-code-app**: the present content of the skill, moved with git mv
- **scripts/repin-frontend.sh**: copies sk-code-frontend from a Skilled commit and records the commit and a content hash in scripts/frontend-pin.json

### Data Flow
A request text meets the hub router at the hub root. The router picks sk-code-app for app work and sk-code-frontend for design work. The repin script reads the pinned commit with git, never the work tree, and refreshes the copy, so the design guidance stays a copy of the Skilled source.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the flat layout and counts the tracked files in both repositories.
Implementation moves the content, adds the hub files and the repin script and updates the paths outside each skill.
Verification runs the parent skill check, the router tests, the HolyArrs skill check and the repin check.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Every check is a Verify line in `tasks.md`. The repin check runs twice: once on a clean copy and once after one changed byte. The transcriber router tests run with python3 and with `swift test` in `app/native`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

bash and git for the repin script. Node.js for the parent skill check. python3 and swift for the transcriber router tests. No new package. Each repository links `.skilled` to a checkout of Skilled.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a P0 requirement fails after the change. Revert the one commit in each repository. That restores the flat skill folder and the old paths.
<!-- /ANCHOR:rollback -->

---
