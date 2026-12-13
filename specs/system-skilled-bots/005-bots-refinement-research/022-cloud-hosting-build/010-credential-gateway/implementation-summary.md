---
title: "Implementation Summary: Phase 10: credential-gateway"
description: "A loopback gateway now holds the model keys on the API-key path: a routed run's child gets a run token and a base URL, never a key, and a request stops at its declared maxCostUsd, with every retry, resume and recovery drawing on one cap."
trigger_phrases:
  - "credential gateway summary"
  - "gateway cost-capped maxCostUsd"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway"
    last_updated_at: "2026-12-13T11:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the credential gateway with the Omega amendment"
    next_safe_action: "Coordinator review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/gateway.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-010"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 3 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level3-arch | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 010-credential-gateway |
| **Completed** | 2026-12-13 |
| **Level** | 3 |
<!-- /ANCHOR:metadata -->

---

## Executive Summary

A bot that runs on an API key can now route through a loopback gateway. The gateway holds the real keys. The child gets a base URL on 127.0.0.1 and a 256-bit token scoped to its run and provider, and its environment holds no provider key, base URL or login. A bot may declare `budget.maxCostUsd`. The gateway prices each answered call with the run cost table and refuses the next call once the request is at its cap, and the run ends `cost-capped`. The coordinator's Omega amendment is built in: a capped run is final in the drain, the ledger is keyed by request, and a capped bot whose model has no price is refused before it starts.

---

<!-- ANCHOR:what-built -->
## What Was Built

### The gateway

`lib/gateway.ts` is one `node:http` server. It binds only `127.0.0.1` and refuses any other address `gateway-bind-refused`. It forwards `/r/<run>/anthropic/...` to the Anthropic Messages API with `x-api-key`, and `/r/<run>/openai/...` to the OpenAI Responses API with a bearer key. The installed job uses port 47810, which the intake port check now reserves.

- **Tokens.** Dispatch mints the token itself: a file named by the token's SHA-256 digest under the state root, holding the run, the provider, the ledger key, the cap and an expiry of the run's bound plus five minutes. The value goes to the child's environment and nowhere else. A missing, unknown, expired, other-run or other-provider token gets 401 and nothing is forwarded. The token is revoked when the run ends.
- **Keys.** `loadGatewayKeys` asks the vault for `anthropic-api-key` and `openai-api-key` only. A value with the Claude subscription prefix is dropped even under one of those names.
- **Spend.** Each answered call's usage is read as it streams through: the final `response.completed` event, or an Anthropic `message_start` plus the last `message_delta`, or the JSON body. It is priced with `priceUsage` from `run-cost.ts`, and the ledger is written before the answer closes, so the next call already meets the new total. A restarted gateway reads the same files.
- **Failure.** An unreachable upstream gets 502 naming the error code, and the run's ledger entry counts it. No header, body or key is logged or written.

### The cap and the amendment

- **Ledger key.** A run of a queued request draws on `request-<id>`, which a retry and a recovery share. A resume draws on the ledger of the run it continues, found through a run index the token mint writes. A run with no request, a direct `bots run` or a scheduled fire, draws on `run-<run id>`.
- **Before the run.** With a cap set, an unpriced or unpinned model, a ledger already capped or a ledger at its cap refuses the run before any child starts. It ends `cost-capped` with the detail `unpriced:<model>`, the ledger's cap reason or `cap-reached: spent $x of $y`.
- **During the run.** A call refused at the cap, or a call naming an unpriced model under a cap, gets 402 and marks the ledger capped. The run then ends `cost-capped` whatever the child made of the refusal.
- **Final.** `cost-capped` is in the drain's never-retry set, so the drain quarantines it at once. `gateway-unavailable` defers the request with no attempt counted.
- **Checker.** `checkCostCap` in `definition.ts` uses the same `unpricedSource` lookup, and `bot-check.cjs` prints `FAIL: cost-capped: <file>: cost-capped (unpriced:<model>)`.

### Routing and the job

