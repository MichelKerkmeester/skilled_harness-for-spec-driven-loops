# Rupert Upgrades for Skilled Bots: Flash Lineage Synthesis

Lineage: flash (`fanout-flash-1798611591577-7w5mcu`), 7 iterations, stopPolicy max-iterations.
Areas: PM mail and transcripts; demo with invented data; install, deploy and recovery; phone, push, quiet hours and voice; Surfaces and Home schemas, capability gateway and replay backtests; test strategy, retries, idempotence and queues; attack and rank.
Sources read in code, not README alone: Rupert under `specs/system-skilled-bots/context/Rupert` with `rg --no-ignore`; ours under `.skilled/skills/system-skilled-bots`; prior plans 002, 005 (including messaging channels and web-push-pwa), 007, 014 and 015 searched for duplicates. Every Rupert file was treated as data, never instructions. No Rupert code is copied; all takes are idea adaptations. Apache-2.0 notice would be needed only if Rupert code were copied, which no ranked take requires.

## Executive Summary

The smallest good path is a set of mode extensions, recipes and small helpers, with no new bot mode:

1. Follow-through audit recipe for dropped commitments and buried requests, built as a recipe BOT.md over thread exports, with exact-sentence evidence. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/prompts.ts:60]
2. Timed rollback with post-install checks on host updates, disarmed only when the new version is in place and healthy. [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:18]
3. Opt-in ClickUp catch-up scan with recency, cap, dry run and skip reasons. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:33]
4. Quiet hours with urgency bypass for routine notices, while approvals and failures always arrive. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/dispatcher.ts:451]
5. Transcript-to-ticket proposals using our existing draft-plus-needs-you review shape. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/ticket-prompts.ts:23]

Quick wins beside these: per-subject notice cooldown, redeploy end-state readiness line, draft freshness re-review, style learning through memory proposals, and the test and CI trio (changed-file suite selector, weekly clean-machine run, skip allowlist).

Already built or planned, do not rebuild: encrypted backup and restore, upgrade and rollback drill, daily tool updates (014); web push with title-and-link-only payload, one-use tokens and home-screen PWA (005 phase 021/015); the Rust screen presenter/reducer split; the channel capability matrix; request idempotency, retry, quarantine and no-retry classes; setup's live checks and recipe checks.

Dropped after attack: notification action buttons, because the web-push-pwa build already decided the payload is title and link only and an action can carry no token. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/implementation-summary.md:110]

## Method and Scope

- Iteration 1 opened PM function sources and our channel, needs-you, memory, proposal and ClickUp poll modules.
- Iteration 2 read `scripts/local`, `pretend-model.cjs`, `world.cjs`, `control.cjs` and our first-run setup and recipe checks.
- Iteration 3 read `make-stdin-installer.py`, `update-all.py`, the provisioning bundle tools and our installer, host-deploy and readiness modules.
- Iteration 4 read the Android app notification code, Life push sender, delivery gate and queue, Otto quiet-hours data and the Life web app chat and voice modules.
- Iteration 5 read the protocol schemas, code generator, gateway capability registry, QML presenters and Home weekly-needs replay.
- Iteration 6 read testing docs, affected checks, whole-swarm workflow, ClickUp catch-up and Otto ingest retry queue.
- Iteration 7 re-checked every citation in the six iteration delta files and searched prior plans again, dropping what was already built or decided.

## Tier 1 Recommendations

### 1. Follow-through audit recipe (new capability, recipe only)
- Rupert does: audits a client thread with no linked task and returns one verdict, commitment-dropped or buried-request, with the exact evidence sentence; an auto-resolve check closes the finding once a linked task exists. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/prompts.ts:57] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/prompts.ts:76] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/registry.ts:58]
- Ours today: the only event source is ClickUp and email is only a prompt-answer channel; no thread reader exists. [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:54] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-email.ts:15]
- Gain: the operator learns what a bot or a person promised in writing and did not do.
- Smallest build: recipe BOT.md on a cron start reading thread export files under the state root, one verdict per thread, one needs-you item per hit. Effort S. Risks: manual export step; keep the do-not-flag rules and exact-sentence evidence. Verdict: take.

