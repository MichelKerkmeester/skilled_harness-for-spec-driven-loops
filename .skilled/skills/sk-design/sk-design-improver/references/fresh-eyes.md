---
title: Fresh Eyes
description: The one fresh-eyes reviewer, its brief and how much weight its answer carries.
trigger_phrases:
  - "fresh eyes review"
  - "independent design reviewer"
  - "second pair of eyes on the result"
importance_tier: important
contextType: implementation
version: 1.0.0.0
---

# Fresh Eyes

A fresh-eyes review is one look at the result by a reviewer that did not make the edits.

## 1. When to start one

Start one reviewer after the fixes and before the report, when the runtime can start a sub-agent. Start one only. If no sub-agent can start, skip the review and say so in the report.

## 2. The brief it gets

The reviewer gets three things and nothing else. Copy this template and fill in each line:

```
Result: <the screens after the change, as screenshots when you can capture them>
Product: <one line on what the product does and for whom>
Criteria: <whether the screens could pass as another product and what looks machine-made>
```

The brief holds nothing about the edits: no before state, no list of what changed and no edit history. The reviewer judges the result the way a new user would see it.

## 3. How to weigh its answer

The reviewer only reads and never edits. It runs once. Treat the answer as one opinion, not a verdict. The person running the mode decides on its points. Check each point against the code and the sign list before you act on it. Fix what holds up. Say in the report what the reviewer said and what you changed because of it.

## 4. When no sub-agent is available

The report says plainly that no fresh look happened. Never write that a fresh-eyes review passed when none ran.
