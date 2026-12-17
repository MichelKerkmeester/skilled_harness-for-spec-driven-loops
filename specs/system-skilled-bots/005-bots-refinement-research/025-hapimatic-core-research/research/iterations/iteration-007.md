# Iteration 7: Can the spend window trust a partial history?

## Focus
All six strategy questions are answered. The source index had no telemetry retention entry, so this pass examines how recovery handles incomplete inputs. Coverage ranking remains uncertain without a graph.

## Actions Taken
1. Compared the pinned server’s boot prune with its aggregate recovery cutoff.
2. Traced folder deletion to the separate record writer to test the loss hypothesis.
3. Compared the record reader’s error branches with the planned evaluator and its fixtures.
4. Checked Omega and the parent and build decisions for overlap.

## Findings
1. Hapimatic keeps stored daily aggregates when pruning may have removed part of a day. It prunes raw events at boot after 90 days. Recovery compares the start of each UTC day with that cutoff, so even a partially retained day is excluded from historical recomputation. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/telemetryRetention.ts#L14] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/telemetryStore.ts#L132] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/telemetryStore.ts#L486] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/telemetry/executor.ts#L194-L221]

2. Skilled’s folder limit does not establish a loss of metered cost. Retention deletes evidence folders and trims index rows. The runner records cost separately in the identity’s records directory. Rebuilding reads that directory. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:703] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:709] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:739] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:552] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:657] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:296] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:899]

3. The status reader cannot distinguish an empty directory from a failed directory listing. Both yield empty records and empty skipped paths. Individual invalid files appear in skipped paths. Checking only that list would miss a directory failure. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:819] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:825] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:836] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:839]

4. The planned window counts metered records alongside gateway requests. Its task broadly covers unreadable inputs but the explicit pause requirement and acceptance test cover the ledger and window state. Neither test case exercises an unreadable metered history. This is a coverage gap in the plan. No deployed undercount was demonstrated. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/plan.md:66] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md:154] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/tasks.md:50] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md:165] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/acceptance-criteria.md:63]

5. Add a failure fixture to the existing spend-window plan. With a $5 cap, $4 metered and $1 in a distinct gateway request, deny directory listing after the record write. A tolerant scan would count only $1. Require one unreadable-spend notice and a pause. A readable empty directory with the same gateway input must stay below cap. Have the evaluator distinguish listing failure from success and report skipped records that could affect the window as incomplete. Preserve tolerant status reads. No second ledger is needed. [INFERENCE: based on the status reader error branch and the planned two-source sum] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:825] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/plan.md:29] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md:115] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md:165] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/telemetry/executor.ts#L211-L216] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/research/research.md:162] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/decision-record.md:41]

## Decision and license check
Omega already proposed the window. Keep the existing gateway ownership, request deduplication and subscription exclusion. The parent’s quarantine fix and the deployment decisions in 020 through 022 do not resolve the input failure. This proposal changes only the planned failure check. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/research/research.md:163] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/decision-record.md:41] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/decision-record.md:42] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/decision-record.md:40] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/decision-record.md:39] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:39]

Implement the principle independently. These server files carry AGPL-3.0-only. The MIT happy-cli exception does not cover them. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/telemetry/executor.ts#L1] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/telemetryStore.ts#L1] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/iterations/iteration-006.md:16]

## Ruled Out
Increasing the run folder limit would target the wrong storage location. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:705]

## Dead Ends
No evidence supports adding a second ledger or changing retention for the planned window. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md:115]

## Edge Cases
- Ambiguous input. The evaluator's choice of reader is unspecified. The failure example assumes reuse of the status reader.
- Contradictory evidence. The separate record path disproved the initial pruning hypothesis.
- Missing dependencies. Source history substitutes for the unavailable coverage graph.
- Partial success. Static analysis only. The fixture is proposed and has not run.

## Sources Consulted
Pinned Hapimatic server telemetry modules, Skilled status and run record modules, Omega research and the 024 window packet are cited inline. The separate storage trace was necessary to distinguish a missing evidence folder from a missing cost input.

## Questions Answered
No additional strategy questions. Folder retention alone does not demonstrate a spend undercount.

## Questions Remaining
Zero tracked. The eventual evaluator’s response to a directory read failure requires the fixture above.

## Assessment
- New information ratio: 0.90. Four new findings and one partial finding because the planned failure policy already exists.
- Questions addressed: no open strategy items.
- Questions answered: none newly closed.

## Reflection
Tracing the writer ruled out the apparent retention problem. Searching for retention terms alone missed the read failure because it happens during enumeration. Start future comparisons with the consumer’s error paths.

## Recommended Next Focus
Compare Hapimatic’s server instance lock with Skilled listener ownership after a stale process exits. Check prior lock decisions before proposing changes.
