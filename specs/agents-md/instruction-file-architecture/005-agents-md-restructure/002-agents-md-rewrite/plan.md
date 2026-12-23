---
title: "Implementation Plan: Phase 2: agents-md-rewrite"
description: "Replace AGENTS.md with the reviewed draft, move its manifest, canary list and two citations along, and prove no rule was lost by the ledger."
trigger_phrases:
  - "agents md rewrite plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: agents-md-rewrite

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Markdown, JSON manifest |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `node --test`, bash, the canary |

### Overview
The phase puts the reviewed draft in place and moves everything that depends on the old section list with it. The text, the manifest, the canary list and the citations change in one commit, because each of them fails without the others.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phase 001 is complete
- [x] `git diff b3690e5e316 origin/main -- AGENTS.md` is empty, or its change is merged into the draft and the ledger

### Definition of Done
- [x] Every acceptance row is `Met`
- [x] `agents-md-check.cjs --source` prints `STATUS=OK`
- [x] The canary and all doctor suites pass
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One text, one manifest derived from it, one canary that guards it.

### Key Components
- **`AGENTS.md`**: the only instruction text every runtime loads
- **Manifest**: tells `/doctor:agents-md` which sections Skilled ships. Gone: `violation-recovery`, `post-execution-gates`, `final-state-verification`, `self-check`, `s10-quick-reference`, `operational-mandates`. New: `honesty-and-untrusted-content`
- **Moved parents**: `completion-verification` stays in section 4, `memory-save` and `goal-posture` go to section 6, `gate-6` and `reply-rules-and-mandates` to section 8
- **Pins that stay**: verification-labels, iron-law, max-bytes, gate3-contract, child-exemption, section-numbers as 1 to 9, root-presence

### Data Flow
The draft becomes `AGENTS.md`. The hand-written part of the manifest is edited, then `--write` derives the bodies and hashes from the text. The check and the canary read the result.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms phase 001 and looks for changes to the live file. Implementation replaces the text, the manifest, the canary list and the citations. Verification runs every check and walks the ledger.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Automated | Sections, pins, order, size and required clauses | The four doctor suites, the source check, the canary |
| Search | Citations of section numbers and retired headings | `rg` |
| Reading | Every ledger row against the new text | A reviewer who did not write it |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 001 | Internal | Yellow | Retired sections come back in every updating project |
| Reviewed draft and ledger | Internal | Yellow | There is no text to ship |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Phase 003 rejects the text, or a check fails and is not repaired within three attempts
- **Procedure**: Revert the one commit. Text, manifest, canary list and citations return together
<!-- /ANCHOR:rollback -->

---
