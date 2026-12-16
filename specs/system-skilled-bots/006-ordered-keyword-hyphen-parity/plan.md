---
title: "Implementation Plan: Ordered keyword hyphen parity and stale compiled-route test pins"
description: "Teach the bots router's ordered matcher that a hyphenated word and the same words spaced apart are one match, then bring two stale test pins up to the live registry and corpus."
trigger_phrases:
  - "ordered keyword hyphen parity plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Ordered keyword hyphen parity and stale compiled-route test pins

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS |
| **Framework** | Compiled routing engine under `.skilled/bin/lib/compiled-routing` |
| **Storage** | None |
| **Testing** | `node --test` |

### Overview
The ordered matcher walks prompt words and tries each way the next wanted word can match: as the same word, as a hyphenated wanted word spelled over several prompt words, or as several wanted words joined by hyphens in one prompt word. The tokenizer `promptWords` stays unchanged, so the compiler's counts and hashes do not move.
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
- [x] `node --test .skilled/bin/tests/*.test.cjs` prints `fail 0`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Rule-based keyword router per hub

### Key Components
- **`wordMatches`**: lists each way one wanted word matches at one prompt position, as wanted and prompt words consumed
- **`orderedWordsFrom`**: walks the matches in order, with at most three prompt words between two matched words

### Data Flow
A prompt is split into words by `promptWords`, the wanted keyword the same way, and `orderedWordsFrom` decides whether the keyword's words appear in order within the gap.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The existing hyphen-parity test covers the defect. One new test covers the whole-word edge. The full `.skilled/bin/tests` gate runs against a clean HEAD baseline.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

N/A. No dependency beyond the components named in the architecture.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Revert the commit. The router change touches no compiled artifact, so no re-mint is needed either way.
<!-- /ANCHOR:rollback -->

---
