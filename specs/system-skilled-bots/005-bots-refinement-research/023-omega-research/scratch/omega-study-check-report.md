# Omega study check, and what system-skilled-bots can take from Omega

Written by a fresh Opus high checker on 2026-12-13. The checker read files only, and ran no Omega code.

## Path roots

| Alias | Absolute root |
|---|---|
| `OMEGA/` | `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/` |
| `STUDY/` | `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/` |
| `BUILD010/` | `/Users/michelkerkmeester/worktrees/public/726-omega-recs-build/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/` |
| `BOTS/` | `/Users/michelkerkmeester/worktrees/public/679-bots-claude-code-dark-match/.skilled/skills/system-skilled-bots/` |
| `BOTSPEC/` | `/Users/michelkerkmeester/worktrees/public/679-bots-claude-code-dark-match/specs/system-skilled-bots/005-bots-refinement-research/` |

`core/` means `OMEGA/packages/core/src/`. `lib/` means `BOTS/runtime/lib/`.

## 1. Verdict summary

| Verdict | Count |
|---|---|
| CONFIRMED | 29 |
| WRONG | 2 |
| UNSUPPORTED | 1 |
| Total claims checked | 32 |

- Citations hold up. Every Omega path opened exists, and the quoted text sits at or within a few lines of the cited line.
- The errors are about scope:
  - The study calls Omega's sandboxing Linux-only. It is not.
  - It says R41 has no Omega basis. It has one.
  - It skipped `packages/gateway`, `packages/memory`, `packages/agent-server`, `packages/sandbox-hosted-provider` and the approval and cron docs, which are the parts closest to a bot runtime. The study itself listed gateway, hub, studio and the workflow packages as unread (`STUDY/research/research.md:282`).
- "Most of omega does not transfer" was judged for deep-loop (`STUDY/research/findings-plain-language.md:20`). For bots it is the wrong frame: Omega is built for "long-running, proactive, ever-running agent teams" (`OMEGA/README.md:8`) with background workers that "claim, execute, and resume runs across crashes" (`OMEGA/README.md:208`). That is the job bots does.

## 2. Claim checks

