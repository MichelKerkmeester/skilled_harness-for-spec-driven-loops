---
title: "Research: improving system-skilled-bots and its Skilled integration"
description: "Ten-iteration deep research synthesis: ranked, evidence-backed improvements to system-skilled-bots across its definition format, runtime, approvals, memory, channels, screen, CLI and its seams with the rest of Skilled, each with effort and risk."
trigger_phrases:
  - "skilled integration research synthesis"
importance_tier: "normal"
contextType: "research"
---
# Research: improving system-skilled-bots and its Skilled integration

<!-- ANCHOR:deep-research-skilled-integration -->

## 1. Executive Summary

The bots skill is sound at its core: claims, leases, the send queue, the vault input path, grant expiry and the posture matrix all held up under ten passes. What it lacks is mostly at the edges, where a failure is silent or a seam with the rest of Skilled was never built. The highest-value work is a first wave of small, low-risk fixes:

1. A scheduled run killed by launchd or systemd leaves its executor working and records nothing useful, because the runner has no SIGTERM or SIGHUP handler (the chat send path has one; the run path does not).
2. The drain retries `maxDurationReached` and `timeout`, so a queued write-capable run can spend three times its budget.
3. A Telegram listener whose token was revoked retries every 5 seconds forever and still shows `up` in status.
4. A standing grant approves actions of a run whose request tripped a `high` injection rule.
5. Two definition traps: an absent `runtime` defaults to `native`, which posture always refuses, and runtime keys other than `model`, `reasoningEffort` and `serviceTier` are accepted and then silently dropped.

On integration, the advisor misroutes everyday bots requests, cannot see a skill installed from a bot skill proposal, and holds the bots vocabulary in three disagreeing places. Bots cannot pin most Skilled skills because of the pin size caps, cannot express a deep-loop run, and carry no spec-kit goal context. Section 11 ranks 20 recommendations into three fix waves.

## 2. Research Question and Scope

How should `system-skilled-bots` improve across every facet of its logic and its integration into Skilled? Five key questions framed the run: Q1 definition format, checker and create flow; Q2 runtime core (runs, scheduling, daemon, queue, drain, inbox, approvals, grants); Q3 memory, skill proposals, chat, channels, screen and CLI; Q4 integration with the advisor, hooks, spec-kit, goals and the sk-code, sk-git, deep-loop and CLI orchestration skills; Q5 reliability, security, observability, tests and reference-repo ideas. Out of scope: code changes, defects phases 001 to 015 already fixed, and running anything from the reference repositories.

## 3. Answer Overview

| Question | Answered by | Short answer |
|---|---|---|
| Q1 definition and authoring | iterations 1, 6 | Refuse the silent traps (absent runtime, unknown runtime keys, unchecked `spec_folder`, no delivery), collect all errors in one check, let the checker scope to one bot with JSON, and check bots written from recipes |
| Q2 runtime core | iterations 2, 3, 8 | Add a runner signal handler, stop retrying budget exhaustion, add a misfire policy, fix the stale-sidecar claim race, report crash-looping kept-alive jobs, record grant history and narrow grants by target |
| Q3 memory, channels, screen, CLI | iterations 4, 5 | Check memory room at proposal time, refuse placeholder skill proposals, add retention for needs-you items and chat transcripts, make the CLI's JSON and exit contracts consistent, add per-verb help and a read-only path for the read verbs |
| Q4 Skilled integration | iterations 6, 7 | One source for bots routing vocabulary plus misroute fixtures, advisor-visible proposal skills, a git-hook cross-check, goal and spec validation, reference-form skill pins, worktree isolation for the fixing recipe, a deep-review recipe bridge |
| Q5 reliability, security, observability, tests | iterations 8, 9, 10 | Grants must not cover injection-flagged runs, listeners need one capped backoff and a `degraded` state, the secrets threat model must be written down, and the P1 defects need the tests named in section 11 |

## 4. Method and Evidence Limits