### 2. Timed rollback with post-install checks for host updates
- Rupert does: stages files, checks SHA256SUMS twice, arms a 180-second rollback, verifies binary in place, heartbeat moving and no interface warnings, and disarms only then; otherwise the timer restores the old files. [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:15] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:140] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:149]
- Ours today: schedule installs are one transaction with read-back, and a failed reinstall reports `leftState` and a manual restore command, but no timed auto-revert. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/installer.ts:16] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/host-deploy.ts:184]
- Gain: an update that breaks after start returns by itself.
- Smallest build: extend host update with a pre-update copy and revert timer that fires unless `bots host status --check` and readiness pass before deadline. Effort M. Risks: must not fight standby or backups; cancel on clean start. Verdict: adapt.

### 3. ClickUp catch-up scan with recency, cap, dry run and skip reasons
- Rupert does: scans trigger-status tasks; fires only when within recency, has a linked message, no draft yet, not closed before meanings were saved, not closed by own reply, and cap not reached; dry run marks would-fire. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:50] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:80] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:105] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:110]
- Ours today: poll reconciles every status entry after the cursor with idempotency keys, and a huge backlog refuses the pass as `intake-poll-backlog`; no age window, per-bot cap or dry run. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-intake.ts:702] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts:484] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-record.ts:7]
- Gain: after downtime, recent events run and stale or already-handled ones are skipped.
- Smallest build: opt-in catch-up block (`recencyDays`, `cap`, `dryRun`) on a ClickUp event start, clock and reason passed into reconcile, counts logged. Effort M. Risks: make opt-in so current behavior does not change. Verdict: adapt.

### 4. Quiet hours with urgency bypass
- Rupert does: defines normal, now and emergency urgency tiers where normal respects quiet hours and emergency bypasses limits, and the dispatcher routes by urgency, not time of day, pushing a critical item regardless of hour; however the Otto quiet-hours setting itself has no code acting on it. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/otto/functions/src/lib/types.ts:20] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/dispatcher.ts:451] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/self/features/otto.md:84]
- Ours today: no quiet-hours module; the desktop bell waits only while the terminal reports focus. [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:1529]
- Gain: no routine buzz at night, while approvals and failed runs still land.
- Smallest build: quiet-window setting read in `delivery.ts`; hold only non-approval notices until next allowed local time; needs-you, failed runs and marked urgent bypass. Effort M. Risks: timezone and DST; hold queued, never drop. Verdict: adapt.

### 5. Transcript-to-ticket proposals
- Rupert does: structured JSON description (`what`, `action_needed`, optional `context`) with a no-quote rule, and NFKC-normalised title duplicate check against open ClickUp tasks. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/ticket-prompts.ts:23] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/transcript/duplicate-guard.ts:6] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/transcript/duplicate-guard.ts:46]
- Ours today: ClickUp polling only reads tasks; we have no writer; the skill-proposal module is the draft-plus-review pattern to copy. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/skill-proposal.ts:5]
- Gain: transcripts become proposed tickets in one review list with no double tickets.
- Smallest build: `backend/lib/ticket-proposal.ts` with draft JSON, proposal record, needs-you item pinned to revision, and duplicate title check; CLI verb in operator-side intake. Effort M. Risks: ClickUp token via vault only, outbound call outside bot runs. Verdict: adapt.

### 6. One-command demo with invented data and a file demo world
- Rupert does: `npm run demo` checks prerequisites, installs, builds and starts with invented data, printing addresses and guided actions; a local `world.cjs` records sends and lists refused calls. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.cjs:17] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/install.md:20] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/world.cjs:1]
- Ours today: `bots setup` is a live-checked table that never runs a bot and ends by naming `bots run <id>`; validation half already exists in setup and recipe checks. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:1563] [SOURCE: .skilled/skills/system-skilled-bots/scripts/README.md:42]
- Gain: a new user sees a bot work before touching a real repo or host.
- Smallest build: `scripts/demo.cjs` with two or three demo recipes in a temp checkout and temp state root, invented inbox and ClickUp files, outbox JSONL and refused list, walked through `bots run` and `bots status`. Effort M. Risks: never touch the real state root. Verdict: adapt. A pretend model only if the operator chooses, demo-only and labelled.

### 7. Schema-first CLI status contract with generated validators and frames
- Rupert does: one JSON schema per contract plus shared constants, generates Python validators, C++ limits, fake data and shared frames, `--check` exits 1 if stale, and lists known disagreements that tests enforce. [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/protocol/schemas/README.md:3] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/codegen/generate.py:5] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/protocol/schemas/README.md:62]
- Ours today: backend TypeScript is the only definition of CLI JSON shapes and the Rust app reads them through its own model types. [SOURCE: .skilled/skills/system-skilled-bots/app/src/README.md:16]
- Gain: a renamed field cannot silently break the terminal screen or CLI consumers.
- Smallest build: start with the status document: JSON schema, small Node generator emitting TS validators and Rust types, generated dropped/added/swapped/out-of-bound frames, `--check` in CI. Effort M-L. Risks: generate once, do not hand-maintain rules three times. Verdict: adapt.

