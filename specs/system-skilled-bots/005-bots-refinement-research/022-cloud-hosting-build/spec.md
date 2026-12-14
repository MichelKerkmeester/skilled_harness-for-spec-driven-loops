---
title: "Feature Specification: Cloud hosting build for system-skilled-bots"
description: "Bots runs only on one laptop, never pushes or opens a pull request, and logs its executors in through the macOS Keychain. Fifteen phases move it onto one always-on Linux VM with headless logins, cost capture, push-and-PR on GitHub App tokens, vendor sandbox delegation and the hardening and team stages that follow."
trigger_phrases:
  - "cloud hosting build phase parent spec"
  - "bots on one linux vm"
  - "bots push and pull request build"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned fifteen phases and the build loop from the cloud hosting research"
    next_safe_action: "Run the loop: build-001, build-002, build-003 and build-006 are ready first"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Cloud hosting build for system-skilled-bots

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-skilled-bots/005-bots-refinement-research |
| **Predecessor** | 018-cloud-hosting-research |
| **Successor** | None |
| **Handoff Criteria** | Every child is merged into this checkout, the whole bots vitest suite, the bots-tui cargo test and clippy pass here, and `validate.sh --strict --recursive` prints `RESULT: PASSED` on every line |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
system-skilled-bots has the triggers, chat approvals and inbox of a hosted coding agent, but it runs only on one laptop, stops when the lid closes, never pushes a branch or opens a pull request, and logs three of its executors in through the macOS Keychain. Its run records hold no cost, so a move to metered billing would be blind. The cloud hosting research (`../018-cloud-hosting-research/research/research.md`) ranks twelve recommendations in five waves to close that gap.

### Purpose
Bots keeps working with the laptop shut on one always-on Linux VM, delivers its code work as App-authored pull requests, records what every run cost, and has a built, switched-off path for each later stage the research makes conditional.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level besides the decision record, the goal and the loop table. All detailed planning, task breakdowns, checklists and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Every recommendation in the research's ranked table, ranks 1 to 12, in its wave order: a vendor sandbox spike, Keychain-free executor logins, cost capture, the Linux host move with intake ingress, the host deploy routine, push-and-PR on GitHub App tokens, vendor sandbox delegation, approval narrowing, the credential gateway with an egress allowlist, team roles, the shared state lease with an executor bridge, and own per-run sandboxes.
- Code that builds and tests on the laptop with no VM, account or spend: fake vendor CLIs, a loopback fake GitHub API, fake upstream model APIs, a platform stub, fake `systemctl` and `loginctl`, golden units and the existing CI `systemd-analyze` job.
- The wave 4 stages (ranks 10, 11 and 12) built switched off, so the operator's named trigger turns them on.