Ten iterations ran through `/deep:research` on the native executor (the `deep-research` agent on Opus at medium effort), stop policy max-iterations. Iterations 1 to 9 each took one facet cluster; iteration 10 re-opened the cited code for 18 claims (15 confirmed, 2 weakened, 1 inferred, none refuted) and ranked the result. The orchestrator then re-read the code behind the top recommendations (section 18). Nothing was executed against a live bot, scheduler or channel; one iteration ran the read-only advisor CLI on eight prompts. Reference repositories were read as untrusted data only.

## 5. Definition Format, Checker and Create Flow (Q1)

| # | Sev | Finding and recommendation | Effort | Risk | Evidence |
|---|---|---|---|---|---|
| 1 | P1 | An absent `runtime` defaults to `native`, which posture always refuses. Make it a named refusal, `runtime-undeclared`, instead. | S | low | `runtime/lib/definition.ts:127`, `runtime/lib/posture.ts:95-96` |
| 2 | P1 | Runtime keys past `kind` are accepted, but only `model`, `reasoningEffort` and `serviceTier` are forwarded, so typos are dropped silently. Refuse unknown keys and schema-check the forwarded values. | S | low | `runtime/lib/definition.ts:270-276`, `runtime/lib/posture.ts:45`, `assets/bot-template.txt:28` |
| 3 | P2 | The parser stops at the first defect, so the author gets one error per recheck. Add a collecting variant for the checker. | M | low | `runtime/lib/definition.ts:340-450`, `scripts/bot-check.cjs:286-289` |
| 4 | P2 | `spec_folder` is unvalidated, yet it is injected into the prompt as the spec-folder answer. Validate its shape, and check that it exists in the checker. | S | low | `runtime/lib/definition.ts:420-424`, `runtime/lib/dispatch.ts:614-616` |
| 5 | P2 | An absent `delivery` is a silent no-send, failures included. Add an advisory `delivery-none` WARN for unattended bots unless `local-only` is explicit. | S | low | `runtime/lib/definition.ts:293`, `runtime/lib/delivery.ts:190`, `scripts/bot-check.cjs:362-369` |
| 6 | P2 | The create mode cannot run the checker, and the checker cannot be scoped to one bot or emit JSON. Add `--bot <id>` and `--json`, and chain create to a scoped check. | M | low | `skilled-bot-creation/SKILL.md:4,68`, `scripts/bot-check.cjs:447-452` |
| 7 | P3 | Key casing is mixed (snake case at the top level, camel case nested). Add "did you mean" suggestions to `unknown-key` refusals. | S | low | `runtime/lib/definition.ts:147-171,283,299` |
| 8 | P3 | `maxIterations` and `maxDurationMinutes` have no upper bound. Add an advisory cap. | S | low | `runtime/lib/definition.ts:282-288` |
| 9 | P3 | `danger-full-access` is silently downgraded at check time. Add an INFO line, `sandbox-needs-grant`. | S | low | `runtime/lib/posture.ts:108`, `scripts/bot-check.cjs:328-330` |
| 10 | P3 | There is no top-level `description`, though Pi subagents require one. Add an optional one-line description (inferred value). | S | low | `assets/bot-template.txt:14-15`, reference `pi-main/.../subagent/agents.ts:90-96` |
| 11 | P3 | The `DEFAULT_RUNTIME` doc comment is misplaced. Fix it together with row 1. | S | low | `runtime/lib/definition.ts:123-127` |

Paths are relative to `.skilled/skills/system-skilled-bots/` unless they start with `.skilled/` or name a reference repo. The full narrative and citations are in `iterations/iteration-001.md`.

Still open for Q1: recipe instantiation safety (`scripts/recipe-instantiate.cjs`), the `bots-create-*.yaml` steps and the workflow-file invariants.

## 6. Runtime Core: Runs, Scheduling, Queue, Approvals and Grants (Q2)

### 6.1 Run path and scheduling (iteration 2)

