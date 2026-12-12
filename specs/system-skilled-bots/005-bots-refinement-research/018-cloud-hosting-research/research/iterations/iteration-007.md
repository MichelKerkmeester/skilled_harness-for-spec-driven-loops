# Iteration 7: Q5 part 2, local-cloud sync and team use

## Focus

Q5 part 2: how `BOT.md`, `bots/` and the Skilled tree reach a remote host and stay current, how the definition-approval hash behaves there, which state splits between git and the user-level state root and must never sync, what happens when local and cloud both run the same bot, and how multi-user or team use would work (roster roles, per-member credentials and cost attribution, tenancy and audit in the reference repos). GitHub Mobile PR review, left open by iteration 6, was checked as a side action. Q5 is not closed here; iteration 10 closes it.

## Actions Taken

1. Read the definition-approval module, the state-root layout, identity resolution, the run lease and the roster code in `.skilled/skills/system-skilled-bots/runtime/lib/`.
2. Read the `system-skilled-doctor` skill and the `/doctor:install`, `/doctor:symlink` and `/doctor:update` command docs for how Skilled itself is put into and kept current in a project repo.
3. Grepped five reference repos (background-agents/Open Inspect, open-managed-agents, omnigent, trueforge, useagent) for tenancy, roles and audit, then read Open Inspect's RBAC, teams and audit migrations and its trigger actor attribution.
4. Fetched the GitHub Mobile docs page for PR review and approval.

## Findings

