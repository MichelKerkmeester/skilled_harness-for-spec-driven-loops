---
title: "Implementation Plan: Phase 1: research-merge-unslop-anything-and"
description: "Research plan: two models, five iterations each, then one checked synthesis."
trigger_phrases:
  - "research merge unslop anything and plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: research-merge-unslop-anything-and

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown and JSON research records |
| **Framework** | `/deep:research` fan-out |
| **Storage** | None |
| **Testing** | Citation checks and packet validation |

### Overview
Two models research the same topic side by side. The lead merges their reports, checks the main claims against the files and writes one recommendation.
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
- [x] `ls research/lineages/*/iterations/iteration-*.md | wc -l` prints 10
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Parallel research with one lead.

### Key Components
- **Two workers**: independent reports from `deepseek-v4.1-flash-free` and `mistral-5-flash`.
- **Lead**: merge, file checks and the recommendation.

### Data Flow
Topic to worker iterations, to worker reports, to the merged registry, to `research/research.md`.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup places the packet and the source copies. Implementation runs both workers and writes the synthesis. Verification checks the citations and validates the packet. `tasks.md` owns the ordered tasks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Print every cited repository line and compare it with the claim. Rerun the detector and the contrast functions where a claim rests on their output.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

OpenCode, Vibe and the two offline copies. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: the operator drops the idea. Revert the one commit, which only adds the `improver` sub-track and its line in the track metadata.
<!-- /ANCHOR:rollback -->

---