| # | Sev | Finding and recommendation | Effort | Risk | Evidence |
|---|---|---|---|---|---|
| 1 | P1 | The runner has no signal handler. A stopped launchd or systemd job leaves the executor child working in its own process group until its deadline, and nothing records or delivers its result. Add a SIGTERM and SIGHUP handler that signals the child group, writes a named terminal record and releases the lease. | M | med | `runtime/lib/run-control.ts:280-313`, `runtime/lib/runner.ts:1403-1408`, no `process.on(` in `runtime/lib` |
| 2 | P1 | The drain retries `timeout` and `maxDurationReached` up to its 3-attempt bound, so a queued write-capable run can spend three times its budget and redo work. Quarantine `maxDurationReached`, and make a `timeout` retry opt-in. | S | low | `runtime/lib/request-drain.ts:195,221-231`, `runtime/lib/dispatch.ts:1051-1054`, `runtime/lib/request-queue.ts:48-49` |
| 3 | P2 | No misfire policy. The lateness class is recorded but never gates a dispatch. Add `catch_up: run \| skip \| <max lateness>`, which refuses with a `slot-too-late` cause. | M | low | `runtime/lib/slot-accounting.ts:176-180`, `runtime/lib/runner.ts:1298-1299` |
| 4 | P2 | Scheduled fires bypass the drain, so they never get its provider-outage deferral (inferred). On `provider-unavailable`, enqueue one deferred request keyed to the slot. | M | low | `runtime/lib/plist-render.ts:184-188`, `runtime/lib/request-drain.ts:227-228` |
| 5 | P2 | A killed run is closed with the reason `unknown`. Add a distinct `runner-killed` reason. | S | low | `runtime/lib/runner.ts:547-571` |
| 6 | P3 | systemd catches up fires missed while the machine was off, but launchd only fires missed during sleep. Make the rule-3 `catch_up` policy apply on both, and document the difference. | S | low | `runtime/lib/systemd-render.ts:10-14` |

No gap found in overlap prevention (lease, 15 s heartbeat), precheck process-group timeouts, or DST handling (tested). Still open for Q2: approvals and standing grants, inbox, idempotency of `delivery.ts` (background-agents uses a persisted in-flight marker), and the crash loops of the kept-alive listener, daemon and intake jobs. Full narrative: `iterations/iteration-002.md`.

### 6.2 Queue, drain, approvals and grants (iteration 3)

- P2: a race between two drains on a stale owner sidecar can delete the winning drain's sidecar. The claim is then aged by its enqueue-time mtime and retried while it is still running, so it can run twice. Fix: remove only your own sidecar, and age a sidecar-less claim from claim time (S/low).
- P2: a manual run silently re-approves drifted BOT.md, AGENTS.md or config.json. Show the drift and record it, or require `--approve` (S/low).
- P2 (inferred): the approval digest leaves out repo scripts that a precheck calls (M/low).
- P2: a standing grant covers a whole action kind, so a send grant approves any send for up to 24 hours. Add optional target narrowing (M/med).
- P3: grants have no issue or revoke history (S/low). Seen markers are kept forever by default (S/low). No needs-you item retention was found (S/low, partial).
- Resolved: delivery is at most once by design, so do not adopt at-least-once redelivery. Surface `unknown` deliveries in status or doctor instead.
- Strengths: rename-based claims, seen-key dedupe, orphan deferral while a dead run's child works, R10 done retention fixed, and the grants bar inside bot runs.

## 7. Memory, Channels, Screen and CLI (Q3)

### 7.1 Memory, skill proposals, chat and channels (iteration 4)

- P2: memory proposals are raised without checking whether memory has room, so a full file (60 entries or 3600 bytes) leaves review items that refuse `memory-full` on confirm. Check room at proposal time (S/low).
- P2: a confirmed skill proposal installs with its placeholder description and an absolute host-local run path into tracked `.skilled/skills/<name>/SKILL.md`. Refuse confirm while the placeholder is still there (S/low).
- P2: an installed proposal skill has no `description.json` or `graph-metadata.json`, so whether the advisor or the graph can see it is UNKNOWN. Either keep proposals bots-only or generate the metadata and validate it (M/med). This feeds Q4.
- P3 (inferred): the same fact proposed on every run raises one review item per run. Dedupe against stored entries and open proposals (S/low).
- P3: refused chat messages are never counted and get a reply each time. Count them and rate-limit the reply, following the tinychannels lockout pattern (S/low).
- P3: chat conversation files have no automatic retention. Add `channels.conversationDays` and apply it during housekeeping (S/low).
- Strengths: an at-most-once durable send queue with retry-after-aware back-off, a locked approval index, pairing lockouts, secret checks on every proposal path, and an untrusted-data memory label.

