# Iteration 9: Closing Q1 and Q2, and the ranked per-mode recommendations with a phased order

## Focus

The work was to close Q1 and Q2 against the evidence from iterations 1 and 2, then draft the ranked per-mode recommendations and the phased adoption order for synthesis. Q1 had two open follow-ups: whether `first-run-setup.ts` keeps a proof trail (iteration 1 F4) and how `isolation.ts` compares with Omega's `SandboxPolicy` (F6). Q2 was left open because its integrations and durable-execution parts were shallow. This iteration read those areas: Omega `durable-task.ts`, `functional-interrupt.ts`, `integrations/acp`, `tools/` and the hub entry `self-improving-agent`, each set against bots `answer.ts`, the runner's resume path and the drain's orphan handling.

Interpretation: "close" means each open sub-item gets a cited verdict (take, adapt, parity or do not take). Where a verdict depends on a runtime probe, it stays UNKNOWN.

## Actions Taken

1. Read iterations 1 and 2 (findings, open items) and the current `research.md`.
2. Read Omega `packages/core/src/durable-task.ts` (header, recovery decision) and `functional-interrupt.ts` (interrupt and resume contract).
3. Listed Omega `integrations/acp`, `tools/` and `hub/self-improving-agent`, and read the ACP README and the hub entry README and manifest.
4. Read bots `answer.ts` (header), the runner resume path (`runner.ts` resume prompt and secret scan), `first-run-setup.ts` (header, step table, checker step), `isolation.ts` (header, timeouts) and the drain's orphan handling (`request-drain.ts`).

## Findings

1. **Q1 F4 closed: bots setup re-checks every step live and does not trust its own record. The only missing piece is a smoke run, which earlier rows already cover.** The bots step table "re-checks live, so a rerun resumes where the last one stopped instead of trusting its own record", and every repository write waits for a typed yes [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:4-11]. The table runs state, config, bot, commit trigger, checker and drain, and ends with the executor login proof, "the only step that spends an executor call" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:1218-1240]. The checker step passes on checker exit 0 and reports `FAIL` lines; it runs no bot [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:822-834]. Omega's `.omega/first-run-evidence.json` keeps refs to trace, eval, simulation and release (iteration 1 F4). Verdict: do not add an evidence-ref file, because bots' live re-check is the stronger proof of setup state. The real gap is a smoke run of the new bot, which the recipe smoke run (iteration 4 rank 1) and the create-time acceptance stub (iteration 1 rank 2) already cover [INFERENCE: based on first-run-setup.ts:822-834 and research.md Q1/Q3 tables].

2. **Q1 F6 closed: bots `isolation` is worktree placement only. It has no network, egress or output-size field, so Omega's `SandboxPolicy` network and output caps have no bots slot.** The module places an unattended run in its own sk-git worktree, links shared paths so "setup needs no network", and removes a tree only when it is clean [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:1-22]. The only bounds in it are git timeouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:182] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:527]. Omega's `SandboxPolicy` declares `network`, `egressAllowlist`, `timeoutMs` and `maxOutputBytes` (iteration 1 F6). Network and egress belong to 022/011's egress allowlist (known context), and the time bound already exists as `boundSeconds` (iteration 2 F4). A `maxOutputBytes` cap on the stream file is the one field left; whether bots already caps the stream size is UNKNOWN (not read).

3. **Q2: Omega's durable-task recovery plan is at parity with the bots drain's orphan handling, so there is nothing to port.** Omega decides recovery from the journal: no records means `start`; a failed step means `needs_compensation` when rollback refs exist, otherwise `terminal`; a stale started side-effect step means `needs_review`; a stale started compute step means `restart`; a recent started step means `resume`. A step idle past 5 minutes counts as stale [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task.ts:50-51] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task.ts:1373-1378] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task.ts:1436-1450]. Bots maps one-for-one at the request level. A claim with no dispatch evidence goes back with one more attempt (`start`). A claim whose child still works stays deferred. A claim with dispatch evidence is quarantined (`needs_review`) unless the bot opted in to recovery, which reruns it at most twice a day with a line telling the run to check what already happened (`restart` with a warning) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:640-697]. `needs_compensation` has no bots analogue, because bots records no rollback refs. The one effect that would need it is the planned push and PR step (iteration 2 rank 4) [INFERENCE: based on request-drain.ts:640-697 and durable-task.ts:1436-1440].

