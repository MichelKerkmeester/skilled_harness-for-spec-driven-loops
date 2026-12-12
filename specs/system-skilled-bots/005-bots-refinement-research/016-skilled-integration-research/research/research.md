---
title: "Research: improving system-skilled-bots and its Skilled integration"
description: "Re-synthesis of the ten-iteration deep research run: 28 ranked, re-verified improvements to system-skilled-bots across its definition format, runtime, approvals, memory, channels, screen, CLI and its seams with the rest of Skilled, with evidence status, effort, risk, dependencies and a four-wave build order."
trigger_phrases:
  - "skilled integration research synthesis"
importance_tier: "normal"
contextType: "research"
---
# Research: improving system-skilled-bots and its Skilled integration

<!-- ANCHOR:deep-research-skilled-integration -->

## 1. Executive Summary

The core of the bots skill is sound: claims, leases, the send queue, the vault input path, grant expiry and the posture matrix all held up. The defects sit at the edges, where something fails without anyone hearing about it.
Four small fixes matter most:
1. The drain re-runs a queued run that already used its whole time budget, up to three attempts in total.
2. A standing grant still approves actions for a run whose chat or webhook request tripped a `high` injection rule.
3. When a Telegram or Slack token is revoked, the listener retries forever (every 5 s or 2 s), logs every attempt, and status keeps showing `up`.
4. A misspelt runtime key, a git-hook bot in a repository with the hook trigger off, and a wrong `spec_folder` all pass the checker and then do nothing.
After those, the work is making status tell the truth: a runner killed mid-run, listener health, and logs that are never trimmed. Then integration: the advisor misroutes everyday bots requests, and bots cannot pin most Skilled skills.
This re-synthesis refutes one v1 claim: needs-you items are already pruned. It also demotes four items whose risk v1 overstated. Section 19 lists every change from v1.

## 2. Research Question and Scope

How should `system-skilled-bots` improve across every facet of its logic and its integration into Skilled? Five key questions framed the run: Q1 definition format, checker and create flow; Q2 runtime core (runs, scheduling, daemon, queue, drain, inbox, approvals, grants); Q3 memory, skill proposals, chat, channels, screen and CLI; Q4 integration with the advisor, hooks, spec-kit, goals and the sk-code, sk-git, deep-loop and CLI orchestration skills; Q5 reliability, security, observability, tests and reference-repo ideas. Out of scope: code changes, defects phases 001 to 015 already fixed, and running anything from the reference repositories.

## 3. Answer Overview

- **Q1 (authoring):** the checker reuses the runtime's own predicates, so a refusal at dispatch is caught early. Three things still slip through: unknown runtime keys, git-hook bots in a repository whose hook trigger is off, and a `spec_folder` that does not exist. The checker also reports one defect per recheck round and cannot be scoped to one bot (rank 7 and rank 14).
- **Q2 (runtime core):** a run that used its whole budget is retried (rank 1). The runner has no signal handler (rank 4). Approvals and grants are well bounded, with two exceptions: grants ignore where the run's request came from (rank 2), and a manual run approves drift without a word (rank 11).
- **Q3 (memory, channels, screen, CLI):** listeners treat a revoked token as a passing outage (rank 3), and status cannot show a failing listener (rank 6). Memory proposals skip the room check and the duplicate check (rank 8). The CLI's `--json` refusal contract does not cover usage errors (rank 15).
- **Q4 (integration):** advisor vocabulary for bots is narrow and hand-copied (rank 10). Skill pins cannot reach large skills or hub modes (rank 12). Skill proposals install outside the advisor's view (rank 9). Goals are not wired in at all (rank 18).
- **Q5 (reliability, security, observability, tests):** secrets are kept apart by detection, not by access control (rank 20). Job logs and chat transcripts are never trimmed (ranks 6 and 13). Tests exist for most modules, but none pins drain retry routing or a listener's auth loop.

## 4. Method and Evidence Limits

This is a fresh synthesis of the same evidence. Every iteration file, the strategy, the state log, the deltas, the findings registry (101 findings) and the resource map were read before the v1 synthesis was opened. I formed the ranking first and compared it with v1 afterwards. For every recommendation in the top ten, I re-opened the cited code under this worktree, re-ran the advisor probes, and re-fetched the githooks and systemd.kill documentation.

Evidence status in the table:
- **CONFIRMED**: I opened the code, documentation or live output in this re-synthesis and saw the claimed behavior.
- **INFERRED**: a reasoned step from confirmed code that no execution tested.
- **UNKNOWN**: not settled; section 12 says what would settle it.
- **CITED**: cited by an iteration with `path:line` and not re-opened here. The validator checks only that the path and line exist.

Nothing ran against a live bot, scheduler or channel. No tests ran. The only live probes were the read-only advisor CLI and two documentation fetches.

## 5. Definition Format, Checker and Create Flow (Q1)