### 7.2 Terminal screen, CLI and commands (iteration 5)

- P2: every usage error and `--help` prints the full ~180-line USAGE, with no help per verb. Key help per verb in `VERB_SPECS` (S-M/low).
- P2: under `--json`, a usage error is still prose plus USAGE, which contradicts the CLI's own one-object refusal contract. Emit a `usage` refusal object (S/low).
- P2: exit 1 means a run failure, a `channel drain` failure and an uncaught CLI crash, and `stop` reuses 4. Add an internal-error code and document `nothing-running` (S/med).
- P2: `--json` covers reads only. `run`, `answer`, `enqueue`, `stop`, `schedule preview`, `secret list`, `roster list` and `grants revoke` have no machine form. Add result documents, following agent-deck's write-verb JSON (M/low).
- P2: `/bots:status` allows only status, inbox, activity and routines. `runs`, `runs show`, `grants list`, `channel list`, `remember --list` and `workflow check` need a read-only command path, and `grants list` should leave `/bots:run` (M/low).
- P3 (settles iteration 3): the screen never prunes needs-you items, and expired items stay listed indefinitely. No layer has retention for them. Add `needsYou.expiredDays` to housekeeping and collapse the expired group (S/low).
- P3 (inferred): the screen's menu offers only the six lifecycle verbs, so it has no grant revoke and no run detail view (M/low). P3: no did-you-mean for an unknown verb or option (S/low).
- Strengths: typo-checked `--help`, refusal of misplaced options, the screen's contract-major check, and the per-verb child write bar.

## 8. Integration with Skilled (Q4)

### 8.1 Advisor routing, hooks, spec-kit and goals (iteration 6)

- P2 (settles iteration 4): the advisor cannot see a skill installed from a bot skill proposal. The filesystem projection and the SQLite indexer both discover skills only through `graph-metadata.json` (`projection.ts:1570-1571`, `skill-graph-tools.ts:23`). Install proposals under a bots-owned skills folder, or generate the metadata and validate before confirm (M/med).
- P2: bots routing vocabulary lives in three places that already disagree: the hard-coded scorer bridges (`projection.ts:795`), `command-metadata.json` owned signals, and the mode-registry aliases. Generate the bridges from one source and tighten the drift guard (M/low).
- P2 (live probe): "schedule a nightly bot to run the deep review" ranks `/deep:review` first and `/bots:schedule` third. "make my bot post to slack when the commit lands" returns only sk-git. Add trigger and channel vocabulary and pin these prompts as regression fixtures (S/low). P3: the advisor answers bots intents in two row shapes, a command row with `ownerSkillId` and a skill row with a command (S/low).
- P2: a git-hook bot is silently never queued while `gitHookTrigger` is false (`request-queue.ts:297`). The checker has no cross-check, and nothing verifies the post-commit hook is installed. Add `trigger.git-hook-disabled` and an advisory `trigger.git-hook-not-installed` (S/low). P3 (inferred): a rebase queues one request per rewritten commit per bot. Skip the leg during a rebase or coalesce per bot (S/low).
- P2: spec-kit integration is one unvalidated prompt line (`dispatch.ts:614-616`), and goals are not wired in at all. Validate `spec_folder`, inject the packet's goal slice, and add an optional `validate.sh` postcheck (M/med).
- P3 (closes Q1): recipe instantiation is well guarded (safe character set, symlink refusal, exclusive write, sample gate), but it does not check the bot it just wrote. Run the scoped checker after the write (S/low).
- Strengths: seven workflow-file invariants plus two advisory ones in the checker, a trust-rooted and non-fatal post-commit bots leg, and an explicit hub-router tie-break with a defer outcome.

### 8.2 Other Skilled skills (iteration 7)

Full narrative: `iterations/iteration-007.md`. Q4 is answered by iterations 6 and 7 together. `cli-external-orchestration` does not exist under that name in this checkout; `system-cli-orchestration` was read in its place.

