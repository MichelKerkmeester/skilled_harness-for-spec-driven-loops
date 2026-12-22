---
title: "Implementation Summary: Phase 1: offline-send-classification"
description: "Telegram, Slack and WhatsApp now keep the cause code of a thrown fetch. A send that never reached the provider stays queued without spending an attempt, every send and edit call ends within 30 seconds, and WhatsApp backs off on its throughput codes."
trigger_phrases:
  - "offline send classification implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/001-offline-send-classification"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-errors.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "What cause code does a TLS handshake failure carry? DEPTH_ZERO_SELF_SIGNED_CERT for a self-signed certificate on Node v26.13.0; it is not on the allowlist, so the send stays unknown."
      - "Which timeout fits a slow mobile link? 30 seconds per request, recorded in the channel reference."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-offline-send-classification |
| **Completed** | 2026-12-12 for the build, 2026-12-21 for the whole-suite criterion |
| **Level** | 1 |
| **Base commit** | `0b276ed2397` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A new `lib/channel-errors.ts` holds the one `errorCodeOf`, the pre-connect allowlist (`ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`, `ENETUNREACH`, `EHOSTUNREACH`), the `channel-offline` kind and `SEND_TIMEOUT_MS` (30 seconds). Telegram, Slack and WhatsApp keep the cause code on their transport result. When the code is allowlisted and no chunk of the entry landed, they return `channel-offline` with `sentBeforeError: false`. `channel-offline` joins `DRAIN_REFUSALS`, so the existing refusal path puts the entry back to `queued`, keeps its attempt count and stops the pass. Every Telegram and Slack send and edit, and every WhatsApp send, passes `AbortSignal.timeout`. A timeout throws `TimeoutError` with no string code, so it stays `transport-error` and ends `unknown`. WhatsApp keeps the body's numeric `error.code` and reads it before the HTTP status: `130429`, `80007` and `4` become `rate-limited`, `131056` becomes `pair-rate-limited`, and both are retryable and back off. Signal imports the shared reader and keeps its own rule.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-errors.ts` | Created | Cause-code reader, allowlist, offline kind, send timeout |
| `runtime/lib/channel-telegram.ts` | Modified | Cause code on the transport result, offline refusal, timeout on `sendMessage` and `editMessageText` |
| `runtime/lib/channel-slack.ts` | Modified | Same, on `chat.postMessage` and `chat.update` |
| `runtime/lib/channel-whatsapp.ts` | Modified | Same on the Graph send, plus the code-based throttle classes |
| `runtime/lib/channel-signal.ts` | Modified | Imports the shared `errorCodeOf`, no behaviour change |
| `runtime/lib/channel-queue.ts` | Modified | `channel-offline` in `DRAIN_REFUSALS` |
| `runtime/lib/README.md` | Modified | One module row for `channel-errors.ts` |
| `runtime/tests/channel-transports.vitest.ts` | Modified | Offline, real refused port, landed-then-offline, uncertain codes and real reset, hung send and edit, WhatsApp codes |
| `runtime/tests/channel-queue.vitest.ts` | Modified | Offline drain per transport for `ECONNREFUSED` and `ENOTFOUND`, then delivery on reconnect |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | The offline, timeout and WhatsApp throttle rows in section 8 |
| `scratch/tls-probe.mjs` | Created | The TLS cause-code probe, kept in the child's scratch folder |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline ran on the clean base tree before the first code change. The new tests were run once against the reverted library to confirm each fails for the real defect, then against the change. The whole runtime suite and the type check ran from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The allowlist, the offline kind and the timeout live in one sibling-free module | The queue and all four transports read it without closing an import cycle, and `rg "function errorCodeOf"` finds one definition |
| The timeout is an option (`sendTimeoutMs`) defaulting to 30 seconds | A test points it at 150 ms against a silent local server; production keeps one value the reference names |
| Only send and edit calls carry the timeout | The scope names sends and edits. The Telegram long poll already has its own abort, and probe calls are out of scope |
| `131056` gets its own kind, `pair-rate-limited` | It is a per-recipient limit; the per-chat pacing work can narrow its back-off to the one chat by kind without re-reading the body |
| A WhatsApp throttle code wins over the HTTP status, a 5xx included | The provider says to classify by code, and a refused throttle carries no delivery |
| `lib/README.md` gets a row for the new module | The module table lists every library file; a new file without a row would leave it stale. This file was not in the spec's list |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, base tree `0b276ed2397`: `npx vitest run --no-coverage` | 3 failed, 1997 passed (2000), 107 files; the three are load timeouts in `queue-property`, `race` and `session-resume`, none in a file this child touches |
| Baseline `npm run typecheck` | exit 0 |
| New tests against the reverted library | 10 of the 13 new cases fail for the defect (`transport-error` where `channel-offline` was expected, `rejected` where `rate-limited` was expected, the hung send never ending); the `socket hang up` and landed-chunk guards pass before and after, as regression guards should |
| `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t offline` | 7 passed, exit 0 |
| `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t timeout`, `-t "socket hang up"`, `-t 130429` | 1 passed each; the `130429` case also covers a throttle code on a 500 status |
| `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t offline` | 5 passed |
| Final `npx vitest run --no-coverage` | 2010 passed, 3 failed (2013), 107 files, exit 1: the 13 new tests pass and every channel file is green. The three failures are load timeouts (`isolation`, `queue-property`, `race`) at a load average near 24, the same kind as the baseline's three. Rerun alone, `isolation`, `queue-property` and `session-resume` passed (35 of 36), `race` timed out once more in its cleanup hook and then passed alone, 4 of 4. Delta against the baseline: +13 tests, +13 passed, failures unchanged at 3 |
| Final `npm run typecheck` | exit 0 |
| `rg -n "function errorCodeOf" runtime/lib` | one line, `channel-errors.ts:75` |
| Comment hygiene on the diff from the base | no match, exit 1 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **An allowlisted code after a landed chunk still ends `unknown`.** Resuming a later chunk needs the per-part cursor, which the per-part cursor phase owns.
2. **`131056` backs off the whole entry, not only the recipient.** Per-chat pacing narrows it.
3. **`ENETUNREACH` and `EHOSTUNREACH` are trusted as pre-connect.** On a reused keep-alive socket the network stack could in principle report one after the request was written, and the send would then be refused as offline and sent again, a duplicate rather than a loss. This is inferred from undici's socket-error path and was not probed; the 30 second per-call timeout usually ends such a call first. A later hardening step could check the socket's bytes written before trusting the code.
4. **An offline refusal stops the whole drain pass.** `bots channel drain` with several cloud channels configured stops at the first unreachable one, so healthy channels wait for the next pass. This is what the spec asks for; each listener drains only its own channel and is unaffected. Stopping only the refused channel would need a spec amendment.
5. **The full suite did not exit 0 at build time.** Three load timeouts in untouched files failed the run, as they did on the base commit, and each passed alone. The criterion closed on 2026-12-21, when the whole bots suite passed on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
6. **The `ENOTFOUND` case is built, not probed.** The tests build the error the way the Node v26.13.0 probe saw it; a real refused port is probed live in the transport tests. A real DNS failure would depend on the host resolver.

### Seams for the merge

- `channel-errors.ts` is new and imports nothing. Sibling children that add a network transport (Discord, ntfy, email, Matrix) should import `errorCodeOf`, `isPreConnectCode`, `CHANNEL_OFFLINE` and `SEND_TIMEOUT_MS` from it rather than copy them.
- `DRAIN_REFUSALS` in `channel-queue.ts` now holds two kinds. The per-chat pacing child edits the same drain loop near it, and the per-part cursor child changes the "nothing landed" guard in each transport's send error.
- Files likely to conflict with siblings: `channel-queue.ts` (pacing, per-part cursor, reconcile), `channel-telegram.ts`, `channel-slack.ts` and `channel-whatsapp.ts` send paths (pacing, per-part cursor), the end of both test files, section 8 of `messaging-channels.md`, and the `lib/README.md` module table.
<!-- /ANCHOR:limitations -->
