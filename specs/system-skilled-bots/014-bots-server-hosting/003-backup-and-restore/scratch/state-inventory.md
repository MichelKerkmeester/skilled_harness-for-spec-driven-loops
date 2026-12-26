# State inventory for host backup and restore

Scope is the user-level state root. The decision words mean these things:

- keep means the file comes back as it was
- drop means the file does not come back
- change means the file comes back with a rule applied

A backup refuses to run while this host is active. A backup also refuses
while a run holds a lease. A backup also refuses while a channel listener
runs. The restored host is always standby.

## Identity folders from identityStatePaths

| Path in state root | Decision | Reason |
|---|---|---|
| `<identity>/requests/inbox` | change | A waiting request must not run by itself on the new host. Restore moves each inbox request to quarantine with the reason `restored-waiting`. The report lists each request id. |
| `<identity>/requests/claimed` | change | A claimed request may have started before the backup. Restore moves each claimed request to quarantine with the reason `restored-waiting`. The report lists each request id. |
| `<identity>/requests/tmp` | drop | A file in tmp is a partial write from a writer that stopped. No reader trusts it. |
| `<identity>/requests/done` | keep | A done request records work that finished. Keeping it stops a resent event from running twice. |
| `<identity>/requests/quarantine` | keep | A quarantined request already waits for a person. Restore adds the waiting requests beside it. Status reads the pile by reason. |
| `<identity>/requests/seen` | keep | A seen marker is the idempotency record of an event that was queued once. Dropping it would let a resent event run again. |
| `<identity>/requests/*.owner.json` | drop | An owner sidecar names a drain on the old host. It has no meaning on the new host. |
| `<identity>/leases` | drop | A lease only holds on the one host that took it. Backup excludes the folder. Restore leaves an empty folder. |
| `<identity>/switches` | keep | A disabled or paused or completed switch is the operator decision for a bot. Keeping it keeps the bot stopped on the new host. |
| `<identity>/needs-you` | keep | An open item is a question a person still owes. It runs nothing by itself. Answering it is a fresh operator act on the new host. |
| `<identity>/needs-you/*.lock` | drop | A lock file is a moment in one answer. It carries no decision. |
| `<identity>/records` | keep | A run record is the history every read builds on. |
| `<identity>/installs` | keep | An install record names the bot or job and the executor kinds in use. Restore reads the records for its report. The job files stay on the old host. |
| `<identity>/receipts` | keep | A dispatch receipt is run evidence stored outside the checkout. |
| `<identity>/routines` | keep | Routine state stops a tired bot from firing again without a fresh look. |
| `<identity>/spend-windows` | keep | A spend window is a cap the operator set. Dropping it would lift the cap. |
| `<identity>/memory` | keep | Per-bot memory is knowledge the next run reads. |
| `<identity>/secrets/index.json` | change | The index comes back. Restore lists each keychain-backed name in its report. The name must be set again with `bots secret set`. No value is printed. |
| `<identity>/secrets/*.value` | keep | A file-backed secret value comes back inside the encrypted backup. |
| `<identity>/secrets/index.lock` | drop | A lock file is a moment in one vault write. |
| `<identity>/secrets/owners/<owner>` | change | An owner vault reads like the vault above. File values keep. Keychain names go in the report. |
| `<identity>/proposals` | keep | A proposal waits for a review answer. It runs nothing by itself. |
| `<identity>/conversations` | keep | A conversation file is the transcript of a chat. |

## Shared paths from sharedStatePaths

| Path in state root | Decision | Reason |
|---|---|---|
| `index/status.sqlite` | drop | The status index is a derived database that a live program writes. Backup leaves it out. The first status read rebuilds it from run records. |
| `registered-roots` | drop | The file names checkout paths on the old host. A new host registers its own checkout when a verb runs there. |
| `authority` | keep | The authority record admits result events for the run records that come back. |
| `memory/shared.md` | keep | Shared memory is knowledge every bot reads. |
| `host.json` | change | Restore writes the role standby and drops any shared state section. The name from the backup stays. Becoming active later asks for a typed yes in `bots host role active`. |

## Other folders and files in the state root

