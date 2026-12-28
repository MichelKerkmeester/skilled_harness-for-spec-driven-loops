---
title: "Implementation Plan: The public launch"
description: "Private first, then green jobs, then public, then the first release. An outside change goes back by patch with its author."
trigger_phrases:
  - "bots public launch plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: The public launch

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | GitHub, `gh` and git |
| **Framework** | None |
| **Storage** | The public repository |
| **Testing** | The GitHub jobs of the repository and fresh containers |

### Overview
Everything that can be proven without the public is proven in a private repository. The switch comes last, because it cannot be taken back. After it Skilled stays the source and each release replaces the tree.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [ ] The operator approved the build of this phase

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The GitHub jobs of the public repository are green on its first release
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Skilled to public by export, public to Skilled by patch.

### Key Components
- **The repository**: today there is no place to get the bots alone
- **The way back**: without it an outside change is lost at the next export
- **The signed app**: today only Skilled signs it

### Data Flow
An export becomes one commit and one release. An outside pull request is taken as a patch with its author, tested in Skilled and comes back with the next export. The pull request is then closed with a link to that release.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup gets the name and each yes. Implementation creates the private repository, runs its jobs, makes it public and releases. Verification installs as a stranger and tries the way back.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Live | The jobs of the repository | GitHub Actions |
| Trial | Install from the release | Fresh Linux container and the Mac |
| Trial | One outside change and back | A second branch and a new export |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 018 | Internal | Red | There is no tree to push |
| A name and a yes for each step | External | Red | Nothing leaves the Mac |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Something private shows up, or the release does not install
- **Procedure**: While private: delete the repository. After the switch: make it private at once and replace any secret. A public copy cannot be taken back
<!-- /ANCHOR:rollback -->
