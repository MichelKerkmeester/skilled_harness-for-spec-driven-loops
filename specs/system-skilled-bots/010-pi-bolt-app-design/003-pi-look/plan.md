---
title: "Implementation Plan: Phase 3: pi-look"
description: "How phase 3 is built and proven."
trigger_phrases:
  - "pi look plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: pi-look

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Rust 2021 |
| **Framework** | ratatui |
| **Storage** | None |
| **Testing** | cargo test, golden frames, pictures, one independent review |

### Overview
The step layout already returns rows with a kind. The phase changes which rows a folded step gives and gives a row a ground that depends on the state of its step. The word marking is translated from Pi, the rest follows its rules.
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
- [ ] `cargo test` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` prints no failed test and no fewer tests than the baseline
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure layout functions from a step to rows, as today

### Key Components
- **Folded rows** in `layout/live.rs`: five lines, earlier lines, `Took`
- **Box ground** in `components/step_row.rs`: one ink per state over the full width
- **Changed words** in `text/changed_words.rs`: a word comparison of two lines, translated from Pi
- **Thought in the chat**: the rows of the steps view, used by the chat instead of one sentence

### Colours of Pi
Read from `theme/dark.json` at commit 4f4f7d5 and converted from OKHSL with the package `culori`. The 256-colour column is the nearest entry of the palette by RGB distance.

| Use | Pi | Hex | 256 |
|---|---|---|---|
| Thought | `okhsl(226 7% 65%)` | `#96a0a4` | 247 |
| Box, running | `okhsl(229 5% 24%)` | `#34383a` | 237 |
| Box, done | `okhsl(158 46% 25%)` | `#254131` | 236, a grey, so a green such as 22 must be chosen by hand |
| Box, failed | `okhsl(19 54% 25%)` | `#5b282a` | 237, the same as running, so a red such as 52 must be chosen by hand |

A marked word is drawn in reverse video, as Pi does. At 16 colours and in mono no ground is drawn and the marks of a step carry its state.

### Word marking of Pi
From `diff.ts` lines 28 to 76 and 117 to 129: words are compared only when exactly one removed line stands before exactly one added line. The shared indent is set apart first. The leading blanks of the first changed part are not marked. Pi-Bolt marks nothing above 4,096 letters together.

### Data Flow
Step record, folded or open rows, ground by state, one draw path for the chat and the steps view.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the drawing rules and the colours of Pi. Implementation goes from the inks over the boxes to the chat. Verification compares pictures and lets the reviewer judge.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Rows of each step kind, changed words | cargo test |
| Integration | Golden frames of chat and steps view | `tests/golden` |
| Manual | The same invented run beside the pictures of Pi | tmux, a browser, an Opus high reviewer |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Source of Pi at commit 4f4f7d5 | External | Green | The word marking would be written from the rule alone |
| Phase 2 | Internal | Yellow | A click on a thought would act on press |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A step loses a fact it shows today, or hostile text is drawn as more than text
- **Procedure**: Revert the commits of this phase. No stored data changes.
<!-- /ANCHOR:rollback -->
