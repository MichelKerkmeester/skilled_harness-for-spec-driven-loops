# Iteration 7: Attack own findings: re-open cited lines both sides, drop what we already have, rank the rest

## Focus
Flash area 7. Re-open the cited lines and both sides of every finding from iterations 1 to 6, check every delta citation against the real files, search the prior plans again for anything already built or decided against, then drop duplicates and prior decisions and rank the survivors by value, effort and fit with our fixed rules.

## Actions Taken
- Ran a mechanical check over every delta finding citation in `iter-001` to `iter-006` (165 citations), comparing each verbatim quote with the cited line range after whitespace collapse.
- Re-opened the mismatch sites and load-bearing lines on both Rupert and our side: memory label, RecipesPresenter and gateway README, bots-runtime workflow lines, testing doc, catch-up and event intake.
- Searched plans 002, 005 (including messaging channels research and 021 web-push-pwa build), 007, 014 and 015 for prior decisions on the surviving ideas.

## Findings

1. Correction from attacking own findings: drop the notification action button finding (iteration 4, finding 3). The 005 messaging-channels build already considered notification action buttons and decided the payload is a title and a link only, so an action can carry no token; the page buttons are the path, and the implementation summary states the notice carries no action buttons. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/spec.md:88] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/implementation-summary.md:29] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/implementation-summary.md:110] The earlier plan already allowed action buttons only where a browser supports them and recorded iOS as UNKNOWN; the built choice keeps buttons on the page with single-use tokens. To add notification actions we would have to reopen a decided payload limit (D1), so it is not a new take. Verdict: drop as already decided; revisit only if the operator reopens D1.

2. Citation health after re-open: all 165 delta citations were checked; 43 quotes failed literal matching, and on re-open every load-bearing claim still holds. The failures are comment markers (`//` or `*`) and line wrapping inside quoted comments, one paraphrase (memory label, where the exact lines 33-35 say "The block holds operator-confirmed facts"), one ellipsis quote (gateway README), and two wrong line references in iteration 6 finding 4. Corrected references: bots-runtime path list is lines 11-12 and push branches are lines 30-31; RecipesPresenter session-only marks and wake lock are lines 8-9; memory label is lines 33-38. [SOURCE: .github/workflows/bots-runtime.yml:11] [SOURCE: .github/workflows/bots-runtime.yml:31] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/runtime/presenters/RecipesPresenter.qml:8] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/memory.ts:34] No finding's verdict changes from a citation fix except the dropped finding in item 1.

3. Drop list: already built, planned, matched or declined, not counted as new builds. Backup and restore, the upgrade and rollback drill, and daily tool updates are already in 014. [SOURCE: specs/system-skilled-bots/014-bots-server-hosting/003-backup-and-restore/spec.md:3] [SOURCE: specs/system-skilled-bots/014-bots-server-hosting/006-upgrade-and-rollback-test/spec.md:60] [SOURCE: specs/system-skilled-bots/014-bots-server-hosting/022-bots-tool-updates/spec.md:63] Web push privacy and the home-screen page are already matched and stronger than Rupert (title and link only, no prompt on lock screen, manifest and service worker, strict CSP). [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-webpush.ts:10] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-webpush.ts:167] The Rust screen already separates state, reducer and drawing like Rupert's presenters. [SOURCE: .skilled/skills/system-skilled-bots/app/src/README.md:20] The channel capability matrix already declares capabilities and refuses undeclared operations before I/O. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel.ts:5] Idempotency keys, retry with growing delay, quarantine and no-retry classes already match Rupert's retry queue. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-record.ts:7] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:12] The validation half of Rupert's demo is already in setup's live checks and recipe-instantiate --check. [SOURCE: .skilled/skills/system-skilled-bots/scripts/README.md:42] Declined for fixed rules: auto-send queue, Gmail and Firestore writers, native Android app, Pi TLS gateway, QML simulator, and tablet bootloader provisioning. Calendar slot scoring and voice remain later because each needs a new input or provider choice.