4. **Q2: Omega's functional interrupts journal many pending answers per step. Bots parks one question per run and resumes it as a new run, which is the right grain for a CLI child.** Omega returns `{status: "suspended", interrupts}` with ids that are stable for the same replay scope and order, and it refuses an `ambiguous_resume` when several interrupts are pending and the resume is not id-keyed [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/functional-interrupt.ts:11-46]. Bots writes the answer before it enqueues one `resume` keyed by the item id, so a repeated answer stores one request [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:5-12]. The resumed run carries the parked prompt plus the question and answer, and both are scanned for secret literals [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1985-1987]. It works in the parked tree and refuses when the posture changed [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1080-1106]. Step replay cannot transfer, because the CLI child owns its loop (iteration 2 F1). Verdict: parity at bots' grain; do not take.

5. **Q2: Omega's ACP integration makes Omega an ACP agent for editors. It is not a client that could reach several agents, so the iteration 2 UNKNOWN resolves to "not an executor kind".** The README describes a JSON-RPC stdio server that editors (Zed, Neovim, JetBrains) drive, with `session/new`, `session/prompt`, `session/request_permission` and `session/cancel` [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/integrations/acp/README.md:1-19]. A bots ACP executor kind would need its own ACP client, and the target CLIs would need to speak ACP. Which cli-* kinds do is UNKNOWN [INFERENCE: based on the README's server-side direction]. Do NOT take this now.

6. **Omega's `tools/` is release tooling for Omega's own repo, with no bots transfer.** The folder holds `api-extractor` and a `final-50-*` set (registry, selector, freeze, release gate, trusted launcher) [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/tools/final-50-registry.mjs:1]. That it serves Omega's own release is inferred from the file names; no file was read in full.

7. **The hub's `self-improving-agent` is a held-out gate with a "no lost match" promotion rule. It sharpens the existing regression-fixture row rather than adding one.** A candidate instruction string is compared with the current one on fixed held-out questions. Promotion needs more matching answers and no loss of an earlier match, and each decision is appended to `ledger.jsonl`. The README admits that the regex check "does not verify the answer's reasoning" [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/hub/self-improving-agent/README.md:9-11] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/hub/self-improving-agent/README.md:32-38]. For bots, the transferable part is the rule, not the demo. When 020/009's author loop proposes a BOT.md body change, it would report before and after on reviewed regression fixtures (iteration 5 rank 4) and flag any lost pass. It never promotes on its own [INFERENCE: bots edits are operator-approved through definition digests; agent output is not deterministic, so the counts are advisory].

8. **Q1 and Q2 now close. The ranked per-mode recommendations and the phased order are drafted below and in `research.md`.** Q1: the gaps are no published schema, no smoke or acceptance run at create time, no declared deny-list or guardrails, and no declared learning gate. Bots is stronger on unknown keys and live setup re-checks (F1, F2). Q2: the takes are the time-bound line, typed readiness gaps, memory exposure source, the effect rule for the push step and a suggested `postcheck`. Durable recovery, interrupts, skills, dedupe and the status vocabulary are at parity (F3, F4), and ACP and `tools/` are out (F5, F6) [INFERENCE: synthesis of iterations 1-8 and findings 1-7 above].

### Draft: ranked recommendations per mode

| Mode | Rank | Recommendation | Effort | Risk | Source rows |
|---|---|---|---|---|---|
| run | 1 | Make a `cost-capped` exit non-retryable, and key spend by request id | S | Low | it6 r1 |
| run | 2 | Add a protocol line that states the time bound and asks for a partial answer or `[NEEDS-DECISION]` before it | S | Low | it2 r1 |
| run | 3 | Scan tool-result texts in the stdout log after the run and OR the result into `givenTextFlagged` | S | Low | it7 |
| run | 4 | Apply the started-or-succeeded effect rule to the 022/007 push and PR step | S | Low | it2 r4, F3 |
| run | 5 | Seatbelt write-confinement spike for gate-only kinds, after a live nesting probe | M | Medium | it3 r1, it8 |
| run (channels) | 6 | Clamp retry-after, keep resent DLQ entries, hash pairing codes | S | Low | it4 r2-4 |
| create | 1 | Generated JSON Schema for the BOT.md frontmatter, with a parser parity test | M | Low-medium | it1 r1 |
| create | 2 | Recipe smoke run through a stub executor with the network off | M | Low | it4 r1 |
| create | 3 | Create-time acceptance stub and suggested `postcheck` (never auto-run) | M | Medium | it1 r2, it2 r5 |
| schedule | 1 | Cite the 60 s late-fire skip in the 020/011 `catch_up` design, and show the last skipped slot | S | Low | it3 r3 |
| schedule | 2 | Per-bot cross-run spend window that pauses a schedule (after 022/003) | M | Medium | it6 r4 |
| status | 1 | A "since this definition" success line by definition digest | S | Low | it5 r1 |
| status | 2 | Derived `withdrawn` needs-you state, with resume refused | S | Low | it3 r2 |
| status | 3 | Per-bot readiness report with typed gaps | S-M | Low | it2 r2 |
| status | 4 | Request source and sighting count on memory proposals | S | Low | it2 r3, it5 r5 |
| status | 5 | Reviewed regression-fixture candidates from failed runs, with the "no lost pass" rule (F7) | M | Medium | it5 r4 |
| benchmark/docs | 1 | Reuse 010/011 benchmark labels and 010/012 docs-truth markers | S | Low | it5 r2, it6 r3 |