- **Unknown runtime keys are kept and then dropped.** `parseRuntime` spreads the raw block [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:275]. Posture forwards only `model`, `reasoningEffort` and `serviceTier` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:45] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:126]. The template still says "Keys past kind (model and the like) go to the executor as written" [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:28]. Forwarded keys are already validated per executor kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:131] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:778-802], so the gap is only the unknown keys (rank 5).
- **An absent `runtime` becomes `native`** [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:127] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:270-271], and posture refuses `native`. The checker does run posture for every bot [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:329], so the bot fails the check. The only harm is a reason (`executor-kind-native`) that names a value the author never wrote. Folded into rank 14.
- **Silent no-op configurations:** a git-hook bot whose repository leaves `gitHookTrigger` false (the default) is never queued [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:297] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:140] [SOURCE: .skilled/scripts/git-hooks/post-commit:135]. `spec_folder` is checked only as a non-empty string [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:420], yet the prompt presents it as the answer to the spec folder question [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:616]. `bot-check.cjs` mentions neither (rank 7).
- **The authoring loop:** the checker takes only `<checkout-root> [--strict]` [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:451]. The create mode has no Bash [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:4]. Recipe instantiation prints `WROTE` without checking the file it wrote [SOURCE: .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs:414]. The parser stops at the first defect (CITED, iteration 1). Together these make one refusal per round, and every round costs a mode switch (rank 14).

## 6. Runtime Core: Runs, Scheduling, Queue, Approvals and Grants (Q2)

### 6.1 Run path and scheduling

- **The drain retries budget exhaustion.** `NO_RETRY_FAILURES` holds four reasons, and its own comment says a run that already did its work must not be dispatched again [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:195]. Every other `failed` reason returns `retry` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:226-231]. That includes `maxDurationReached` and `timeout`, which dispatch maps from a timed-out executor [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1053-1054]. A request gets three attempts in total [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:49]. The only `routeOutcome` test covers refusals [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts:397-408]. The per-bot `recovery` flag affects only orphan recovery, not this path [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:642] (rank 1).
- **No runner signal handler.** `runtime/lib` registers none. The CLI's SIGTERM handlers serve chat and the long-running channel verbs only [SOURCE: .skilled/bin/bots.cjs:1459] [SOURCE: .skilled/bin/bots.cjs:2767]. A killed run is closed later, by whichever run next takes the lease, as `unknown` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:571], and a test pins that value [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/runner-kill.vitest.ts:89]. Reinstalling a loaded schedule boots out its job [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:1407]. The executor child runs in a group of its own [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1403]. launchd kills only the job's own process group (man launchd.plist, `AbandonProcessGroup`), so on macOS the child keeps working until its deadline [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:281]. On Linux the unit sets no `KillMode` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:224], and the default `control-group` kills every process in the unit [SOURCE: https://www.freedesktop.org/software/systemd/man/latest/systemd.kill.html]. The orphan half of the finding is therefore macOS-only; the `unknown` record happens on both platforms (rank 4).
- **No misfire policy.** Lateness is classed and recorded but never acted on [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:176-180] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1298-1299] (CITED, rank 17). Overlap, DST and lease liveness are already covered (section "Eliminated Alternatives").

### 6.2 Queue, drain, approvals and grants

- **Grants ignore provenance.** `decideApproval` reads only the kind and the grant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:80]. The runner's lexical guards narrow when a grant can answer, but none of them reads the request's `injectionWarnings` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1889-1896] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:207]. The scan is audit-only by design [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts:8]. Skipping grants adds asks and refuses nothing, so it stays within that design (rank 2).
- **A manual run approves drift without a word** [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1261] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1273]. This is the intended design: "the operator typing it is the approval" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:14]. The drift refusal even tells the operator to review the change and then run the bot by hand [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:171]. The gap is only that the manual run never shows what it approved (rank 11).
- **Grant breadth and history:** a grant covers one bot and one kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:383], and issuing or revoking one leaves no history [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:415-427] (CITED, rank 19).
- **The stale-sidecar claim race.** The code path is confirmed: `writeOwner` deletes a dead holder's sidecar [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:544]; a lost rename deletes the path it wrote [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:566]; and a claim with no sidecar falls back to the file's mtime with a 5-minute grace [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:91] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:592]. The race itself needs three things to happen together: a drain that died in the narrow window between writing a sidecar and renaming, two drains racing on the same request afterwards, and a request that sat in the inbox for over 5 minutes. It is inferred and rare (rank 23).

## 7. Memory, Channels, Screen and CLI (Q3)

### 7.1 Memory, skill proposals, chat and channels

