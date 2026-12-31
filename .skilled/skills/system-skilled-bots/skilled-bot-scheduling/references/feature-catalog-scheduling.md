---
title: "skilled-bot-scheduling: SCHEDULING"
description: "Feature catalog for the SCHEDULING category of the skilled-bot-scheduling skill."
version: 1.0.27.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "cron translation"
  - "cron to launchd"
  - "StartCalendarInterval"
  - "cron refusal id"
  - "launchd installer"
  - "bots schedule install"
  - "install a bot schedule"
  - "/bots:schedule"
  - "missed-slot accounting"
  - "bot catch-up fire"
  - "skipped slots summary"
  - "scheduled fire lateness"
  - "self undoing update"
  - "server update rollback"
  - "update proves itself"
  - "automatic way back after update"
---

# skilled-bot-scheduling: SCHEDULING

## Cron translation

**Cron translation (translateCron)**

Turns a cron expression into launchd calendar dictionaries that fire exactly as cron would, or refuses it with a named invariant id.

launchd takes calendar dictionaries with one integer per key, and an author writes cron. A translation that fires on a superset or a subset of cron's days would run an unattended agent at the wrong time, so the translator either matches cron exactly or refuses. It is the only cron reader in the hub: the checker, the installer, the slot lister and the schedule preview all read its output.

### How It Works

An every-minute schedule becomes `StartInterval 60`. Any other five-field expression expands each field to its sorted values and emits the cross product as `StartCalendarInterval` dictionaries in a fixed order (month, day, weekday, hour, minute, each ascending), so one string always yields one list. A field that covers every value is left out of the dictionary, which launchd reads as a wildcard. The product is capped, and an expression that would need more dictionaries than the cap is refused as `cron-over-cap` with a hint to split it.

