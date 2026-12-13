---
title: "Experiment Decision Record Template"
description: "The copyable record for one benchmark comparison: its question, evidence class, allowed claim, non-claim, owner, reproduction, result and decision."
trigger_phrases:
  - "experiment decision record"
  - "experiment decision template"
  - "benchmark experiment record"
importance_tier: "normal"
contextType: "general"
---

# Experiment Decision Record Template

> Copy this file to `<YYYY-MM-DD>--<question-slug>.md` before the first run. A record is not edited after its decision; a new record supersedes it by name.

---

## 1. OVERVIEW

One record freezes one question before its run and one decision after it, so a later reader sees what was measured, what the numbers allowed and who signed it. A fix for a failing test or a crash needs no record.

---

## Question

<State the change under test, the incumbent it challenges, the fixtures both sides run and the outcome that would settle the question. Write it before the first run and name the record this one supersedes, if any.>

---

## Evidence class

<Name the grader (`script`, `judge` or `human`) and the execution class (`fake-executor` or `live-provider`). A fake-executor run cannot support a live-provider claim.>

---

## Allowed claim

<State the one sentence this result supports, with its metric, fixtures and hub versions, and keep it inside the evidence class above.>

---

## Non-claim

<State what the result does not show: families or scenarios it never ran, live behavior it never exercised and cost it never measured.>

---

## Owner

<Name the person who ran the comparison and the reviewer who signs the decision.>

---

## Reproduction

<List the commands that produced both result directories, the commit both sides ran (`git rev-parse HEAD`) and the two directories: incumbent `<dir>` and challenger `<dir>`.>

---

## Result

<Paste the `compare-variants.cjs` JSON unchanged: pair counts, dropped count, Wilson interval and verdict.>

---

## Decision

<Write `adopt`, `reject`, `iterate` or `inconclusive`, with the decision date and the reviewer's name. The record closes here; a later question gets a new record that names this one.>
