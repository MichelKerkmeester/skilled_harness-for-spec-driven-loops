# Iteration 2: Q2, which parts of system-skilled-bots assume the local machine

## Focus

Q2: map each part of `.skilled/skills/system-skilled-bots/` that assumes a local machine. The parts are the bot definitions, schedules, the drain, listeners, the daemon, the tunnel, intake, needs-you and the inbox, executor dispatch and auth, the vault, the state root and leases, delivery, worktrees and git, and the TUI. Each gets a verdict: portable as-is, needs an adapter, or must be replaced. The comparison target is the hosted pattern from iteration 1: a per-task VM, a fresh clone, PR approval, and proxy or env secrets.

Interpretation chosen: "remote" means one always-on Linux host or container first, and a per-task ephemeral sandbox second. The verdicts name which of the two they hold for when it matters.

## Actions Taken

1. Read the prompt pack, the strategy questions, iteration 1 and `research.md`, so the work does not repeat.
2. Grepped `ARCHITECTURE.md` for local-machine signals (launchd, systemd, tunnel, keychain, loopback, worktree, state root) and read its sections on the state root, the launchd jobs, the queue, the vault, channels and the TUI.
3. Read the runtime modules behind each claim: `state-root.ts`, `secrets.ts`, `delivery.ts`, `isolation.ts`, `host-tools.ts`, `plist-render.ts`, `installer.ts`, `systemd-render.ts`, `run-control.ts`, `event-intake.ts`.
4. Read the executor environment allowlist in `system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`, which decides what auth reaches an executor child.
5. Grepped the bots runtime for any `git push`. It found none.

## Findings

1. **Bot definitions are portable as-is.** A bot is `bots/<id>/BOT.md` plus a shared `bots/config.json` in the repository, so it travels with any clone. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:24] The run model is one CLI verb, one headless child, one record. It has no in-session state that ties it to a desktop. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:24]

2. **The state root is a per-user local directory, and its concurrency rests on one host's filesystem and process table. It needs an adapter for one host and must be replaced for several.**
   - The root resolves from the `SKILLED_BOTS_STATE_ROOT` pin, else `stateRoot` in config, else `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`, with folders at 0700 and files at 0600. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:117] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:324]
   - Leases are the deep-loop loop lock and record the owner's pid and start token. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:487]
   - Orphan detection reads the dead run's child pid through `processStartToken`, a synchronous `ps`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:17] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:258]
   - On one cloud host, a persistent volume mounted at the pinned root keeps the design as it is. A per-task VM that boots fresh loses the queue, the leases, the run records and the needs-you items unless the root lives outside the VM. The pid-based lease cannot arbitrate between two hosts. [INFERENCE: based on the pid and start-token lease design and the per-task VM pattern in iteration-001 finding 13]

3. **Schedules are launchd jobs, and a Linux systemd path already exists, so an always-on Linux host needs no new code here.**
   - `installer.ts` is the only module that writes `~/Library/LaunchAgents` or calls `launchctl`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:572]
   - Schedule jobs fire `bots run <id> --schedule-index <n>` from calendar entries the cron translator produces. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:578]
   - `defaultSeams` answers the same seams through `systemctl --user` on Linux, rendering `.timer`, `.path` and `.service` units. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:490] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:39] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:595]
   - Verdict: portable to a Linux VM or container that runs a systemd user manager. That systemd `--user` units survive logout without lingering is an inference not checked here. A serverless or managed-scheduler deployment needs an adapter: an external cron that calls the same `bots run --schedule-index` entry. [INFERENCE: the entry point is a plain CLI verb, per ARCHITECTURE.md:578]
   - Job files pin absolute `--repo` and `--skilled-tree` paths plus the state root and identity, so the cloud image needs stable paths. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:585]

4. **The drain has no queue process: a folder watch plus atomic renames. It is portable on one host and must be replaced for a multi-worker cloud.**
   - The queue is sibling folders where every state change is one rename. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:599]
   - launchd watches `requests/inbox/` to wake `bots drain --scheduled`, at most once every 60 seconds. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:579] On Linux the trigger is a `.path` unit. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:278]
   - Concurrency is `drainLanes`, 1 to 8, inside one pass. Worktree bots still share linked `node_modules` and `dist`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:607]
   - Rename atomicity and exclusive-create seen markers hold on a POSIX filesystem, but not on object storage or across NFS clients without care. A fleet of per-task sandboxes would need a real queue (database or managed queue) in front of the runner. [INFERENCE: based on ARCHITECTURE.md:599 and request-record exclusive creation at ARCHITECTURE.md:601]