| # | Claim (study location) | Verdict | Evidence (Omega path:line) |
|---|---|---|---|
| C1 | Omega targets long-running, self-improving agent teams (`research.md:9`) | CONFIRMED | `OMEGA/README.md:8` |
| C2 | The thing that accepts an output must be independent of the thing that produced it | CONFIRMED | `core/held-out-answer-verifier.ts:4-5` |
| C3 | Reward, selection and verification files are firewalled at every stage, after a live case where an eval driver was deleted | CONFIRMED | `OMEGA/rsi/components/source-path-firewall.mjs:3-9`, `OMEGA/rsi/README.md:59-63` |
| C4 | A behavioral no-op is rejected as a negative control (R3) | CONFIRMED | `OMEGA/rsi/components/promotion-ladder.mjs:47`, `OMEGA/rsi/components/candidate-patch-nonvacuity.mjs:6-8` |
| C5 | Wilson-band promotion ladder with minimum trials (R27) | CONFIRMED | `promotion-ladder.mjs:35-41,64-69` |
| C6 | A same-model self-check shares the model's blind spots, and a self-written verifier is untrusted (R2, R5, R6) | CONFIRMED | `core/adversarial-verify.ts:6,443` |
| C7 | The contract verifier runs in a fresh context that holds only the spec | CONFIRMED | `core/contract-verifier.ts:14-16` |
| C8 | Promotion refuses a self-authored grader and can demand a quorum (R6, R14) | CONFIRMED | `core/harness-os/promotion/rules.ts:345-347,288-289` |
| C9 | Fan-out width fails closed instead of being silently clamped (R22) | CONFIRMED | `core/fan-out-limits.ts:42-44` |
| C10 | The evidence ledger is advisory and never blocks | CONFIRMED | `core/evidence-ledger.ts:30` |
| C11 | The pre-write verifier lets actions through when the provider fails | CONFIRMED | `core/pre-write-verify.ts:19` |
| C12 | The PID controller only advises on stalls, and it counts normalized failure signatures (R11) | CONFIRMED | `core/pid-budget-controller.ts:20-22,215,425-432` |
| C13 | The elastic society stops after K rounds in a row where every member failed (R4) | CONFIRMED | `core/elastic-society.ts:336-340` |
| C14 | One bounded final end-to-end check before stopping (R13) | CONFIRMED | `pid-budget-controller.ts:23-26`. Omega does this as a capped prompt continuation (`:321-341`), not a hard gate, so R13 asks for more than Omega has. |
| C15 | Every started record carries a claim with an owner and a lease (R12) | CONFIRMED | `core/durable-task-claim.ts:11-17` |
| C16 | Proof records how long it took and who wrote it (R32) | CONFIRMED | `core/proof-gate.ts:27,32-33` |
| C17 | Citations are content-addressed, can carry an excerpt hash, and an unsourced claim is refused (R8) | CONFIRMED | `core/harness-os/work-agent/citation-binding.ts:55-57,185-186` |
| C18 | Spend is checked before each call fires (R17) | CONFIRMED | `core/spend-budget.ts:6-8` |
| C19 | `runs-attempt-budget` is a spend rule, not a repair cap | CONFIRMED | `core/runs-attempt-budget.ts:5-11`. The study missed the main point: under a hard spend limit, a failed attempt is final and never requeued. |
| C20 | Omega runs commands under a Landlock allowlist | CONFIRMED | `OMEGA/rsi/components/landlock-exec.py:2`. This covers only the RSI behaviour sandbox. |
| C21 | Omega's sandbox is Linux-only and a Mac path needs design work (`findings-plain-language.md` R10, `research.md:119`, open question 1 at `research.md:289`) | WRONG | Omega's main local sandbox uses macOS seatbelt only: `core/sandbox-shell-confinement.ts:42-46` ("the only mechanism implemented here"), `:64-70` (off/auto/required), `:76` (`/usr/bin/sandbox-exec`). The CLI exposes it as `--confine-shell` (`OMEGA/packages/cli/src/code-worker-command.ts:2194`). There are also Docker, Daytona and E2B backends in `OMEGA/packages/sandbox-hosted-provider/src/`. |
| C22 | R41 (refuse a widened sandbox) has no Omega basis (`research.md:150,350`) | WRONG | A sandbox mode the policy does not allow fails (`core/agent-contract.ts:545-551`). The `required` mode confines or refuses to run (`core/sandbox-shell-confinement.ts:68`). |
| C23 | Sandbox conformance includes a path-escape test (R19) | CONFIRMED | `core/harness-os/sandbox-conformance/cases.ts:207-212` |
| C24 | One redaction rule set, plus a default-deny secret broker with expiring grants (R42, R43) | CONFIRMED | `core/secret-redaction.ts:6-13`, `core/harness-os/sandbox-secrets/broker.ts:4-9` |
| C25 | Each cron firing gets a deterministic idempotency key (R52) | CONFIRMED | `OMEGA/packages/agent-server/src/serve/crons.ts:10-12,103` |
| C26 | R23's near-duplicate clustering is based on `judge-council.ts:15` | UNSUPPORTED | `core/judge-council.ts:6-15` only combines judge scores per candidate (mean, median or min). It does no clustering, and a grep for near-duplicate, jaccard or simhash found none. The deep-loop gap is real, but this is not its Omega basis. |
| C27 | Debate results record dissent (R24) | CONFIRMED | `core/society-debate.ts:15` |
| C28 | Benchmark runs are labeled selected, dry-run or graded, carry a grader class, and are bound to a corpus hash (R18) | CONFIRMED | `OMEGA/bench/README.md:42,50,52` |
| C29 | Experiments freeze the question, record a decision, and state non-claims (R30, R31) | CONFIRMED | `OMEGA/experiments/POLICY.md:5,16,29,30`, `TEMPLATE.md:14` |
| C30 | The checkpoint list is advisory, uncertain writes are listed, and retries are lineaged and capped (R36-R38) | CONFIRMED | `OMEGA/packages/agent-harness/src/agents/session-checkpoints.ts:101`, `budget.ts:109,148`, `core/harness-os/process/tree.ts:167,174` |
| C31 | 33 packages and 190 `rsi/components` | CONFIRMED | `ls` counts: 33 and 190 |
| C32 | Omega's `skills/` folder has nothing on loop control | CONFIRMED | `OMEGA/skills/` holds `omega-core`, `omega-integration-author` and six `omega-migrate-from-*` skills |

