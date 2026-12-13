# Failed reasons a run can end on

Listed from the code on `0b276ed2397` before the routing table was written. Paths are under `.skilled/skills/system-skilled-bots/runtime/lib/` unless named otherwise. Route before is what `routeOutcome` returned before this phase; route after is the table's row.

| Reason | Produced at | Route before | Route after |
|--------|-------------|--------------|-------------|
| `provider-unavailable` | dispatch.ts:1049 | defer | defer |
| `executor-unavailable` | dispatch.ts:979 | stop | stop |
| `executor-command-invalid` | dispatch.ts:979 | retry | retry |
| `read-only-unconfined` | dispatch.ts:967 | none: the runner turns it into a refusal (runner.ts:1827) | none |
| `recursion-guard` and `recursion-guard-<layer>` | dispatch.ts:1033, from the deep-loop failure rows (system-deep-loop executor-audit.ts:60) | retry | retry |
| `vibe-run-unfinished` | dispatch.ts:1041 | retry | retry |
| `maxDurationReached` | dispatch.ts:1053 | retry | quarantine |
| `timeout` | dispatch.ts:1054 | retry | quarantine; retry when the bot sets `retry_timeout: true` |
| `crash`, `missing_output`, `invalid_output`, `model_mismatch`, `other`, `dispatch_receipt_write_failed` | dispatch.ts:1056, the deep-loop failure rows (executor-audit.ts:49) | retry | retry |
| `stalled` | runner.ts:1771 | retry | retry |
| `stopped-by-operator` | runner.ts run control, run-record.ts:59 | quarantine | quarantine |
| `action-kind-invalid` | runner.ts:1876 | retry | retry |
| `needs-you-item-refused:<reason>` | runner.ts:1958 | retry | retry |
| `decision-marker-empty` | runner.ts:1964 | quarantine | quarantine |
| `postcheck-failed` | runner.ts:1976 | quarantine | quarantine |
| `error` | runner.ts:1984, a dispatch outcome with no reason | retry | retry |
| `result-event-unrecorded` | runner.ts:2003 | quarantine | quarantine |
| `runner-error` | runner.ts:1130, 1141 | retry | retry |

Only the two budget rows change in this phase. `action-kind-invalid` repeats on every attempt like `decision-marker-empty` does, so a retry spends attempts on it; that is outside this phase's scope and is noted in the implementation summary.

## Repository bots and the timeout retry

This repository has no `bots/` folder, and the shipped recipes and checker fixtures set no `retry_timeout`, so no bot here relied on a timed-out retry. The opt-in restores it per bot elsewhere.
