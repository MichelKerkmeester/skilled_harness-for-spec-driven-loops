---
title: "Self-undoing update"
description: "Runs a server update to a proof and puts the old image and the old checkout back by itself when the window of watch ends without the proofs."
trigger_phrases:
  - "self undoing update"
  - "server update rollback"
  - "update proves itself"
  - "automatic way back after update"
version: 1.0.0.0
---

# Self-undoing update

## 1. OVERVIEW

Runs a server update to a proof and puts the old image and the old checkout back by itself when the window of watch ends without the proofs.

A manual update on a Docker host can leave the new version running with no proof that it works. The way back then needs an operator who watches the host. The self-undoing update arms a timer before it changes any container, so the host itself puts the old version back when the new one does not prove itself in time.

---

## 2. HOW IT WORKS

The operator runs `server-update.sh apply` from the host checkout as root. It prints the exact commands and waits for one typed yes. Nothing changes before the yes. It refuses before the yes when the checkout holds uncommitted work, is detached, holds commits that are not pushed or cannot go forward to its upstream branch, and on a standby host. It also refuses when a needed program is missing.

After the yes it tags the old image as `skilled-bots:before-upgrade`, arms the `bots-update-check` systemd timer with its units and writes the pending record `host-update.lock` in `/var/lib/server-update` at mode 0600 with the old image and the old checkout commits. That folder is root owned at mode 0700 and nothing the script writes stands in the state root, so nothing a bot writes there can steer the check. The record stands on disk before the first container change, so a stop at any point leaves a way back. The script reads no commit from the host checkout. In the container it fetches, takes the commit of the upstream branch, writes it into the record and merges `--ff-only` to exactly that commit.

The timer runs `server-update check` every 30 seconds over a window of 600 seconds of watch by default. One lock keeps two checks apart and a check apart from the update command. Each check adds the time since the last one, never less than 0 and never more than two check intervals, and adds nothing while a pause holds. The window ends when the watched seconds reach the window, so a clock jump or a reboot needs no case of its own. Three proofs must all hold before the window ends: the new version runs (the `bots` container runs the new image and its checkout reads the new commit), the host status is healthy with the active role and the heartbeat of `serve-state.json` moves. When all three hold, the record is confirmed and removed and the timer and its units are gone.

A pause holds the countdown and never rolls back: a live backup mark, a restore staging folder, a standby role, a locked vault, the pause file `host-update-pause.lock` in `/var/lib/server-update` or a `bots` container in state `exited`. A `restarting` container is no pause. All pauses together past 24 hours stop the timer with a report that the update was never proved. When the docker daemon does not answer, a check does nothing, counts no try and says so in one line.

When the window ends without all three proofs, the check puts the old version back in this order: it retags the recorded old image id to the name the compose file reads, checks out the old commit with `git checkout`, runs the two `npm ci` only when a package-lock.json differs between the two commits, then runs `up -d --no-build` and restarts the `bots` service. The git and npm steps run in a one-shot container of the old image with `compose run --rm -T --no-deps --entrypoint`, because the new container may be crashing and takes no exec. The record names the next step and the try count, and both are written before the step runs, so a check that is killed in the middle re-runs the step it died in at the next check. A failed step stays current, is tried at most five times and then ends as rollback-failed with the way by hand. A corrupt record is moved aside once, the report says so, the timer goes and nothing rolls back. A later apply can start. State data is never put back by itself.

The outcome is written to `host-update-report.json` in `/var/lib/server-update` at mode 0600. It names the failed proofs, the old and new versions, the result of each restore command, that state data stayed in place and the manual way back. `server-update status --json` is the only read path and prints a pending record before an old report. A host with no pending update runs no timer and the check reads and writes nothing.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` | Host root script | The typed yes, the pending record, the timer units, the three proofs, the pauses, the rollback and the report |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` | Vitest | Stand-in docker, systemctl and flock that answer as the real programs do, with a passed-in clock: the typed yes, the proofs, the pauses and their cap, the way back in order with its report, a check killed mid-rollback, a failed step and its five tries, a docker outage, a corrupt record, state data left byte for byte and the refusals |

---

## 4. SOURCE METADATA

- Group: Scheduling
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `scheduling/self-undoing-update.md`

Related references:
- [launchd-installer.md](launchd-installer.md) - the job install the timer units follow