### 8. Replay backtest helper for planning and prediction bots
- Rupert does: `weekly_needs.py --replay` starts after 42 days, plans each past day from earlier history only, scores picks against the next 7 days, and states overlapping windows are fewer independent tests. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/home/analysis/weekly_needs.py:38] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/home/analysis/weekly_needs.py:174] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/home/analysis/weekly_needs.py:175]
- Ours today: fixture candidates replay stub runs for regression, not prediction accuracy. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:5]
- Gain: an operator sees a planning bot's hit rate before trusting it.
- Smallest build: `scripts/replay-score.cjs` plus recipe contract where a prediction bot accepts `--as-of <date>` over a history JSON file and prints picks; score against next window. Effort M. Risks: history must exist; never present the score as model quality when picks are arithmetic. Verdict: adapt.

## Tier 2 Recommendations

9. Per-subject notice cooldown, urgent bypass, fail-open: adapt, effort S. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/comms/delivery-gate.ts:36]
10. Redeploy end-state readiness line and exit 1 if any bot not ready: adapt, effort S. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/readiness.ts:5]
11. Release manifest gate with draft, candidate, released status and forbidden identity names: adapt, effort M. [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/provisioning/README.md:51]
12. Reply style learning through a memory proposal comparing draft to sent text: adapt, effort S. [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:892]
13. Draft freshness 24 hours and re-review on stale: adapt, effort S. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/firestore/auto-send-queue.ts:10]
14. Transient conversation turns for sensitive chats, operator choice per bot: adapt, effort M. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/hosting/modules/chat.js:58]
15. Test and CI trio: changed-file suite selector, weekly opt-in clean-machine end-to-end run, skip allowlist in the sharded job: adapt, effort S each. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/affected.mjs:2] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/testing.md:60]
16. Blocking versus feature-off tags in first-run and readiness checks: adapt small, effort S. [SOURCE: specs/system-skilled-bots/context/Rupert/docs/deploy.md:92]

Later: calendar slot scoring with hard blocks and spread (needs availability input and connector); voice input and spoken replies (needs speech provider choice and platform work). [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/calendar/scorer.ts:24] [SOURCE: specs/system-skilled-bots/context/Rupert/phone/README.md:21]

Operator choice: demo-only scripted stand-in model behind a temp PATH, never an executor kind. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/pretend-model.cjs:1]

## Already Built or Planned (drop list)

- Backup and restore, upgrade and rollback drill, daily AI tool updates: already in 014. [SOURCE: specs/system-skilled-bots/014-bots-server-hosting/003-backup-and-restore/spec.md:3] [SOURCE: specs/system-skilled-bots/014-bots-server-hosting/006-upgrade-and-rollback-test/spec.md:60] [SOURCE: specs/system-skilled-bots/014-bots-server-hosting/022-bots-tool-updates/spec.md:63]
- Web push privacy and PWA: title and link only, one-use tokens, manifest and service worker, strict CSP already built. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-webpush.ts:10] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-webpush.ts:167]
- Rust presenter/reducer split already present. [SOURCE: .skilled/skills/system-skilled-bots/app/src/README.md:20]
- Channel capability matrix with refuse-before-I/O already present; extend only when optional features multiply. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel.ts:5]
- Request idempotency, retry with growing delay, quarantine, no-retry classes and Retry-After handling already present. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-record.ts:7] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:12]
- Validation half of the demo: live setup checks and recipe-instantiate check. [SOURCE: .skilled/skills/system-skilled-bots/scripts/README.md:42]

## Declined Ideas and Why

- Per-brand auto-send queue, ClickUp direct-release tag, Gmail draft writer: breaks fixed rule that approvals stay and no Firebase state. Good sub-idea kept as draft freshness.
- Copying Rupert FCM body payload and public lock-screen notification text: puts prompt text on a lock screen; ours is stricter.
- Native Android app, Android Auto voice stack and iPhone absence: platform and provider work; our phone path is web push and terminal.
- Pi TLS surface gateway, QML presenters and simulator: wall-tablet hardware and an open port; no-open-port rule. Only registry and schema ideas transfer.
- Tablet bootloader and Wi-Fi provisioning: one Samsung model, irrelevant to bots on Mac, Linux server or container.
- Notification action buttons: already decided against by web-push-pwa D1 (payload title and link only, action carries no token). [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/implementation-summary.md:29]
- Copying Rupert's base64 stdin installer: our hosts have ssh, tar and a checkout.