- **Switch.** `gateway: true` in `BOT.md`, beside `metered: true`, routes a `cli-claude-code` or `cli-codex` bot. `budget.maxCostUsd` without `gateway: true` is refused `max-cost-needs-gateway`.
- **Dispatch.** `dispatchHeadless` takes an optional `gateway` route. It refuses `gateway-unavailable` when no gateway answers its health check with the instance its endpoint file names. It never falls back to a key.
- **Job.** `bots schedule install gateway` renders a kept-alive job that runs `bots gateway serve`. A bot child that runs `bots gateway` is refused before the parser.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` | Created | Server, tokens, ledger, usage reading, dispatch-side prepare and settle |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | The routed dispatch path and `gatewayCost` on the outcome |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `gateway`, `budget.maxCostUsd`, their refusals and `checkCostCap` |
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modified | `cost-capped` never retried, `gateway-unavailable` deferred |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts` | Modified | `unpricedSource` and `priceUsage` exported, `costFor` reads them |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | The `cost-capped` and `gateway-unavailable` exit constants |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | The route handed to dispatch, the gateway's figure on the record, both reasons in the failed-reason list and detailed exits |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | The `gateway` job kind and its reserved port |
| `.skilled/skills/system-skilled-bots/runtime/lib/label.ts` | Modified | The `gateway` label kind and reserved bot id |
| `.skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts` | Modified | `renderGatewayPlist` |
| `.skilled/bin/bots.cjs` | Modified | `bots gateway serve`, its child bar and help lines |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | The unpriced-cap refusal |
| `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts` | Created | 20 cases against a loopback fake upstream and a fake codex |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/systemd/gateway.plist`, `gateway.service` | Created | Golden launchd job and systemd unit |
| `.skilled/skills/system-skilled-bots/runtime/tests/` (`request-queue`, `definition`, `bot-check`, `systemd-backend`, `label`, `run-cost`, `command-assets`) | Modified | Routing rows, parse and checker cases, goldens, the label, the price lookup, the CLI-only verb list |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`, `USER-GUIDE.md` | Modified | Section 3.11 on the gateway, and `maxCostUsd` with the `gateway` cost source |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `736-r022-010` after a fast-forward to the integration head `3dde91c9091`. The amendment to `spec.md`, `acceptance-criteria.md` and `tasks.md` was committed alone first as `db84f0bb77a`. The baseline ran on that head before any runtime edit.

Each amendment test was run against the code with its fix taken out, and failed there:

- **AC-008:** with `COST_CAPPED` out of the never-retry set, the `cost-capped` routing row failed with `expected 'retry' to be 'quarantine'`.
- **AC-009:** with the ledger keyed by run id, the retry case dispatched (`expected { clean: true ... }`).
- **AC-010:** with the pre-run unpriced check removed, the capped unpriced run dispatched a child.
<!-- /ANCHOR:how-delivered -->

---

## Architecture Decisions Summary

| Decision | Status | Where |
|----------|--------|-------|
| An in-runtime loopback proxy on `node:http`, not an external gateway product | Accepted | `plan.md` ADR-001 |

---

<!-- ANCHOR:decisions -->
## Key Decisions (Implementation)

| Decision | Why |
|----------|-----|
| Tokens and the ledger are files under the state root, not an admin API | Dispatch mints a token without asking the gateway, and a gateway restart keeps every figure |
| The base URL names the run, and a token opens only its own run and provider | A token from another run is refused `token-scope`, so one leaked token reaches one run's calls only |
| A health check must answer with the instance the endpoint file names | A process that took the port after the gateway died is never handed a token |
| The routing switch is `gateway: true` on the bot, beside `metered: true` | The switch decides routing before the gateway is asked, so a gateway that is down can only refuse a run, never make it go direct |
| A capped bot needs a pinned, priced model | The pinned model is known before the run, so the checker and the run refuse in the same words. A call naming another model is checked again at the gateway |
| `gateway-unavailable` defers the request | The gateway is the host's to bring back, and its kept-alive job does, so the request waits with no attempt counted |
| An unreadable ledger reads as capped | A damaged file must never let a request spend past its cap |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification Results