| Path in state root | Decision | Reason |
|---|---|---|
| `<identity>/channels/config.json` | keep | Channel config names the networks this host serves. |
| `<identity>/channels/links.json` | keep | A link record ties a chat to the actor who linked it. |
| `<identity>/channels/approvals.json` | keep | The approval index lets a chat answer a prompt it can still see. An answer is a fresh operator act. |
| `<identity>/channels/queue` (state queued) | change | A queued message has not been sent. Restore marks it failed with the error kind `restore-waiting`. It becomes a dead letter the operator can resend. |
| `<identity>/channels/queue` (state sending) | change | A sending message may have landed. Restore marks it unknown with `mayHaveLanded` set. It becomes a dead letter. A resend needs the operator confirmation the dead letter path already asks for. |
| `<identity>/channels/queue` (states delivered or failed or unknown) | keep | A finished entry changes nothing. A failed or unknown entry is already a dead letter. |
| `<identity>/channels/queue/*.claim` | drop | A claim file belongs to a drain pass on the old host. |
| `<identity>/channels/seen` | keep | A seen record stops a replayed inbound message from acting twice. |
| `<identity>/channels/inbound` | keep | An inbound record is a chat fact already received. |
| `<identity>/channels/sent` | keep | A sent record maps a platform message id back to its queue key. |
| `<identity>/channels/listen-*.lease` | drop | A listen lease names a pid on the old host. Backup excludes it. |
| `<identity>/channels/listen-*.health.json` | drop | Listener health is a live reading of the old host. |
| `<identity>/channels/*.lock` | drop | A lock file is a moment in one write. |
| `<identity>/channels/attachments` | keep | An attachment record belongs to a queued or sent message. |
| `<identity>/channels/attachment-notices` | keep | A notice record stops a second warning about the same attachment. |
| `<identity>/channels/matrix` | keep | A sync cursor stops old inbound events from replaying. Code lockout and invite records are operator-visible state. |
| `<identity>/channels/discord-session.json` | drop | A gateway session id resumes a socket on the host that opened it. The next listener identifies afresh. |
| `<identity>/channels/discord-health.json` | drop | Listener health is a live reading of the old host. |
| `<identity>/channels/teams-keys.json` | drop | Cached signing keys are fetched again on first use. |
| `<identity>/channels/webpush` | keep | Subscriptions and refs name endpoints a push can still reach. The signing secret rules from the report still apply. |
| `<identity>/channels/email` | keep | Mailbox tokens live in the state root at mode 0600. They come back inside the encrypted backup. |
| `<identity>/channels/ntfy` | keep | Answer and cursor records stop old inbound messages from replaying. |
| `<identity>/operators.json` | keep | The roster decides who may answer from a chat. Restore prints the roster in its report. A person removed before the backup can return with an old backup. The change command is `bots channel roster add` or `bots channel roster remove`. |
| `<identity>/setup.json` | keep | The setup record says what setup did for this identity. |
| `<identity>/setup.lock` | drop | A lock file is a moment in one setup write. |
| `<identity>/approvals` | keep | An approval digest binds a definition to the checkout it was approved in. A drifted definition still refuses an unattended run. |
| `<identity>/approvals/workflows` | keep | A workflow digest binds a workflow file the same way. |
| `<identity>/grants` | drop | A standing permission or a bypass from the old host must not answer questions on the new host. Restore removes each grant file. The report counts them. |
| `<identity>/grants.lock` | drop | A lock file is a moment in one grant change. |
| `<identity>/grants-history.jsonl` | keep | The history is an audit trail only. It grants nothing by itself. |
| `<identity>/deliveries` | keep | A delivery claim stops a notice from being sent twice. |
| `<identity>/slots` | keep | A slot snapshot records the last fire of a schedule. It stops a missed slot from firing twice. |
| `<identity>/cursors` | keep | A cursor is the last value a bot printed. The next run may read it. |
| `<identity>/drain-backoff.json` | drop | Back-off timing belongs to the drain on the old host. |
| `<identity>/agent-logs` | keep | Job logs are evidence. The status retention pass trims them. |
| `<identity>/generation.json` | keep | The generation stamp tells the status index when its rows went stale. |
| `<identity>/last-chat.json` | keep | The last chat pointer is a convenience for the next chat verb. |
| `<identity>/chains` | keep | Chain progress stops a finished step from running again. |
| `<identity>/fixtures` | keep | A promoted fixture is a reviewed regression case. |
| `<identity>/gateway/endpoint.json` | drop | The endpoint names a gateway process on the old host. |
| `<identity>/gateway/tokens` | drop | A gateway token opens calls for one run on the old host. It must never come back. |
| `<identity>/gateway/spend` | keep | The spend ledger holds the cap a routed request draws on. |
| `<identity>/gateway/runs` | keep | A run ledger entry holds what one request spent. |
| `<identity>/git-tokens` | drop | A run token belongs to one run and names its holder pid on the old host. A new run mints a new token. |
| `<identity>/intake-poll` | keep | A poll cursor stops old webhook events from queueing again. |
| `<identity>/pr-config-baselines` | keep | A baseline holds config hashes a later check reads. |