- **Memory proposals.** The raising path checks type, length and secrets, then writes the review item [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2020-2068]. It never checks room or compares the fact with existing entries. Room is checked only at confirm [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:194], and the idempotency check there keys on the proposing run [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:191]. The cap is 60 entries or 3,600 bytes [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:25]. v1 rated this "weakened"; reading the full path confirms it (rank 8).
- **Skill proposals.** The draft embeds the absolute run folder [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:131] and a placeholder description [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:138]. Install writes those bytes and checks them only with the bots loader [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:731]. The advisor skips any skill folder without `graph-metadata.json` [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:1571] (rank 9).
- **Listener credential handling.** Telegram maps every non-409 `getUpdates` status to `poll-failed` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:779], logs it, and sleeps 5 s, forever [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:940] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:69]. The probe already tells a 401 apart [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:397]. v1 missed that Slack has the same defect. Slack names its rejected-token codes [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:75], yet its listen loop logs every failed `apps.connections.open` and retries every 2 s without checking them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:814] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:72]. Only Signal backs off, capped at 60 s [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:72] (rank 3).
- **Retention.** Chat transcripts are pruned only by the CLI verb, "a call an operator or a routine makes" [SOURCE: .skilled/bin/bots.cjs:1255] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1069] (rank 13). Seen markers default to keep-all [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:103]. That is deliberate for unsigned sources, whose marker is their only replay defence, so it stays in the backlog. **Refuted:** iterations 3 and 5 said needs-you items have no retention path. In fact the status retention pass deletes closed items, answered or expired, past `closedNeedsYouPerIdentity` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:628] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:101]. What remains is the screen listing up to 200 expired items [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/inbox.rs:38].

### 7.2 Terminal screen, CLI and commands

- `usageExit` always writes prose plus the full USAGE [SOURCE: .skilled/bin/bots.cjs:352]. This breaks the stated contract that under `--json` a refusal is one object [SOURCE: .skilled/bin/bots.cjs:889]. An uncaught error exits 1 [SOURCE: .skilled/bin/bots.cjs:4159], the code the table gives a run failure [SOURCE: .skilled/bin/bots.cjs:210] (rank 15).
- The read-only `/bots:status` allowlist covers only four verbs [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:90]. As a result, `runs show`, `grants list` and the other pure reads have no read-only command path (rank 16).
- The screen's palette lacks grant revoke and a run-detail view (CITED, iteration 5; backlog rank 28).

## 8. Integration with Skilled (Q4)

### 8.1 Advisor routing, hooks, spec-kit and goals

- **Live misroutes, re-run 2026-12-12 in this worktree:**
  - "schedule a nightly bot to run the deep review" ranks `system-deep-loop` `/deep:review` at 0.95, then `sk-code` at 0.85; `system-skilled-bots` `/bots:schedule` comes third at 0.82.
  - "make my bot post to slack when the commit lands" returns only `sk-git` at 0.86.
  - "grant the bot standing approval to send" returns bots at 0.82 with no command attached.
- **The vocabulary is hand-copied.** The four bots command rows in the scorer are hand-written with short keyword lists [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:795] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:831]. The command metadata carries signals those rows lack, such as `make a workflow` [SOURCE: .skilled/skills/system-skilled-bots/command-metadata.json:15]. The drift guard passes hand rows through unchanged [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:298-306], and its own note says a standalone skill's command "needs no hand row" because its metadata declares it [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:414-416]. So the cleanest fix is to retire the bots hand rows rather than to add another assertion (rank 10).
- **Hooks:** the post-commit bots leg is careful (trusted source root, bot-run marker, never fails the commit). Its gaps are the silent `gitHookTrigger` gate (rank 7) and rewrites. The post-rewrite hook ignores the commit pairs it receives [SOURCE: .skilled/scripts/git-hooks/post-rewrite:9]. An amend is a `git commit` and fires post-commit [SOURCE: https://git-scm.com/docs/githooks], so it queues a second request per git-hook bot (rank 22).
- **Spec-kit and goals:** `spec_folder` is one prompt line [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:615-616]. No runtime file reads `goal.md` (grep, CITED iteration 6), and no step runs `validate.sh` after a run that wrote spec documents (rank 18).

### 8.2 Other Skilled skills

- **Skill pins:** names must match `^[a-z0-9][a-z0-9-]*$` and resolve to `.skilled/skills/<name>/SKILL.md` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:26] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:65], so hub modes cannot be named. Caps are 16,384 bytes per body and 20,480 per list [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:29] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:32]. Measured on 2026-12-12 with `wc -c`: `sk-git` 33,735; `system-spec-kit` 29,838; `sk-code/sk-code-review` 25,919; `system-deep-loop/deep-review` 23,873; `sk-code` 14,831 bytes. A spec-bound bot therefore cannot pin `system-spec-kit`, and a review bot cannot pin `sk-code-review`. A child can still read any file by path, so what a reference form adds is the digest pin and its refuse-on-change rule (rank 12).
- **Deep-loop coupling:** bots import deep-loop's fan-out builder by relative path [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:259]. `EXECUTOR_KINDS` is already pinned by a bots test [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/posture.vitest.ts:45]; only the `FanoutModule` shape is unpinned (backlog).
- **Deep-loop as a bot:** iteration 7 put the risk of a long run on the 10-minute lease TTL. That is wrong, because the lease is renewed every 15 s [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:170-172]. The real ceiling is the executor timeout, at most 3,600 s [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:96] (rank 25).
- **Commit identity:** bot commits carry no bot marker in history (CITED, iteration 7; rank 26).

## 9. Reliability and Security (Q5)

