# Iteration 9: Local-first versus hosted relay architecture, and the webhook-only relay decision

## Focus

Compare four intake architectures for Skilled bots: pure local, a Cloudflare tunnel, a hosted relay (a small cloud function, a push gateway, a Matrix homeserver as a bus) and a mobile-app relay like Orca. Axes: availability when the laptop sleeps, security exposure, cost, privacy and operator setup burden. Settle the relay choice for webhook-only channels (cloudflared tunnel versus an outbound authenticated self-hostable relay). Close two cheap UNKNOWNs from iteration 8: whether Slack button messages set a fallback `text`, and the section-block character cap.

Interpretation: the reference-repo relay evidence from iterations 3 and 4 is reused, not reread. New evidence comes from the runtime code (tunnel job, WhatsApp listener, Slack send) and from provider docs on how long each platform buffers inbound when the host is unreachable, because that is what decides whether a hosted relay buys availability.

## Actions Taken

1. Read the runtime's tunnel job: the plist arguments for quick and named tunnels, the install validation and the relaunch throttle.
2. Read the WhatsApp listener's signature and verify-token checks, and grepped the runtime for any host-sleep or wake handling.
3. Read the Slack send path for the fallback `text`, the block builder and the section cap.
4. Fetched provider docs on 2026-12-12: Cloudflare Quick Tunnel limits, Meta webhook retries, Telegram update retention, Slack Socket Mode, and Cloudflare Workers free-plan limits.

## Findings

1. **The runtime's tunnel job runs one of two cloudflared commands.** A named tunnel runs `cloudflared tunnel run <name>`. A quick tunnel runs `cloudflared tunnel --url http://127.0.0.1:8787`. Install refuses any other kind with `tunnel-kind-invalid`, and launchd relaunches a service job that exits at once no more than once a minute. The docs call WhatsApp "the one transport with that prerequisite" of a public URL, and the named `skilled-bots` tunnel is the default. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:267-271] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:49] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:1192-1193] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:210] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:30] [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:184]

2. **A quick tunnel cannot back a kept-alive WhatsApp webhook.** Cloudflare: "The hostname changes each time you create a Quick Tunnel". The URL stops working when the process stops, quick tunnels have "no uptime guarantee", and they allow up to 200 in-flight requests (beyond that, 429). The Meta app keeps one fixed callback URL. So every launchd relaunch or reboot would leave Meta posting to a dead hostname, with nothing in the runtime to notice (inferred from the two facts). Recommendation: keep quick tunnels for a one-off handshake check only, and have `tunnel:whatsapp` refuse or warn on `kind: quick`. [SOURCE: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/] (accessed 2026-12-12) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:270]

3. **When the host sleeps, the platforms are already the buffer, within fixed windows.** Telegram keeps unreceived updates for up to 24 hours. Meta retries a failed webhook "immediately, then ... a few more times with decreasing frequency over the next 36 hours", then drops it, and says the receiver must deduplicate. Slack Socket Mode warns that "you may lose events until you establish a connection", and the docs do not say whether events sent while no socket is open are queued (UNKNOWN). Signal's server-side queue window was not fetched (UNKNOWN). So for Telegram and WhatsApp, a laptop asleep overnight delays inbound but does not lose it. Loss starts only after 24 hours (Telegram) or 36 hours (WhatsApp). [SOURCE: https://core.telegram.org/bots/api] [SOURCE: https://developers.facebook.com/docs/graph-api/webhooks/getting-started] [SOURCE: https://docs.slack.dev/apis/events-api/using-socket-mode] (all accessed 2026-12-12)

4. **A relay buys less availability than it seems, because the bots also sleep.** Bots, the drain and the approval index all run on the host (iteration 1). A relay that takes a message while the laptop sleeps cannot run a bot or answer a question. It can only (a) hold inbound past the 24-hour and 36-hour windows and (b) tell the sender the host is offline. The availability gap in G11 is real only for absences longer than a day, or for the "host offline" reply. [INFERENCE: based on finding 3 and iteration 1 finding 4 / gap G11 in research.md section 1]

5. **A tunnel adds no availability over pure local, and its exposure is covered by the existing HMAC check.** The tunnel process runs on the host, so it sleeps with it, and Meta's 36-hour retries are the only buffer either way (inferred). The public hostname forwards to the loopback listener. That listener checks `X-Hub-Signature-256` with an HMAC compared through `timingSafeEqual`, and answers the `hub.challenge` handshake only with the right verify token. Forged posts are therefore rejected. What remains exposed is the listener's parser to unauthenticated traffic, bounded by the 200 in-flight cap on quick tunnels (named-tunnel limits not fetched). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:73] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:259] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:704] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:768]