- P2: skill pinning caps shut out most Skilled skills. One pinned body may hold 16,384 bytes and the list 20,480 bytes, and names resolve only to top-level `SKILL.md` files, so hub modes such as `system-deep-loop/deep-review` cannot be named. `sk-git/SKILL.md` is 33,735 bytes and most `cli-*` modes are 19,753 to 33,318 bytes. Add a reference pin form that keeps the digest check but tells the child to read the file (M/low). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:28-32]
- P2: `review-then-fix` applies fixes in the shared working tree (`isolation: shared`) although a worktree mode built on sk-git's numbering exists. Default it to `isolation: worktree` (S/low). [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt:7]
- P2 (inferred): a deep-loop run cannot be a bot, because one bot run is one headless executor call. Smallest bridge: a `scheduled-deep-review` recipe plus a pointer in the deep-loop skill doc (S/med); a `deep-loop` runtime kind driven one iteration at a time is the large option (L). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:5]
- Strength with a coupling risk: bots reuse deep-loop's executor command builder by relative path with a hand-written interface. Add a bots-side contract test on `fanout-run.cjs`'s exported shape and `EXECUTOR_KINDS` (S/low). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:245-259]
- P3: an amend queues a second request per git-hook bot because requests are keyed by commit SHA, and the post-rewrite hook has no bots leg. Add one, or key by `git patch-id` (M/low). [SOURCE: .skilled/scripts/git-hooks/post-rewrite:5-10]
- P3: the advisor drift guard compares each routing source with its own projection, so the disagreeing `/bots:create` keyword lists still pass. Assert hand-written keywords are a subset of `ownedSignals` (S/low). [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:375-388]
- P3 (inferred): bot commits carry no bot identity, so history cannot tell them from the operator's (S/low). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:691-692]
- Observation: no dispatched child can queue bot work directly; the CLI refuses write verbs to a marked child, and a commit through the post-commit hook is the only indirect path. Consistent by design, no fix proposed. [SOURCE: .skilled/bin/bots.cjs:328]

## 9. Reliability and Security (Q5, iteration 8)

Full narrative: `iterations/iteration-008.md`. Q2 is now answered, with iterations 2 and 3 covering the rest of it.

| Rank | Finding | Effort | Risk |
|---|---|---|---|
| P2 | Standing grants ignore where a run came from. `decideApproval` reads only the action kind and the grant, so a run started by a request that tripped a `high` injection rule still has its actions approved automatically. Fix: ignore standing grants for that run, so its actions are asked about again. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:77-82] | S | low |
| P2 | The Telegram listener retries a revoked token (HTTP 401) every 5 s forever and logs each try. Slack retries on a fixed 2 s and Signal uses a capped backoff, so the three listeners disagree. Fix: one shared capped exponential backoff, and a terminal "credential rejected" state that raises a needs-you item. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:937-943] | S-M | low |
| P2 (Q2 close) | The listener, intake, Signal daemon and WhatsApp tunnel jobs restart after any exit on a fixed 60 s throttle (KeepAlive on macOS, `Restart=always` on Linux). Nothing reports a crash loop. Fix: status and doctor report `crash-looping` from the run count and the last exit code. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:205-211] | S | low |
| P2 | Secrets are kept apart between bots only by detection. Every bot child runs as the same OS user and can read any stored value. Inferred: the exact-literal matcher misses encoded values, and network egress from the executor bypasses delivery. Fix: write the threat model down and add matching for encoded variants. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:378-379] | M | med |
| P3 | Job logs in `agent-logs/*.log` are appended forever, and nothing prunes or rotates them. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:662-663] | S | low |
| P3 | A bot can name only one secret. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:76] | S-M | low |

Confirmed strengths: the vault's stdin-only input and read-back before the index write, the posture matrix's refusals, the untrusted labels on request and conversation text, outbound secret withholding, and the send-queue backoff. Still UNKNOWN: whether each executor's sandbox blocks reads of the state root and blocks network access.

## 10. Observability and Tests (Q5, iteration 9)