5. **Telegram and Slack listeners are outbound-only and portable as-is to any always-on host, though not to a scale-to-zero platform.** Telegram uses Bot API long polling and Slack uses Socket Mode over one outbound socket. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:674] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:675] Each listener is a kept-alive job with `RunAtLoad` and `KeepAlive`, holding one listen lease per channel. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:441] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:680] Long polling and sockets need a resident process, so serverless functions would need these transports moved to webhooks, which is a replacement. [INFERENCE: transport shape at ARCHITECTURE.md:674-675]

6. **The Signal daemon needs an adapter. The WhatsApp tunnel is replaceable, and a cloud host simplifies it.**
   - Signal goes through a local `signal-cli daemon --http 127.0.0.1:8080` job, and `signal-cli` and `cloudflared` are host tools found through Homebrew formulae. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:581] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/host-tools.ts:36]
   - In a container the daemon becomes a sidecar on loopback, and the Signal account's linked-device state must persist on the volume. That persistence need is an inference.
   - WhatsApp binds `127.0.0.1:8787`, and a `cloudflared` tunnel job carries the public route. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:582] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:677] On a cloud host with its own ingress, the tunnel can be swapped for a load balancer or HTTPS ingress, since the signature check lives in the listener. The `own` tunnel option already leaves the route to the operator. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:677]

7. **Event intake already has the right cloud shape but lacks a public route. It needs an adapter, ingress only.** `bots intake listen <provider>` is a loopback webhook listener for GitHub, Linear and ClickUp on `127.0.0.1` with `GET /healthz`, default port 47800, and the signing secret comes from the vault at start. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:123] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:45] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:591] The ClickUp poll leg is outbound and portable. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:292] On a laptop, GitHub webhooks need a tunnel that the docs do not provide for intake. A cloud host with ingress removes that gap, so intake is the part that gains most from hosting. [INFERENCE: only the WhatsApp tunnel job exists, ARCHITECTURE.md:582-583, and intake binds loopback, ARCHITECTURE.md:698]

8. **Executor auth assumes a logged-in desktop user. This is the hardest adapter.**
   - The runtime dispatches nine kinds: `native`, `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-cursor`, `cli-devin`, `cli-pi`, `cli-deepseek-harness` and `cli-mistral-vibe`. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11]
   - The child env allowlist admits `HOME`, `USER`, `LOGNAME` and `__CF_USER_TEXT_ENCODING`, with the comment "macOS credential auth for CLI executors (e.g. claude OAuth keychain lookup)". [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:150]
   - Each kind keeps its login in a home folder (`.claude`, `.codex`, `.pi` and so on). [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:132]
   - Pi's llmgateway key may be a `!security` Keychain command, and Vibe's key is read with `find-generic-password`. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:188] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:250]
   - An API-key path exists: the prefixes `ANTHROPIC_`, `OPENAI_`, `CURSOR_`, `LLMGATEWAY_` and `MISTRAL_API_KEY` pass through. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:175]
   - In the cloud, every keychain-backed login must be replaced by env-supplied API keys or a provisioned headless credential file in the container's `HOME`. Subscription OAuth logins tied to one desktop may not transfer, and whether each vendor permits headless subscription use is UNKNOWN. [INFERENCE: based on the allowlist comment and the keychain lookups cited]
   - The `native` kind is refused by posture because its child inherits the full environment. Cloud runs would use `cli-*` kinds only. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:95]

9. **The vault uses the host keychain or a 0600 file and injects secrets as env vars. It needs an adapter to a cloud secret manager.**
   - `secrets.ts` backs onto macOS `security` or Linux `secret-tool`, which needs `DBUS_SESSION_BUS_ADDRESS`, or a 0600 file. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:71] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:85] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:248]
   - A run gets secrets as `SKILLED_BOT_SECRET_*` environment variables. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:658]
   - This is the env-injected model (Devin and Cursor in iteration 1), not the proxy-attached model (Claude cloud). A headless container has no session DBus, so the file backend is the working choice there. A secret-manager backend would be a new `SecretBackend` value. [INFERENCE: based on secrets.ts:71 and iteration-001 finding 13]

10. **Desktop delivery is macOS-only and must be replaced or dropped. Chat delivery is portable.** The delivery channels are `desktop`, `telegram`, `slack`, `signal` and `whatsapp`. The desktop sender is built around `osascript`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:49] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:269] No email channel exists, so email is UNKNOWN or absent rather than local. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:49] The outbound send queue's once-only claim files are state-root files and move with the volume. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:684]

11. **Worktrees and git are local-only, and the push-and-PR leg hosted agents depend on is absent.**
    - `isolation: worktree` creates a numbered tree and branch through sk-git's `worktree-naming.sh`, and links shared paths read from `worktree-session.sh`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:47] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:50] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:523]
    - A grep for `push` or `git push` across `runtime/lib/*.ts` found no push call. Kept worktrees surface their diff stat through `bots runs show`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:102]
    - Verdict: worktree creation is portable to any host with the checkout. A cloud deployment needs a new leg the runtime lacks: push the bot branch with a scoped credential (GitHub App or proxy, per iteration 1) and open a PR as the approval gate. [INFERENCE: grep result plus iteration-001 finding 13]

