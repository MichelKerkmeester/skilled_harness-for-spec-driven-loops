# Iteration 10: Final Q5 synthesis, the ranked recommendation

## Focus

This is the last iteration. It closes Q5 with the final answer: a ranked list of recommendations, an architecture sketch, a phased rollout with entry and exit criteria, an effort and risk table, the open UNKNOWNs that could change the ranking, and a note on "Claude duet". Before ranking, it re-checked the most load-bearing bots runtime citations against the current files. The evidence base is iterations 1 to 9 and `research.md`. No new external sources were fetched, because nothing open in Q5 needed one.

## Actions Taken

1. Read the prompt pack, the config (`lineage.sessionId`, `progressiveSynthesis: true`), the strategy's key questions, `research.md` (synthesis of iterations 1 to 9) and `iteration-009.md` in full.
2. Re-opened ten anchor lines in the bots and deep-loop runtimes to confirm they still say what earlier iterations claimed (see Findings 1).
3. Re-ran a grep for `git push`, `gh pr` and `pulls` across `system-skilled-bots/runtime/lib`: zero hits.
4. Built the ranking, the sketch, the rollout and the effort and risk table from the confirmed evidence.

## Findings

### 1. Citation re-check (all ten pass)

| Claim | Anchor | Result |
|---|---|---|
| Per-run cost is not measured; `costUsd: null` for every kind | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476] | Pass. The comment at line 476 reads "No admitted kind reports its spend to this runner yet", and line 477 is `costUsd: null`. |
| The bots runtime has no push or PR leg; branch creation only goes through sk-git | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:46] | Pass. Line 46 says sk-git's script is "the only code that may allocate a number and create a bot's branch". The repeated grep for `git push`, `gh pr` and `pulls` returns zero hits. |
| An answer also writes a standing grant for bot and action kind | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:28] | Pass, with a one-line offset. Earlier iterations cite `answer.ts:27`. The text "also writes a standing grant for the item's bot and action kind" starts on line 28. |
| A changed skill body refuses an unattended run with `skill-changed` | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:161] | Pass. Iteration 8 cites line 160 (the `if`); the refusal is on line 161. |
| Definition approval guards `BOT.md`, `AGENTS.md` and `bots/config.json` against self-edits | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5] | Pass |
| The state root defaults to `$HOME/.local/state` | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:117] | Pass |
| Intake binds loopback on port 47800 | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:42] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:45] | Pass |
| Linux systemd user-unit seams already exist | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:487] | Pass |
| The executor env allowlist carries macOS Keychain OAuth vars | [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:157] | Pass |
| The approval index is persisted so a restart cannot lose a pending question | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5] | Pass |

None failed. The two line offsets (answer.ts and skills.ts) do not change any claim.

### 2. Ranked recommendations

