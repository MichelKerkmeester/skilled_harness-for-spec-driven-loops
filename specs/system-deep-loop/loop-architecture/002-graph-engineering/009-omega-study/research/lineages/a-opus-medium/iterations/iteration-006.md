# Iteration 6: State, durability and resume

## Focus
The resume part of key question 1, deferred in iteration 1: omega durable-task-claim.ts, runtime-tool-journal-checkpoint.ts and the durable task journal against loop.cjs resume behaviour, loop-lock.cjs, and the runtime library's receipts and effect recovery. While mapping the runtime library, this iteration also found libraries that bear on iteration 2's evidence-trust findings.

## Actions Taken
1. Read omega runtime-tool-journal-checkpoint.ts and durable-task-claim.ts headers and claim takeover logic.
2. Read loop-lock.cjs flags and staleness handling, and the resume-after-restart playbook contract.
3. Listed runtime/lib and read the READMEs of deep-research-sealed-artifacts, blinded-adjudication, sealed-reference-artifacts and receipts-and-effect-recovery.
4. Grepped scripts, mode folders and command YAMLs for callers of the sealed-artifact and blinded-adjudication libraries.

## Findings
1. [P1] A crash in the middle of a mutating loop item leaves no trace. Omega writes a `started` record carrying a claim (who, when, lease) before a side-effecting step runs, and only an expired claim may be taken over, with the new claim naming the one it replaces [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task-claim.ts:5] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task-claim.ts:85]. Deep-loop's contract says "the log has no dispatch row, so a dispatched writer shows up as a ready unit with no row" [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:131], and the resume scenario declines dispatch before the restart, so a crash mid-writer is never exercised [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:32]. Change: add `loop.cjs start --item <id>` that appends a `started` row with an owner and lease for mutating items; after a restart `status` reports "started, not recorded" and tells the operator to inspect the workspace diff before redispatching; a start after the lease records the row it takes over. Benefit: safe resume for unattended graph loops, where a half-applied edit is the likeliest crash state. Cost and risk: one subcommand and one row type; logs without started rows keep today's behaviour.
2. [Correction to iteration 2 finding 1, still P1] Deep-loop already has sealing code. `deep-research-sealed-artifacts` and `deep-review-sealed-artifacts` seal lane artifacts with digests and verify replay [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-sealed-artifacts/README.md:16], and `sealed-reference-artifacts` proves two runs consumed byte-identical inputs [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/sealed-reference-artifacts/README.md:12]. A grep finds no caller in runtime/scripts, the mode folders or the deep command YAMLs; only other runtime/lib modules reference them. So the gap iteration 2 named is wiring, not design: call the sealed-artifact helpers from verify-iteration.cjs and fanout-merge.cjs. Cost drops from small to smaller.
3. [Correction to iteration 2 finding 2, still P1] A reviewer-blind adjudication service exists and is not wired. `blinded-adjudication` separates a candidate's identity from its judgment and folds components into one fail-closed verdict, and its README calls it "additive-dark" [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md:12]. Deep-review's self-check does not call it [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2279]. Change: route the P0/P1 self-check through this service and, where a second executor exists, run the judging on it. Benefit: identity-blind and model-independent checks with existing code. Cost and risk: integration work only.
4. [P2] Dark runtime services are easy to over-credit. Omega tags each README claim with the test that verifies it (`verified-by`) [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:57]. Deep-loop's runtime/lib holds services that the command path never calls (finding 2 and 3), and a reader of the library README cannot tell which. Change: a small check script (beside check-documentation-drift.cjs) that lists every runtime/lib service as wired or dark with its first non-lib caller, and fails when a mode doc describes a dark service as active. Benefit: synthesis and docs stop crediting unwired safety. Cost and risk: low.
5. [Parity] Run locks with lease and takeover. loop-lock.cjs acquires with a TTL, owner pid and nonce, and runs status through the library's staleness check [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/loop-lock.cjs:28] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/loop-lock.cjs:120], matching omega's claim lease [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task-claim.ts:5]. No change.
6. [Parity] Idempotent effects on replay. The receipts-and-effect-recovery layer carries idempotency keys and a postcondition mode for effects [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-adapters.ts:45] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-adapters.ts:198], matching omega's journal of committed tool-call fingerprints [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/runtime-tool-journal-checkpoint.ts:6]. No change.

## Questions Answered
- How do omega's loop logic, stop rules, state, convergence and resume compare with the deep-loop runtime, and what should change?

## Questions Remaining
Key question 5 (automation, integration, operator UX).

## Ruled Out
- Porting omega's multi-tenant durable run store: deep-loop runs are packet-local and single-owner.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: iteration 2 findings 1 and 2 said deep-loop lacked digests and an independent checker; the runtime library has both, unwired. Resolved as a wiring gap; both findings keep P1 at lower cost.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task-claim.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/runtime-tool-journal-checkpoint.ts:1
- .skilled/skills/system-deep-loop/runtime/scripts/loop-lock.cjs:1
- .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:131
- .skilled/skills/system-deep-loop/runtime/lib/deep-research-sealed-artifacts/README.md:1
- .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md:1
- .skilled/skills/system-deep-loop/runtime/lib/sealed-reference-artifacts/README.md:1
- .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-adapters.ts:45

## Assessment
- New information ratio: 0.6
- Questions addressed: key question 1, key question 2 (corrections)
- Questions answered: key question 1

## Reflection
- What worked and why: listing runtime/lib before claiming a gap surfaced existing code that changed two earlier findings.
- What did not work and why: iteration 2 checked only the scripts, not the library, so it overstated the design gap.
- What I would do differently: list the library folder before calling any runtime capability missing.

## Recommended Next Focus
Automation, framework integration and operator UX: omega's CLI and studio surfaces (packages/cli, durable workers, schedules, live steering) against /deep:* command presentation, status.cjs, loop-heartbeat.cjs, run-now and pause sentinels, and the skill advisor.
