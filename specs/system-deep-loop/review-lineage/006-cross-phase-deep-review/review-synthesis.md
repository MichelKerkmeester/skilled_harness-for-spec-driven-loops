---
title: "Review Synthesis: cross-phase deep review of work since 2026-12-17"
description: "Orchestrator synthesis of three cli-mistral-vibe review waves over the phases built on main from 2026-12-17: confirmed findings ranked P1 and P2, the phases that came out clean, and what was not covered."
trigger_phrases:
  - "cross phase deep review synthesis"
importance_tier: "important"
contextType: "implementation"
---
# Review Synthesis: cross-phase deep review of work since 2026-12-17

Range: `cd900322f37..58f3c34bde9` on `main` (236 commits from 2026-12-17T00:00). Executor: `cli-mistral-vibe`, alias `mistral-5-flash` (row thinking `max`), through the deep-loop fan-out with the `vibe-a-m5flash` and `vibe-b-m5flash` pools.

Every finding below was re-read by the orchestrator at its cited line. A worker finding that could not be confirmed, or that the code or spec shows is intended, is listed under Dropped with the reason.

## 1. Verdict

**CONDITIONAL.** No P0. Six confirmed P1 findings, two of them security-relevant (a credential left in a synced folder, a spend cap that resets per host). The runtime's own merged verdicts were CONDITIONAL for wave 1 and FAIL for wave 2; for wave 2 and wave 3 it was FAIL. Both FAILs come from the coverage (and for wave 2 scope) quality gates, not from a P0.

## 2. Runs

| Wave | Child | Lineages | Iterations | Merged runtime verdict | Notes |
|------|-------|----------|------------|------------------------|-------|
| 1 | `001-review-wave-1-expansive-review` | m5-1..m5-4 | 11 + 8 + 8 + 24 = 51 | CONDITIONAL (P1 2, P2 36) | Expansive depth, eight seeded nodes. m5-1 read the lead's `steer.md`; m5-2 and m5-3 converged before reading it |
| 2 | `002-review-wave-2-targeted-follow` | w2-1..w2-4 | 7 + 8 + 6 + 5 = 26 | FAIL (P1 3, P2 11; gates coverage, scope) | One node per gap wave 1 left |
| 3 | `003-review-wave-3-uncovered-phases` | w3-1..w3-3 | 8 + 8 + 4 = 20 | FAIL (P1 3, P2 8; gate coverage) | Seeded from a coverage count: the phases no earlier iteration named |

Account: every lineage ran on `vibe-a`. Its token file was last refreshed at 20:34. `vibe-b` was never seeded (token file unchanged since 16:25), `exhausted.json` stayed empty, and no `quota_reroute` row was written. No account switch occurred.

## 3. Confirmed findings

### P1