1. **Definition approval is per host by design.** An unattended run (scheduled fire, queued request, resume) runs only bytes an operator approved: a hash of `BOT.md`, the bot's `AGENTS.md` and `bots/config.json`, kept under the user-level state root, written only on install, enable or a manual run [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:4] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:27]. A refusal is `definition-unapproved` or `definition-drifted` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:42]. So a `git pull` that changes a definition on a cloud host makes that host's unattended runs refuse until an operator re-approves there. This is the right safety property for git-as-source-of-truth: a pushed edit can never silently change cloud behaviour. The gap is that re-approval today needs an operator act on the host itself (install, enable or manual run); a remote deployment needs a "re-approve from phone" path that shows the new digest and binds the answer to it [INFERENCE: approval.ts lines above plus iteration 6 finding on argument-digest binding].
2. **Approvals record the act, not the person.** `approvedBy` is `install | enable | manual-run`, with no actor field [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:38]. Needs-you answers do carry an actor, and an answered item with no actor is refused as torn [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:193]. For team use the definition approval needs an approver identity too [INFERENCE].
3. **The state-root split already defines what must never sync.** Everything a run must not write (requests, leases, switches, needs-you items, run records, install records, receipts, routines, memory, secrets) lives in a user-level root outside every checkout; only harmless run evidence (ledgers, logs, transcripts) lives in the gitignored `.skilled/skills/.state/` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:133]. The root resolves as the pinned `SKILLED_BOTS_STATE_ROOT` of an installed job, else `bots/config.json` `stateRoot`, else `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:115]. Rule for cloud: git carries `BOT.md`, `bots/` and the Skilled tree; the user state root (approvals, roster `operators.json`, channel links, secrets, leases, queues) stays per host and is never synced or committed, because each item is a per-host trust or liveness fact [INFERENCE: state-root.ts header].
4. **Local and cloud resolve the same identity but separate state.** Every label, queue, lease and state folder is keyed by repository identity, from the job pin, `bots/config.json`, env or the origin remote [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/identity.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/identity.ts:20]. Two hosts cloning the same repo therefore share an identity but not a state root, so each has its own queue, its own needs-you items and its own lease. An item parked on the cloud host cannot be answered into the laptop's run and the reverse [INFERENCE: findings 3 and 4].
5. **The lease is single-host, so both hosts would fire the same bot.** The run lease is the deep-loop loop lock keyed by bot, repository and spec target, reclaimed by pid, start token, nonce and a heartbeat (10-minute TTL, 15-second refresh) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:170]. Reclaim eligibility is a dead or unreadable local pid [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/atomic-state.ts:161]. Pids mean nothing across hosts and the lease file sits in a non-shared state root, so a bot scheduled on both laptop and cloud runs twice, with two branches or two chat posts. Mitigation options, cheapest first: (a) one active host per bot, enforced by operator discipline plus a status warning when the same identity reports schedules on two hosts; (b) a host-owner field per bot in an operator-only place (not `bots/config.json`, which a run can edit, see [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:41]); (c) a remote lease such as a git ref or a tiny control-plane row with compare-and-swap. Recommendation: (a) at phase 1, (c) only if teams need failover [INFERENCE].
6. **Skilled reaches a project repo through the doctor, release-pinned.** `system-skilled-doctor` owns installing, linking a local Skilled checkout, updating to a newer release and vendored copies with overlays [SOURCE: .skilled/skills/system-skilled-doctor/SKILL.md:23]. `/doctor:symlink` links runtime entries from a manifest through a symlink engine with check, link and unlink targets [SOURCE: .skilled/commands/doctor/symlink.md:26] [SOURCE: .skilled/commands/doctor/symlink.md:49]. `/doctor:update` is release-aware with check, align, apply, rollback and record-base (`--release=<tag>` or `--pin=<full-sha>`), stable tags only by default [SOURCE: .skilled/commands/doctor/update.md:3] [SOURCE: .skilled/commands/doctor/update.md:43] [SOURCE: .skilled/commands/doctor/update.md:80]. For a cloud host the safe pattern is a vendored copy pinned to a release tag inside the project repo (or a host-local clone of Skilled at a tag plus `/doctor:symlink`), updated by `/doctor:update` on the host and never by a bot run. A symlink to the laptop's checkout path cannot exist remotely [INFERENCE].
7. **Install also records skill digests.** The installer records the definition digest and the digest of each skill body the definition names, read from the Skilled tree at install [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:444]. Whether a later Skilled update that changes those skill bodies refuses an unattended run, or only reports drift, is UNKNOWN (not read this iteration). It decides whether a Skilled update on the cloud host also needs re-approval.
8. **The bots roster has no role ladder.** `operators.json` holds one owner and any members, and both map to `approver` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:29] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:102]. There is no viewer, no per-bot or per-kind grant and no second approver. Open Inspect ships built-in owner, administrator, member and viewer roles with a role-permission table [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/d1/migrations/0071_rbac_foundation.sql:11], and UseAgent uses owner, admin and member [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/frontend/app/(workspace)/settings/team-api.ts:11].
9. **Open Inspect's team model is the closest reference.** Teams have lead or member roles (optionally synced from GitHub teams), per-team repository grants, per-team Slack or Linear channel bindings, per-team encrypted secrets, session collaborators, and sessions and automations owned by a team with team, workspace or private visibility [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/d1/migrations/0083_teams.sql:18] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/d1/migrations/0083_teams.sql:54]. For bots the minimum equivalent is a per-bot owner plus allowed approvers per action kind in the roster, not a full team table [INFERENCE].
10. **Attribution splits person versus bot.** Open Inspect opens PRs with the prompting user's OAuth token when the user has a linked GitHub account (`person`), while PRs an automation's own prompt opens are the App's (`bot`) [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/shared/src/triggers/types.ts:177]. It also keeps per-member personal access tokens [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/web/src/hooks/use-personal-access-tokens.ts:30]. Combined with iteration 5 (executor CLIs run on per-person subscriptions), team bots should run on the bot owner's executor credential, so cost is attributed per bot owner, and shared subscription logins across members should be avoided [INFERENCE: this finding plus research.md Q4 section].
11. **Audit and tenancy in the references.** Open Inspect writes `authorization_audit_events_v2` rows with principal kind, actor snapshots, action, resource, reason code and result [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/d1/migrations/0072_rbac_audit_fidelity.sql:3]. open-managed-agents shards storage by tenant keyed on workspace id [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/scripts/migrate-work-publications.ts:76]; omnigent scopes preferences by authority, user and workspace [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/omnigent/preferences.py:32]; TrueForge's caller identity carries tenant id, subject and roles [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/python/trueforge_sdk/src/trueforge_sdk/types/me.py:19]. Bots' tenancy unit is the repository identity inside one OS user's state root, so team use on one host means one shared service user whose roster lists members. Multi-tenant hosting (many unrelated teams on one host) is out of reach without a control plane and should not be a goal [INFERENCE: finding 3 plus these sources].
12. **GitHub Mobile.** The docs page lists reading, reviewing and collaborating on PRs, editing files in PRs, notification triage, push on mention and assigning issues to Copilot [SOURCE: https://docs.github.com/en/get-started/using-github/github-mobile]. It does not say whether approve or merge is available; that stays UNKNOWN from this source. Because bots never push or open PRs (iteration 2), GitHub Mobile is only relevant if a later phase adds PR output.

## Ruled Out

- Syncing the user state root between hosts (rsync, Syncthing, a shared volume): it would copy approvals, secrets and channel links across trust boundaries and still not fix pid-based leases [INFERENCE: findings 3 and 5].
- Putting host ownership or approvals into `bots/config.json` or git: a run with checkout write access can edit them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:41].

## Dead Ends

- None definitive.

## Edge Cases

- Ambiguous input: "keep in sync" read as git for definitions and the doctor for Skilled; state sync deliberately excluded.
- Contradictory evidence: none.
- Missing dependencies: GitHub Mobile approve or merge not stated on the fetched page; skill-digest drift behaviour not read.
- Partial success: Teams approvals still not covered.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/{approval,state-root,identity,runner,channel-link,needs-you,installer}.ts
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/atomic-state.ts
- .skilled/skills/system-skilled-doctor/SKILL.md; .skilled/commands/doctor/{install,symlink,update}.md
- Reference repos: background-agents (0071, 0072, 0083 migrations, triggers/types.ts, PAT hooks), open-managed-agents, omnigent, trueforge, useagent
- https://docs.github.com/en/get-started/using-github/github-mobile

## Assessment

- New information ratio: 0.83 (10 of 12 findings fully new, 2 partially new)
- Questions addressed: Q5 (part 2)
- Questions answered: none (Q5 closes in iteration 10)

## Reflection

- What worked and why: reading the module headers of approval.ts and state-root.ts gave the design intent directly, which answered the sync rule without inference chains.
- What did not work and why: the GitHub Mobile overview page is too general to settle approve or merge.
- What I would do differently: read the installer's skill-digest check path to close finding 7.

## Questions Answered

None. Q5 stays open until iteration 10.

## Questions Remaining

- Q1 (Claude Duet confirmation per strategy), Q5 synthesis: ranked recommendation, architecture sketch, phased rollout, effort and risk.
- Does skill-digest drift refuse unattended runs? Does GitHub Mobile allow approve and merge?

## Recommended Next Focus

Q5 part 3: assemble the ranked recommendation, architecture sketch (one Linux host, git-synced definitions, per-host state root, one active host per bot, phone re-approval bound to the definition digest), phased rollout with effort and risk. Close the two UNKNOWNs above with one narrow read each.
