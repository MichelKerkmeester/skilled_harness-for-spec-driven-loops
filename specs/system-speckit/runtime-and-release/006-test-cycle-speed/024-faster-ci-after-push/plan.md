---
title: "Implementation Plan: Phase 24: faster-ci-after-push"
description: "Divide two CI jobs into parallel jobs and give the bots git-hook harnesses their own workflow. Prove it by running the edited steps locally and comparing the first run on main."
trigger_phrases:
  - "faster ci after push plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 24: faster-ci-after-push

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | GitHub Actions YAML and Markdown |
| **Framework** | vitest projects and `node --test` |
| **Storage** | None |
| **Testing** | actionlint, the gate-input check and each job's own steps |

### Overview
Two jobs that run independent suites in a row become two jobs each. The git-hook harnesses move to a workflow with its own path filter. Running every step of the edited jobs locally proves the split, and the first run on main proves the time.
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
- [ ] The first run on main is green with equal test totals
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Independent jobs

### Key Components
- **`bin-skill-and-code-mode-tests`**: the second plugin job, with the same checkout and provisioning as the first.
- **Deep-loop matrix**: one entry runs `--project=serial`, the other `--project=!serial` and the `node --test` suites. The negation means a project added later still runs.
- **`bots-git-hooks.yml`**: the two harnesses. A path filter in its own workflow needs no job that first detects what changed.

### Data Flow
A push starts each workflow whose path filter matches. Its jobs run side by side and share nothing.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the step times and every reference to the jobs. Implementation edits the workflows and the documents that cite them. Verification runs the edited jobs' steps, then compares the first run on main.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Every `run:` step of the edited jobs runs once through `heavy-run` from the edited workflow files, install steps aside, and each must exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

`actionlint` and `gh`. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a split job fails on the runner for a reason of its own, or saves less than 10%. Revert the one commit.
<!-- /ANCHOR:rollback -->

---