| Rank | Recommendation | Why (evidence) | Effort | Risk | Phase |
|---|---|---|---|---|---|
| 1 | **Run bots on one always-on host. The operator picks between two variants: a Mac mini at home on the existing tunnel, or a Linux VM.** | Every hosted product runs off the laptop. The cheapest bots path is a lift-and-shift with a persistent state root, because the state root is host-local [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:117]. The Mac mini keeps launchd, `osascript`, Keychain auth and `cloudflared` working at about zero code. The Linux VM costs about €17 a month (Hetzner CPX22) and its systemd seams exist [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:487]. Iterations 2, 4, 5 and 9. | Mac mini: about 0 days plus hardware. VM: 1 to 3 days, under about 200 lines (inferred). | Mac: home power and uplink. VM: API keys on a rented host until rank 6 exists. | 1 |
| 2 | **Keep messaging channels outbound: Telegram long-poll, Slack Socket Mode and the Signal sidecar. Give ingress only to WhatsApp and intake, through the named tunnel or a TLS reverse proxy.** | These listeners need no ingress, and Telegram webhooks disable `getUpdates` [SOURCE: https://core.telegram.org/bots/api]. Intake binds loopback [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:42]. Iterations 6 and 9. | Inside rank 1 | Low | 1 |
| 3 | **Git is the source of truth for definitions. Never sync the state root. Run one active host per bot.** | The state root holds leases, requests, approvals and secrets outside every checkout [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5]. The lease is host-local, so a bot scheduled on two hosts fires twice [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12]. Pin Skilled on the host to a release tag and keep it current with `/doctor:update`. Iteration 7. | About 0.5 days (a runbook plus disabling bots on the laptop), inferred | Medium: a double fire if the rule is not followed | 1 |
| 4 | **Build the push and PR leg with per-run GitHub App installation tokens served through a credential helper. Unattended PRs are App-authored, the PR is the approval gate and rulesets are the hard limit.** | No push or PR code exists (grep, zero hits) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:46]. App tokens expire after 1 hour and can be scoped per repo [SOURCE: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app]. Fine-grained PATs cannot read check runs [SOURCE: omnigent-main/docs/git-pull-requests.md:71]. Every product converges on an agent branch plus a PR (iteration 1; Devin, iteration 9). GitHub Mobile can merge [SOURCE: https://github.com/mobile]. | 3 to 5 days, about 300 to 500 lines (inferred) | Low, with a high security payoff | 2 |
| 5 | **Harden approvals for a remote host: an `argsDigest` on each item, a one-time nonce consumed under the lock, digest verification at the gated step, no standing grants for high-risk kinds, and a phone re-approve that re-pins the definition and skill digests together.** | An answer writes a standing grant, and the item carries no argument digest [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:28]. UseAgent binds a one-time capability to the approved arguments [SOURCE: useagent-main/README.md:185]. A pulled definition change or a skill update stops unattended runs until re-approved on that host [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:161]. Iterations 6, 7 and 8. | 2 to 3 days, about 150 to 250 lines (inferred) | Low | 2 |
| 6 | **Add a credential and cost gateway: a loopback proxy holds the real keys, and each run gets `ANTHROPIC_BASE_URL` plus a short-lived capability. The proxy enforces `max_cost_usd` and records spend, which fills `costUsd`.** | `costUsd` is null for every kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476]. An estimated run costs $0.60 to $1.20, so model spend matches or exceeds the VM bill (iteration 8, inferred). Open Inspect and OpenMA keep credentials out of the agent's address space (iterations 3 and 5). Trade-off: Claude Remote Control is barred behind a gateway base URL, but bots approvals do not use it [SOURCE: https://code.claude.com/docs/en/remote-control]. | 1 to 2 weeks, about 400 to 800 lines. Cost capture alone, without the proxy, is 2 to 4 days (inferred). | Medium: one more service to run, but it lowers exfiltration risk | 3 |
| 7 | **Use API keys, not subscription logins, for executors on a shared or team host. A single-operator host may use `claude setup-token`.** | The Consumer Terms bar automated access except by API key or explicit permission, and bar account sharing [SOURCE: https://www.anthropic.com/legal/consumer-terms]. `setup-token` mints a one-year token for CI [SOURCE: https://code.claude.com/docs/en/authentication]. cli-claude-code and cli-codex are subscription-OAuth-only by repo policy, so that policy needs an amendment for a cloud host [SOURCE: .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md:81]. | Policy change plus env config; with rank 1 | Medium: terms ambiguity for the single-operator case (inferred) | 1 to 3 |
| 8 | **Swap the macOS-only executor credential reads for env-form keys on Linux: pi `${VAR}` in place of `!security`, opencode `auth.json` or exported keys. Probe health with a real round trip, not exit codes.** | pi's custom providers call the macOS Keychain [SOURCE: .pi/custom-providers.md:72]. `pi auth check` is not a credential test [SOURCE: .pi/custom-providers.md:111]. Only on the Linux variant. Iteration 9. | Inside rank 1's 1 to 3 days | Low | 1 (VM only) |
| 9 | **Optional Phase 0: route PR-only bots to a hosted scheduled task (Claude Code cloud scheduled tasks, Codex cloud, Copilot or Devin) while the laptop stays the bots host.** | These products run with the laptop closed and push to agent branches [SOURCE: https://code.claude.com/docs/en/routines]. They are per account, approvals wait in a web session, and they have no bots chat approvals or opencode, pi or Vibe routes (iteration 9). | About 0 code; per-bot prompt porting | High lock-in, spend spread across vendors | 0 |
| 10 | **Team use: one shared service user with roles (a per-bot owner, approvers per action kind), an actor on every approval, and per-owner executor credentials for cost attribution. Not multi-tenant hosting.** | Today the roster has an owner plus members, all equal approvers [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:102], and approvals record the act, not the person [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:38]. Open Inspect has roles and audit rows to copy (iteration 7). | About 1 week (inferred) | Medium | 3 |
| 11 | **Only for team failover or remote-first use: a hybrid control plane (state root, request queue and drain as a service, with a compare-and-swap lease) and the Mac as a registered executor, like OpenMA's bridge daemon or Omnigent's registered hosts.** | The lease is pid-based and host-local [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12]. OpenMA runs the agent loop on the user's local Claude Code while the cloud holds the session [SOURCE: open-managed-agents-main/docs/architecture-overview.md:120]. | 3 to 6 weeks (inferred) | High: a new distributed system | 4 |
| 12 | **Only for untrusted input or many concurrent team runs: a managed sandbox per run (E2B or Daytona at $0.0504/vCPU-h) with an egress allowlist, snapshot restore, and the gateway as the only credential path.** | This is the shape every hosted product uses (iteration 1). It needs ranks 4, 6 and 11 first. About $37 to $54 a month at 225 sandbox hours, against €17 for a VM (iteration 5, inferred). | 6 weeks or more (inferred) | High cost and operator time | 4 |

Ruled out (iterations 4 and 9): GitHub Actions as the host (dropped or delayed schedules, no state root, no listeners); a durable workflow engine for now; serverless as anything more than an optional webhook buffer; hosted products as a full replacement.

### 3. Architecture sketch (Phases 1 to 3)

```text
                         PHONE (operator, team approvers)
     Telegram / Slack / Signal apps          GitHub Mobile (review, merge)
              |  ^  approve / deny                  |  ^ PR notifications
              v  |  (argsDigest + one-time nonce)   v  |
 ============ outbound only =========================================================
                                                    |
 +------------------------- CONTROL HOST (one per bot set) -------------------------+
 |  variant A: Mac mini at home (launchd, Keychain, osascript, cloudflared)         |
 |  variant B: Linux VM (systemd --user units, env keys, chat-only delivery)        |
 |                                                                                  |
 |  scheduler: launchd / systemd timers -> request queue -> drain -> runner         |
 |  listeners: Telegram long-poll, Slack Socket Mode, signal-cli sidecar            |
 |  ingress:   WhatsApp webhook + event intake (127.0.0.1:47800)                    |
 |             <- cloudflared named tunnel or TLS reverse proxy (only inbound path) |
 |                                                                                  |
 |  STATE ROOT (persistent, encrypted volume; never synced)                         |
 |    requests, leases, needs-you, approvals.json, grants, records,                 |
 |    definition + skill digest pins, file vault (0600)                             |
 |                                                                                  |
 |  runner --> worktree (sk-git branch) --> executor CLI                            |
 |                 |                     (claude / codex / opencode / pi / vibe)    |
 |                 |                            | ANTHROPIC_BASE_URL + short token  |
 |                 |                            v                                   |
 |                 |               CREDENTIAL + COST GATEWAY (Phase 3, loopback)    |
 |                 |               real model keys, max_cost_usd, spend -> costUsd  |
 |                 |                            |                                   |
 |                 v                            v                                   |
 |        PUSH/PR LEG (Phase 2)          model APIs (Anthropic, OpenAI, ...)        |
 |        GitHub App token, 1 h, per repo, via credential helper                    |
 +-----------------|----------------------------------------------------------------+
                   v
             GitHub: bot branch -> PR (App-authored) -> rulesets + checks -> merge

 LAPTOP (local dev)
   git pull/push of Skilled + BOT.md + bots/   <== git is the only sync channel ==>
   bots for this bot set disabled locally (one active host per bot)
   Skilled on the host pinned to a release tag, updated with /doctor:update,
   then a phone re-approve that re-pins definition + skill digests
```

Later stages (Phase 4, only if team or untrusted input demands it):

```text
 HYBRID                                         PER-RUN SANDBOX
 +------------------------------+               +------------------------------+
 | CONTROL PLANE SERVICE        |               | CONTROL PLANE SERVICE        |
 | state root as a DB, queue,   |               | (as left) + sandbox broker   |
 | CAS lease with fencing token,|               +--------------+---------------+
 | channels, approvals, gateway |                              |
 +------+---------------+-------+                 per run: E2B / Daytona VM from
        |               |                         a snapshot, fresh clone,
  cloud executor   Mac registered executor        egress allowlist, no keys inside,
  (VM worker)      (bridge daemon, Keychain       gateway token + App token only
                    auth stays on the Mac)
```

### 4. Phased rollout with entry and exit criteria

| Phase | What | Entry criteria | Exit criteria |
|---|---|---|---|
| 0 (optional) | Keep the laptop as the bots host. Move PR-only bots to a hosted scheduled task if they must run with the laptop shut. | None | Each moved bot has produced one PR on a `claude/`-style branch, and its laptop schedule is disabled. |
| 1 | One always-on host, Mac mini or Linux VM (operator choice), with outbound channels, the tunnel for WhatsApp and intake, a pinned Skilled tag, and one active host per bot. | The operator picks the variant. For the VM: env-form keys for every executor kind in use, and a decision on API key versus `setup-token`. | For 7 days, every scheduled bot fires once on the host and zero times on the laptop. A phone approval round-trips. A restart loses no pending question. A health probe makes a real model round trip per executor. |
| 2 | Push and PR leg, approval hardening, cost capture. | Phase 1 exit. A GitHub App installed on the target repos with `contents` and `pull_requests` write, and rulesets on protected branches. | An unattended run opens an App-authored PR. A token is never stored in the clone's remote. A re-used or argument-mismatched approval is refused in a test. A skill update triggers a phone re-approve that re-pins. Run records carry a non-null `costUsd` for at least the Claude kind. |
| 3 | Credential and cost gateway; team roles and per-approver audit if more than one person approves. | Phase 2 exit. Per-run spend data from at least 2 weeks to set `max_cost_usd`. | No executor process env holds a real model key. A run over its cap is stopped by the gateway. Every approval record names its actor. |
| 4 (conditional) | Hybrid control plane, then a per-run sandbox. | A named need: team failover, more concurrency than one host serves, or untrusted input (public issues, external webhooks). | A failover drill: the second host takes the lease with fencing, with no double fire. For sandboxes, an exfiltration test against the egress allowlist. |

### 5. Effort and risk summary

| Component | Effort (inferred) | Main risk | Mitigation |
|---|---|---|---|
| Mac mini variant | About 0 days plus hardware (price UNKNOWN) | Home power and uplink outage | UPS, outage alert on the operator's phone (inferred) |
| Linux VM variant | 1 to 3 days, about €17 a month | Keys on a rented host | Encrypted volume now, gateway in Phase 3 |
| Push and PR leg | 3 to 5 days | Wrong-repo or force push | 1-hour per-repo App token, rulesets |
| Approval hardening | 2 to 3 days | A replayed or mis-bound approval | `argsDigest` plus one-time nonce |
| Cost capture | 2 to 4 days | Unbounded spend | Fold into the gateway cap |
| Gateway | 1 to 2 weeks | Another service to run | Loopback-only, fail closed |
| Team roles and audit | About 1 week | Ungraded approvers | Per-kind approver lists |
| Hybrid control plane | 3 to 6 weeks | Distributed-state bugs | Only on a named need |
| Per-run sandbox | 6 weeks or more | Cost and operator time | Only for untrusted input |

Every effort figure is inferred from file sizes in iteration 9, not measured.

### 6. Open UNKNOWNs that would change the ranking

1. **Whether Anthropic allows a subscription `setup-token` on an always-on personal server.** If not, rank 7 moves into Phase 1 for every host and API-key spend rises. Next step: written confirmation from Anthropic support.
2. **Real per-run cost.** `costUsd` is null, so the $0.60 to $1.20 estimate is inferred. If runs cost much more, rank 6 (the gateway cap) moves above rank 4.
3. **The operator's Phase 1 choice.** Mac mini versus Linux VM is a preference trade: effort and auth on one side, cost and reliability on the other. The Mac mini price was not fetched.
4. **Team need.** If a second approver arrives soon, rank 10 moves into Phase 2.
5. **Untrusted input.** If bots will act on public issues or external webhooks, the sandbox (rank 12) and egress allowlist move earlier.
6. **Bounded, not ranking-changing:** the Copilot branch prefix, re-running checks from GitHub Mobile, and OpenMA user cron automations.

### 7. "Claude duet"

Claude Duet is a real Anthropic product, a proactive personal and business agent. It runs in a cloud VM with its own browser, is phone-first, sends a morning brief, checks connected apps on a schedule, and asks before important actions. It is not a coding agent [SOURCE: https://claude.com/en/resources/articles/claude-duet]. For the operator's ask, it sets the experience target, not the architecture: always on with the laptop shut, scheduled check-ins, results and approval questions on the phone, and asking before acting. The cloud-run coding analog is Claude Code cloud sessions plus cloud scheduled tasks [SOURCE: https://code.claude.com/docs/en/routines]. Phase 1 with outbound chat channels gives bots the Duet experience. Phase 2 adds the coding-agent half: App-authored PRs that the operator merges from GitHub Mobile. Which of the two products the operator meant stays an inference, because the operator has not been asked.

## Questions Answered

- Q5: How do approvals from phone and messaging channels, local-cloud sync with Skilled, and multi-user or team use work, and what is the ranked recommendation with architecture sketch, phased rollout, effort and risk?

## Questions Remaining

- None of the five key questions remain open. The UNKNOWNs in Findings 6 are follow-ups for the operator or a build phase, not research gaps.

## Ruled Out

- No new approaches were ruled out this iteration. The earlier ones are restated in Findings 2: GitHub Actions as the host, a durable workflow engine now, serverless as required, and hosted products as a full replacement.

## Dead Ends

- None new.

## Edge Cases

- Ambiguous input: "Claude duet" could mean the Duet app or Claude Code cloud. Both are covered in Findings 7.
- Contradictory evidence: Mac mini versus Linux VM, kept as an operator choice inside rank 1.
- Missing dependencies: the Mac mini price was not fetched, and is marked UNKNOWN.
- Partial success: none.

## Sources Consulted

- research/research.md and iterations/iteration-001.md to iteration-009.md (evidence base)
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476, isolation.ts:46, answer.ts:28, skills.ts:161, approval.ts:5, state-root.ts:117, event-intake.ts:42, installer.ts:487, channel-approval.ts:5
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:157
- grep for push and PR calls in system-skilled-bots/runtime/lib (zero hits)

## Assessment

- New information ratio: 0.71. Of 7 finding groups, 3 are new: the citation re-check, the architecture sketch and the per-phase entry and exit criteria. The other 4 are partly new, because the ranking, the effort and risk table, the UNKNOWNs and the Duet note restructure earlier evidence. (3 + 0.5 × 4) / 7 = 0.71. The +0.10 simplicity bonus is withheld because most of the content is synthesis of earlier findings.
- Questions addressed: Q5.
- Questions answered: Q5.

## Reflection

- **What worked:** the re-check of anchors before ranking took one call and confirmed the load-bearing claims, including the zero-hit push grep that rank 4 rests on.
- **What did not work:** two earlier citations were off by one line (answer.ts and skills.ts). It is harmless, but synthesis should cite the corrected lines.
- **What I would do differently:** fetch the Mac mini price and ask the operator about "Claude duet" earlier, so the Phase 1 choice and the product reading carry less inference.

## Recommended Next Focus

Research is complete. The next step is the workflow's final synthesis, then a build packet for Phase 1 once the operator picks the Mac mini or Linux VM variant. Push the subscription-terms question (UNKNOWN 1) to Anthropic before Phase 1 on a VM.
