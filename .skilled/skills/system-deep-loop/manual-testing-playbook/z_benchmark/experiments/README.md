---
title: "Deep-Loop Benchmark Experiments"
description: "Policy for the decision record every experiment opens before a hub runtime change, with the record naming rule and the evidence each comparison must carry."
trigger_phrases:
  - "deep-loop benchmark experiments"
  - "experiment decision record"
  - "paired variant comparison policy"
  - "fan-out overhead evidence"
importance_tier: "important"
contextType: "general"
---

# Deep-Loop Benchmark Experiments

> One decision record per experiment that justifies a runtime change, kept as written once the decision is made.

---

## 1. OVERVIEW

This folder holds the experiment records behind runtime changes to the deep-loop hub. A record states the question, the evidence, the allowed claim and the decision. A later reader can then tell why a change was adopted, rejected, retried or left undecided.

The policy applies to any change in how the hub routes, scores, schedules or runs a loop. It keeps a comparison from turning into a change with no trace of the reasoning behind it.

### What Is in This Folder

| Path | Purpose |
|---|---|
| `README.md` | This policy |
| `TEMPLATE.md` | The sections every record fills |
| `<YYYY-MM-DD>--<question-slug>.md` | One decided experiment |

---

## 2. WHEN A RECORD IS REQUIRED

A comparison that justifies a runtime change to the hub needs one record. A runtime change covers routing, a scoring rule, a result schema, a pool setting or a concurrency default. It also covers the advice this hub gives about those settings.

A comparison means two versions measured on the same tests, or a measured run weighed against an existing default. The record holds the question, the evidence and the decision. Open it before the change lands, so the record explains the change rather than trailing it.

### The Hotfix Exemption

A fix for a failing test or a crash needs no record. The failure is the evidence, and the suite that failed is the judge. The exemption covers the repair only. A wider change that grows out of the fix, such as a new default or a new retry policy, follows the comparison rule again.

---

## 3. RECORD LIFECYCLE

Every record closes with a decision, a date and a reviewer. The decision is exactly one of four words, and the reviewer writes it after reading the evidence.

| Decision | Meaning |
|---|---|
| `adopt` | The evidence supports the change, and the change may land. |
| `reject` | The evidence does not support the change, and the incumbent stays. |
| `iterate` | The question is worth another run under a stated change of method or scope. |
| `inconclusive` | The evidence cannot decide the question at this time. |

`compare-variants.cjs` returns adopt, reject or inconclusive. `iterate` is the reviewer's call when the direction is credible but the run left the question open. Inconclusive is a real decision. It records that the question stays open and no change is authorized.

### Immutability and Supersession

A record is never edited after its decision. A later run, a corrected input or a changed question opens a new record. The new record supersedes the old one by name, such as `Supersedes: 2026-12-13--fanout-width-4-vs-2.md` in its Question section. The old file stays on disk exactly as decided, so the history of a claim survives every revision.

---

## 4. NAMING AND TEMPLATE

Records use the name `<YYYY-MM-DD>--<question-slug>.md`. The date is the day the record opens, before the first run it cites. The slug is lowercase and hyphenated, and it names the question rather than the tool. One record answers one question. When the same question needs three runs, the record cites all three.

Open every record from `TEMPLATE.md` in this folder. The template fixes the sections Question, Evidence class, Allowed claim, Non-claim, Owner, Reproduction, Result and Decision. Fill each one and leave none empty. The Evidence class section says whether the run was `fake-executor`, `live-provider` or `script`, so a reader can weigh the claim.

```text
manual-testing-playbook/z_benchmark/experiments/
+-- README.md
+-- TEMPLATE.md
+-- 2026-12-13--challenger-routing-adopt.md
`-- 2026-12-14--fanout-width-4-overhead.md
```

---

## 5. COMPARISON EVIDENCE

A paired comparison comes from `shared/behavior-benchmark/compare-variants.cjs`. Give it the incumbent and challenger result directories, both produced from the same outcome fixtures. It pairs rows by scenario and sample, keeps only held-out, graded and executed rows, and refuses a pair whose scenario hash or key version differs. It prints one JSON object with the pair counts, the dropped count, the Wilson interval and the verdict.

```bash
node .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs \
  --incumbent <incumbent-dir> --challenger <challenger-dir>
```

Paste that JSON into the record's Result section without editing its counts or verdict. A refusal is not a verdict, so resolve the mismatch and run again. The Decision section may adopt, reject or mark inconclusive, and it names the evidence behind the call.

The tool targets outcome fixtures. A process scenario without an `outcome` section stays out of scope, because a pass bucket does not measure found versus planted.

---

## 6. OVERHEAD EVIDENCE

A fan-out overhead report comes from `runtime/scripts/bench-fanout-overhead.cjs`. The script drives the real fan-out runner with stub executor binaries at widths 1, 2, 4 and 8. Its JSON report holds wall time, the sum of lineage durations, the overhead ratio against width 1 and the count of contention events.

```bash
node .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs \
  --runs 3 --out <report.json>
```

The report is labelled `fake-executor`. It measures runner overhead only. Stub executors do no model work and add no provider latency, so a stub report never supports a claim about provider throughput or cost. It supports a claim about spawn, gateway and containment cost at a given width.

A live-provider overhead run needs its own record first, because it spends money. Open the record with the question, the widths and the spend before the first call. Until that record exists, a live-provider number has no home and no claim.

---

## 7. RELATED RESOURCES

- [Experiment template](./TEMPLATE.md) - the eight sections every record fills.
- [Benchmark reports](../reports/README.md) - the run index and its storage rule.
- [Benchmark README](../README.md) - the archive and its rerun policy.
- [Behavior benchmark](../../../shared/behavior-benchmark/README.md) - the runner, outcome fixtures and the comparison tool.
- [Runtime scripts](../../../runtime/scripts/README.md) - the overhead script and the other hub scripts.
