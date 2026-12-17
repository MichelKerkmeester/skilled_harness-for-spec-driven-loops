---
title: "Implementation Plan: Phase 4: residue-and-machine-cleanup"
description: "Edit two live Skilled strings, move npm off Hermes's private Node, then delete the Hermes install and shell lines on the Mac."
trigger_phrases:
  - "residue and machine cleanup plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: residue-and-machine-cleanup

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JSON manifest, Node test file, zsh profile files |
| **Framework** | Skilled doctor and decision-capture hook |
| **Storage** | User home directory |
| **Testing** | `agents-md-manifest.cjs --check`, `node --test`, interactive zsh probes |

### Overview
Repoint `npm` and `npx` before anything is deleted, so npm never breaks partway. Confirm no process or launchd job uses Hermes, then delete the install. Edit the two live repo strings and rerun their gates.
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
- [x] Manifest check and agents-md suites pass
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Removal with a fallback moved first.

### Key Components
- **`~/.local/bin` shims**: `node` already pointed at nvm Node 26.13.0, while `npm` and `npx` pointed at Hermes's Node. Pointing them at the same nvm install keeps one Node behind all three.

### Data Flow
An interactive shell resolves `npm` through `~/.local/bin`, which now leads to nvm Node 26.13.0.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Probe `npm --version` and `which npm` in an interactive zsh after the repoint. Run the manifest check and the three agents-md suites, and the capture-core test before and after the fixture edit.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

nvm Node 26.13.0, already installed.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

The repo edits revert with the commit. The `~/.profile` and `~/.zshrc` edits have copies saved in the session scratchpad. `~/.hermes` was deleted permanently on the operator's choice and cannot be rolled back. Reinstalling Hermes Agent is the only route back.
<!-- /ANCHOR:rollback -->

---