| Rank | Recommendation | Effort | Risk |
|------|----------------|--------|------|
| P2 | The Telegram listener `start()` loop, where the revoked-token defect lives, has no test. Only `pollOnce()` is tested, and the 401 fixture is used for `deleteWebhook`. Add a `getUpdates` 401 loop test alongside the auth-stop fix. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:931-943] | S | low |
| P2 | A listener's status row shows only `up` or `down`, taken from its lease, so a listener stuck in an error loop reads as `up`. Record the last poll's success or error and add a `degraded` state that `/doctor:bots` flags. This follows background-agents' heartbeat-age pattern. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status.ts:150-157] | M | low |
| P2 | No test catches the missing SIGTERM and SIGHUP handler in the runner, or the drain retrying `maxDurationReached`. `runner-kill.vitest.ts` asserts reason `unknown`, and a runner-killed fix must update that assertion. Add a table-driven `routeOutcome` test. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:195] | S | low |
| P2 | This settles iteration 8's UNKNOWN. The deep-loop executor tables model write confinement only, and they have no read-boundary or network axis. Tool-gate kinds, which posture admits for `read-only` bots, keep their read tools, so the file vault is readable by every bot child (inferred). The OS read and network defaults of Codex and Cursor stay UNKNOWN. Prefer the keychain backend and document the threat model. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299-323] | M | med |
| P3 | Tests cover the drain race for concurrent drains and orphaned claims. Whether they cover the stale-sidecar deletion race is UNKNOWN, so add a deterministic two-claimer test for it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/race.vitest.ts:78-79] | S | low |
| P3 | Channels have the thinnest coverage: 2 playbook scenarios against 52 for the terminal screen, and no channels category in the feature catalog. Add scenarios for a revoked token, a crash loop and a degraded listener. [SOURCE: .skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md:1] | S | low |
| P3 | A reference idea from OpenHands' `StuckDetector`: detect repeated action-error loops. Bots' `stall_minutes` fires only when a child goes silent, so a child that keeps looping runs until its budget ends. Add an optional `stuck-loop` judge whose reason is not retried. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:106-107] | M | med |

Q1 (closed in iteration 6) and Q5 (iterations 8 and 9) are now answered. Still UNKNOWN: the default read and network policy of the Codex and Cursor OS sandboxes, and the property test's coverage of the stale-sidecar race.

## 11. Recommendations

Ranked by value against effort and risk, verified in iteration 10 and re-read by the orchestrator for the top ten (section 18). Wave 1 is small, low-risk and fixes silent failures; wave 2 closes integration and visibility gaps; wave 3 needs design work.

The cited code for the strongest claims was reopened. 15 are confirmed, 2 are weakened (the drain test gap, because a `routeOutcome` test block exists but covers only refusals, and the memory room check, which was not fully traced), the sidecar race stays inferred, and none are refuted. This section also covers iteration 7 (skill caps, the review recipes, the deep-loop coupling and the drift guard), which had no section of its own above. Full table with evidence and tests: `iterations/iteration-010.md`.

