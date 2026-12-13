---
title: "Review: 016-teams-channel"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "016-teams-channel review"
importance_tier: "normal"
contextType: "general"
---

# Review: 016-teams-channel

## Code Review Summary

**Files reviewed**: 27 files, 2,472 insertions and 102 deletions (`git diff 8a897d1341d..HEAD`, one commit `ad7ba61e468`)
**Overall assessment**: COMMENTED
**Baseline used**: sk-code (`sk-code-review`)
**Surface evidence used**: SKILLED
**Quality gate evidence**: absent
Rule sources: sk-code-review/assets/security-checklist.md, sk-code-review/assets/test-quality-checklist.md. Overrides: none. Refused: none. Ignored: none. Conflicts: none

No P0 or P1 finding. The token check does what Microsoft's Bot Framework auth rules require, the body is parsed only after the token passed, the key refresh is bounded, card answers go through the shared roster and lock path, and the listener binds loopback only. Every finding below is defence in depth, a missing test for a control that works, or a doc or spec gap.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F1 | P2 | `runtime/lib/channel-teams.ts:390` | `acceptableServiceUrl` takes any `https:` host, plus `http:` to 127.0.0.1, `[::1]` or `localhost`, in production. There is no Microsoft host allow list. A probe with a validly signed token naming `https://attacker.example/` was accepted (200) and that address was stored as the conversation's reply address. | The outbound side relies on one control: the activity's `serviceUrl` must equal the Microsoft-signed `serviceUrl` claim (line 995). A forged `serviceUrl` cannot get in without a Microsoft signature, which the probe confirmed (401 for a mismatched address and for `http:` to a non-loopback host), so this is not exploitable today. But if that one check ever breaks, the app bearer token goes to whatever host gets stored, and nothing else stops it. The coordinator's check "replies only go to Microsoft's allowed hosts" is met by the signed claim, not by an allow list. | Add a host allow list for `https:` service addresses, matching the shapes Microsoft documents for the public and government clouds: `smba.trafficmanager.net`, `*.botframework.com`, `*.teams.microsoft.com` and the gov variants. Apply it on both the inbound check and the send. Move the loopback `http:` allowance behind an injected option that only tests pass, so production never accepts it. |
| F2 | P2 | `runtime/lib/channel-teams.ts:581` | The metadata URL is pinned, but the `jwks_uri` it names is fetched without checking that it is `https:` or a Microsoft host, and the global fetch follows redirects. | Keys can come only from wherever the pinned metadata document points. That is acceptable while TLS to `login.botframework.com` holds. A host check is the cheap guard the coordinator's "keys only from the pinned metadata" check expects. | Refuse a `jwks_uri` that is not `https:` on `login.botframework.com` (or the same host as the metadata URL), and pass `redirect: 'error'` on both key reads. Inject the allowed host the way `openIdMetadataUrl` is injected, so tests still use loopback. |
| F3 | P2 | `runtime/lib/channel-teams.ts:963` | Every unauthenticated POST resolves two vault secrets (the app id and the tenant id) before the token's shape is checked. On macOS the default backend is the keychain, so each resolve is a synchronous `spawnSync` of `security` (`lib/secrets.ts:645`). | Anyone who finds the public endpoint can make the listener spawn two processes per request while blocking the event loop. That is a cheap way to amplify a request flood. WhatsApp resolves one secret per call for its HMAC, so the cost here is twice the existing precedent. | Run the checks that need no secret first: the Bearer shape, `alg === 'RS256'`, the kid and the key lookup. Only then resolve the app id for the audience check. Alternatively, cache the two values per process and resolve them again on an audience miss. |
| F4 | P2 | `runtime/lib/channel-teams.ts:886` | The single-tenant check drops an activity only when it names a different tenant. An activity that names no tenant at all passes: the probe got 200 and its conversation was recorded. `messaging-channels.md` says the tenant id is "the tenant an inbound activity must come from". | Teams activities normally carry `channelData.tenant.id`, so the gap is narrow. Still, the code and the doc disagree. | Drop an activity whose tenant is missing, or change the doc row to say the check applies only when a tenant is named. Add a test either way. |
| F5 | P2 | `runtime/tests/channel-teams.vitest.ts:303` | Three security controls that work (confirmed by probe) have no test: the endorsement check (line 1001), the tenant check (line 887) and HS256 algorithm confusion. The `alg: none` case still carries an RS256 signature, so it guards the algorithm check only while the check is a strict equality. The spec's edge case "a burst of 50 activities, each validated and handled once" has no test either. | If someone removes the endorsement or tenant check, no test fails. These are controls the coordinator named. | Add cases for: a key endorsed only for `webchat` signing a `msteams` activity (expect 401), an activity from another tenant (expect 200, nothing pushed or recorded), an HS256 token whose HMAC secret is the public key PEM (expect `algorithm`), and 50 concurrent signed activities (expect one seen record each). |
| F6 | P2 | `runtime/lib/channel-teams.ts:478` | Once a body passes 256 KiB, `readBody` drops the bytes but keeps reading until the caller stops. The only limit is Node's default request timeout. | Memory stays bounded, but an unauthenticated caller can hold a socket open and stream for up to five minutes. | After the bound is passed, answer 413 and `request.destroy()`, or set `server.requestTimeout` and `headersTimeout` to a few seconds. |
| F7 | P2 | `runtime/lib/channel.ts:303`, `runtime/lib/channel-teams.ts:422` | The spec's deliverable "Adaptive Card prompts with a numbered-reply fallback" is only partly met. `numberedReply` is false. The card's `fallbackText` lists the numbered choices, but a typed number does not answer a card prompt. The implementation summary records this as a merge seam. | A client that cannot draw the card shows numbers that cannot be used. Current Teams clients render Adaptive Card 1.4, so few people would hit this. No AC row covers it. | Note it in the parent's merge plan for the degradation ladder, or accept typed numbers for a Teams card prompt. Until then, keep the limitation line. |
| F8 | P2 | `016-teams-channel/spec.md` metadata | `spec.md` still says `Status: Draft`, while `acceptance-criteria.md` and `implementation-summary.md` say Complete. | Packet docs disagree on completion state. | Set the spec's status to match when the builder commits the fixes. |