6. **A self-hostable outbound relay fits a free cloud-function tier.** On Cloudflare Workers Free you get 100,000 requests a day and 10 ms of CPU per invocation. Durable Objects are on the free plan with the SQLite backend: 100,000 requests a day, 100,000 rows written a day and 5 GB stored. A single-operator webhook relay sits orders of magnitude below that (inferred). The relay design: the provider posts to a Worker, the Worker stores the raw body and headers unverified in a per-operator Durable Object queue, and the host dials out over an authenticated WebSocket to drain and ack (the shape of the tinychannels relay frames and Orca's both-ends-dial-out cells, iterations 3 and 4). Because the raw bytes are forwarded, the host still checks the HMAC and the app secret never leaves the host. [SOURCE: https://developers.cloudflare.com/workers/platform/pricing/] (accessed 2026-12-12) [INFERENCE: based on research.md sections 2a and 2b relay findings and finding 5]

7. **The relay's limits: the handshake, privacy and burden.** Meta's verify handshake needs a synchronous echo of `hub.challenge`. The relay can forward it live while the host is online, which works because setup runs with the host up (inferred). The relay holds message plaintext at rest, since WhatsApp webhook bodies are readable by the business endpoint. The privacy cost equals a named tunnel's in transit, but adds storage, so a TTL and per-entry deletion on ack are required (inferred). Setup takes a Cloudflare account and one deploy, about the same as a named tunnel's account plus DNS route. Whether a named tunnel needs a zone on Cloudflare was not in the fetched page (UNKNOWN). The relay also removes all inbound exposure of the host.

8. **A Matrix homeserver as a bus, and an Orca-style mobile relay, rank last.** A bot on a hosted homeserver already uses `/sync` outbound with server-side history, so Matrix as a channel needs no relay (iteration 5). Using a homeserver as a bus for other channels means running bridges such as mautrix-whatsapp on an always-on server, which moves the problem rather than removing it (inferred). An Orca-style relay needs a vendor-run relay and a push gateway holding the APNs key (iteration 4). That suits a product with a native app, not a single-operator local tool, and ntfy covers phone reach at near-zero setup (iteration 6). [INFERENCE: based on research.md sections 2b, 2c and 2d]

9. **Decision for webhook-only channels.** Keep the named cloudflared tunnel as the WhatsApp default now. It is already built, needs no new code, and the HMAC check covers its exposure. Make the quick tunnel diagnostic-only. Specify `relay` as a contract intake kind next to `webhook` in descriptor v2 (iteration 8 sketch). Build the outbound authenticated relay (Worker plus Durable Object, raw-byte forwarding, host-side verification, TTL) only when a second webhook-only channel is adopted (Teams or SMS), or when the operator needs buffering beyond 24 to 36 hours or a "host offline" reply. One webhook channel does not justify a hosted component, but two do, and a relay also lets Teams avoid a public host endpoint. [INFERENCE: based on findings 2-8]

10. **Slack button messages do set a fallback `text`, and the section cap is enforced at 3000.** Every `chat.postMessage` payload carries `text: chunk`, and `blocks` is added only on the last chunk of a button message. `SLACK_SECTION_CHARS = 3000` re-splits the last chunk before the section block is built, and plain messages chunk at `SLACK_CHUNK_CHARS = 3900`. Button rows are capped at five per actions block. This closes both iteration 8 UNKNOWNs. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:62-69] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:862-873] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:983] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:990-995]

11. **The runtime has no host-sleep awareness, which makes defect D1 bite on every wake.** A grep for sleep, wake and caffeinate finds only retry-delay helpers in the Telegram and Signal transports. On wake, the drain can send before the network is up, and D1 classifies the resulting DNS and connection-refused errors as possibly sent, so they become `unknown` (iteration 2). This is the cheapest availability fix in any architecture: classify pre-connect errors as not sent. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:306] [INFERENCE: based on research.md section 2 D1]