- **Threat model:** four trust boundaries (inbound text, the executor child, the vault, outbound delivery). The weakest links are between bots that share one OS user, and in how approvals react to untrusted text (rank 2).
- **Secrets:** separation between bots is detection-based by stated design: "any bot child runs as the same OS user and can read any stored value" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:378]. The executor capability table models write confinement only, with no read or network axis [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299-323]. Whether the Codex and Cursor OS sandboxes deny reads of the state root, or network egress, is UNKNOWN (rank 20).
- **Untrusted-input recipes in the shared tree:** `clickup-code-review` is event-triggered by ClickUp text and `review-then-fix` edits code, and both declare `isolation: shared` [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt:7] [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt:7] (rank 21).
- **Kept-alive jobs:** listener and service jobs restart on a fixed 60 s throttle [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:208] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:211]. A listener stuck in an auth loop never exits, so it never trips a restart flag either (rank 6).

## 10. Observability and Tests (Q5)

- **The listener row:** it knows only `up | down`, taken from the lease [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status.ts:154], so a listener looping on a revoked token shows `up` (rank 6).
- **Job logs:** they live under `agent-logs`, and the path builder is the only reference to that folder in `runtime/lib` and the CLI [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:663]. Nothing trims them. A revoked Slack app token alone can add up to about 43,000 lines a day, one per 2 s retry (rank 6).
- **Tests that would catch the top defects:** a table-driven `routeOutcome` test (rank 1), a Telegram and Slack `start()` loop test with a rejected-token fixture (rank 3), and a SIGTERM-to-runner test (rank 4). The playbook has only 2 channel scenarios (CITED, iteration 9).
- **Reference ideas worth adopting:**
  - The Signal listener's own capped backoff, plus turnstone's capped cooldown, as the shared pattern for listeners (rank 3).
  - background-agents' heartbeat-age health instead of trusting presence (rank 6).
  - OpenHands' repeated-error stuck detector (rank 24).
  - agent-deck's JSON status for write verbs (rank 15).

## 11. Recommendations

The ranking weighs harm prevented against effort and risk. Harm here means silent failure, an approval bypass, or spent budget. "Depends on" names what must land first.