12. **Needs-you, answers and approvals are file items under the state root, and they already reach the phone through chat.** Items carry their own lock, and their state is derived from file plus clock. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:366] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:644] A parked question sent to a chat is indexed, so a short reply answers it, and only a rostered actor may start a run from chat. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:683] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:700] Verdict: portable as-is with the state root. Phone approval through Telegram or Slack already works and does not depend on the laptop beyond hosting the listener. [INFERENCE: ARCHITECTURE.md:683 and finding 5]

13. **The TUI is a local client of the local CLI and must be replaced, or reached over SSH, for remote state.**
    - `bots-ui` calls only `node .skilled/bin/bots.cjs`, reads no state file, and starts with the repository and Skilled tree as arguments. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:704] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:706]
    - The prebuilt download is a macOS binary. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:719]
    - Because the boundary is a versioned JSON contract over CLI verbs, a remote adapter could forward the same `--json` verbs to an HTTPS API on the host. Running the TUI inside an SSH session needs no change. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:718] [INFERENCE: the boundary is CLI-only, ARCHITECTURE.md:706]

14. **Classification summary.** [INFERENCE: findings 1-13]
    - Portable as-is: BOT.md and `bots/`, run records, needs-you and answers, Telegram and Slack transports, chat delivery, the ClickUp poll.
    - Adapter: the state root (persistent volume), schedules (systemd, already built, or external cron), the drain trigger, the Signal daemon (sidecar), intake (ingress), the vault (file or secret-manager backend), executor auth (API keys or headless credential homes), worktrees (plus a push and PR leg).
    - Replace: desktop `osascript` delivery, the `cloudflared` tunnel where ingress exists, keychain-backed executor logins, pid and start-token leases plus the rename queue (only for multi-host or per-task VMs), and the local TUI binary (only for a remote client without SSH).
    - Consequence: the cheapest remote path is a lift-and-shift of the whole runtime onto one always-on Linux host with a persistent disk, using the systemd seams that exist. The hosted per-task-VM pattern conflicts with the shared state root and pid leases. It fits only if the state root becomes a control-plane service and each run becomes a sandboxed `bots run` job.

## Ruled Out

- Treating systemd support as hypothetical: the Linux seams and unit renderer are built and tagged `[built: other-recommendations]`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:295]
- Looking for an existing push or PR step in the bots runtime: none exists.

## Dead Ends

- None this iteration.

## Edge Cases

- Ambiguous input: "remote" read as one always-on host first and per-task sandbox second. Both verdicts are given where they differ.
- Contradictory evidence: none.
- Missing dependencies: the manual-testing-playbook and feature-catalog were not read. ARCHITECTURE.md and the runtime source were enough for the map. The intake signing check per provider was not verified line by line.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-skilled-bots/ARCHITECTURE.md (sections 1, 2, 4)
- .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts, secrets.ts, delivery.ts, isolation.ts, host-tools.ts, plist-render.ts, installer.ts, systemd-render.ts, run-control.ts, event-intake.ts, posture.ts, dispatch.ts, definition.ts
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts, executor-audit.ts

## Questions Answered

- Q2: answered (findings 1-14).

## Questions Remaining

- Q3, Q4 and Q5.
- Whether systemd user units keep running without login (`loginctl enable-linger`) is open.
- Which executor vendors allow headless subscription auth on a server is open.
- Whether a Signal linked device survives container restarts is open.

## Assessment

- New information ratio: 0.93 (13 of 14 findings fully new; finding 12 partly overlaps iteration 1's approval pattern)
- Questions addressed: Q2
- Questions answered: Q2

## Reflection

- What worked and why: ARCHITECTURE.md carries file:line evidence for each subsystem, so grep-then-verify on a few modules covered the whole map inside budget.
- What did not work and why: there was no single "platform assumptions" list. Keychain use is split between the bots vault and the deep-loop executor allowlist, and only reading `executor-audit.ts` surfaced the auth problem.
- What I would do differently: read `executor-audit.ts` first, because executor auth is the binding constraint.

## Recommended Next Focus

Q3: compare the reference repos (background-agents/Open Inspect, open-managed-agents, useagent, omnigent, trueforge) on control plane, sandbox, triggers and recovery. Check specifically how they replace a file-based state root and pid leases with a shared store, and how they authenticate executor CLIs headlessly. Those two gaps decide between a single-host lift-and-shift and a per-task-sandbox design.