4. Ranked survivors, tier 1 (take or adapt first): 1) follow-through audit recipe for dropped commitments and buried requests, effort S, recipe only, new capability with no new mode; 2) timed rollback with post-install checks on host updates, effort M, protects update path and reuses install read-back; 3) ClickUp catch-up scan with recency, cap, dry run and skip reasons, effort M, opt-in to avoid changing current behavior; 4) quiet hours with urgency bypass for routine notices, effort M, keeps approvals and failed runs above the window; 5) transcript-to-ticket proposals using the existing skill-proposal review shape, effort M; 6) one-command demo with invented data plus a file-based demo world, effort M, pretend model only as operator choice; 7) schema-first CLI status contract with generated TypeScript validators and Rust types plus generated conformance frames, effort M-L; 8) replay backtest helper for planning and prediction bots, effort M. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/attention/prompts.ts:60] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/tools/ops/make-stdin-installer.py:18] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:33] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/dispatcher.ts:451] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/ticket-prompts.ts:23] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/local/demo.cjs:17] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/protocol/schemas/README.md:62] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/home/analysis/weekly_needs.py:173] Each is grounded in both sides read this run and fits the fixed rules: no Firebase, file state, approvals stay, no open port, operator's own CLI.

5. Ranked survivors, tier 2 (small or later): 9) per-subject notice cooldown, effort S; 10) redeploy end-state readiness line, effort S; 11) release manifest gate with draft, candidate and released status, effort M; 12) style learning through memory proposals, effort S; 13) draft freshness and re-review, effort S; 14) transient conversation turns, effort M and operator choice; 15) the test and CI trio: changed-file suite selector, weekly opt-in clean-machine run, and a skip allowlist in the sharded job, effort S each; 16) blocking versus feature-off tags in setup and readiness checks, effort S. Later: calendar slot scoring and voice. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/comms/delivery-gate.ts:36] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/readiness.ts:5] [SOURCE: specs/system-skilled-bots/context/Rupert/surfaces/provisioning/README.md:51] [SOURCE: .skilled/skills/system-skilled-bots/USER-GUIDE.md:892] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/firestore/auto-send-queue.ts:10] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/hosting/modules/chat.js:58] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/affected.mjs:2] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/testing.md:60] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/deploy.md:92]

## Ruled Out
- Notification action buttons as a new take: already decided against by the web push build's title-and-link payload limit (D1).
- Re-listing backup, upgrade drill, tool updates, push privacy, presenter split, capability matrix, request idempotency, retry and quarantine, or demo validation as new builds: already present or planned.

## Dead Ends
- None remaining. The dropped notification action finding and the duplicate set are recorded so the synthesis does not resurface them.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: the iteration 4 notification-action finding contradicted the 005 web-push-pwa decision; the earlier decided plan prevails and the finding is dropped.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/spec.md
- specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/implementation-summary.md
- specs/system-skilled-bots/014-bots-server-hosting/003-backup-and-restore/spec.md
- specs/system-skilled-bots/014-bots-server-hosting/006-upgrade-and-rollback-test/spec.md
- specs/system-skilled-bots/014-bots-server-hosting/022-bots-tool-updates/spec.md
- .github/workflows/bots-runtime.yml
- .skilled/skills/system-skilled-bots/backend/lib/memory.ts
- .skilled/skills/system-skilled-bots/backend/lib/channel-webpush.ts
- .skilled/skills/system-skilled-bots/backend/lib/channel.ts
- .skilled/skills/system-skilled-bots/backend/lib/request-record.ts
- .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts
- .skilled/skills/system-skilled-bots/backend/lib/readiness.ts
- .skilled/skills/system-skilled-bots/app/src/README.md
- .skilled/skills/system-skilled-bots/scripts/README.md
- .skilled/skills/system-skilled-bots/USER-GUIDE.md
- specs/system-skilled-bots/context/Rupert/surfaces/runtime/presenters/RecipesPresenter.qml
- plus all citations re-checked by script from deltas iter-001 to iter-006

## Assessment
- New information ratio: 0.5
- Questions addressed: attack own findings: re-open cited lines both sides, drop what already exists or is planned, rank the rest
- Questions answered: Attack own findings: re-open cited lines both sides, drop what already exists or is planned, rank the rest.

## Reflection
- What worked and why: the mechanical quote check plus a targeted prior-plan grep caught one real conflict (notification action buttons already decided against) and two wrong workflow references; both would have surfaced as noise in the merged synthesis.
- What did not work and why: most of the 43 literal mismatches were comment slashes or wrapped lines and did not change any claim; the mechanical checker has no comment normalization, so it over-reports.
- What I would do differently: normalize comment markers in the checker and search prior plans for each candidate before writing the iteration, not only in the attack pass.

## Recommended Next Focus
Synthesis: merge into research.md with tier 1 and tier 2 ranked tables, dropped duplicates and fixed-rule declined list, and stopReason maxIterationsReached.