An open question Omega already answers. The study left "how unknown cost counts against a cap" open (`research.md:291`). In Omega a model with no price entry cannot be checked, and in the default `block` mode the call is refused, while `warn` mode lets it through and only signals (`core/spend-budget.ts:157,170`). Missing usage is never filled in with a made-up price (`core/otel-genai-cost.ts:62`).

## 3. Missed capabilities

| Area | Capability | Omega path |
|---|---|---|
| Agent definition | Spec with model, modalities, tools, memory, learning and sandbox, plus a JSON Schema | `OMEGA/omega.agent.json:1-28`, `OMEGA/schemas/agent-spec.schema.json` |
| Agent definition | Contract status (ready, degraded, blocked) and policy presets (development, release, enterprise) with rules such as approval required at or above a risk level, command allowlist required, allowed sandbox modes and expiring waivers | `core/agent-contract.ts:24,150-208,264-300` |
| Agent definition | Versioned fingerprint and a field-level diff of what changed | `core/agent-contract.ts:233-260` |
| Runtime | Durable background runs | `OMEGA/README.md:206-208` |
| Runtime | Host-fenced leases | `core/runs-lease-fencing.ts:1-6` |
| Runtime | Journaled step replay that does not re-fire side effects | `core/durable-task.ts:31-39` |
| Runtime | Pause-and-resume interrupts | `core/functional-interrupt.ts:11-34` |
| Runtime | First-byte and idle timeouts on model streams | `core/model-stream-stall.ts:1-9` |
| Messaging gateway | Telegram, Slack and WhatsApp adapters and a signed-webhook registry | `OMEGA/packages/gateway/README.md:3-15` |
| Messaging gateway | Send retry that honors the platform's retry-after, with backoff and jitter | `gateway/src/send-retry.ts:1-7` |
| Messaging gateway | Replay guard plus a dead-letter queue that an operator can replay | `gateway/src/webhook-dlq.ts:1-10` |
| Messaging gateway | Default-deny pairing gate: single-use codes stored as salted hashes, with expiry, and silence after too many challenges | `gateway/src/pairing.ts:1-10`, `gateway/src/gate.ts:1-7` |
| Messaging gateway | One session per user in group chats | `gateway/src/session-key.ts:1-7` |
| Messaging gateway | Streaming edit delivery with a fallback to plain messages | `gateway/src/delivery.ts:1-12` |
| Messaging gateway | Chunking that never cuts a formatting tag | `gateway/src/chunk.ts:1-5` |
| Triggers | Built-in cron loop; a firing more than 60 s late is skipped | `OMEGA/packages/studio/src/runs/crons.ts:16,40-41,268-276` |
| Triggers | Daylight-saving rules | `OMEGA/docs/public-docs/deploy/crons.md:46-47` |
| Triggers | The schedule owner is reauthorized on each start | `OMEGA/packages/agent-server/src/serve/crons.ts:6` |
| Human approval | One `ApprovalRecordV1` record for CLI, API and channels: pending, resolved, withdrawn or expired; what a deny does; who may decide; who decided; approve, deny, edit, respond or answer | `OMEGA/docs/public-docs/deploy/approvals.md:1-40` |
| Human approval | Approve with edits | `core/approval-arguments.ts:1-9` |
| Human approval | Each sandbox command gets its own nonce, so a tool grant does not cover it | `core/sandbox-command-approval-gate.ts:1-9` |
| Human approval | Risk grading of commands | `core/sandbox-command-risk.ts:1-9` |
| Sandboxing | Seatbelt confinement with an honest report of what is confined | `core/sandbox-shell-confinement.ts:1-46` |
| Sandboxing | Egress allowlist proxy backed by a kernel network rule | `core/sandbox-egress-allowlist.ts:1-9`, `core/sandbox-egress-proxy.ts:1-9` |
| Sandboxing | Hosted Daytona and E2B providers, a Docker backend and an egress guard | `OMEGA/packages/sandbox-hosted-provider/src/` |
| Sandboxing | Grant check on the shell and file-edit tools | `core/baseline-bash-permission-guard.ts:1-9` |
| Injection defense | Screens untrusted tool results | `core/untrusted-tool-result-screen.ts:1-9` |
| Injection defense | A run that read flagged content needs approval for later high-risk calls | `core/run-injection-taint.ts:1-9` |
| Injection defense | Keys never travel to a provider inside text the process built | `core/provider-secret-mask.ts:1-9` |
| Memory | Memory package with write guards, decay and eviction, and contradiction review | `OMEGA/packages/memory/src/` (`guards`, `memory-decay-eviction.ts`, `memory-contradiction-review.ts`) |
| Learning | Lessons promoted after N sightings, with confidence floor and review classes | `OMEGA/omega.agent.json:17-23`, `core/learning.ts:1407-1437` |
| Learning | Procedure learner that only proposes into a human approval queue | `core/procedural-instruction-learner.ts:18` |
| Learning | Secret write gate on learning stores | `core/learning.ts:57-60` |
| Observability | OpenTelemetry spans, metrics and cost export, with an attribute allowlist | `core/otel-genai-spans.ts`, `otel-genai-metrics.ts`, `otel-genai-cost.ts`, `otel-attribute-allowlist.ts` |
| Observability | File trace sink and trace replay across transports | `core/file-trace-sink.ts`, `core/portable-trace-replay.ts:1-5` |
| Evals | Repeated eval runs with pass rate and spread | `core/eval-repeats.ts:6-9` |
| Evals | Regression packs and work-agent evals | `core/regression-packs.ts`, `OMEGA/experiments/work-agent-evals/` |
| Hub and packaging | Hub entry format: each entry has a test run that needs no API key, a recorded demo, static rules R1-R13 and a cap on model calls | `OMEGA/hub/README.md:1-40` |
| Hub and packaging | Installer checked against SHA-256 sums, Homebrew, container images | `OMEGA/README.md:59-75` |
| SDKs | Python client and a bridge for out-of-process agents | `OMEGA/sdks/python/` |
| SDKs | Computer-use provider with approval per action | `OMEGA/packages/computer-use-provider/package.json` |
| License | Apache-2.0, so code can be ported with a notice | `OMEGA/LICENSE:1-2`. Bots already keeps `BOTS/THIRD-PARTY-NOTICES.md`. |

