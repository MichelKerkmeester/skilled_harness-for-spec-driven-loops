# Iteration 4: Security: rotating keys, prompt injection, scopes, tool permission, private extensions, egress

## Focus
Muse area 4. Rupert key rotation grace (current/previous, pending not accepted), weekly overdue and credential-age checks (names/dates only, unlisted secret paged), strict tool schemas, chat extensions registry, redirect:error fetch. Versus ours: vault 0600/keychain, REQUEST_UNTRUSTED_LABEL, memory untrusted label, roster mayStartFromChat, posture/sandbox. Fixed rules: secrets never to screen/model, approvals/sandboxes stay.

## Actions Taken
Read auth.ts keyMatch, key-age.ts overdueKeys, credential-age.ts findings/readProject comment, strict-tools.ts, chat/extensions.ts, providers.ts redirect. Searched our secrets/dispatch for rotation age and injection labels.

## Findings

1. Take (adapted to local vault): rotation grace where previous key accepted only until validUntil and pending key NOT accepted until confirmed [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/auth.ts:12-20] Rupert keyMatch current/previous, pending excluded comment lines 12-14. Ours: vault index holds names never values [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:2-6 area via ARCHITECTURE vault note], no rotation grace/pending state found by rg rotat in secrets.ts/status.ts. Gain: rotating a bot credential cannot lock out in-flight server/cloud runs or accept an unconfirmed new key. Smallest build: secrets index adds rotatedAt, previousHash+validUntil (hash only), pendingSince; setSecret rotation path keeps grace window. Extends execution/status, no new mode. Effort M. Risk: hash storage misuse; values never printed. Verdict: take adapted. Idea only.
2. Take: weekly overdue check that pages per agent when key never rotated or rotation pending over 1 day, unreadable date counts overdue [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts:13-16] Rupert KEY_MAX_AGE_DAYS 45 and PENDING_MAX_DAYS 1 header. Ours: no secret-age overdue check found (rg rotat/overdue empty above). Gain: silent non-rotation (Rupert saw a month with none) becomes a needs-you item. Smallest build: status routine weekly check over secrets index dates (names/dates only), writes needs-you credential_due item. Extends scheduling/status. Effort S. Risk: nagging; threshold per secret class in index. Verdict: take. Idea only.
3. Take: credential inventory drift check - secret present but not on credentials.json list is paged, readings are names/dates never values [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/credential-age.ts:28-33] Rupert findings() unlisted/tooOld/retired; header says never a value. Ours vault index is names-only analogue but no expected-list drift check found. Gain: a stray secret added to a bot vault is caught instead of forgotten. Smallest build: expected secrets list per bot in BOT.md/index; weekly diff names only -> needs-you. Extends status. Effort S. Risk: false positives during setup; grace for new installs. Verdict: take. Idea only.
4. Already have (no new finding): prompt-injection wrapping of queued request text and memory as untrusted data outranked by protocol/bot body [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts:694-695] Ours REQUEST_UNTRUSTED_LABEL and memory label [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/memory.ts:34-38] plus mayStartFromChat roster/tier gate. Rupert equivalent searched (UNTRUSTED in life platform/brain) yielded no stronger general wrapper in this pass. Gain of copying would be none. Smallest build: none. Verdict: no (already built). Named so iter8 drops it from ranking.
5. Adapt: strict closed tool schemas (additionalProperties:false required on objects, strict:true) as a bot-definition check [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/strict-tools.ts:9-13] Rupert strictSchemaProblems. Ours: BOT.md/workflow definition checker exists (installer preflight posture/definition check per ARCHITECTURE) but tool-schema strictness for bot-declared tools not seen. Gain: bot tool inputs cannot smuggle extra fields past review. Smallest build: extend bot-check with object-closed rule for any declared tool/MCP schema in BOT.md frontmatter. Extends creation mode check. Effort S. Risk: rejecting valid loose schemas; warn first. Verdict: adapt. Idea only.
6. Later: private chat extensions registry (duplicate id throws, source-gated open(), tool name validation/dedupe, splice before anchor tool) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/chat/extensions.ts:44-49] Rupert includeChatExtension. Ours channels/transports are built-in modules loaded per channel; no operator-installed extension registry for bots (absent by design search). Gain: private add-on tools per bot without forking skill. Smallest build: only after iter7 mode judgement; local addons folder under state root, source+posture gated, duplicate-id refusal. Effort L. Risk: extension = code execution, must pass same posture/approval. Verdict: later. Idea only.
7. Take small: fetch redirect:error and trustedEndpoint allowlist pattern for bot outbound HTTP helpers [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts:200] Rupert lens/provider fetch forces redirect error (SSRF redirect hop refused). Ours bots run via CLI tools, outbound HTTP is inside executor/BOT.md recipes, no shared fetch helper policy found. Gain: recipe HTTP steps cannot bounce to internal/metadata endpoints via redirect. Smallest build: if/when a shared http helper ships, default redirect:error + endpoint allowlist in BOT.md. Extends execution recipes. Effort S. Risk: breaking legit redirects; per-recipe opt-in. Verdict: take as recipe rule. Idea only.

## Ruled Out
- Copying injection wrapper: already have stronger local labels
- Secret Manager/Firebase credential store: conflicts fixed rules, vault stays

## Dead Ends
- approved-scripts.json was empty {} in this copy; no finding drawn from it.

## Edge Cases
- Ambiguous input: none
- Contradictory evidence: none; rotation grace vs immediate revoke is a policy choice noted in finding 1 risk.
- Missing dependencies: Rupert prompt-injection wrapper not located in searched platform/brain paths; ours already covers it, so no gap claimed.
- Partial success: none

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/auth.ts:12-20
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts:13-16
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/credential-age.ts:28-33
- specs/system-skilled-bots/context/Rupert/agents/life/src/platform/strict-tools.ts:9-13
- specs/system-skilled-bots/context/Rupert/agents/life/src/chat/extensions.ts:44-49
- specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts:200
- .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts:694-695
- .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:2-6

## Assessment
- New information ratio: 0.85
- Questions addressed: Security: keys that rotate, prompt injection, scopes, tool permission, private extensions, egress - what transfers within fixed rules?
- Questions answered: Security: keys that rotate, prompt injection, scopes, tool permission, private extensions, egress - what transfers within fixed rules?

## Reflection
- What worked and why: auth/key-age/credential-age are pure functions with explicit policies; easy to map to vault index fields.
- What did not work and why: Egress beyond redirect/trustedEndpoint not evidenced in searched files; kept narrow.
- What I would do differently: Treat extensions as later mode question (iter7), not security quick win.

## Recommended Next Focus
Iteration 5: cost control, per-feature model choice, model gateway (lens), budgets and caching.