Each refusal carries an id from one shared list: an empty or malformed expression, a wrong field count, an out-of-range value, a `%` stdin marker, an unknown macro, `@reboot` (launchd's load-time run also fires on every load) and a power-condition macro with no calendar form. When both day fields are restricted but one is written with a star, cron and launchd disagree on whether both must match, so that form is refused as `cron-day-fields-and`.

A schedule that restricts only one of the two day fields, such as `0 9 * * 1-5` or `@weekly`, is emitted with that key alone. launchd documents a missing key as a wildcard but never states how a lone Weekday or Day key behaves, so a live probe settled it: a job with a lone `Weekday` fired on its weekday and stayed silent the next day with the host awake. A lone `Day` key takes the same rule by inference, because the same wildcard sentence covers both keys. The rule is one constant in the translator, and setting it back to refuse restores the refusal as `cron-single-day-field-unverified`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cron-translator.ts` | Shared | Cron parser, translator, schedule preview, dictionary cap and the shared refusal id list |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cron-translator.vitest.ts` | Vitest | Field expansion, day-field rules, the preview slots, the weekday example and every refusal |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/cron-untranslatable` | Fixture | A definition whose cron the checker must report under the translator's id |

### Related

- [launchd installer](#launchd-installer) - writes the translated dictionaries into a job file
- [Missed-slot accounting](#missed-slot-accounting) - lists slots from the same dictionaries

## launchd installer

**launchd installer (bots schedule install)**

Installs a cron bot, the queue-drain job, a channel's kept-alive listener, one provider's event intake, the Signal daemon, the WhatsApp and event intake tunnels, the credential gateway, the shared state service's bridge or the software factory as a launchd agent through one preflighted transaction, held disabled on first install.

The installer is the one module that writes a job file into `~/Library/LaunchAgents` or calls `launchctl`. A schedule is the moment an unattended agent gains a trigger, so every install reruns its preflight and refuses before it writes anything. The schedule mode drives it through `bots schedule install`, `bots schedule preview`, `bots schedule uninstall`, `bots enable` and `bots disable`. `bots schedule preview <id>` is a pure read: it prints `bots: <id> fires <phrase> (<cron>) in <zone>`, then the next five fire times as `  YYYY-MM-DD Ddd HH:MM` in the local zone, and it writes nothing and touches no launchd. When fewer than five fire times exist it prints `bots: only <n> fire time(s) in the next five years`, and `bots: no fire time in the next five years` when none does. A start that is not cron, or `drain`, is refused `schedule-not-cron` with exit 4. A missing bot definition in `bots schedule preview <id>` is refused with `bots: read failed: <id> BOT.md: definition-missing` and exit 4. `bots schedule` stays refused inside a bot run.

### How It Works

#### Preflight And Transaction

Every install checks the runner, the stop switches, the repository identity, the registered-roots file, the definition checker and the bot's posture first, and a drain, listener or service install, which has no definition, skips those two. When the checkout has no `.skilled/bin/bots.cjs`, install is refused as `bots: runner-unresolved: <path> is missing; install Skilled in that checkout or link its .skilled folder, then run this again` with exit 4 before the host job file is touched. A registered-roots file that does not read is refused as `registered-roots-unreadable` before anything is written, because the transaction registers the checkout only after the job is in place. The write is one transaction: render the job to a private temp file, lint it, boot out the old job, move the file into place, bootstrap, print and read back. Every path in a rendered job is absolute and resolved at install time, the interpreter included, because launchd starts a job with a bare `PATH` and no home expansion.

#### Held First Install

A first install is held disabled through launchd's own disable override, set before the job file lands, so a login that loads every file in the folder still skips it. The install record says whether a hold came from a first install, from the definition or from an operator, because launchd's disabled list shows them the same way. `bots enable` rechecks the schedule and lifts the hold, and no path uses the `load` subcommand, whose flags can override or ignore a disable. A listener job's first install is held the same way, and `bots enable listen:<channel>` lifts it.

#### Labels And Job Environment

A label carries the repository identity, the bot id and the schedule index under the `com.skilled.bots.` prefix, and it parses back so status and the uninstall sweep can tell whose job a file is. The id `drain` is reserved for the one queue-drain job per identity, which watches the request inbox, throttles its fires and backs off after repeated failures. The id `listen:<channel>` is one channel's kept-alive listener job, which runs `bots channel listen <channel>` for any network channel (every `CHANNEL_NAMES` entry except `terminal`; `listen:imessage` installs only under launchd, never systemd) under the label `com.skilled.bots.<identity key>.listen-<channel>`. Its job carries `RunAtLoad` and `KeepAlive` set to `{ SuccessfulExit: false }`, and a 60-second restart throttle, so a listener that exits at once is relaunched at most once a minute and one that dies survives a crash and a reboot. The label parses back as its own kind, so the uninstall sweep never takes it for a bot whose definition is gone, and a channel no listener job runs is refused `listen-channel-invalid` by the label grammar. The id `intake:<provider>` is one provider's kept-alive webhook listener job, which runs `bots intake listen <provider>` for clickup, github or linear under the label `com.skilled.bots.<identity key>.intake-<provider>`, with the same `RunAtLoad`, `KeepAlive` and 60-second restart throttle. Its job names the provider and holds no secret value, because the listener reads the signing secret from the vault when it starts, and a provider the intake does not serve is refused `intake-provider-invalid` by the label grammar. Its job passes `--port`, the port its install named with `--port`, else the one its record holds, else 47800, and an install whose port another installed intake job in the same state root holds is refused `intake-port-taken`, and so is a port one of the hub's own service jobs binds, such as the Signal daemon's or the credential gateway's. The id `gateway` is the one kept-alive credential gateway job per identity, which runs `bots gateway serve` under the label `com.skilled.bots.<identity key>.gateway` with `RunAtLoad` and `KeepAlive` both true and the same 60-second restart throttle. Its job file holds no key value, because the gateway resolves each provider's key from the vault by name when it starts. The id `bridge` is the one kept-alive executor bridge job per identity, which runs `bots bridge run` under the label `com.skilled.bots.<identity key>.bridge` with `RunAtLoad` and `KeepAlive` both true and the same 60-second restart throttle. It claims ready runs from the shared state service over outbound HTTP and runs them one at a time. Its job file holds no token, because the bridge reads its machine token from the vault and its registration file holds only the service URL and the host name. The id `daemon:signal` is one service job, the Signal daemon, under the label `com.skilled.bots.<identity key>.daemon-signal`, and the tunnel jobs are the other two, `tunnel:whatsapp` for the WhatsApp channel under `.tunnel-whatsapp` and `tunnel:intake` for the event intake under `.tunnel-intake`. The daemon job runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag. The WhatsApp tunnel runs the named `skilled-bots` tunnel by default and `cloudflared tunnel --url http://127.0.0.1:8787` on request. The intake tunnel always runs the named `skilled-bots-intake` tunnel and forwards to the intake's port. An install with `--tunnel own` writes no tunnel job and prints that address for the operator's own reverse proxy. That port is the `--port` it is given, else the one its record holds, else the port an installed intake job holds, else 47800. A quick intake tunnel is refused `tunnel-kind-invalid`, because a hostname that changes on every start breaks the webhook URL, and so is the WhatsApp tunnel's name, because two jobs on one named tunnel would each take part of its traffic. Every service job pins its host tool's absolute path, because launchd starts a job with a bare PATH, so an install with no tool on PATH and none given is refused `tool-path-invalid`, and a tunnel install with no recorded kind is refused `tunnel-kind-invalid`. A channel no service job serves is refused `daemon-channel-invalid` or `tunnel-channel-invalid`. The job environment is built in one place, and an install refuses when the installing shell and that environment would resolve a different identity or state root. Every job pins the state root in `SKILLED_BOTS_STATE_ROOT` and the identity in `SKILLED_BOTS_IDENTITY`. Both outrank `bots/config.json`, which a run could edit, and the read-back checks that the installed file carries them. A bot job also sets `SKILLED_BOTS_SCHEDULED_FIRE=1`, the marker without which `bots run --schedule-index` exits 2. A job file installed before these values existed exits 2 when it fires, and `bots schedule install <id>` rewrites it.

#### On Linux: systemd User Units

On Linux the installer's seam answers through systemd user units, so the preflight, the transaction, the holds and the read-back are the same code as on macOS. The job file is still the rendered property list, kept under `~/.config/skilled-bots/jobs` and read back without `plutil`. `bootstrap` renders it into units under `~/.config/systemd/user` and runs `systemctl --user enable --now` on the trigger: a oneshot service and a timer with one `OnCalendar=` line per calendar entry, two when an entry holds both a date and a weekday so it fires on either as cron and launchd do, or `OnActiveSec` and `OnUnitActiveSec` for an interval. A calendar timer carries `Persistent=true`, so a fire missed while the machine was off runs once at the next boot, which launchd does not do (it catches up only a fire missed while the Mac slept). systemd ignores `Persistent=` on an interval timer, so an interval timer carries none and counts its interval again from boot. A value holding a control character is refused `systemd-job-invalid` before any unit is written. The drain job becomes a path unit with `DirectoryNotEmpty=` on the inbox. Its service sleeps out the 60-second throttle. A listener job becomes a service with `Restart=on-failure`. An intake job becomes a service with `Restart=always`. A daemon or tunnel job becomes a service with `Restart=always`. A held label is kept in `held-labels.json` beside the job files and writes no unit, as launchd loads nothing for a disabled label, so a first install leaves nothing for systemd to start. `bots disable` disables the trigger and removes its units, and `bots enable` writes them again. Every call is `systemctl --user`, never root, and every path comes from the account's home. The user manager runs timers only while the account is logged in, unless the operator runs `loginctl enable-linger "$USER"` once.

#### Full Access Grant

A definition cannot grant itself full access. `bots schedule install <id> --full-access` is the only way a declared `danger-full-access` sandbox is honored, and without the grant the installer caps that sandbox to `workspace-write` before it renders a job. The command line refuses the flag without a tty (`bots: --full-access needs a tty`), and `bots schedule uninstall` takes no `--full-access`. The grant is recorded in the install record as `fullAccess`, and a bot's job file carries `SKILLED_BOTS_FULL_ACCESS=1` on a scheduled fire. A run reads the grant from the install record, so a record that does not read, or one written before the field existed, grants nothing. A reinstall records the grant from the command line it is given, so a bot installed with the flag is reinstalled with the flag again. The drain job never carries the grant, which belongs to one bot. A bot whose trigger is not cron has no job file to write, so an install with the grant records it and stops, and without the grant that install is refused `trigger-not-cron`.

#### Metered Key Refusal

A job that runs bots must not move them to metered billing unless the operator said so. After the job is rendered and before anything is written, the installer reads the environment the job would start with: the rendered file's own variables and the scheduler's own. On Linux the scheduler's environment is the user manager's, read with `systemctl --user show-environment`, because the manager hands its whole environment to every user unit. On macOS it is what `launchctl setenv` set, read with `launchctl getenv` one metered name at a time, because launchd lists no environment of its own. When that environment names one of the six metered provider keys, `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AZURE_OPENAI_API_KEY`, `CODEX_API_KEY`, `MISTRAL_API_KEY` or `OPENAI_API_KEY`, the install is refused `metered-key-in-unit` with exit 4 and nothing is written, unless the install passes `--metered`. When the scheduler's environment cannot be read at all, the install is refused `scheduler-env-unreadable` the same way, because a key that cannot be ruled out must not reach an unattended job. A daemon, tunnel or gateway job runs no executor, so its install is not read. Every other job is.

#### Approval

An install approves the exact `BOT.md` bytes its preflight vetted and the current `bots/config.json`. `bots enable` approves the files as they are now, and for a bot with no installed schedule it only writes that approval and lifts the disable switch, so the bot's queued requests may run.

#### Install Records And Uninstall

Before any job is installed, an absolute `SKILLED_BOTS_STATE_ROOT` from the shell is kept as the state root, so the verbs, the install record and the installed job all use the root the shell named.

Each install writes a record under the user-level state root naming what the job runs, the real path it resolved to, the kind of `.skilled` tree and a vendored tree's pin. It also pins the bot's executor: the absolute path a plain `/bin/sh` resolves for the executor binary in the installing shell, or null when none resolves. launchd starts a job with a bare PATH, so a scheduled fire runs with the pinned executor's folder and the interpreter's folder put first on its PATH, as long as the definition still names that kind. The drain job's record pins every executor the shell resolves, and a scheduled drain pass puts all their folders first on the PATH its runs get, so a bot that is only enabled still finds its executor. The job file itself carries no PATH. A read-only check compares each record with the tree as it is now and names a reinstall reason such as a missing or retargeted runner, a pinned executor that is gone, a changed kind or pin and a changed identity or state root. A listener job's record sits under the key `listen.<channel>`, which no bot id can take, and it names the agent `listen` with a null executor and a null schedule, because a listener runs no bot definition. An event intake job's record sits under the key `intake.<provider>` and names the agent `intake` with the same nulls. A service job's record sits under `daemon.<channel>` or `tunnel.<channel>` and names the agent `daemon` or `tunnel` with the same nulls, and a tunnel record also carries the tunnel kind it ran. `bots schedule uninstall` removes a schedule and sweeps this identity's orphaned jobs, `bots schedule uninstall listen:<channel>` removes that one listener job, the same verb on `intake:<provider>` removes that intake job, and the same verb on `daemon:signal`, `tunnel:whatsapp` or `tunnel:intake` removes that service job.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Shared | Preflight, install transaction, hold, enable, disable, uninstall sweep, install records, the full-access grant, the drain job, each channel's kept-alive listener job, each provider's event intake job and the Signal daemon and WhatsApp tunnel jobs |
| `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` | Shared | Renders bot, drain, listener, intake, daemon and tunnel job files with absolute paths, the pinned values and the fire marker, and reads a schedule and the pins back |
| `.skilled/skills/system-skilled-bots/backend/lib/approval.ts` | Shared | The approval install and enable write |
| `.skilled/skills/system-skilled-bots/backend/lib/systemd-render.ts` | Shared | Reads a job property list without `plutil` and renders it into systemd service, timer and path units |
| `.skilled/skills/system-skilled-bots/backend/lib/systemd-seams.ts` | Shared | The Linux seams: each launchctl verb of the transaction answered through `systemctl --user`, and the held-label file |
| `.skilled/skills/system-skilled-bots/backend/lib/label.ts` | Shared | Label grammar, the reserved drain id, the listener, intake, daemon and tunnel labels and label parsing |
| `.skilled/bin/bots.cjs` | Handler | The `schedule`, `enable` and `disable` verbs |
| `.skilled/commands/bots/schedule.md` | Handler | The `/bots:schedule` command router |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Vitest | Install transaction, disabled default, preflight refusals with `registered-roots-unreadable`, pinned state root and identity, the full-access grant, the approval install and enable write, the kept-alive listener job and the daemon and tunnel jobs |
| `.skilled/skills/system-skilled-bots/backend/tests/systemd-backend.vitest.ts` | Vitest | Golden systemd units, the calendar mapping and quoting, and a whole install, enable, disable and uninstall through the Linux seams with a fake `systemctl` |
| `.github/workflows/bots-runtime.yml` | Automated test | The `bots-systemd` job runs that suite on Linux and parses every golden calendar with `systemd-analyze` |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/systemd-timer-backend.md` | Manual playbook | A schedule installed through the Linux seams writes a persistent timer, enables, fires its service command and is removed, with no unit on the host |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/schedule-preview-and-not-cron-refusal.md` | Manual playbook | A preview prints the cron line and the next five slots, and a bot with no cron schedule is refused |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/listener-job-held-and-bad-channel.md` | Manual playbook | A listener job installs held on first install, and an unknown channel is refused |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/intake-job-held-and-bad-provider.md` | Manual playbook | An intake job installs held on first install, and an unknown provider is refused |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/intake-port-taken-refusal.md` | Manual playbook | A port held by another job or by a hub service is refused, and a free port installs |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/metered-key-refusal.md` | Manual playbook | A scheduler environment that names a metered key is refused, and `--metered` installs |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/tool-path-refusal.md` | Manual playbook | A daemon whose host tool is not on PATH is refused, and the same install succeeds once the tool is on PATH |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/full-access-grant.md` | Manual playbook | An install with and without `--full-access`, and the no-tty refusal |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/weekday-schedule-conversation-pause.md` | Manual playbook | A weekday schedule conversation ends with the job installed held and then paused |
| `.skilled/skills/system-skilled-bots/backend/tests/label.vitest.ts` | Vitest | Bot labels, drain labels and foreign labels. The listener, daemon and tunnel labels are exercised through `installer.vitest.ts` |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/references/schedule-lifecycle.md` | Reference | The schedule lifecycle verbs and their safety notes |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/schedule-weekday-bot.md` | Manual playbook | Routes a schedule request to the schedule mode |

### Related

- [Cron translation](#cron-translation) - the dictionaries a job file carries
- [Missed-slot accounting](#missed-slot-accounting) - what a scheduled fire records before it runs

## Missed-slot accounting

Names the slot each scheduled fire stands for, classifies how late it ran and summarizes missed slots without running them.

launchd merges every slot a sleeping host missed into one fire and never says which slot a fire stood for. Without accounting, a fire after a week asleep would read like an on-time one. Each scheduled fire therefore records its slot and lateness before anything is dispatched.

### How It Works

The slot lister reads only the translator's dictionaries, never a cron string, so it cannot drift from what is installed. Calendar keys are read as local wall-clock values. Across a daylight-saving change a wall-clock time that does not exist is not listed, and a repeated one is listed once, so the lister never invents or doubles a slot.

The fired slot is the latest slot at or before the fire, and every earlier slot after the previous fire is skipped. A fire with skipped slots is `catch-up`. Otherwise it is `on-time` within a grace window of half the schedule period, clamped to a floor and a ceiling, and `late` past it. Skipped slots are summarized with their count, first and last, plus the most recent ones up to the retention cap. They are never run, because a backfill would turn one wake-up into a burst of unattended runs.

The previous fire comes from one small record per schedule under the user-level state root. The fire writes its own record before dispatch, so even a fire that is held or refused is counted once and the next fire never lists it again. A fire held by an open needs-you item is recorded with the reason `held-needs-you`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/slot-lister.ts` | Shared | Lists slots from translated dictionaries with the daylight-saving rule |
| `.skilled/skills/system-skilled-bots/backend/lib/slot-accounting.ts` | Shared | Grace window, lateness classes, skipped-slot summary and the per-schedule fire record |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/slot-lister.vitest.ts` | Vitest | Time zone guard, daylight-saving rule and lister-translator agreement |
| `.skilled/skills/system-skilled-bots/backend/tests/slot-accounting.vitest.ts` | Vitest | Grace window, lateness classes and scheduled fires through the runner |

### Related

- [Cron translation](#cron-translation) - the only source of the dictionaries the lister reads
- [launchd installer](#launchd-installer) - the job that produces each scheduled fire

## Self-undoing update

Runs a server update to a proof and puts the old image and the old checkout back by itself when the window of watch ends without the proofs.

A manual update on a Docker host can leave the new version running with no proof that it works. The way back then needs an operator who watches the host. The self-undoing update arms a timer before it changes any container, so the host itself puts the old version back when the new one does not prove itself in time.

### How It Works

The operator runs `server-update.sh apply` from the host checkout as root. It prints the exact commands and waits for one typed yes. Nothing changes before the yes. It refuses before the yes when the checkout holds uncommitted work, is detached, holds commits that are not pushed or cannot go forward to its upstream branch, and on a standby host. It also refuses when a needed program is missing.

After the yes it tags the old image as `skilled-bots:before-upgrade`, arms the `bots-update-check` systemd timer with its units and writes the pending record `host-update.lock` in `/var/lib/server-update` at mode 0600 with the old image and the old checkout commits. That folder is root owned at mode 0700 and nothing the script writes stands in the state root, so nothing a bot writes there can steer the check. The record stands on disk before the first container change, so a stop at any point leaves a way back. The script reads no commit from the host checkout. In the container it fetches, takes the commit of the upstream branch, writes it into the record and merges `--ff-only` to exactly that commit.

The timer runs `server-update check` every 30 seconds over a window of 600 seconds of watch by default. One lock keeps two checks apart and a check apart from the update command. Each check adds the time since the last one, never less than 0 and never more than two check intervals, and adds nothing while a pause holds. The window ends when the watched seconds reach the window, so a clock jump or a reboot needs no case of its own. Three proofs must all hold before the window ends: the new version runs (the `bots` container runs the new image and its checkout reads the new commit), the host status is healthy with the active role and the heartbeat of `serve-state.json` moves. When all three hold, the record is confirmed and removed and the timer and its units are gone.

A pause holds the countdown and never rolls back: a live backup mark, a restore staging folder, a standby role, a locked vault, the pause file `host-update-pause.lock` in `/var/lib/server-update` or a `bots` container in state `exited`. A `restarting` container is no pause. All pauses together past 24 hours stop the timer with a report that the update was never proved. When the docker daemon does not answer, a check does nothing, counts no try and says so in one line.

When the window ends without all three proofs, the check puts the old version back in this order: it retags the recorded old image id to the name the compose file reads, checks out the old commit with `git checkout`, runs the two `npm ci` only when a package-lock.json differs between the two commits, then runs `up -d --no-build` and restarts the `bots` service. The git and npm steps run in a one-shot container of the old image with `compose run --rm -T --no-deps --entrypoint`, because the new container may be crashing and takes no exec. The record names the next step and the try count, and both are written before the step runs, so a check that is killed in the middle re-runs the step it died in at the next check. A failed step stays current, is tried at most five times and then ends as rollback-failed with the way by hand. A corrupt record is moved aside once, the report says so, the timer goes and nothing rolls back. A later apply can start. State data is never put back by itself.

The outcome is written to `host-update-report.json` in `/var/lib/server-update` at mode 0600. It names the failed proofs, the old and new versions, the result of each restore command, that state data stayed in place and the manual way back. `server-update status --json` is the only read path and prints a pending record before an old report. A host with no pending update runs no timer and the check reads and writes nothing.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` | Host root script | The typed yes, the pending record, the timer units, the three proofs, the pauses, the rollback and the report |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` | Vitest | Stand-in docker, systemctl and flock that answer as the real programs do, with a passed-in clock: the typed yes, the proofs, the pauses and their cap, the way back in order with its report, a check killed mid-rollback, a failed step and its five tries, a docker outage, a corrupt record, state data left byte for byte and the refusals |

### Related

- [launchd installer](#launchd-installer) - the job install the timer units follow