## What a backup cannot hold

| Thing | Where it lives | How it comes back |
|---|---|---|
| A secret in the macOS keychain | The OS keychain on the old host | `bots secret set <name>` on the new host. Restore prints each name. |
| An executor login | The executor CLI store in the account home folder | The login step for that CLI on the new host. Restore prints each executor kind from the install records. |
| A schedule or a kept-alive job | A launchd job on macOS or a systemd unit on Linux | `bots schedule install <id>` on the new host. Restore prints each id from the install records. |
| A bridge machine token in the keychain | The vault | `bots secret set <name>` plus `bots bridge register <service-url>` again. The secret is in the keychain list when it lived there. |
| A shared state token in host.json | The host file | A fresh host file on the new host. Restore drops the shared state section. |

## Jobs that still write on a standby host

The host role check lives in the runner and in the drain. Other jobs
never read the host file. Each row names the job kind with yes or no.

| Job kind | Writes on standby | Evidence |
|---|---|---|
| A bot schedule fire (unattended run) | Yes for one refusal record. No executor starts. | `runtime/lib/runner.ts` line 2042 reads the host. Line 2045 refuses `host-not-active` on standby for a run that is not manual. |
| A hand run (`bots run`) | Yes | The same check at `runtime/lib/runner.ts` line 2043 covers only runs that are not manual. |
| `drain` (hand drain) | No | `runtime/lib/request-drain.ts` line 747 reads the host. Line 749 refuses `host-not-active` on standby before anything is claimed. |
| `drain` (scheduled drain) | No | `runtime/lib/installer.ts` line 2403 reads the host. Line 2407 refuses `host-not-active` on standby. |
| `listen:<channel>` | Yes | The listener loops in `runtime/lib/channel-*.ts` write seen records and queue entries and never read the host file. The lease is taken in `runtime/lib/channel.ts` line 1150 with no role check. |
| `intake:<provider>` | Yes | `runtime/lib/event-intake.ts` queues one request per matched event and never reads the host file. A queued request still waits for an active host at drain time. |
| `gateway` | Yes | `runtime/lib/gateway.ts` line 288 makes the token and spend folders on first use. No host read stands in the serve path. |
| `bridge` | Yes for records. No executor starts on standby. | `runtime/lib/bridge.ts` line 514 reads the host only to route a fire to shared state. Claimed runs go through the runner. The runner refuses an unattended run on standby at line 2045. |
| `factory` | Yes for records. Bot runs follow the runner rule. | The factory job is a bot schedule installed under the id `factory` in `runtime/lib/installer.ts`. Its bots go through the same runner check at `runtime/lib/runner.ts` line 2045. |
| `daemon:signal` | No state root write by the job itself | The job runs the signal-cli daemon. The daemon store sits outside the state root. |
| `tunnel:whatsapp` | No state root write by the job itself | The job runs cloudflared. Signalling state stays in the tunnel tool. |
| `tunnel:intake` | No state root write by the job itself | The job runs cloudflared to the intake port. |
| `bots channel drain` by hand | Yes | `runtime/lib/channel-queue.ts` line 1216 drains the send queue with no host read. The verb is a hand act by the operator. |

The standby conclusion for backup is narrow. Standby stops fires and
drains. It does not stop listeners or intake or the gateway from
writing. That is why the backup check also refuses on a live listener
lease. It is also why a restore moves waiting work aside instead of
trusting the role alone.