## 4. Transfer to bots

Bots already imports `system-deep-loop/runtime/lib/deep-loop/` (`lib/README.md` section 4, `lib/posture.ts:17-24`), so anything 010 builds there can be reused directly.

| # | Item | Omega source | Bots part | Planned in 020-022? | Built by 010? |
|---|---|---|---|---|---|
| T1 | Preventive macOS write confinement through seatbelt, with auto or required mode and a recorded report | `core/sandbox-shell-confinement.ts:1-76`, `sandbox-seatbelt-profile.ts`, `sandbox-kernel-rules.ts` | `lib/posture.ts:9-24,77,135`, `lib/runner.ts`, `lib/dispatch.ts` | No. 022/015 covers only E2B and Daytona, off by default. | No. R10 was excluded (`BUILD010/009-executor-guards-and-secrets/spec.md:44,116`). |
| T2 | Send retry, replay guard plus dead-letter queue, streaming edits | `OMEGA/packages/gateway/src/send-retry.ts:1-7`, `webhook-dlq.ts:1-10`, `delivery.ts:1-12` | `lib/channel-queue.ts:52-58` (an `unknown` send is never retried), the Telegram, Slack and WhatsApp channel files | Partly: 021/001, 021/003, 021/012. None cites Omega. | No |
| T3 | Pairing gate and per-user group sessions | `gateway/src/pairing.ts:1-10`, `gate.ts:1-7`, `session-key.ts:1-7` | `lib/channel-link.ts`, `lib/channel-approval.ts`, `lib/conversation.ts` | Partly: 020/012 rank 27. Group sessions are not planned. | No |
| T4 | Taint a run on untrusted content it reads during the run | `core/run-injection-taint.ts:1-9`, `core/untrusted-tool-result-screen.ts:1-9` | `lib/injection-scan.ts:8,17` (audit only today), `lib/approval-ladder.ts`, `lib/request-record.ts` | Partly: 020/001 rank 2 checks the request only. | No |
| T5 | Egress proxy and secret broker | `core/sandbox-egress-proxy.ts:1-9`, `sandbox-egress-allowlist.ts:1-9`, `harness-os/sandbox-secrets/broker.ts:4-9`, `provider-secret-mask.ts:1-9` | `lib/secrets.ts`, `lib/dispatch.ts`, planned `gateway.ts` and `egress.ts` | Yes: 022/010, 022/011, 020/012 rank 20 | Partly: 009 adds `envGrant` and `runtime/lib/deep-loop/secret-redaction.cjs`. |
| T6 | Spend cap checked before each call, unpriced models blocked | `core/spend-budget.ts:6-8,157,170`, `runtime-spend-run-cap.ts:3-11`, `otel-genai-cost.ts:62` | `lib/runner.ts:540` (`costUsd: null`), `lib/run-record.ts`, `lib/run-history.ts` | Yes: 022/003, 022/010 | Yes: 007 adds `runtime/lib/deep-loop/run-cost-budget.ts` and the `maxCostReached` stop. Reuse it. |
| T7 | A failed attempt under a hard budget is final, never requeued | `core/runs-attempt-budget.ts:5-11` | `lib/request-drain.ts:214,789` | Yes: 020/001 rank 1. Omega is a source to cite. | Related: 007's `maxCostReached` |
| T8 | Detect a stall from repeated failure signatures, not only from silence | `core/pid-budget-controller.ts:20-22,215,425-432` | `lib/runner.ts:2201`, `lib/definition.ts:126,158` | Yes: 020/011 rank 24 | Only inside a script: 002 adds R11 to `loop.cjs`. |
| T9 | Skip a late cron firing, daylight-saving rules, reauthorize the owner per start | `OMEGA/packages/studio/src/runs/crons.ts:16,40-41,268-276`, `docs/public-docs/deploy/crons.md:46-47`, `agent-server/src/serve/crons.ts:6` | `lib/slot-accounting.ts:5-8,37`, `lib/cron-translator.ts`, `lib/approval.ts` | Partly: 020/011 rank 17. Daylight-saving fixes are out of scope. | No. 012 reuses the bots schedule mode for R52 (`BUILD010/012-doc-truth-and-run-scheduling/spec.md:47,153,202`). |
| T10 | One approval record: withdrawn status, what a deny does, an edit decision, approvers, who decided | `docs/public-docs/deploy/approvals.md:1-40`, `core/approval-arguments.ts:1-9`, `core/sandbox-command-approval-gate.ts:7-9` | `lib/needs-you.ts:8,58-72`, `lib/answer.ts`, `lib/approval-ladder.ts`, `lib/channel-approval.ts` | Partly: 022/009, 022/012. Withdrawn, deny outcome and edit are not planned. | No |
| T11 | Field-level definition diff and policy presets | `core/agent-contract.ts:150-208,233-260,264-300` | `lib/approval.ts:47-52`, `lib/definition.ts`, `BOTS/scripts/bot-check.cjs` | Partly: 020/001 rank 11, 020/003, 020/009 | No |
| T12 | Promote a lesson after repeated sightings, proposals only, secret write gate | `OMEGA/omega.agent.json:17-23`, `core/learning.ts:57-60,1407-1437`, `core/procedural-instruction-learner.ts:18` | `lib/memory.ts`, `lib/skill-proposal.ts`, `lib/needs-you.ts` | The plan goes the other way: 020/001 rank 8 skips duplicates. | No |
| T13 | Host-fenced leases | `core/runs-lease-fencing.ts:1-6`, `core/durable-task-claim.ts:11-17` | `lib/runner.ts:12` | Yes: 022/013, off by default | Only inside a script: 002 adds an R12 start row. |
| T14 | An independent check tries to refute "done" before a code bot pushes a PR | `core/adversarial-verify.ts:4-9`, `core/contract-verifier.ts:14-16` | `lib/pull-request.ts`, `lib/runner.ts` | No. 022/007 has no verifier. | Yes: 004 adds `runtime/scripts/adjudicate-claims.cjs`. |
| T15 | Pin every file that decides whether a run passes | `OMEGA/rsi/components/source-path-firewall.mjs:3-9` | `lib/approval.ts:47-52` pins BOT.md, config, AGENTS.md and skill refs. Whether precheck scripts are covered is UNKNOWN. | No | R1 exists only in `loop.cjs`. |
| T16 | Hosted sandbox provider contract plus conformance tests | `OMEGA/packages/sandbox-hosted-provider/src/`, `core/harness-os/sandbox-conformance/cases.ts` | planned `lib/sandbox*.ts` | Yes: 022/015 | Partly: 009's `sandbox-conformance.cjs` |
| T17 | Remove question tools in headless runs | `core/pid-budget-controller.ts:7-10` | `lib/dispatch.ts` | No | Yes: 009 adds `questionSurface` to `executor-config.ts`. |
| T18 | Recipe gate with a test run that needs no API key, a recorded demo and a call cap | `OMEGA/hub/README.md:1-40` | `BOTS/assets/recipes/`, `BOTS/scripts/recipe-instantiate.cjs`, `BOTS/runtime/tests/recipe-gate.vitest.ts` | No | No |
| T19 | OpenTelemetry export | `core/otel-genai-*.ts`, `core/otel-attribute-allowlist.ts` | `lib/status-index.ts`, `lib/activity.ts`, `lib/timeline.ts` | Excluded in 020 | No |