Merge note (not a finding): `installer.ts:131` `RESERVED_INTAKE_PORTS` holds 8080, 8787 and 8790 only, and `tests/event-intake.vitest.ts:711` pins those three. At merge, union them with the 8788 (SMS) and 8789 (web push) rows from the sibling children.

## What I Verified and How

- **The diff and the code.** I read all of `channel-teams.ts` (1,299 lines), all of `channel-teams.vitest.ts`, and the diffs of `channel.ts`, `channel-setup.ts`, `installer.ts`, `plist-render.ts`, `delivery.ts`, `bots.cjs`, `channel-support.ts`, `channel-conformance.vitest.ts` and the docs. For context I also read `secrets.ts` `resolveSecret` and the `bots.cjs` listen and send-table construction.
- **The token check, against Microsoft's rules.** RS256 only: `alg !== 'RS256'` is refused before the key is looked up. The verify step uses an RSA `KeyObject` built from the JWK, and `kty` must be RSA, so HS256 confusion has no path. Probe: an HS256 token with the PEM as its HMAC secret returned `algorithm`, and `alg: none` with an empty signature returned `malformed`. The signature is checked before any claim is read. The issuer must equal `https://api.botframework.com` exactly. The audience must include the app id, and an empty app id is refused. `exp` is required, `nbf` is optional, and both allow 5 minutes of skew, the value Microsoft documents. The kid must name a key in the JWKS that the pinned OpenID metadata points to. Endorsements: a key with an endorsement list must name the activity's `channelId`, the same rule the Bot Framework SDK applies. Probe: a key endorsed only for `webchat` gave 401 with `endorsement` logged. The `serviceUrl` claim must equal the activity's `serviceUrl` exactly. Probe: a mismatched address gave 401, as did the existing test at line 359.
- **The key refresh bound.** `refreshKeys` shares a fetch that is already running, and starts no new one within 60 s of the last start, failed fetches included. Production cannot override the metadata URL: `bots.cjs` passes neither `openIdMetadataUrl` nor `loginBase`. Probe: 100 concurrent requests with 100 distinct unknown kids caused 0 extra key-set reads within the minute.
- **Outbound.** A reply address is written only by `takeActivity`, after the token passed, the `serviceUrl` matched, the channel was `msteams` and the tenant check ran. A send reads only that stored reference. See F1 for the missing allow list.
- **Body parsing only after auth.** The parser is injected and spied on in the test at line 332, and its list stays empty across five forged tokens and an oversize body.
- **Card answers.** The dedupe key is the conversation plus the activity id. The roster, the per-item lock and the `delivered` check all run in `answerFromChat`. A press from an unlinked chat or sender is marked seen and gets no reply (test at line 495). The whole of `takeEvent` runs synchronously, so two concurrent deliveries of one activity cannot race between reading the seen record and writing it.
- **Tier b.** `TIER_VERBS.b` grants answer, start and chat, the same as tier a. The descriptor declares `tier: 'b'`, and the start gate runs before `enqueueFromCheckout`. The conformance IO-02 source check now covers Teams.
- **Port 8790.** `TEAMS_LISTEN_PORT = 8790` in `plist-render.ts`, bound to 127.0.0.1 (loopback test at line 372), and reserved in `installer.ts`. See the merge note above.
- **Secrets.** No body is logged. The app password and the bearer token are passed through `redactToken` in error messages (test at line 662).
- **Comment hygiene.** A grep of the added `.ts` lines for spec paths and REQ, AC, ADR, task or phase ids found no match. The `// P1.` to `// P8.` step labels are the shared pipeline convention, also used in `channel-whatsapp.ts` and `channel-telegram.ts`.
- **Tests I ran.** All with `SKILLED_BOTS_STATE_ROOT` and `HOME` set to a throwaway folder under `/tmp`, deleted afterwards:
  - `channel-teams`, `channel-conformance`, `channel-setup`, `cli-channel-setup`, `channel` and `import-closure`: 6 files, 180 tests passed.
  - `cli-setup`, `event-intake` and `first-run-setup`: 3 files, 161 passed, exit 0.
  - `channel-teams` plus `channel-conformance`: 73 passed, exit 0.
  - The AC filters `forged`, `loopback`, `card` and `key refresh`: 2, 1, 2 and 1 passed, each exit 0.
  - The runtime typecheck (`tsc --noEmit --composite false -p tsconfig.json`): exit 0.
- **Probe script.** It lives in the session scratchpad, outside the worktree, and ran with `tsx` against a throwaway state root.

## Next Steps

1. F1 and F2: add the Microsoft host allow lists, with the loopback allowance injected for tests only.
2. F3: run the checks that need no secret before the vault is read.
3. F5: add the endorsement, tenant, HS256 and burst tests.
4. F4, F6, F7, F8 as listed.

Not checked: real Microsoft tokens, the live metadata document and whether single-tenant bots still receive tokens with the issuer `https://api.botframework.com`. No Azure registration exists (OA-7), so a mismatch there would refuse every real activity (it fails closed). The whole runtime suite, which the coordinator runs on the integration branch.

Review status: COMMENTED

COUNTS p0=0 p1=0