| # | Location | Phase | Finding | Failure scenario |
|---|----------|-------|---------|------------------|
| P1-1 | `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5079`, seeded at `:6167` | deep-loop 017/006 | A pooled Vibe lineage gets `<lineage>/vibe-home/`, the pool's `oidc_tokens.json` (access and refresh token) is copied into it, and nothing removes it after the run. The single-executor path removes its home (`dispatch-iteration.cjs:793-810`). | Every pooled fan-out leaves a live refresh token per lineage under `specs/`. `.gitignore:405` keeps it out of git, but this checkout sits in a cloud-synced folder, so the token syncs off the machine. Observed live: this review's own `001-.../review/lineages/m5-1/vibe-home/oidc_tokens.json` (2310 bytes) exists after its lineage finished. |
| P1-2 | `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs:235` | deep-loop 017/006 | A Vibe attempt that exits 0 returns success before `export.json` is read (`:237`). cli-mistral-vibe's own rule is never to read the outcome from the exit status alone (SKILL.md NEVER 4), and the fan-out path treats exit 0 without a finished record as failure (`fanout-run.cjs:4967-4986`). | A single pooled dispatch whose run ended unfinished, which the skill records Vibe doing with exit 0 after a denied tool call, is reported as success. If a usage refusal ever exits 0 the same way, the spent account is never marked and no failover happens. The quota-specific variant is inferred, not observed. |
| P1-3 | `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts:403-405` with `runtime/state-service/server.ts:427-445` | bots 022/014 against 022/010 | The per-request spend ledger is host-local (an absent file reads as zero spend), and the executor bridge lets another host re-claim a ready run once its lease expires (014 NFR-R01). 010's spec keys the ledger by request id precisely so that a retry, resume or recovery draws from one cap (`010-credential-gateway/spec.md:99`). | Host A spends $0.008 of a $0.01 request cap, loses its lease mid-run, and its report is refused (`server.ts:653`). Host B re-claims the still-ready row and starts from an empty local ledger, so $0.018 settles against a $0.01 cap, and every further host adds another full cap. |
| P1-4 | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2514` and `:2554` | bots 022/013, 027 | `writeRunStateFile` returns `'written'`, `'fenced'` or `{failed}`. The first call site (`:2269-2273`) refuses on `{failed}`, but the resumed-tree and new-tree sites check only `'fenced'`. On `{failed}` the function also skips the local write (`:729-733`), so neither the service nor the local side file names the tree. Introduced by `cb12331102f`, kept by `46e4e824de3`. | In shared mode the state service drops while a tree is set up. The run continues with a side file that names no tree; if the host dies, the host that reclaims the lease cannot settle that worktree. |
| P1-5 | `.skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts:112` | spec-kit 010/002 | The new opt-out `SPECKIT_EVIDENCE_STATE_FINGERPRINT` is read in runtime source but has no row in `ENV-REFERENCE.md` and no ignore-list entry, so the env-reference drift guard fails. Ran: `npx vitest run tests/env-reference-drift.vitest.ts` from `system-spec-kit/runtime` at HEAD gave 1 failed, 4 passed, failing at `env-reference-drift.vitest.ts:253` with exactly this token. | Any run of the spec-kit runtime suite on main is red. This also falsifies the advisor packet `002-advisor-test-drift/004-vitest-suites-green-on-main`, whose spec states every suite passes on main; that claim was true when it closed, and 010/002 broke it later. |
| P1-6 | `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md:1287`, `:1471`, `:1493`; `conversations/chat-first-send-and-reply.md:15`, `:28`, `:86` | bots 019/008 | The one-screen redesign removed the Activity, Inbox and Chat tabs, but the playbook outside the terminal-screen pages still tells testers to open those tabs. The phase's own review recorded this as open P1 F-09 (`019/008/review/review.md:280`), then closed with "Review status: clean" and `p1=0` (`:296-297`), and the phase is marked Implemented. REQ-001 to REQ-004 scope only DESIGN.md, the pictures and the terminal-screen pages, so the spec is met. The defect is the shipped doc, plus a review summary that hides it. | A tester runs the playbook's help-panel or inbox scenario, looks for a Chat or Inbox tab that no longer exists, and records a false failure, or skips the scenario. The review's `p1=0` line hides an open P1 from anyone gating on review counts. |

### P2

| # | Location | Phase | Finding |
|---|----------|-------|---------|
| P2-1 | `system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs:126-133` | 017/006 | `copyBackIfNewer` reads the pool expiry, compares, then renames with no lock. Two lineages refreshing from one pool can both decide to write and the older token can land last. Mitigated in practice: a 4-lineage run seeded from an expired token refreshed cleanly here. |
| P2-2 | `system-deep-loop/runtime/scripts/quota-failover-run.cjs:228` | 017/006 | `copyBackIfNewer` is called bare; a throw (pool home removed) exits 2 and skips the failover check. The fan-out call site wraps the same call (`fanout-run.cjs:6414-6419`). |
| P2-3 | `system-deep-loop/runtime/scripts/lib/quota-account-state.cjs:88-92` | 017/001 | `parseResetInMs` matches `500m` in "resets in 500ms" and holds the account for 500 minutes. |
| P2-4 | `system-deep-loop/runtime/scripts/fanout-run.cjs:2304-2325` | 010/003 | Lane admission decodes ledger frames without the hash-chain and record-hash checks the verified reader performs (`lib/authorized-ledger/append-only-ledger.ts:378`). Frames with no scope identity (`:2334-2339`) and non-iteration rows (`:2428-2445`) pass with no backing. The phase's threat model is a lane that bypassed the gateway by accident (`003/spec.md:157`), so this is hardening, not a broken claim. |
| P2-5 | `system-deep-loop/runtime/scripts/phased-folder.cjs:199` | 009/008 | `locateCandidate` accepts only `specs/`; the phase's NFR-S01 says `.opencode/specs/` is also accepted. |
| P2-6 | `system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs:139-148` | 010/004 | An unquoted `touched-files` list fails `JSON.parse`, the row goes to `unchecked` and stays parallel. The producer contract (`speckit-plan.yaml:97-100`) never requires quoting, and 2 of the 9 annotated `tasks.md` files in the repo are unquoted. |
| P2-7 | `system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh:147` | 010/001 | `SPECKIT_PHASE_MAP_STATUS_ENFORCE` is not in `ENV-REFERENCE.md`, and the drift guard cannot see it because it scans only `.ts` files. Documented in the rule header and the changelog. |
| P2-8 | `system-skilled-bots/runtime/lib/sandbox.ts:419-435` | 022/015 | The fast-forward guard compares the host commit, not the branch; a branch switch to another branch at the same commit while the sandbox runs fast-forwards the wrong branch. |
| P2-9 | `system-skilled-bots/runtime/lib/runner.ts:3509-3510` | 027 | The shared spend write-back discards the fenced write result, so a refused write undercounts cross-host spend. The trade-off is documented in the comment above it. |
| P2-10 | `system-skilled-bots/runtime/lib/runner.ts:716-718` | 027 | `writeRunStateFile` JSDoc still says a refused fence "answers false"; the function returns a three-way union, the shape P1-4's call sites mishandle. |
| P2-11 | `system-skilled-bots/runtime/lib/shared-lease.ts:15`, `runtime/state-service/server.ts:46` | 022/013 | `SHARED_LEASE_TERM_MS = 90_000` is defined twice. |
| P2-12 | `system-skilled-bots/runtime/lib/request-drain.ts:37-39` | 026/001 | The comment says a lost chain step is never retried; the lost step is not added to `started`, so `chain.ts:284-287` offers it again on a later `followChain`. |
| P2-13 | `.skilled/bin/bots.cjs:30-32` | 021/018 | The comment says the channel source is read only by a verb that names a channel; the module-level `USAGE` (`:73`) calls `channelLists()` at `:218` and `:245`, so every verb reads `channel.ts` at load and every verb throws if its list stops matching. |
| P2-14 | `.skilled/hooks/session-handover/lib/relaunch-core.cjs:1706` | 061/001 | Claim-seed detection is a bare `startsWith(CLAIM_SEED_PREFIX)`, looser than `parseClaimSeed` (`:124`) and blind to the other `[session-handover]` seed forms `nudge.cjs:315-318` mints. A hop-0 session opened with a malformed or nudge-form seed records the wrong instruction. Reach needs an operator-typed seed. |
| P2-15 | `061-hapimatic-lessons/002-decide-arm-truth-table/acceptance-criteria.md:54-55`, `002/spec.md:122`, `001-carry-operator-instruction/spec.md:172` | 061 | AC-001 claims a 12-row truth table and the test has 11. AC-002 cites `session-handover.cjs:544/612/642`, but the code is at `:547/:615/:628/:650`. REQ-001 names four refusal reasons and the code returns five (`hop-count-invalid`). NFR-P01 says claim renders from the relaunch record, but it renders the note frontmatter (`bin/session-handover.cjs:805`). |
| P2-16 | `029-test-suite-slimming-pass-2/implementation-summary.md:146` and `:88` | 029 | Known Limitation 1 says the `bots: ` prefix is asserted nowhere, but `cli-logic.vitest.ts:257` asserts it. The T019 keep-check says `rg 120_000` prints only the hook limit, but the runtime holds 460 hits. |
| P2-17 | `system-cli-orchestration/cli-pi/references/cli-reference.md:243` | 012 | The pointer names only the GPT-6 and GPT-6.1 Terra ceiling cross-map; the target table now also carries `gpt-6.2-sol` and `gpt-6.3-astra`. |
| P2-18 | `024-omega-recs-build/011-eval-labels-and-doc-markers/spec.md:93`, `:132` | 024/011 | Scope and REQ-001 pin the README marker to `parent-skill-check-invariants.test.cjs`, but `system-skilled-bots/README.md:104` names `doc-truth-markers.vitest.ts`. The repoint is correct and recorded in `tasks.md:50` and the phase review. The spec was never amended, and AC-001 reads Met. |
| P2-19 | `021-messaging-channels-build/018-channel-list-alignment/spec.md:154`, `:124` | 021/018 | REQ-008 names three derivation sources, but `installer.vitest.ts:72` loops over a fourth (`CONFIGURED_CHANNELS`). The scope row still says the listener-backoff comment names channels, but the commit replaced that list with a rule statement. Spec text only. |

## 4. Dropped worker findings

| Worker claim | Why dropped |
|--------------|-------------|
| `bridge.ts:671-681` should release the claim on three error paths | Those paths run after the bot executed; releasing would invite a duplicate run, so holding to expiry is the safer reading |
| `parallel-task-overlap.mjs:180-186` same-prefix globs over-serialize | Documented limitation (`004/implementation-summary.md:126`); costs speed, never correctness |
| `executor-audit.ts:1575-1580` prose reset read in local time | The text carries no zone and CLI usage messages print local time; the spec is silent, so this is a defensible choice, not a defect |
| `quota-recovery.cjs:113-122` rate limit past 6 h fails | Exactly what `017/002` REQ-002 specifies |
| `quota-recovery.cjs:47-49` arbitrary model without `modelId` | The only caller passes `modelId` (`fanout-pool.cjs:1027-1031`) |
| `010/003/plan.md` stale line citations | Accurate at the phase's closing commit `bceb45d041b`; later commits shifted the lines |
| `relaunch-core.cjs:1680` first user-role item may be a tool result | No reader shown to project tool results as user items; unverified |
| State-service reads and `/v1/ready` lack per-host authorization; pairing token over plain HTTP | Hosts authenticate with bearer tokens and the service binds to loopback by default; no spec claims per-host isolation. Recorded as design questions, not confirmed defects |
| Subscription-token prefix, unbounded shared `usd`, non-ISO `at`, quota dir mode, pool env not checked, credential helper via env | Hypothetical future inputs or hardening with no spec claim and no in-reach failure |
| `bots.cjs:3078-3080` an unmapped listen probe kind (ntfy `'open'`) exits 1 with no health record | Pre-existing: the `'open'` kind landed in `4a660d3663a` and `4f78cb3fbd2` (2026-12-13), and `035acaad751` did not change that branch. Bounded anyway, because the send path refuses open topics (`channel-ntfy.ts:757`) |
| Maintainability notes (duplicated HTTP client code, long `decide`, duplicated regexes, optional `followChain` argument, narrow prose regexes) | Style observations, not defects |

## 5. Phases that came out clean

| Phase | Evidence |
|-------|----------|
| bots 025, 026/001-005 | Every Met acceptance row maps to a named test that asserts it (m5-1 iteration 11); only P2-12 |
| bots 028, 029 test slimming | Every removed or merged test traced to a surviving assertion (w2-2 iteration 1); only doc drift P2-16 |
| bots 027 fail-closed paths | All eleven REQ paths reachable and tested (w2-2 iteration 2); P2-9 and P2-10 are adjacent |
| session handover 061/002 refactor | Old and new arming decisions agree on all 15,120 matrix inputs with 0 mismatches (w2-3 iteration 1); doc drift only |
| deep-loop 017: exhausted-state file, locked `opencode.db` wait | The race is documented and bounded; the db wait is capped at 5 s and fails closed (w2-1 iteration 1) |
| CLI rosters 012, 013, 014 | Ids, aliases and prices agree across `.pi`, `.vibe`, the cli docs and `run-cost.ts`; only P2-17 |
| Retired Devin, Cursor and DSH removal, Hermes residue | No live code executes or routes to a retired CLI; the executor and advisor runtime unions exclude them (w2-4) |
| Advisor fixes `b818b6137e2`, `cad1f2273b2` | Both scorers, the shared fixture and the parity test changed in one commit; the routing-data change touched every surface either scorer reads (w2-4 iteration 3) |
| bots 024/007 withdrawn items, 024/012 fixture candidates | Cause order, refusals and inbox ordering match REQ-001; 012's shipped code matches its acceptance table (w3-2 iterations 1 and 3) |
| bots 021/018 channel lists | The derived lists match the registry, `bots help all` names all 12 channels, and the guard's mutation tests fail as they should (w3-1 iterations 1-6); only P2-13 and P2-19 |
| deep-loop phased folder 009/008 and the pointer rebase fix | Rebase handles correct, outside and twice-moved pointers (m5-1 iteration 9); only P2-5 |

## 6. Not covered, and why

- **Executed tests.** Apart from the one drift-guard test behind P1-5, nothing ran a test suite. Every other claim is a code read. The advisor parity suite and the bots suites were not executed.
- **Release-note counts.** The v4.2.2.0 claim of "1,341 styles" was not counted (m5-1 iteration 10).
- **Live provider behavior.** Whether a Vibe usage refusal can exit 0 (the inferred half of P1-2) and whether Mistral rotates refresh tokens single-use (P2-1) need a live capture.
- **Wave 3 node 3 depth.** w3-3 stopped after 4 iterations on the fan-out output audit, one pass per dimension, with no depth-2 follow-up.
- **`019/008` pictures.** The retaken screenshots and the before-and-after page were not opened. Only the docs were read.
- **Lineage trust.** The wave 1 merge flags all of m5-1's passes as unexamined, and wave 2 flags w2-1's passes 5-7. Findings from those passes stand here only where the orchestrator confirmed them in code.

## 7. Orchestration notes

- Steering: wave 1 lineages each got a `steer.md` with one target per iteration; m5-1 acted on it (iterations 9-11). m5-2 and m5-3 converged first, so wave 2 re-ran their steer targets as dedicated nodes. A coverage count over every iteration file found phases with no iteration at all, and wave 3 covered those.
- Deviation: the pooled account route reaches deep-loop lineages only through fan-out (`cli-mistral-vibe/references/providers-and-models.md` section 8, Known Limits), so every wave ran as a fan-out of `mistral-5-flash` lineages rather than the single-executor path.
- Deviation: the root synthesis, follow-up phase scaffolding and the continuity save of the workflow were replaced by this orchestrator-written synthesis, as the brief asked; `fanout-merge.cjs` ran on each wave root.
- Operator item: this run left pooled sign-in copies in every lineage's `vibe-home/` (P1-1). They are untracked, gitignored and inside the synced checkout.