| Rank | Recommendation | Effort | Risk | Verdict | Wave | Test |
|---|---|---|---|---|---|---|
| 1 | Runner SIGTERM/SIGHUP handler that writes a `runner-killed` record and releases the lease | M | med | confirmed | 1 | update runner-kill.vitest.ts:89, add a signal test |
| 2 | Drain quarantines `maxDurationReached`, `timeout` retry made opt-in | S | low | confirmed | 1 | extend the `routeOutcome` table |
| 3 | Telegram stops on a `getUpdates` 401, one shared capped backoff | S-M | low | confirmed | 1 | `start()` loop test with a 401 fixture |
| 4 | No standing grant for a run with a `high` injection warning | S | low | confirmed (narrower) | 1 | runner test: grant plus warning still asks |
| 5 | Refuse an absent runtime as `runtime-undeclared` | S | low | confirmed | 1 | definition test |
| 6 | Refuse unknown runtime keys, schema-check the forwarded ones | S | low | confirmed | 1 | definition typo test, recipes still parse |
| 7 | Show and record drift approved by a manual run | S | low | confirmed | 1 | runner observation test |
| 8 | `review-then-fix` defaults to `isolation: worktree` | S | low | confirmed | 1 | recipe instantiate test |
| 9 | Fix the stale-sidecar claim race | S | low | inferred | 2 | deterministic two-claimer test |
| 10 | Listener `degraded` state and kept-alive crash-loop reporting in status and doctor | M | low | confirmed | 2 | status tests, channels playbook scenarios |
| 11 | Refuse to confirm a skill proposal that holds the placeholder; make installed proposals advisor-visible | S/M | low/med | confirmed | 2 | answer test, advisor projection test |
| 12 | Validate `spec_folder` (goal slice later) | S/M | low/med | confirmed | 2/3 | definition and checker tests |
| 13 | Checker `trigger.git-hook-disabled` | S | low | confirmed | 2 | bot-check fixture |
| 14 | Drift guard asserts the hand-written bots keywords are a subset of `ownedSignals`; misroute fixtures | S | low | confirmed | 2 | new assertion and fixtures |
| 15 | Check memory room at proposal time, dedupe facts | S | low | weakened | 2 | trace first, then a runner test |
| 16 | Reference form for pinned skills (digest-pinned, not inlined) | M | low | confirmed | 3 | skills digest test |
| 17 | post-rewrite bots leg, or patch-id keys | M | low | confirmed | 3 | hook pairs test |
| 18 | Target-narrowed grants and a grant history log | M | med | confirmed | 3 | ladder target tests |
| 19 | Secrets threat model doc, keychain preference, encoded-variant matching | M | med | not reopened | 3 | encoded secret withheld test |
| 20 | CLI `--json` usage refusal, per-verb help, exit codes, JSON for write verbs | S-M | low-med | not reopened | 3 | CLI tests |

Still UNKNOWN: the default read and network policy of the Codex and Cursor sandboxes, whether rebase fires post-commit for each replayed commit, and the full memory-proposal raising path.

<!-- /ANCHOR:deep-research-skilled-integration -->

<!-- ANCHOR:findings -->
## Eliminated Alternatives

- At-least-once redelivery for requests and chat sends: delivery is at most once by design; surface `unknown` deliveries instead (iterations 3, 4).
- Overlap, DST and time-zone defects in scheduling: the lease and the slot-lister DST tests already cover them (iteration 2).
- Grant expiry tampering and pairing-code brute force: `readLiveGrant` and per-chat lockouts already bound them (iterations 3, 4).
- A memory search verb: with a 60-entry cap and `remember --list`, it adds little (iteration 4).
- Metrics or OpenTelemetry exporters: bots is a local CLI whose run id in the result ledger is the correlation field; reference hits were hosted-service examples (iteration 9).
- Treating the advisor misroutes as a scorer weighting defect: the evidence points at missing bridge vocabulary (iteration 6).
- A bots consumer contract already present in sk-code, sk-git, deep-loop or CLI orchestration skill docs: none exists (iteration 7).

## Divergence Map

No divergent pivots ran: convergence mode was `default` and stop policy `max-iterations`, so convergence was telemetry only. Breadth came from facet partitioning: each of iterations 1 to 9 took one facet cluster named by the orchestrator, and iteration 10 cross-checked. Saturated directions: none recorded. Remaining frontier: the three UNKNOWNs in section 12.
<!-- /ANCHOR:findings -->

## 12. Open Questions

- UNKNOWN: the default read and network policy of the Codex and Cursor OS sandboxes, which decides whether a bot child can read the file vault or exfiltrate over the network. Settle by reading each CLI's sandbox documentation or a controlled probe.
- UNKNOWN: whether `git rebase` and `cherry-pick` fire post-commit for each replayed commit. Settle with a scratch rebase in a repository with `gitHookTrigger` on.
- Weakened: the memory room check at proposal time was not traced end to end. Trace it before wave 2.
- Inferred: the stale-sidecar claim race needs a deterministic two-claimer test to confirm.

## 13. Decision Record Alignment

The recommendations keep the decisions the earlier phases recorded: delivery stays at most once, grants stay one bot and one kind with a 24-hour bound (narrowing by target only adds precision), and child sessions stay barred from bot write verbs. None of the 20 rows reopens a held decision.