| Rank | Recommendation | Why | Evidence | Effort | Risk | Depends on |
|---|---|---|---|---|---|---|
| 1 | Route `maxDurationReached` to quarantine, make a `timeout` retry opt-in, and add a table-driven `routeOutcome` test with one row per failed reason | A run that used its whole budget, often after editing files, is dispatched again up to twice; the drain's own rule forbids redoing work already done | CONFIRMED: request-drain.ts:195, 226-231; dispatch.ts:1053-1054; request-queue.ts:49; test gap request-queue.vitest.ts:397-408 | S | low | none |
| 2 | Ignore standing grants for a run whose request carries a `high` injection warning, so the action falls back to asking | The bot writes the question a grant answers, so injected text can steer a run into an approved action the operator never sees | CONFIRMED: approval-ladder.ts:80; runner.ts:207, 1889-1896; injection-scan.ts:8 | S | low | none |
| 3 | Make a rejected credential terminal for Telegram (`getUpdates` 401) and Slack (`SLACK_REJECTED_ERRORS`): stop polling, raise one needs-you item, and give both Signal's capped backoff for transient faults | A revoked token loops forever (5 s and 2 s), writes one log line per attempt, and status still shows `up` | CONFIRMED: channel-telegram.ts:69, 397, 779, 940; channel-slack.ts:72, 75, 814; channel-signal.ts:72 | S-M | low | none |
| 4 | Add a SIGTERM and SIGHUP handler to the runner that ends the child group, writes a `runner-killed` terminal record and releases the lease | Reinstall, bootout or logout ends a run with no record until the next run reclaims the lease, and on macOS the detached executor keeps working unobserved | CONFIRMED: no handler (bots.cjs:1459, 2767 serve chat and channel verbs only); runner.ts:571, 1403; installer.ts:1407; runner-kill.vitest.ts:89; systemd default per systemd.kill. INFERRED: that bootout SIGTERMs a running bot job | M | med | update runner-kill.vitest.ts:89 |
| 5 | Refuse runtime keys other than `kind` and the three forwarded keys as `unknown-key runtime.<key>`, with a did-you-mean hint, and fix the template comment | `reasoning_effort: high` or `modle:` passes the checker and is silently dropped; forwarded values are already checked per kind | CONFIRMED: definition.ts:275; posture.ts:45, 126, 131; bot-template.txt:28; executor-config.ts:778-802 | S | low (a bot with a stray key starts failing, which is the point) | none |
| 6 | Add listener health: record the last poll result and a consecutive-failure count beside the lease, extend the row to `up / degraded / credential-rejected / down`, flag it in `/doctor:bots`, and cap each `agent-logs` file by size | Status cannot show a failing listener, and job logs grow without bound | CONFIRMED: status.ts:154; state-root.ts:663 is the only `agent-logs` reference; installer.ts:208-211 | M | low | 3 |
| 7 | Close the checker's two silent no-ops: `trigger.git-hook-disabled` for a git-hook bot whose repository has `gitHookTrigger` false, and `spec-folder-missing` (plus a parser refusal of absolute paths, `..` and control characters) | A commit bot is never queued, and a misspelt folder is injected as the answer to the spec folder question | CONFIRMED: request-queue.ts:297; repo-config.ts:140; post-commit:135; definition.ts:420; dispatch.ts:616; neither name appears in bot-check.cjs | S | low | none |
| 8 | Check memory room and skip duplicates (a fact already stored or already proposed) before raising a memory-proposal item | A full memory makes the operator review a fact that confirm will refuse, and a repeated remember line raises one item per run | CONFIRMED (v1: weakened): runner.ts:2020-2068; answer.ts:191, 194; memory.ts:25 | S | low | none |
| 9 | Refuse to confirm a skill proposal while its placeholder description remains, write the run reference as `bots runs show <runId>` instead of an absolute path, then decide where proposals install (a bots-owned folder, or generated `graph-metadata.json` plus the skill validator) | A tracked SKILL.md can ship a home path and a placeholder description, and the advisor never sees it | CONFIRMED: skill-proposal.ts:131, 138, 731; projection.ts:1571 | S (refusal), M (location) | low, med | location decision before metadata work |
| 10 | Generate the four bots command bridges from `command-metadata.json` instead of hand rows, widen the signals (`nightly bot`, `on every commit`, `post to slack`), and pin the three probe prompts as advisor fixtures | Everyday bots requests route to `/deep:review` or `sk-git`, and three vocabulary sources disagree | CONFIRMED: live rerun 2026-12-12; projection.ts:795, 813, 831, 849; command-metadata.json:15; drift-guard.vitest.ts:298-306, 414-416 | S-M | low | none |
| 11 | When a manual run approves a drifted definition, print the drifted files and record an `approval-renewed-over-drift` observation | An operator debugging a `definition-drifted` refusal approves an edited precheck or personality without seeing it | CONFIRMED: runner.ts:1261, 1273; approval.ts:14, 171 | S | low | none |
| 12 | Add a reference form for pinned skills (a path that may name a hub mode, digest-pinned, read by the child rather than inlined) | Bots cannot pin `sk-git`, `system-spec-kit`, `sk-code-review` or `deep-review` | CONFIRMED: skills.ts:26, 29, 32, 65; wc -c 2026-12-12 | M | low | none |
| 13 | Add a default conversation retention (`channels.conversationDays`) applied by the existing status retention pass | Chat transcripts hold user text and are kept until someone runs a prune verb | CONFIRMED: bots.cjs:1255; conversation.ts:1069 | S | low | none |
| 14 | Tighten the author loop: collect every refusal in a file, add `--bot <id>` and `--json` to the checker and `/doctor:bots`, have recipe instantiation run the scoped check, name an absent runtime `runtime-undeclared`, and suggest near keys | One defect per round, a mode switch per round, and a misleading `executor-kind-native` for an omitted block | CONFIRMED: bot-check.cjs:329, 451; skilled-bot-creation/SKILL.md:4; recipe-instantiate.cjs:414; definition.ts:127 | M | low | 5, 7 |
| 15 | CLI contracts: a `usage` refusal object under `--json`, an internal-error exit code apart from run failure, per-verb help, and `--json` for `run`, `answer`, `enqueue`, `stop` and `schedule preview` | Scripts cannot tell a crash from a failed run or parse a usage error | CONFIRMED: bots.cjs:210, 352, 889, 4159 | S-M | low-med (check consumers of exit 1 first) | none |
| 16 | Widen the `/bots:status` allowlist to the pure reads (`runs`, `runs show`, `grants list`, `channel list`, `remember --list`, `workflow check`) | "What did my last run do" has no read-only command path | CONFIRMED: mode-registry.json:90 | S-M | low | none |
| 17 | Add an optional misfire policy (`catch_up: run, skip or a max lateness`) that refuses a stale fire by name | A 09:00 digest that fires at 17:00 after a wake still runs, with stale framing | CITED: slot-accounting.ts:176-180; runner.ts:1298-1299 | M | low | none |
| 18 | Spec-kit and goal integration: carry the bound packet's goal slice into the prompt and offer a `validate.sh --strict` postcheck | A bot bound to a packet never sees its goal, and nobody validates what it wrote | CONFIRMED: dispatch.ts:615-616. INFERRED: value against prompt budget | M | med | 7 |
| 19 | Narrow standing grants by target (recipient, channel or domain), and append grant issue, replace and revoke events to a history file | A send grant approves every send for 24 hours, and an overwrite or revoke leaves no trail | CITED: state-root.ts:383, 415-427 | M | med | 2 |
| 20 | Write down the same-user secrets model, prefer the keychain backend, and match base64, hex and URL-encoded variants of stored values | Bot separation is detection, and an exact-literal matcher misses encoded leaks | CONFIRMED: dispatch.ts:378; executor-config.ts:299-323. UNKNOWN: Codex and Cursor read and network defaults | M | med | none |
| 21 | Move the recipes that act on untrusted input or edit code (`clickup-code-review`, `review-then-fix`) to `isolation: worktree` | An event-triggered run with write access works in the operator's live checkout | CONFIRMED: clickup-code-review/bot.txt:7; review-then-fix/bot.txt:7. INFERRED: risk | S | low | none |
| 22 | Add a bots leg to post-rewrite that supersedes requests for rewritten SHAs, or key commit requests by patch id | An amend queues a second request per git-hook bot | CONFIRMED: post-rewrite:9; githooks doc. UNKNOWN: rebase behavior | M | low | 7 |
| 23 | Fix the stale-sidecar race: remove only your own sidecar, and age a sidecar-less claim from its claim time | A rare interleaving can run one request twice | CONFIRMED path: request-queue.ts:91, 544, 566, 592. INFERRED race | S | low | none |
| 24 | Add an optional stuck-loop judge that ends a run repeating the same tool error, under a reason that is not retried | `stall_minutes` fires only on silence | CITED: definition.ts:106-107; reference stuck-detector | M | med (false positives) | 1 |
| 25 | Add a `scheduled-deep-review` recipe and a pointer from system-deep-loop to `/bots:create` | No bridge exists between deep-loop and bots; the real ceiling is a 3,600 s executor timeout, not the lease | CONFIRMED: executor-config.ts:96; runner.ts:170-172 | S | low | 10 |
| 26 | Mark bot commits with a `Skilled-Bot: <id> run <runId>` trailer, after checking sk-git's identity contract | A bot's commit looks like the operator's own | CITED: iteration 7 | S | low | none |
| 27 | Count refused chat messages per actor and reply to a stranger at most once per cooldown | One stranger in a linked group gets one reply per message | CITED: channel-approval.ts:535-541 | S | low | none |
| 28 | Screen: a grant revoke, a run-detail view and a collapsed expired group | Undoing an `always` answer needs a second terminal | CITED: iteration 5; inbox.rs:38 | M | low | 15 |

