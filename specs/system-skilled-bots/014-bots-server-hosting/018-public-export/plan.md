---
title: "Implementation Plan: The public tree from Skilled"
description: "A script copies by rule, adds the files that only the public tree has, scans the result and stops on doubt."
trigger_phrases:
  - "bots public export plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: The public tree from Skilled

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Plain JavaScript on Node and GitHub Actions |
| **Framework** | None. `git archive` and the list of phase 016 |
| **Storage** | A folder that the user names |
| **Testing** | vitest, two exports side by side and an empty container |

### Overview
The export reads a commit and never the working folder, so local leftovers cannot slip in. Rules say what travels. A file without a rule stops the export, because a forgotten file is found then and not by a user.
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
- [ ] All acceptance criteria met
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One way only, from Skilled to the public tree. The tree is never edited by hand.

### Key Components
- **`public-export.mjs`**: today no command builds the tree
- **`assets/public-repo/`**: a front page for people who do not know Skilled. The README of the skill speaks to those who have it
- **The scans**: today nothing looks for a private name

### Data Flow
The script takes a commit, copies what the rules name, adds the engine files and the public files, sets the address of the ready app and writes the Skilled commit into the tree. Then it scans for secrets, names and links. Any finding ends it with an error.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup writes the rules and the list of private names. Implementation writes the script, the public files and the jobs. Verification builds twice, compares and starts from nothing in a container.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Rules, a full folder, a planted secret, a planted name | vitest |
| Trial | Clone, install, suites, app and a stub bot | An empty Linux container |
| Comparison | Two exports of one commit | `diff -r` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phases 016 and 017 | Internal | Red | The tree does not run alone |
| A yes to the build | External | Green | Nothing is built |
| The fuller README of the bots skill | Internal | Yellow | The front page starts from it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A scan finds something private, or the tree does not run
- **Procedure**: Delete the exported folder and repair Skilled. Nothing was pushed
<!-- /ANCHOR:rollback -->