## 14. Implementation Order and Observable Checks

1. Wave 1 (rows 1 to 8): each row's test in the section 11 table fails before the fix and passes after, for example a `routeOutcome` table row for `maxDurationReached` routing to quarantine, and a `start()` loop test where a `getUpdates` 401 ends the loop.
2. Wave 2 (rows 9 to 15): status and doctor show `degraded` and `crash-looping`; the advisor fixtures for "schedule a nightly bot to run the deep review" and "make my bot post to slack when the commit lands" route to bots.
3. Wave 3 (rows 16 to 20): design first (reference pins, post-rewrite leg, target grants, secrets threat model, CLI contracts), each with its named test.

## 15. Evidence Boundaries

Every finding cites `path:line` in its iteration narrative. Claims marked inferred rest on an absence or a reading that the code path does not fully confirm. Reference-repository ideas (Pi descriptions, tinychannels lockouts, agent-deck write-verb JSON, background-agents heartbeat age, OpenHands stuck detection) are offered as patterns, not as code to copy.

## 16. Workflow and Scope Notes

The orchestrator named each iteration's facet cluster instead of taking only the reducer's next focus, so ten iterations covered every facet the topic listed; the reducer's suggestions agreed with the plan where they were compared. Iteration 6 recorded Q1 without its `Q1.` prefix, so the reducer ticked it only after iteration 9 re-recorded it. Iteration 7 did not append a progressive section; iteration 10 and this synthesis cover it.

## 17. References

- Iteration narratives: `iterations/iteration-001.md` to `iterations/iteration-010.md`
- Resource map: `resource-map.md`
- Prior bots research: `../../research/research.md` and `../../001-opus-followup/research/research.md`
- Main code roots: `.skilled/skills/system-skilled-bots/runtime/lib/`, `.skilled/bin/bots.cjs`, `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs`, `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts`, `.skilled/scripts/git-hooks/`

## 18. Orchestrator Verification

The orchestrator re-opened the code behind the top recommendations after iteration 10.

| Recommendation | Verdict | Evidence re-read |
|---|---|---|
| 1 runner signal handler | CONFIRMED, narrowed | `runtime/lib` has no `process.on(`; `.skilled/bin/bots.cjs:1459` handles SIGTERM only for a chat send, by asking the run to stop. A scheduled or queued `bots run` has no handler |
| 2 drain retries budget exhaustion | CONFIRMED | `request-drain.ts:195` `NO_RETRY_FAILURES` lacks `maxDurationReached` and `timeout`; `request-drain.ts:221-231` returns `retry` for them |
| 3 Telegram 401 loop | CONFIRMED | `channel-telegram.ts:937-943` logs and sleeps on any `poll-failed`, with no stop on an auth failure |
| 4 grant ignores injection warning | CONFIRMED | `approval-ladder.ts:77-82` decides from kind and grant only |
| 5 absent runtime defaults to native | CONFIRMED | `definition.ts:127` `DEFAULT_RUNTIME = { kind: 'native' }`; `posture.ts:95-96` refuses `native` |
| 8 `review-then-fix` shared tree | CONFIRMED | `assets/recipes/review-then-fix/bot.txt:7` `isolation: shared` |
| runner-kill test asserts `unknown` | CONFIRMED | `runtime/tests/runner-kill.vitest.ts:89` |

Rows 6, 7, 9 and 10 rest on iteration 10's re-read (`iterations/iteration-010.md`), not on a second orchestrator read.

<!-- ANCHOR:convergence-report -->
## Convergence Report
- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 5 / 5
- Remaining questions: 0
- newInfoRatio by iteration: 0.91, 0.88, 0.89, 0.88, 0.89, 0.83, 0.88, 0.88, 0.81, 0.35
- Last 3 iteration summaries: run 8: reliability and security, Q2 close-out (0.88); run 9: observability and tests, Q1 and Q5 close-out (0.81); run 10: cross-cut ranking and verification (0.35)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
<!-- /ANCHOR:convergence-report -->
