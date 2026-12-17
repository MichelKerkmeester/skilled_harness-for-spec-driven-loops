---
title: "Stall watchdog evidence report"
description: "How every recorded stall_detected warning ended, and whether a kill-and-requeue follow-up is warranted."
trigger_phrases:
  - "stall watchdog evidence report"
importance_tier: "normal"
contextType: "research"
---
# Stall watchdog evidence report

No-go: a stall warning does not predict a hung lineage. 160 of the 264 warned lineages later completed, a median of 24.5 minutes after the warning, so killing at the warning would have killed them.

---

## Method

The read-only script `scratch/stall-join.py` (deleted at close, its logic is the rest of this paragraph) walked every `observability-events.jsonl` under `specs/` in line order on 2026-12-17. For each `stall_detected` row it held the warning open per lineage label. The same label's next `completed`, `failed` or `stopped` row closed it into that bucket. A later `started` row for the label, a second warning or the end of the file closed it as no terminal row. Times come from `observed_at_iso`, because only 97 of the 264 rows carry `quiet_ms`. The `failed` status rows carry no failure class, so this report cannot separate timeouts from other failures.

Totals line printed by the script:

```text
ledgers=420 warned_ledgers=175 warnings=264
malformed_lines=0 unattributed=0 rows_with_quiet_ms=97
```

The spec's `rg --files` count was 419 ledgers. The script's walk found 420 because `rg` skips one hidden path. The warning count matches the measured 264 exactly.

---

## Buckets

```text
bucket completed=160
bucket failed=86
bucket stopped=2
bucket no_terminal_row=16
```

The four buckets sum to 264, every warning in exactly one. A second run printed identical output.

By label, which stands in for the executor because `started` rows name no kind, `luna` leads with 45 warnings (26 completed, 18 failed, 1 stopped), then `sol` with 25 (12 completed, 9 failed, 4 no terminal row). `glm` is the only label where no-terminal-row warnings (3 of 6) lead.

---

## Timing

```text
minutes completed n=160 median=24.5 p90=68.0 max=186.8
minutes failed n=86 median=20.4 p90=48.3 max=101.9
```

These are minutes from the warning to the terminal row. The warning fires after 5 quiet minutes (the 300000 ms default), so the median warned lineage that completed finished about 25 minutes after its warning.

---

## Decision

**No-go** on a kill-and-requeue follow-up. The plan's rule was that a go needs no-terminal-row warnings to outnumber warnings that later completed. They do not: 16 against 160. A lineage that goes quiet for 5 minutes usually finishes. The 16 no-terminal-row cases are 6% of warnings. The ledgers do not say why those 16 never ended, so a manual stop or restart is possible but unconfirmed.

What the evidence does support is narrower. The warning stays a warning, and if a hard cap is ever wanted, one set about 70 minutes after the warning (the completed p90 is 68.0) would have spared nine in ten of the lineages that went on to complete. No packet is opened for that now.
