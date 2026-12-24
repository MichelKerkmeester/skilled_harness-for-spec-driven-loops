---
title: "Implementation Plan: Phase 4: docs-and-release"
description: "Correct the documents that describe the file and its check, write the next patch note, run the full gates and refresh the manifest after the tag."
trigger_phrases:
  - "docs and release plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: docs-and-release

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Markdown |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `rg`, the repository gates, GitHub workflows |

### Overview
The phase searches for every statement the restructure made false, corrects it and writes the note. It then runs the gates on the final commit. One step stays open until a release tag exists.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 003 recorded a pass
- [ ] The newest tag and the newest note are known

### Definition of Done
- [ ] Every acceptance row is `Met`
- [ ] The gates pass on the final commit
- [ ] The manifest check exits 0 after the tag
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Documents follow the shipped text.

### Key Components
- **Feature catalog and playbooks**: describe and test the doctor command and the canary
- **Patch note**: what a project sees when it updates
- **Release step**: refresh the manifest after the tag

### Data Flow
The shipped scripts print the true lines. The documents copy them. The note explains the change to a reader who never saw the packet.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the newest tag and lists the false statements. Implementation corrects them and writes the note. Verification runs the gates and, after the tag, refreshes the manifest.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Search | Old counts, the prefix rule, retired headings | `rg` |
| Playbook | The two doctor scenarios and the canary scenario | The commands they list |
| Gates | All suites of phases 001 and 002, the document checks | Local runs, then the workflows |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 003 | Internal | Yellow | The text may still change |
| Release tag | External | Red | The last requirement stays open |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A gate fails on the final commit because of this phase
- **Procedure**: Revert the documentation commit. The scripts and the text do not depend on it
<!-- /ANCHOR:rollback -->

---