### Draft: phased adoption order

- **Phase 1 (small, low risk, no dependency):** run r1, r2 and r4; channels r6; status r1, r2 and r4; schedule r1; reuse of 010/011 and 010/012 once those ship.
- **Phase 2 (needs one seam or one plan decision):** status r3 (readiness report); run r3 (content scan, beside the deep-loop stream readers); create r1 (schema); the unpriced-model rule at the 022/010 gateway.
- **Phase 3 (medium effort or gated on a probe or another plan):** create r2 and r3; status r5; playbook repeats; schedule r2 after 022/003; run r5 seatbelt after the live nesting probe and coordinated with 010/009's `executor-config.ts` edits. Seatbelt enters no earlier than phase 2, and phase 3 is recommended, because it depends on a probe and a per-kind profile table (iteration 8).

## Ruled Out

- Omega ACP as a bots executor kind: it is server-side, so Omega acts as the agent (F5).
- Porting durable-task step journaling and compensation: the bots drain's orphan handling is at parity, and bots has no rollback refs (F3).
- Functional-interrupt multi-answer resume: one question per parked run fits a CLI child (F4).
- An evidence-ref file for first-run setup: live re-check is stronger (F1).
- Omega `tools/` release tooling (F6).

## Dead Ends

- `integrations/acp` for bots executors: definitively eliminated by the README's direction (F5).
- Omega `tools/` (release tooling for Omega's own repo, inferred).

## Edge Cases

- Ambiguous input: "close Q1 and Q2" was read as a cited verdict on each open sub-item.
- Contradictory evidence: none.
- Missing dependencies: whether bots caps stream-file size (F2), and which cli-* kinds speak ACP (F5), stay UNKNOWN.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:4-11,822-834,1218-1240
- .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:1-22,182,527
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:5-20
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1080-1106,1985-1987
- .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:640-697
- Omega packages/core/src/durable-task.ts:33-60,1373-1450
- Omega packages/core/src/functional-interrupt.ts:11-46
- Omega integrations/acp/README.md:1-19
- Omega hub/self-improving-agent/README.md:1-38 and omega.hub.json
- Omega tools/ (listing)

## Questions Answered

- Q1: What do Omega's agent definition format (omega.agent.json, its schemas) and authoring flow offer that the bots BOT.md definition, its checker and the create mode lack?
- Q2: What do Omega's runtime and execution model, tools and skills, integrations and adapters, and memory and state offer the bots run mode and runtime?

## Questions Remaining

- None of the strategy questions. Open checks for synthesis: the live seatbelt nesting probe, the stream-file size cap, and whether the 022/007 spec records push idempotency.

## Assessment

- New information ratio: 0.88 (6 fully new findings and 2 partly new, F1 and F8, out of 8).
- Questions addressed: Q1, Q2.
- Questions answered: Q1, Q2.

## Reflection

- What worked and why: reading the bots drain's orphan code beside Omega's recovery decision showed a one-for-one mapping. That turned a large Omega subsystem into a parity verdict in a single read.
- What did not work and why: Omega's `durable-task.ts` is 3,072 lines. Only the recovery-decision docblock and branch were worth reading; the rest is memory-consolidation plumbing with no bots seam.
- What I would do differently: for the final iteration, verify the three open checks only where a file read can settle them (stream-size cap, the 022/007 spec), and leave the seatbelt probe as a named follow-up.

## Recommended Next Focus

Final iteration: consolidate `research.md` into the final ranked per-mode table and phased order above. Settle the two open checks that a read can close: whether bots caps the stream file size (`dispatch.ts` or `runner.ts`), and whether the 022/007 spec records push idempotency. List the seatbelt nesting probe as the one runtime follow-up.
