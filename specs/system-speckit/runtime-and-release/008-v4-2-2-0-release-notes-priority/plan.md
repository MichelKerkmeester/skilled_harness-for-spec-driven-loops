---
title: "Implementation Plan: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead"
description: "Reorder one changelog file with a scripted transform that asserts no anchor or bullet is lost, check its shape, then rebuild and republish the GitHub release body."
trigger_phrases:
  - "v4 2 2 0 release notes priority plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, Python 3 scripts |
| **Framework** | sk-create-changelog |
| **Storage** | None |
| **Testing** | `check_changelog_shape.py`, `build_release_notes.py` |

### Overview
One changelog file is reordered by a scripted transform that asserts every anchor, H4 and `#c-` link survives. The shape checker proves the file, and the release builder produces the body that replaces the GitHub release body of `v4.2.2.0`.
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
- [x] `check_changelog_shape.py .skilled/changelog/skilled/v4.2.2.0.md` prints `PASS`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single document reorder.

### Key Components
- **`.skilled/changelog/skilled/v4.2.2.0.md`**: the changelog, which is also the release body source.
- **`build_release_notes.py`**: turns the changelog into the GitHub release body.

### Data Flow
The changelog is edited, `build_release_notes.py` renders it to a body file and `gh release edit v4.2.2.0 --notes-file` publishes that body.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`check_changelog_shape.py` prints `PASS`, and the live release body read back with `gh release view` equals the built body.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

`python3`, `gh` signed in as MichelKerkmeester.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: the operator rejects the new order. Revert the commit and republish the old body with `gh release edit v4.2.2.0 --notes-file` from the saved pre-update copy.
<!-- /ANCHOR:rollback -->

---