### 11.1 Build order

- **Wave 1: stop silent harm (ranks 1, 2, 3, 5, 7, 8, 11).** All seven are S, independent and low risk, so they can land in parallel. *Unlocks:* runs no longer re-spend a budget, flagged input cannot ride a grant, a revoked token surfaces as one item, and the checker catches the two configurations that run nothing. Rank 3 is the precondition for wave 2's listener health.
- **Wave 2: status tells the truth (ranks 4, 6, 9, 13).** Rank 6 builds on rank 3's terminal state. Once listeners exit 0 on a rejected credential, the job can render `KeepAlive: {SuccessfulExit: false}`, so a deliberate stop stays stopped and a real crash loop becomes visible. *Unlocks:* `/doctor:bots` and status can be trusted as health signals, and retention covers chats and logs.
- **Wave 3: integration (ranks 10, 12, 14, 15, 16, then 21 and 25).** Rank 12 lets the review recipes pin `sk-code-review` and spec-bound bots pin `system-spec-kit`. Rank 14 needs rank 5's and rank 7's refusals to report. Rank 25 is worth shipping only once rank 10 routes "nightly bot" prompts to bots. *Unlocks:* other skills can hand work to bots and bots can carry Skilled guidance.
- **Wave 4: design work (ranks 17, 18, 19, 20, 22, 23, 24, 26, 27, 28).** Each needs a short design note first. Rank 19 follows rank 2, rank 18 follows rank 7, and rank 22 follows rank 7.

<!-- /ANCHOR:deep-research-skilled-integration -->

<!-- ANCHOR:findings -->
## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| A needs-you retention setting | Closed items, answered or expired, are already pruned past `closedNeedsYouPerIdentity` (200) | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:628] | 3, 5 (refuted in this re-synthesis) |
| At-least-once redelivery for requests and chat sends | Delivery is at most once by design; a duplicate notice costs more than a lost one | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:5-10] | 2, 3, 4 |
| Scheduling fixes for overlap, DST and time zones | The lease and the slot-lister DST tests already cover them | [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/slot-lister.vitest.ts:5-10] | 2 |
| Grant expiry tampering, pairing-code brute force | `readLiveGrant` and per-chat lockouts bound them | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:441-465] | 3, 4 |
| A separate schema check for forwarded runtime values | Posture already parses them through the per-kind executor schema | [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:778-802] | 1 (narrowed here) |
| A new deep-loop executor-kind contract test | `EXECUTOR_KINDS` is already pinned by a bots test | [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/posture.vitest.ts:45] | 7 (narrowed here) |
| A memory search verb | With a 60-entry cap and `remember --list`, it adds little | [SOURCE: .skilled/bin/bots.cjs:115] | 4 |
| Metrics or OpenTelemetry exporters | Bots is a local CLI; the run id in the result ledger is the correlation field | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/result-ledger.ts:214] | 9 |
| Treating the advisor misroutes as a scorer weighting defect | The evidence points at missing bridge vocabulary | [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:831] | 6 |
| Reference-repo precedents for cron misfire, "did you mean" or sender gating | None found in the repositories searched | grep sweeps recorded in the iterations | 2, 4, 5 |

## Divergence Map