Shared file risk. 010/009 changes `executor-config.ts`, adding `allowSandboxWidening` (off by default), `envGrant` and `questionSurface`. Bots reads that table in `lib/posture.ts:17-24,77,135`. Run the bots runtime suite against the 010 branch before either side merges.

## 5. Open questions

1. Seatbelt nesting and location. Can seatbelt wrap `cli-*` children that already use `sandbox-exec`? Omega notes that seatbelt cannot nest (`OMEGA/packages/cli/src/delegated-work-command-runner.ts:697`). Should it live in `runtime/lib/deep-loop/`, so deep-loop and bots share it?
2. Shared config compatibility. Does 010/009's `executor-config.ts` change keep bots `posture.ts` and `dispatch.ts` passing, and who owns that shared table?
3. Gateway reuse. Should bots port, adapt or only cite Omega's gateway modules for 021/001, 021/003, 021/012 and 020/012? Does one group-chat conversation file mix users today (`lib/conversation.ts`)?
4. What bots can see. Can bots see content a CLI executor reads during a run (`lib/run-control.ts` sees only output and event types)? If not, is tainting by request source the ceiling?
5. Misfire and daylight saving. Skip late firings after 60 s, or a per-bot catch-up bound? Should daylight saving come back into scope?
6. Cost reuse. Can bots reuse `run-cost-budget.ts`? For an unpriced model, block or warn?
7. Approval record fields. Should needs-you items gain `withdrawn`, a deny outcome and an `edit` decision? Should 022/009's nonce follow Omega's per-command call id?
8. Repeated memory proposals. Should 020 rank 8 count repeats toward promotion (`core/learning.ts:1422-1437`) instead of skipping duplicates?
9. Unpinned acceptance files. Which files that decide whether a run passes sit outside `approval.ts`'s digest (precheck scripts, recipe files, files the prompt references)?
10. Check before a PR push. Should 022/007 run 010/004's adjudication on a second executor before pushing? What happens when no second executor is configured?
11. Resume after an answer. Would Omega's journaled step replay and interrupts improve this, given `lib/answer.ts` currently queues a fresh resume request?
12. Porting the sandbox contract. Does Omega's `SandboxProvider` contract fit 022/015 well enough to port under Apache-2.0?
13. OpenTelemetry. Should export be reopened once bots runs on a VM, despite 020 excluding it?
14. One stall detector. Should 010/002's R11 and 020 rank 24 share one failure-signature module?
15. Live probes. Which mechanisms need a probe before adoption? Seatbelt under the Claude and Codex CLIs, and gateway retry across sleep and wake, are the likely ones.
