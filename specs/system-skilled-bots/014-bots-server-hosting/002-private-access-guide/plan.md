---
title: "Implementation Plan: Private access guide"
description: "Two optional parts join the server guide. The Mosh part is tried in a Linux container before it is written, because a claim about mouse and colours has to be seen."
trigger_phrases:
  - "private access guide plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Private access guide

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown |
| **Framework** | None |
| **Storage** | None |
| **Testing** | One trial and the link check |

### Overview
Two optional parts join the server guide. The Mosh part is tried in a Linux container before it is written, because a claim about mouse and colours has to be seen.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build of this phase

### Definition of Done
- [x] All acceptance criteria met Evidence: every row of the criteria and every goal box stands proven.
- [x] The link check on the changed guide is green Evidence: `check-markdown-links.cjs` on `main` exits 0 with 0 broken links on 2026-12-27.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan, tasks and summary carry the closing state of 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A guide change with one trial.

### Key Components
- **Section 3.12 of the install guide**: gets two optional parts, because it is the page an operator follows for a server

### Data Flow
Laptop or phone, private network, SSH or Mosh, then `bots ui` on the server.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the current docs of Tailscale and Mosh. Implementation tries the app in Mosh and writes both parts. Verification follows the text from the top and runs the link check.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Trial | The terminal app in Mosh between two containers | Docker, tmux |
| Docs | Links and wording | The markdown link check in CI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Tailscale account | External | Yellow | Those steps stay marked as not run here |
| Mosh in Debian | External | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A step proves wrong
- **Procedure**: Revert the guide commit
<!-- /ANCHOR:rollback -->