No divergent pivots ran. Convergence mode was `default` and the stop policy was max-iterations, so convergence was telemetry only. Breadth came from facet partitioning: iterations 1 to 9 each took one facet cluster, and iteration 10 cross-checked. This re-synthesis is a second lens on the same evidence, with the changes listed in section 19.
<!-- /ANCHOR:findings -->

## 12. Open Questions

- **Do the Codex and Cursor OS sandboxes deny reads of the state root, or network egress?** This decides whether a bot child can read another bot's file-vault value and send it out without going through delivery (rank 20). *Settles it:* each CLI's sandbox documentation, or a controlled probe in which a `workspace-write` bot tries to read a vault file and open a socket.
- **Do `git rebase` and `cherry-pick` fire post-commit once per replayed commit?** Inferred yes for current git, whose sequencer commits in-process, but not observed (rank 22). *Settles it:* a scratch repository with a counting post-commit hook and a three-commit rebase.
- **Does a launchd bootout during a scheduled run SIGTERM the runner and leave the executor child running?** (rank 4). *Settles it:* a test that spawns the runner, sends SIGTERM and checks the child group, or a manual reinstall of a long-running bot's schedule mid-run.
- **Does the stale-sidecar race happen in practice?** (rank 23). *Settles it:* a deterministic two-claimer test with a planted dead sidecar and a request older than 5 minutes.
- **Can a full `/deep:review` loop run inside one bot child?** The child runs with `AI_SESSION_CHILD=1` and at most 3,600 s (rank 25). *Settles it:* one manual run of a small-iteration review bot.
- **Who reads exit code 1 today?** (rank 15). *Settles it:* grep the command YAML assets, hooks and drain job for exit-code tests before changing the code.
- **Does widening the signals fix the misroutes?** (rank 10). *Settles it:* rerun the three probe prompts after the change.

## 13. Decision Record Alignment

The recommendations keep the decisions earlier phases recorded:
- Delivery stays at most once.
- The injection scan stays audit-only (rank 2 only adds asks).
- Grants stay one bot and one kind with a 24-hour bound (rank 19 only narrows them).
- Manual runs still approve (rank 11 only makes the approval visible).
- Child sessions stay barred from bot write verbs.
- Seen markers of unsigned sources are still kept.

## 14. Implementation Order and Observable Checks

1. **Wave 1:**
   - The new `routeOutcome` table shows `maxDurationReached` routing to quarantine.
   - A runner test shows a granted kind plus a `high` warning still asks.
   - A Telegram and a Slack `start()` test with a rejected-token fixture end the loop and raise one item.
   - Definition tests refuse `runtime.reasoning_effort`.
   - Checker fixtures fail `trigger.git-hook-disabled` and `spec-folder-missing`.
   - A runner test shows a full memory raises no review item.
   - A drifted manual run records `approval-renewed-over-drift`.
2. **Wave 2:**
   - `runner-kill.vitest.ts:89` now expects `runner-killed`, and a SIGTERM test checks the record and the released lease.
   - Status shows `degraded` for an erroring listener.
   - An agent log over its cap is trimmed.
   - Confirming a proposal that still holds its placeholder is refused.
   - Conversations older than the default are pruned by a status read.
3. **Wave 3:**
   - The three advisor fixtures route to bots.
   - A reference-pinned skill refuses on a digest change.
   - `bot-check --bot <id> --json` prints one document.
   - `bots inbox --json --bogus` prints a `usage` refusal object.
4. **Wave 4:** each row ships with its design note and the test named in its iteration.

## 15. Evidence Boundaries

Every claim carries the status shown in the section 11 table. The CONFIRMED rows rest on code and documentation I opened on 2026-12-12. INFERRED rows rest on confirmed code plus reasoning that no execution tested. CITED rows rest on an iteration's reading, and the validator confirms only that the cited path and line exist. Ideas from the reference repositories (the capped cooldown from turnstone, heartbeat age from background-agents, the stuck detector from OpenHands, write-verb JSON from agent-deck) are offered as patterns, not code to copy.

## 16. Workflow and Scope Notes

The original run is unchanged: `/deep:research` on the native executor for ten iterations, one facet cluster per iteration. This document replaces the v1 synthesis, which is preserved verbatim as `research.v1.md`. No code, parent packet or sibling packet was touched.

## 17. References

