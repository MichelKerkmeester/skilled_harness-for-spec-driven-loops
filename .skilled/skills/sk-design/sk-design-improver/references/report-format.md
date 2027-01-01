---
title: Report Format
description: Severity levels, evidence rules and the shape of the improve report.
trigger_phrases:
  - "improve report format"
  - "how to write the improve report"
  - "severity and evidence rules"
importance_tier: important
contextType: implementation
version: 1.0.1.0
---

# Report Format

The report has no scores. It says what is wrong, where and what changed.

## 1. Severity

Tag every finding with one of four levels:

- **Blocker.** Someone cannot finish a task, reads something untrue or cannot read or reach a main control.
- **Friction.** A task takes longer or confuses, or the screen reads as machine-made.
- **Polish.** A small fix that does not affect the task. Keep this list short so it does not bury the findings that matter.
- **Ask first.** A fix that would move a frequently used control, change the navigation or alter the visual identity.

## 2. Evidence

Every finding names its file and line and describes what the code does today. Code reading alone cannot back a claim about how the screen looks. Write "not verified" for those claims instead of a finding. A check you skipped counts as not run. It never counts as a pass. When one root cause appears in many places, report it once with the count.

## 3. Not checked

The report always ends with a Not checked list. It names everything you could not verify. The page probe needs a browser. Without one, the measures it would have taken go here as "not checked".

## 4. Before and after

After a fix, list what changed by screen. Capture before and after of the same screen with the same data and appearance when you can. Put them next to each other at the same size and enlarge the changed regions. When the biggest visible difference is not the one you meant, make one more pass and no more. Without pictures, this goes under Not checked.

## 5. Rewritten copy

End with a Rewritten list when any copy changed. It holds each string you changed or wrote, shown old then new, with its file and line. The owner reads this list first, because new wording is where a fix can say something the product never said. Leave it out when no copy changed.