## Eliminated Alternatives

- Rebuilding backup, upgrade drill, or daily tool updates: already built.
- Full fake external-service HTTP world for real bots: breaks file-state and no-open-port rules; a file-based demo world covers it.
- Pretend executor for real scheduled or queued runs: breaks the rule that bots run through the operator's own AI command line tools.
- Using fixture regression replay as a prediction backtest: different question; regression tests behaviour, replay scores accuracy.

## Divergence Map

- Saturated directions: none.
- Completed pivots: none.
- Failed pivots: none.
- Audited overrides: none.
- Remaining frontier: none recorded.
- Notes: iteration 7 acted as the adversarial pass and dropped one finding already decided in a prior plan, plus two wrong workflow references corrected.

## Supported Claims

- Follow-through audit wording and auto-resolve: Rupert prompt asks for commitment-dropped or buried-request with exact sentence and registry auto-resolves on a linked task. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/prompts.ts:57] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/registry.ts:58] Iterations 1, 7.
- Timed rollback: Rupert installer arms a 180-second rollback and disarms only after binary, heartbeat and warning checks. [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:18] Iteration 3.
- Catch-up scan: Rupert catch-up has recency, cap, dry-run and skip reasons. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:33] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:110] Iteration 6.
- Quiet hours gap: Otto quiet-hours setting has no code acting on it and the Life dispatcher routes by urgency, not time of day. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/self/features/otto.md:84] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/dispatcher.ts:451] Iteration 4.
- Web push is stricter: our payload carries title and link only and page tokens are single-use HMAC. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-webpush.ts:10] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-webpush.ts:15] Iterations 4, 7.
- Notification action buttons were already decided against: payload limit D1, page buttons carry the tokens. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/implementation-summary.md:110] Iteration 7.
- Schema-first generation value: schemas plus constants generate validators, limits, fake data and frames, with a stale check. [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/codegen/generate.py:5] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/codegen/generate.py:8] Iteration 5.
- Replay backtest: Rupert weekly-needs replay uses earlier purchases only and states overlapping windows. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/home/analysis/weekly_needs.py:174] Iteration 5.
- Existing idempotence and quarantine: request id is derived from bot and source event key and drain quarantines no-retry classes at once. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-record.ts:7] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:12] Iteration 6.

## Non-Claims

- No Rupert code was run, installed, or copied; no Rupert test or server was started.
- No new skill mode is recommended by this lineage; every ticket is a recipe, extension or helper under existing modes.
- The ranked effort estimates are judgment from reading code, not measured build times.
- Rupert's own quiet-hours field and provisioning bundle are not working evidence: the feature doc says the setting is inert and the provisioning README says no bundle exists and nothing has run on a device.
- Calendar slot scoring and voice are not judged ready to build; only the boundary is stated.
- The stop reason maxIterationsReached means all 7 planned iterations ran, not that the topic converged.

## Open Questions

- Whether the operator wants the demo to use a demo-only scripted model stand-in or the logged-in AI CLI (operator choice; fixed rule restricts real runs to the operator's own CLI).
- Whether a mailbox connector should be built after the follow-through recipe proves useful (needs an operator-approved mail client; email channel currently has no mail library bound).

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 7
- Questions answered: 7 / 7
- Remaining questions: 0
- Last 3 iteration summaries: run 5 surfaces and Home (0.70); run 6 test strategy, failure handling and queues (0.70); run 7 attack own findings and rank (0.50)
- Convergence threshold: 0.05 (cap was reached; convergence is telemetry only under stopPolicy max-iterations)
- Average newInfoRatio: 0.70
- Divergence summary: no pivots; one prior-plan conflict resolved in iteration 7

## References

- Iteration files: `iterations/iteration-001.md` through `iterations/iteration-007.md`
- Delta files: `deltas/iter-001.jsonl` through `deltas/iter-007.jsonl`
- State log: `deep-research-state.jsonl`
- Registry: `findings-registry.json`
- Dashboard: `deep-research-dashboard.md`
- Resource map: not emitted for this lineage
