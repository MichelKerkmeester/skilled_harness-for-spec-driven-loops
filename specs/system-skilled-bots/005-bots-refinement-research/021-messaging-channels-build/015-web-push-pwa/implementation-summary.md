---
title: "Implementation Summary: Phase 15: web-push-pwa"
description: "Web push is now a tier d channel. A push carries a title and a link only, the page the host serves on loopback shows the prompt's choices, and each answer token is single-use and bound by an HMAC to one item and one choice."
trigger_phrases:
  - "web push pwa implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa"
    last_updated_at: "2026-12-13T04:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the web push channel"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-webpush.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/webpush-crypto.ts"
      - ".skilled/skills/system-skilled-bots/runtime/assets/webpush/app.js"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-015"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Do web push notification action buttons work on iOS? UNKNOWN until a device test after OA-6; the notice carries none."
    answered_questions:
      - "Who is an answer made as? The roster actor the device was linked to by the code bots channel link webpush printed."
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level2-verify | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 015-web-push-pwa |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `8a897d1341d` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`webpush` joins the one channel-name list at tier d. It declares `sendText` and `buttons`, so delivery holds a prompt on it with its item, and it declares no `receiveText`, `edit`, `react` or `file`.

`lib/webpush-crypto.ts` writes the VAPID header (ES256 over a JWT for the push service's origin, RFC 8292) and the aes128gcm payload encryption (RFC 8291) on `node:crypto` alone. The body it builds for the published example equals the RFC's header and ciphertext byte for byte.

`lib/channel-webpush.ts` holds the sender, the subscription store and the page server. A push goes to every linked device subscribed to the target's group and carries `{title, url}` only. The title is the first line of the queued text, cut to 80 code points, with `: needs your decision` added for a prompt. For a prompt the URL ends in `#<ref>`, a random reference per device. The reference holds that device's tokens, one per choice, each `<nonce>.<HMAC(item, choice)>`. The page server binds `127.0.0.1:8789` and serves the page, its script, style, manifest and service worker under a strict content security policy, and three JSON endpoints:

- `/api/subscribe` takes a group, the code `bots channel link webpush` printed and the browser's subscription. It pairs the device through `pairChat` and stores it.
- `/api/prompt` returns the title, the choices and their tokens for a live reference.
- `/api/answer` checks the HMAC, then under the store lock refuses a used or expired token and burns every token of the item on every device. Only then does it hand the press to `answerFromChat` as the device's linked actor, so the tier check, the roster check and the per-item lock all run.

A 404 or 410 from a push service removes the device.

`bots channel setup webpush` makes the token key and the VAPID key on the host, asks only for the page origin, probes the three values with no network call, adds the roster owner, installs `listen:webpush` and prints the link code. `bots channel link webpush` now mints a 128-bit code and prints it inside a link, `https://<origin>/#link=<code>`, because the page takes it from the link's fragment. `bots channel send webpush` stays refused, now with the reason that fits.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/webpush-crypto.ts` | Created | VAPID signing and payload encryption |
| `runtime/lib/channel-webpush.ts` | Created | Sender, subscription and reference stores, page server and answer endpoint |
| `runtime/assets/webpush/` | Created | `index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest` |
| `runtime/lib/channel.ts` | Modified | `webpush` in the name list, its capability row and its descriptor at tier d |
| `runtime/lib/delivery.ts` | Modified | `webpush` acknowledges, as the type requires |
| `runtime/lib/channel-setup.ts` | Modified | The web push step table, a generated-key step, the probe, the link line and the removal line |
| `runtime/lib/plist-render.ts`, `runtime/lib/installer.ts` | Modified | The page port beside the WhatsApp port, reserved against intake jobs |
| `.skilled/bin/bots.cjs` | Modified | The listen row, the usage line, `link` for a buttons channel, the `send` refusal reason |
| `assets/channels/webpush.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 9 WEB PUSH, the tier row, the vault names and the fixed address |
| `INSTALL-GUIDE.md`, `feature-catalog/operator-loop/messaging-channels.md`, `runtime/lib/README.md` | Modified | The first-run rows, the listener list and the module rows |
| `runtime/tests/channel-webpush.vitest.ts`, `tests/fixtures/webpush-vectors.json` | Created | Vectors, send, page server, subscribe, replay, forgery, roster and body bounds |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | Web push in the conformance matrix over a fake push service that opens each push |
| `runtime/tests/channel.vitest.ts`, `channel-link.vitest.ts`, `channel-setup.vitest.ts`, `cli-channel-setup.vitest.ts`, `cli-setup.vitest.ts`, `first-run-setup.vitest.ts`, `delivery.vitest.ts`, `event-intake.vitest.ts`, `import-closure.vitest.ts` | Modified | The one list, the tier, the setup walk, the link and send verbs, the sixth channel offer, the held prompt, the reserved port and the listener closure |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The targeted baseline ran on the clean base before the first change to an existing file. The crypto came first and was checked against the RFC values, then the transport and its tests, then the name list, the conformance matrix, setup, the CLI rows and the docs. No real push service, browser or phone was used. Every push went to a fake push service on a loopback port, or to the conformance fake, and every key is the published RFC example's or one a case generated.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The channel declares `buttons`, not `receiveText` | Delivery then holds the prompt with its item and the drain sends a buttons intent with the choices. Nothing arrives as chat text, so no start or chat path exists |
| One page reference and token set per device | Each push is encrypted per device anyway. A reference names one device, so an answer is made as that device's linked actor |
| The first answer burns every token of the item | One item takes one answer. A leftover token on another device would only reach the duplicate row, and burning it closes that path |
| A device subscribes only with a link code | The page is public behind the ingress. The code ties the device to a roster actor, and a device already linked is refused, not re-keyed |
| No notification action buttons | D1 limits a payload to a title and a link, so an action could carry no token. The link always opens the page, where the buttons work on iOS too |
| The answer endpoints need a JSON content type | A plain cross-site form cannot send one, so another page cannot post an answer without a preflight |
| The page port lives in `plist-render.ts` | `installer.ts` is a light module and must not reach `answer.ts`, which the transport imports |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, base `8a897d1341d`, 16 affected files | 714 passed of 714, exit 0 |
| `npx vitest run --no-coverage tests/channel-webpush.vitest.ts` | 11 passed, exit 0 |
| `-t vectors`, `-t loopback`, `-t "no prompt text"`, `-t replay`, `-t forged`, `-t roster`, `-t malformed` | 3, 1, 2, 1, 1, 1 and 1 passed, each exit 0 |
| Mutation check | With the burn check removed, `-t replay` fails (1 failed): the replayed post got 200, not 409 |
| Final affected-file gate, 21 files | 21 files, 815 passed of 815, exit 0 (the 16 baseline files, the new file, and `event-intake`, `cli-intake`, `listener-credentials` and `systemd-backend` for the installer and port change). After two last guards in the transport, the 9 files that reach it reran: 237 passed, exit 0 |
| Delta on the 16 baseline files | 714 became 725, +11 (conformance +5, channel-setup +2, cli-channel-setup +2, delivery +1, import-closure +1), 0 failed. The four extra files have no baseline run; all pass |
| `npm run typecheck` | exit 0 |
| After the port move to 8789: 10 port, setup and transport files | 366 passed, exit 0; typecheck exit 0 |
| After the review fixes: 12 files (`channel-webpush`, `channel-conformance`, `channel-setup`, `cli-channel-setup`, `delivery`, `event-intake`, `import-closure`, `channel`, `channel-link`, `installer`, `cli-channel`, `channel-approval`) | 449 passed, exit 0; `channel-webpush.vitest.ts` holds 19 cases; typecheck exit 0 |
| After merging the integration branch (`c236a8f2da6`, which changes `answer.ts`): 16 channel and answer files | 676 passed, exit 0; typecheck exit 0 |
| Encrypt and sign one push | 0.293 ms on average over 200 pushes (NFR-P01 asks under 20 ms) |
| Comment hygiene and hardcoded-secret searches on the diff from the base | both print nothing, exit 1 |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED |

### Test Coverage Summary

| Surface | Happy path | Edge case |
|---------|-----------|-----------|
| Crypto | RFC vectors, derived keys, round trip, VAPID verify | A key not on the curve, an unusable VAPID key |
| Send | Title and link only | No device, a 410 device removed |
| Page server | Loopback bind, CSP, key | Unknown path 404 |
| Subscribe | Linked with the code | Wrong code refused, nothing stored |
| Answer | Answered once | Replay, other choice, forged key, off roster, oversize, broken JSON, form body |
| Setup and CLI | Full walk with a linked device, link code minted | Non-https origin refused at the probe, send refused with its reason |
<!-- /ANCHOR:verification -->

---

## NFR Verification

| NFR | Result |
|-----|--------|
| NFR-P01 under 20 ms per push | 0.293 ms measured |
| NFR-S01 keys in the vault, strict CSP | The token key and VAPID key are vault values made by setup. Every response carries `default-src 'none'` with only `'self'` sources |
| NFR-R01 an expired subscription is removed and reported | A 410 removes the device and logs one line. Covered by the send edge case |

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live push.** Every case runs against a fake push service. The live check on a phone waits for OA-6, the HTTPS hostname and the home screen install.
2. **iOS action buttons are UNKNOWN.** The notice carries none, and the page's buttons work either way.
3. **A plain run notice says only the bot's name.** A chat notice's first line is `Skilled bot <id>`, and only a prompt gets the decision suffix, so a completed run's push reads `Skilled bot <id>`. Delivery could queue an outcome line for this channel later.
4. **A retried prompt pushes again to devices that already got it.** Each push issues fresh references. The first answer burns them all.
5. **Untested refusals.** A damaged store file (`webpush-store-invalid`) and an invalid stored key on send are refused by name but have no case of their own.
6. **The iPhone link is pasted.** A page opened from the home screen starts at its own address, so it cannot see the fragment of a link opened in the browser. On an iPhone the operator pastes the printed link into the page's link field. It is still never typed and never sent in a URL, but a pasted link stays in the clipboard and the browser may keep the link in its history, so the code's single use and five-minute life are what bound that exposure.
7. **No case drives a slow answer against a prompt push.** The answer call runs synchronously in the listen process, so a test cannot hold it open; the change is covered by the replay and roster cases still passing with the lock released around the call.

### Review fixes

The review found four P1 and five P2 findings. Each is fixed below, apart from F9, which the coordinator settles at merge.

- **F1, push endpoints.** A subscribe takes only an https endpoint whose host is a DNS name: no address literal, `localhost` or private-network suffix. At send time every address the name resolves to must be public. The blocklists cover loopback, private, shared, link-local, unique-local, multicast, reserved, documentation, NAT64, 6to4 and IPv4-mapped ranges, with IPv4 and IPv6 in separate lists, because one mixed list matched public IPv4 addresses against the mapped rule. The push then goes to the checked address through `https.request` with a pinned lookup, and the certificate is still checked against the name. Plain http to a loopback fake is accepted only behind the test-only `allowLoopbackEndpoints` seam. Tests cover each address class, a name resolving to an internal address (refused, nothing posted) and a subscribe with an internal endpoint (400, nothing stored).
- **F2, link-code spam.** Subscribe no longer calls `pairChat`. A wrong code writes nothing to `links.json` and does not spend the pending code. Wrong codes from every caller share one in-memory budget of 10 a minute, then 429 until the window passes. Test: 50 wrong posts with distinct endpoints leave `links.json` byte-identical and the code pending, then the real code links after the window.
- **F3, burn order.** Only the presenting token burns, and only when the answer path recorded the answer. The answer runs inside the store lock, so two posts of one token still cannot both reach it. Test: an off-roster device is refused, then the approver's own token answers 200.
- **F4, the question.** The reference stores the prompt's text after its title line. `/api/prompt` returns it and the page shows it as text. Test: the page view holds the question and the decrypted push does not.
- **F5.** New cases cover replay after a restart (409 from a second transport over the same state), expiry (410 for the reference and the token) and bad-endpoint subscribes.
- **F6.** The page answers only a Host of the stored origin's host or its bound loopback address, and refuses any other with 421. Tested.
- **F7.** A body over the limit gets 413 and its connection closes at once, without draining. The server sets a 10 s headers timeout and a 15 s request timeout.
- **F8.** The subscription is written before the link and rolled back if the link write fails. A device already linked re-subscribes with a fresh correct code instead of getting a 409.
- **F9.** Left as is: the coordinator keeps the SMS child's `SMS_LISTEN_PORT` at merge.

The re-check found one more P1 and one P2, both fixed.

- **F10, linking denied by wrong codes.** For web push the host mints 128 random bits (22 base64url characters) instead of six digits and prints them as `https://<origin>/#link=<code>`, from both `bots channel link webpush` and setup. The page reads the code from the fragment, clears it from the address bar and never sends it in a URL; on an iPhone home screen the link is pasted into the page. Subscribe compares the code first, in constant time, so a match always links. The in-memory budget is raised to 120 wrong codes a minute, bounds load only and applies only to codes that do not match. A code of any other shape, a six-digit one included, is refused `webpush-code-invalid` before the links file is read, and the links reader keeps only that shape for web push. Tests: a correct code links straight after the limit trips with the clock unmoved, and a six-digit code is refused 400. With the throttle moved back in front of the comparison, the first test fails.
- **F11, the store lock across the answer.** The store lock is now held only to check a token and to burn it. The answer call runs outside it. Two posts of one token still cannot both record an answer, because the answer path runs to its end without yielding in the single listen process, so the second post is checked after the first burned its token, and the per-item lock settles the item once.

The second re-check found three P2 findings, all fixed.

- **F12, a refused rerun replacing a printed link.** The link verb and setup now read the stored origin before they mint a code, so a rerun refused for a missing or invalid origin leaves the link printed earlier pending. Test: after a printed link, an `http` origin makes the rerun exit 4 with `webpush-origin-invalid`, print nothing, and keep the first code. With a mint moved back ahead of the check, the test fails.
- **F13, dead in-flight set.** The set could never trigger, because the answer path does not yield, so it is removed and the comment on `takeAnswer` says what prevents a double answer.
- **F14, exposure wording.** The docs and comments now say the code is in no request line, Referer or access log and reaches the tunnel and the page server only in the subscribe body, while a pasted link stays in the clipboard and possibly the browser's history, which the single use and five-minute life bound.

### Seams for the merge

- **Listen ports.** By coordinator decision SMS keeps 8788 and web push moved to 8789. `plist-render.ts` now declares `SMS_LISTEN_PORT = 8788` beside the WhatsApp and web push ports, and `SERVICE_PORTS` in `installer.ts` reserves 8080, 8787, 8788 and 8789. The SMS child should keep that name or drop its own copy at merge. A test in `event-intake.vitest.ts` fails when two service ports are equal or a `*_LISTEN_PORT` export is not reserved. With web push set back to 8788 it fails (`8080, 8787, 8788, 8788`).

- **Link pairing.** Web push pairs devices itself, under the links lock, and never writes a lockout. When the ntfy answers child lands it may want to share this code check.
- **Answer tokens.** The ntfy answers child also plans single-use HMAC tokens, in `channel-approval.ts`. This child keeps its own in `channel-webpush.ts` (`issueAnswerToken`, `verifyAnswerToken`), because that child has not landed. Once it does, the two can share one issuer.
- **The link guard** in `bots.cjs` now admits a channel that declares `buttons`. A sibling channel that declares buttons without a page to take the code would be admitted too.
- Files likely to conflict with siblings 007 Discord and 013 Matrix: `channel.ts` (the name list, capability rows and descriptors), `channel-setup.ts` (the table, `createProbe`, `removalLines`), `bots.cjs` (`LISTEN_TRANSPORTS` and the usage line), `delivery.ts` (`CHANNEL_ACKNOWLEDGES`), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows and counts), `channel.vitest.ts` (the one-list string and tier map), `first-run-setup.vitest.ts` (the number of channel offers), `cli-setup.vitest.ts`, `INSTALL-GUIDE.md`, and the section numbers of `messaging-channels.md`.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

- The whole-suite gate in the plan and tasks is replaced by the builder brief's affected-file gate. The coordinator runs the whole suite on the integration branch at merge.
- `installer.ts` needed no new job. The existing `listen:<channel>` job runs the page server, so the change there is reserving its port.
- No screenshots were retaken, because nothing the terminal screen draws changed.