- Iteration narratives: `iterations/iteration-001.md` to `iterations/iteration-010.md`
- First synthesis: `research.v1.md`
- Resource map: `resource-map.md`
- Prior bots research: `../../research/research.md`
- Main code roots: `.skilled/skills/system-skilled-bots/runtime/lib/`, `.skilled/bin/bots.cjs`, `.skilled/skills/system-skilled-bots/scripts/`, `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts`, `.skilled/scripts/git-hooks/`
- External: [SOURCE: https://git-scm.com/docs/githooks], [SOURCE: https://www.freedesktop.org/software/systemd/man/latest/systemd.kill.html], and `man launchd.plist` (`AbandonProcessGroup`)

## 18. Re-synthesis Verification

The top ten were re-opened on 2026-12-12, along with every claim this document refutes, narrows or adds.

| Claim | Status | What was opened |
|---|---|---|
| Drain retries `maxDurationReached` and `timeout` | CONFIRMED | request-drain.ts:195, 226-231; dispatch.ts:1053-1054; `recovery` affects only request-drain.ts:642 |
| Grants ignore injection warnings | CONFIRMED | approval-ladder.ts:77-80; runner.ts:1889-1896, 207 |
| Telegram loops on a revoked token | CONFIRMED | channel-telegram.ts:779, 940 |
| Slack loops on a rejected app token (new) | CONFIRMED | channel-slack.ts:75, 798-847 (loop never consults `SLACK_REJECTED_ERRORS`) |
| Runner has no signal handler | CONFIRMED | `rg process.on(` over runtime/lib, scripts and bots.cjs |
| Linux leaves an orphan child | REFUTED | systemd-render.ts:224 sets no KillMode; systemd.kill says the default is control-group |
| Unknown runtime keys are dropped | CONFIRMED, narrowed | definition.ts:275; posture.ts:45, 126-131; executor-config.ts:778-802 |
| Absent runtime passes the checker | REFUTED | bot-check.cjs:329 runs posture, which refuses `native` |
| Memory proposal skips the room check | CONFIRMED (was weakened) | runner.ts:2020-2068 read in full |
| `gitHookTrigger` and `spec_folder` unchecked | CONFIRMED | request-queue.ts:297; definition.ts:420; `rg` over bot-check.cjs |
| Proposal placeholder and absolute path | CONFIRMED | skill-proposal.ts:131, 138, 731; projection.ts:1571 |
| Advisor misroutes | CONFIRMED | live `advisor_recommend` rerun of three prompts |
| Drift guard has no keyword subset check | CONFIRMED | drift-guard.vitest.ts:298-306, 414-425 |
| Needs-you items are never pruned | REFUTED | status-index.ts:628; repo-config.ts:101 |
| Long deep-loop bot hits the lease TTL | REFUTED | runner.ts:170-172 heartbeat; executor-config.ts:96 |
| Skill caps block large skills and hub modes | CONFIRMED | skills.ts:26, 29, 32, 65; `wc -c` |

## 19. Changed from v1

- **Moved up:**
  - The drain budget retry (v1 rank 2) is now rank 1: S effort and low risk, confirmed, and it violates the drain's own stated rule.
  - The grant-provenance fix (v1 rank 4) is now rank 2.
  - The memory room and duplicate check (v1 rank 15, "weakened") is now rank 8, because the full raising path at runner.ts:2020-2068 confirms it.
  - The `gitHookTrigger` and `spec_folder` checks (v1 ranks 12 and 13) are merged as rank 7, because both are configurations that silently run nothing.
- **Moved down:**
  - The runner signal handler (v1 rank 1) is now rank 4. It is M effort with medium risk, and its Linux orphan half is refuted by systemd's default `KillMode=control-group`.
  - `runtime-undeclared` (v1 rank 5) is folded into rank 14, because the checker already fails a bot with no runtime block. Only the reason text misleads.
  - `review-then-fix` to worktree (v1 rank 8) is now rank 21 and reframed. That recipe is manual and asks before editing; the riskier case is `clickup-code-review`, which runs on untrusted event text in the shared tree.
  - The stale-sidecar race (v1 rank 9) is now rank 23. It needs a drain crash inside a tiny window plus a concurrent drain.
- **Merged:**
  - Telegram's 401 loop and Slack's rejected-token loop are now one row (rank 3).
  - The listener `degraded` state, crash-loop reporting and the agent-log cap are now one health row (rank 6).
  - The collecting parser, checker `--bot` and `--json`, the recipe post-check, did-you-mean hints and the runtime-undeclared message are now one author-loop row (rank 14).
- **Narrowed:**
  - Unknown runtime keys: forwarded values are already validated per kind, so only the refusal of unknown keys remains (rank 5).
  - Advisor: retire the bots hand rows, because the drift guard's own rule says a metadata-declared command needs none. This replaces v1's added subset assertion (rank 10).
- **Dropped or refuted:**
  - Needs-you retention: closed items are already pruned at status-index.ts:628. Only the screen's expired list remains, at rank 28.
  - A deep-loop executor-kind contract test: already pinned at posture.vitest.ts:45.
- **Corrected:** iteration 7's risk that a long deep-loop bot hits the 10-minute lease TTL. The heartbeat renews the lease; the real ceiling is the 3,600 s executor timeout.
- **Added:**
  - Slack's rejected-token loop (rank 3).
  - Conversation retention as its own row (rank 13).
  - The `/bots:status` allowlist, misfire policy, goal integration, untrusted-input recipes, stuck detector, deep-loop recipe, commit identity, chat refusal counting and screen rows (ranks 16 to 28), carried from iterations that v1's table left out.
  - A dependency column and a four-wave build order, where v1 had three waves without dependencies.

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
- Re-synthesis: 2026-12-12, from the same ten iterations; see section 19
<!-- /ANCHOR:convergence-report -->