12. **Socket Mode fits a local single-operator app, with one limit.** Slack allows up to 10 Socket Mode connections at once, but "Socket Mode apps currently can't be listed in the Slack Marketplace". A shared, installable Skilled Slack app would need the Events API over HTTPS, which is a webhook-only intake that a relay would serve (inferred). [SOURCE: https://docs.slack.dev/apis/events-api/using-socket-mode] (accessed 2026-12-12)

### Candidate architectures

```text
A. Local-first + named tunnel (today, recommended now)
   Telegram long-poll ─┐
   Slack Socket Mode ──┤
   signal-cli daemon ──┼─> host listeners ─> approval index / runs / drain ─> provider APIs
   Meta ─HTTPS─> CF edge ─> cloudflared (host) ─> 127.0.0.1:8787 (HMAC check)
   Sleep: provider buffers 24h (TG) / 36h (Meta); Slack, Signal UNKNOWN

B. Local-first + self-hosted outbound relay (build when a 2nd webhook channel lands)
   Meta / Teams / Twilio ─HTTPS─> Worker ─> Durable Object queue (raw bytes, TTL)
                                              ^ authenticated WS, host dials out, ack deletes
   host relay client ─> same local verify (HMAC/JWT) ─> approval index / runs
   Sleep: buffer = relay TTL; optional "host offline" auto-reply; no inbound port on host

C. Vendor relay + push gateway (Orca/openhuman model, rejected for Skilled)
   phone app <-E2EE-> vendor relay cells <-> host; push gateway holds APNs key
   Needs a native app and an operated service; ntfy covers phone reach instead
```

| Axis | A pure local / tunnel | B outbound relay | C vendor relay |
|---|---|---|---|
| Laptop asleep | Provider windows only (24h/36h) | Relay TTL, plus an offline reply | Same as B, plus push |
| Inbound exposure | Public hostname to the loopback listener (HMAC) | None on the host | None on the host |
| Cost | Free | Free tier (inferred well below limits) | Operating a service |
| Privacy | Transit via Cloudflare | Transit plus storage at rest (TTL) | E2EE possible, metadata at vendor |
| Setup | CF account, named tunnel | CF account, one deploy, relay key | App install, pairing |

## Ruled Out

- A quick tunnel as the kept-alive WhatsApp intake, because the hostname churns on every restart (finding 2).
- A Matrix homeserver as a general bus, because bridges move the always-on requirement elsewhere (finding 8).
- An Orca-style vendor relay, because it needs a native app and an operated push gateway (finding 8).

## Dead Ends

- Candidate for exhausted approaches: "vendor-operated relay / native mobile app" for a single-operator local tool.

## Edge Cases

- Ambiguous input: "hosted relay" was read as a self-hostable store-and-forward function the operator deploys, not a Skilled-operated service.
- Contradictory evidence: none.
- Missing dependencies: Slack buffering with no socket open, Signal's server queue window, Telegram's webhook retry count and whether a named tunnel needs a Cloudflare zone are each UNKNOWN from the fetched pages.
- Partial success: all reads and fetches succeeded. The Slack Socket Mode URL redirected once, to docs.slack.dev.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts, installer.ts, channel-whatsapp.ts, channel-slack.ts, channel-telegram.ts
- .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md
- https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
- https://developers.facebook.com/docs/graph-api/webhooks/getting-started
- https://core.telegram.org/bots/api
- https://docs.slack.dev/apis/events-api/using-socket-mode
- https://developers.cloudflare.com/workers/platform/pricing/
- Prior relay evidence: research.md sections 2a, 2b (iterations 3 and 4: repositories/tinychannels-main/src/relay/mod.rs, repositories/orca-main/cloud/README.md)

## Assessment

- New information ratio: 0.79. Of 12 findings, 7 are fully new (2, 3, 6, 7, 10, 11, 12) and 5 are partly new (1, 4, 5, 8 and 9 restate or synthesize earlier evidence). (7 + 0.5 × 5) / 12 = 0.79, with no simplicity bonus.
- Questions addressed: Local-first versus hosted relay; delivery guarantees (Slack caps).
- Questions answered: none newly (all five were already ticked). This iteration settles the relay decision and closes two delivery UNKNOWNs.

## Reflection

- What worked and why: asking how long each provider buffers inbound reframed the relay question. Once sleep turned out to delay inbound rather than lose it, the relay became a second-webhook-channel decision, not a now decision.
- What did not work and why: Slack's and Signal's offline buffering are not stated in the docs I fetched, so those rows stay UNKNOWN.
- What I would do differently: fetch the Slack Events API retry page and Signal server docs first, because they decide whether Slack needs a relay at all.

## Questions Answered

None newly. All five strategy questions were already marked answered. This iteration deepens the relay answer with a decision and closes the Slack fallback-text and section-cap UNKNOWNs.

## Questions Remaining

None open in strategy. Residual UNKNOWNs: Slack event buffering while no socket is open, Signal's server queue window, the Telegram webhook retry count, and whether a named cloudflared tunnel needs a Cloudflare DNS zone.

## Recommended Next Focus

Iteration 10: final ranked roadmap synthesis. Merge iterations 1-9 into one ranked list (contract v2 steps, D1 pre-connect classification, channel order, two-way model, relay decision B-on-second-webhook) with effort, risk and dependencies. Rewrite research.md section 3 so the open questions list only the residual UNKNOWNs.