| Check | Result |
|-------|--------|
| Baseline at `3dde91c9091`, 12 targeted files | 595 passed, 0 failed, exit 0 |
| After the change, the same 12 files plus `gateway`, `command-assets`, `cli-verb-aliases`, `cli-logic`, `executor-login` and `drain-lanes` | 18 files, 678 passed, 0 failed, exit 0 |
| Delta on the 12 baseline files | 595 to 603: the 8 new cases (definition 2, systemd-backend 2, request-queue 2, bot-check 1, run-cost 1), no case lost or newly failing |
| New and extra files | `gateway` 20 passed, rerun alone on the final state. The 5 extra files (55 cases) have no baseline: they were added after the baseline once the change reached them |
| Amendment tests against the unfixed code | AC-008, AC-009 and AC-010 each failed, as listed above |
| `npm run typecheck` | exit 0 on the final state |
| Whole bots suite and deep-loop suite | Not run, per the coordinator's brief; no deep-loop file changed |
| sk-code quality gate over the 13 changed code files | `NO_BLOCKER_FOUND`, exit 0, 0 findings |
| CHK-011 and CHK-013 greps over the diff and the new files | no output |

### NFR Achievement

| NFR | Target | Result |
|-----|--------|--------|
| NFR-P01 | Under 20 ms added per call, over 100 calls | The timing case passes |
| NFR-S01 | Keys never leave the gateway, 256-bit run tokens | The env and leak cases pass |
| NFR-R01 | A restart keeps per-run spend | The restart case passes |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Claude bots cannot be capped yet.** The price table holds OpenAI rows only, so a capped Claude bot is refused `unpriced:<model>`, and an uncapped one records `unpriced:<model>`. Adding confirmed Claude prices to `PRICE_TABLE` lifts both.
2. **The cap can be passed by the calls in flight.** The check runs before each call, so one call, or several parallel calls, can pass the cap. The docs say so.
3. **Live use waits on OA11.** Nothing here ran against a real provider. Codex reading `OPENAI_BASE_URL` and Claude Code sending `ANTHROPIC_AUTH_TOKEN` as a bearer are the vendors' documented behavior, not observed here.
4. **The OpenAI Chat Completions shape is not read.** Usage is read from the Responses API, which Codex calls. A call on another route is forwarded and its usage reads as unreported.
5. **The frontmatter key list in `USER-GUIDE.md` was already out of date** before this change: its 21 names leave out `metered`, `retry_timeout`, `deliver` and `base`. It now also leaves out `gateway`. Recounting it is left to a docs pass.

### Seams for the merge

- None stubbed. `DispatchInput` gained an optional `gateway`, `DispatchOutcome` an optional `gatewayCost`, `BotDefinition` a required `gateway` and `Budget` an optional `maxCostUsd`. `ParsedLabel` gained a `gateway` kind and `RESERVED_BOT_IDS` the `gateway` id.
- Files likely to conflict with siblings: `runner.ts` (the dispatch call and the terminal `buildRecord` cost line), `dispatch.ts` (`dispatchHeadless`), `installer.ts` (job-kind branches), `label.ts`, `request-drain.ts` (`NO_RETRY_FAILURES`, `routeOutcome`), `definition.ts` (`FRONTMATTER_KEYS`, the boolean loop) and `bots.cjs` (`VERB_SPECS`, usage text). 011 egress builds on the same routed env.

### Screenshots

None retaken: the change draws nothing on the terminal screen.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Built | Why |
|---------|-------|-----|
| `systemd-render.ts` modified | Unchanged | The renderer already turns any kept-alive job into a `Restart=always` service. The golden proves it |
| Whole bots and deep-loop suites (T001, T010, T011) | The targeted files and the type check | The coordinator's brief replaces them and runs the whole suite at merge. No deep-loop file changed |
| `maxCostUsd` alone | `gateway: true` added as the routing switch | CHK-120 needs a switch, and routing has to be decided before the gateway is asked |
| Files outside the table | `run-record.ts`, `label.ts`, `plist-render.ts`, `bots.cjs`, `USER-GUIDE.md` and the touched tests | The job kind needs a label, a renderer and a CLI verb to run, and CHK-041 names the user guide |