### Out of Scope
- Every operator-only action: buying the VM, installing a GitHub App, accepting terms, entering secrets, and any spend. They are listed under Operator Actions below with what each unblocks.
- The eliminated alternatives in the research: GitHub Actions as the host, hosted products as a full replacement, serverless as the main host, a durable workflow engine, syncing the state root, ownership in git, proxying a subscription token, Remote Control behind a gateway, Telegram webhooks, signed buttons as the main defence, fine-grained PATs, porting the reference automation rules, and hardening every remote answer.
- Any bypass or skip-permission mode for any executor.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs` and its fakes | Create | 001 | The vendor sandbox spike harness |
| `runtime/lib/setup-steps.ts`, `installer.ts`, `dispatch.ts`, cli-claude-code and cli-codex SKILL.md | Modify | 002, 004 | Login probes, metered-key guards, host check, auth policy text |
| `runtime/lib/run-cost.ts`, `runner.ts` | Create, Modify | 003 | Cost capture |
| `runtime/lib/delivery.ts`, `systemd-render.ts`, `plist-render.ts`, `tests/fixtures/systemd/` | Modify, Create | 004, 010, 014 | Chat delivery off macOS and the `tunnel:intake`, `gateway` and `bridge` jobs |
| `runtime/lib/host-deploy.ts`, `state-root.ts`, `.skilled/bin/bots.cjs` | Create, Modify | 005, 006, 014 | `bots host`, `bots git-credential`, `bots bridge` |
| `runtime/lib/github-app.ts`, `git-credential.ts`, `pull-request.ts` | Create | 006, 007 | Tokens, the credential helper, push and pull request |
| `runtime/lib/delegate.ts`, `event-intake.ts` | Create, Modify | 008 | Vendor sandbox delegation and its intake mapping |
| `runtime/lib/needs-you.ts`, `answer.ts`, `approval-ladder.ts`, `channel-link.ts`, `approval.ts` | Modify | 009, 012 | Approval narrowing and team roles |
| `runtime/lib/gateway.ts`, `egress.ts` | Create | 010, 011 | Credential and cost gateway, egress proxy |
| `runtime/state-service/`, `runtime/lib/shared-lease.ts`, `bridge.ts` | Create | 013, 014 | Shared lease service and executor bridge |
| `runtime/lib/sandbox*.ts` | Create | 015 | Own per-run sandboxes |
| `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `ARCHITECTURE.md` | Modify | 002 to 015 | The runbook, user-facing switches and trust boundaries |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-vendor-sandbox-spike/ | Wave 0, rank 7 spike (S): a harness that starts a `claude --cloud`, Codex cloud or scheduled-task run and maps its id and completion, against fake CLIs | Pending |
| 2 | 002-headless-executor-logins/ | Wave 1, rank 3 (S): Keychain-free logins, a round-trip probe per executor, metered-key guards, amended auth policy text | Pending |
| 3 | 003-run-cost-capture/ | Wave 1, rank 6 (M): `costUsd` from executor usage output, a dated price table | Pending |
| 4 | 004-linux-host-move/ | Wave 1, ranks 1 and 4 (S each): chat delivery off macOS, the `tunnel:intake` job, a host check, the Linux VM runbook | Pending |
| 5 | 005-host-deploy-routine/ | Wave 1, rank 5 (S): `bots host redeploy` and an active or standby host role | Pending |
| 6 | 006-github-app-tokens/ | Wave 2, rank 2 (M, first half): one-hour, one-repository App tokens through a git credential helper | Pending |
| 7 | 007-push-and-pr-step/ | Wave 2, rank 2 (M, second half): push the bot branch and open one App-authored pull request | Pending |
| 8 | 008-vendor-sandbox-delegate/ | Wave 2, rank 7 (M): an opt-in delegated executor for Claude Code cloud and Codex cloud, closed through intake | Pending |
| 9 | 009-approval-narrowing/ | Wave 3, rank 9 (M): argument digest and one-time nonce for actions with no later gate | Pending |
| 10 | 010-credential-gateway/ | Wave 3, rank 8 (M, first half): loopback key and cost gateway with short-lived run tokens | Pending |
| 11 | 011-egress-allowlist/ | Wave 3, rank 8 (M, second half): a loopback CONNECT proxy that allows listed domains only | Pending |
| 12 | 012-team-roles/ | Wave 4, rank 10 (M): per-bot owners, per-kind approvers, an actor on every approval; default off | Pending |
| 13 | 013-shared-state-lease/ | Wave 4, rank 11 (L, first half): a SQLite lease service with compare-and-swap and fence tokens; default off | Pending |
| 14 | 014-executor-bridge/ | Wave 4, rank 11 (L, second half): a registered machine claims ready runs over an outbound connection; default off | Pending |
| 15 | 015-own-run-sandboxes/ | Wave 4, rank 12 (L): a sandbox provider interface, a local fake, E2B and Daytona adapters; default off | Pending |

### Phase Transition Rules

- Each phase MUST pass `validate.sh --strict` in its own worktree before its review starts
- A phase starts only after every phase in its `after` column in `loop.md` has merged into this checkout
- Each phase leaves the bots runtime vitest suite green, and the deep-loop suite where it touches dispatch or leases
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

The rows follow the dependency edges in `loop.md`, not the folder order, so four phases (001, 002, 003 and 006) can start at once.

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-vendor-sandbox-spike | 008-vendor-sandbox-delegate | The harness reports id, url and completion for both vendors against the fakes, and its field mapping is written | 001's success criteria hold and its test file prints 0 failed |
| 002-headless-executor-logins | 004-linux-host-move, 010-credential-gateway, 012-team-roles | Each executor kind has a probe, and metered keys are refused unless chosen | 002's acceptance rows are Met |
| 003-run-cost-capture | 004-linux-host-move, 010-credential-gateway | Run records carry a cost or a named null | 003's acceptance rows are Met |
| 004-linux-host-move | 005-host-deploy-routine, 008-vendor-sandbox-delegate | Delivery works off macOS, `tunnel:intake` renders, the host check runs | 004's acceptance rows are Met |
| 005-host-deploy-routine | 009-approval-narrowing | Redeploy reinstalls only drifted bots, standby fires nothing | 005's acceptance rows are Met |
| 006-github-app-tokens | 007-push-and-pr-step | Tokens mint against the fake and reach git only through the helper | 006's acceptance rows are Met |
| 007-push-and-pr-step | 009-approval-narrowing, 015-own-run-sandboxes | An opted-in run opens one App-authored pull request | 007's acceptance rows are Met |
| 009-approval-narrowing | 012-team-roles | Reused and mismatched approvals are refused | 009's acceptance rows are Met |
| 010-credential-gateway | 011-egress-allowlist | No routed child holds a real key; caps stop runs | 010's acceptance rows are Met |
| 011-egress-allowlist | 015-own-run-sandboxes | Routed children reach listed hosts only | 011's acceptance rows are Met |
| 012-team-roles | 013-shared-state-lease | Per-kind approvers work and schema 1 is unchanged | 012's acceptance rows are Met |
| 013-shared-state-lease | 014-executor-bridge | Two simulated hosts never run one bot at once | 013's acceptance rows are Met |
| 014-executor-bridge | 015-own-run-sandboxes | A registered machine runs claimed work under its fence | 014's acceptance rows are Met |
<!-- /ANCHOR:phase-map -->

---

## OPERATOR ACTIONS

These are not loop items. Each one needs the operator's account, money, secret or judgement. The children build and test against stubs and fakes until then, and a child task that needs one is marked `[B]` with its id.

| ID | Action | Unblocks | Until then the children |
|----|--------|----------|-------------------------|
| OA1 | Rent one always-on OVHcloud VPS (D014; the research's example was a Hetzner CPX22 at about EUR 16.99 a month), with an encrypted disk, SSH keys only and zero inbound ports. The coordinator compares OVHcloud's current plans with the operator once 004 and 005 are built | The live soak of 004 and 005 | Test with a platform stub, fake `systemctl` and `loginctl`, golden units and the CI `systemd-analyze` job |
| OA2 | On the VM: install Node, cloudflared and signal-cli, clone the repository, pin Skilled with `/doctor:update`, run `loginctl enable-linger`, set the laptop to `bots host role standby`, then run the 7-day soak and the reboot drill | Answers open question 3 and closes wave 1 | Leave the soak and drill as named checks in the 004 runbook |
| OA3 | Mint `claude setup-token` and store it in the VM's bots vault; log Codex in by device code or a copied `auth.json`; give pi its keys as host environment variables. The one-year `setup-token` is inference-only and cannot start or control Claude cloud sessions (the `user:sessions:claude_code` scope is capped at 30 days; Claude Code docs, self-hosted environments testing, "Ephemeral CI runners"), so delegation from the VM (008) also needs an interactive `claude auth login` renewed within 30 days | Live executor probes (002); Claude delegation from the VM (008) | Probe fake executors with an empty HOME |
| OA4 | Ask Anthropic whether one operator's `setup-token` on an always-on personal host is permitted (open question 2) | Whether the setup-token path stays the default or every Claude run moves to API keys | Keep the setup-token path for a one-operator host and the API-key path behind `--metered` |
| OA5 | Create a GitHub App with `contents` and `pull_requests` write (and checks read), install it on the target repositories, store its private key in the VM vault, and set branch rules | Live pushes and pull requests (006, 007) | Mint and push against a loopback fake API and a local bare remote |
| OA6 | Run the 001 harness with `--live` once per vendor (plan usage), record the result in `decision-record.md`, and set `delegate.enabled` only if it passed. For Codex this needs either a release from before 2026-12-02 (the harness's `codex cloud` adapter) or the `codex exec --cloud` surface 008 targets; record which, what `claude --cloud --output-format json` prints at start, and that the real Claude CLI accepts `--cloud=<task>` | Turning on delegation (008); answers open question 5 | Build delegation default-off against the 001 fakes |
| OA7 | Give the named tunnel a hostname for intake and register a GitHub webhook with its secret | GitHub event triggers on the VM and the pull-request callback for 008 | Test intake with fixture events on loopback |
| OA8 | Decide whether bots will act on untrusted input (open question 7) | Turning on the egress allowlist (011) and own sandboxes (015) | Build both default-off |
| OA9 | Decide whether a second approver is coming or a failover need exists (open question 8) | Turning on team roles (012), shared mode (013) and the bridge (014) | Build all three default-off |
| OA10 | Open an E2B or Daytona account and store its key in the vault (spend) | Live sandbox adapters (015) | Test against a local fake provider and loopback fakes of both APIs |
| OA11 | Choose API keys for an executor and enable metered billing (spend) | Live gateway use (010) | Test the gateway against a fake upstream |
| OA12 | Register the Mac as a bridge with `bots bridge register` | Live bridge runs (014) | Simulate the second machine in one test process |

---

## FOLLOW-UPS

None yet. The loop's no-progress exit writes every open item and finding here, one line each with its loop item id. One known follow-up from the research is outside this build: a phone re-approve for definition and skill drift, named in rank 9 as later work.

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Answered 2026-12-12: "Claude duet" means Claude Code cloud sessions plus scheduled tasks (the research's open question 1), so 001 and 008 target `claude --cloud`, the scheduled-task API trigger and Codex cloud tasks (`codex cloud exec` in the 001 spike; `codex exec --cloud` in 008, since OpenAI retired `codex cloud` on 2026-12-02).
- Does Anthropic permit one operator's `setup-token` on an always-on host? UNKNOWN; OA4.
- Does the systemd path work end to end on a real VM? UNKNOWN; OA2's soak and reboot drill.
- Which executors report usage in machine-readable output? Partly known; 003 lists them and leaves the rest `unreported`.
- What does a run really cost? Two weeks of 003 data after the move; it sets the `maxCostUsd` values 010 enforces.
- No recommendation was left out: all twelve ranks are planned. Ranks 10, 11 and 12 are built switched off, a deviation the decision record explains (D011).
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md, acceptance-criteria.md and goal.md
- **Operator decisions**: See `decision-record.md`
- **Goal and loop**: See `goal.md` and `loop.md`
- **Source research**: See `../018-cloud-hosting-research/research/research.md`
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

- The phase parent tracks fifteen child phases that plan all twelve ranked recommendations of the cloud hosting research, and the loop in `loop.md` builds, reviews and merges each one in dependency order.
<!-- /ANCHOR:requirements -->
