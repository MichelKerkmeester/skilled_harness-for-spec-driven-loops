---
title: "system-skilled-bots backend scripts"
description: "Host and setup scripts of the bots backend: the setup bootstrap, the server vault pair, the disk check of the server, the upgrade drill and the cloud spike harness."
trigger_phrases:
  - "bots backend scripts"
  - "server-vault.sh"
  - "mac-unlock.sh"
  - "mac-backup.sh"
  - "server-space.sh"
  - "upgrade-drill.cjs"
version: 1.0.4.0
---

# system-skilled-bots / backend / scripts

---

## 1. OVERVIEW

This folder holds the scripts the backend needs on the host. `setup-bootstrap.cjs` runs first inside `bots setup` and installs the dependency roots before any backend module loads. `server-vault.sh` and `mac-unlock.sh` are the two halves of the encrypted server vault. `mac-backup.sh` fetches an encrypted backup each night through the same door. `server-space.sh` watches the disk of a server and limits the Docker build cache. `server-update.sh` arms a self-undoing update on a Docker host: one typed yes, a systemd timer and a pending record in `/var/lib/server-update`. The timer puts the old version back unless the new one proves itself. `upgrade-drill.cjs` proves that a host with open work survives an update and the way back. `engine-files.mjs` lists the engine files a host copy needs. `cloud-spike.cjs` with `cloud-spike-fakes/` is a spike harness for a vendor cloud sandbox and is wired into nothing else. `cloud-server.cjs` is the program `bots cloud` sends into the agents container with each call.

---

## 2. DIRECTORY TREE

```text
scripts/
├── setup-bootstrap.cjs   # The dependency check the CLI loads before the backend
├── server-vault.sh       # Makes and opens the encrypted vault file on the server
├── mac-unlock.sh         # Holds the Mac keys and sends the key over Tailscale
├── mac-backup.sh         # Fetches one encrypted backup a night and keeps the newest 14
├── server-space.sh       # Checks the free space of a server and limits the Docker build cache
├── server-update.sh      # Arms a self-undoing update with a typed yes and a systemd check timer
├── upgrade-drill.cjs     # Seven-kind upgrade and rollback drill over one temp state root
├── engine-files.mjs      # Lists the engine files the bots load, from the entry points
├── cloud-spike.cjs       # Starts one vendor cloud sandbox task and reports its id, URL and completion
├── cloud-server.cjs      # Runs inside the agents container and holds every claude and git call there
└── cloud-spike-fakes/    # Fake claude and codex that print the vendors' documented cloud output
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `setup-bootstrap.cjs` | The CLI's first step, in plain CommonJS because every other verb needs tsx: it reads the backend's Node range, finds npm on PATH and checks that tsx resolves from both dependency roots. `.skilled/bin/bots.cjs` requires it for `bots setup` before any backend module loads. |
| `server-vault.sh` | On Ubuntu 24.04 and newer as root it makes the LUKS2 vault file and opens it from a key on stdin. Its verbs are setup and pair and status and unlock and lock and remove-mac-key and update-door and backup-key and backup. Setup refuses readable swap. It installs a narrow SSH door user whose key can only ask for status, unlock, space or backup. `backup-key` stores the public age key and takes no other kind. `backup` runs `bots host backup - --give-role-back` in the container and sends the bytes on with their length and SHA-256 behind them. `update-door` renews the door from a checkout and leaves its key file alone. Exit codes run 0 done and 1 wrong use and 2 a wrong key and 3 vault open with the container not started and 4 a refusal or a fault that says nothing about the key and 5 no backup because a run stayed busy. No key of the vault reaches a disk or an argument or the environment or a message. |
| `mac-unlock.sh` | On macOS it makes both keys once and never overwrites them. Its verbs are init and pair and add-address and unlock and status and install-job and remove-job. The unlock job runs each minute through launchd. It sends the key only to the stored server over Tailscale on a direct way. It checks the stored host key and the stored public address before each send. It writes one log line per change of the situation. It notifies once per unlock. While the vault is open it asks the server once a day for its free space and notifies when that is low. Exit codes run 0 done and 1 wrong use and 2 a refusal or a server out of reach. No key reaches an argument or the environment or a message. |
| `mac-backup.sh` | On macOS it fetches one encrypted backup a night with the SSH key and the stored host key of `mac-unlock.sh`. Its verbs are run and status and install-job and remove-job. The launchd job runs `run --due` every 15 minutes, which acts once a night from 03:00 or after the next wake and waits an hour after a failed try. It checks the length and the SHA-256 before a file gets its name, keeps the newest 14 and gives one notice after two nights without a good file. It never reads or needs the private key. Exit codes run 0 done or nothing to do and 1 wrong use and 2 no good backup. |
| `server-space.sh` | On a Linux server with Docker it keeps the disk from filling up unnoticed. `setup` installs it as `server-space`, stores the warning limits in `/etc/server-space.conf` and sets the build cache limit in `/etc/docker/daemon.json`. It keeps every other Docker setting, keeps the old file beside the new one and refuses when the file holds cache rules of its own. `check` compares the free space with the limits, or with 15 percent of the disk without one, and `--short` prints the one line the Mac reads. `show` adds what Docker uses and the clean-up line for each part. It never deletes anything and never restarts Docker. Exit codes run 0 done or enough space and 1 wrong use or not root and 3 a disk is low and 4 a refusal or a fault. |
| `server-update.sh` | On a Linux Docker host as root it runs one update to the proof. `apply` prints the exact commands, waits for one typed yes, tags the old image as `skilled-bots:before-upgrade`, arms the `bots-update-check` systemd timer with its units and writes the pending record `host-update.lock` in `/var/lib/server-update` at mode 0600. Only then does it change a container. It reads no commit from the host checkout. In the container it fetches, takes the commit of the upstream branch, writes it into the record and merges `--ff-only` to exactly that commit. It refuses before the yes when the checkout holds uncommitted work, is detached, holds commits that are not pushed or cannot go forward, and on a standby host. `check` runs from the timer every 30 seconds over a window of 600 seconds of watch by default. It confirms the update when the new version runs, the host status is healthy and the heartbeat moves. When the window ends without them it puts the old version back in this order: retag the recorded old image id, check out the old commit, run the two `npm ci` only when a package-lock.json differs between the two commits, then `up -d --no-build` and restart. The git and npm steps run in a one-shot container of the old image, because the new container may be crashing and takes no exec. A failed step stays current, is tried at most five times and then ends as rollback-failed with the way by hand. It writes `host-update-report.json` in `/var/lib/server-update`. A live backup mark, a restore staging folder, a standby role, a locked vault, the pause file `host-update-pause.lock` in `/var/lib/server-update` or a `bots` container in state `exited` holds the countdown and never rolls back. All pauses together past 24 hours stop the timer with a report that the update was never proved. State data is never put back by itself. `status --json` is the only read path. Exit codes run 0 done, waiting, paused or no update pending, 1 wrong use, not root, a failed step or the window rollback, 2 a corrupt record and 4 a refusal. |
| `upgrade-drill.cjs` | Fills a temp state root with one open question, one waiting message, one conversation, one memory fact, one stored secret, one schedule plus two run records. It uses only operator commands on each side. `node upgrade-drill.cjs --from v4.2.2.2` writes the needed files of that ref and of HEAD into the temp workspace and checks the update plus both ways back. `--plant-fault <kind>` raises one schema number (or the matching field for kinds without one) in the scratch state and must exit 1 naming the kind. `--image <old> <new>` runs the same arc in two images over the same `sw-drill-` volumes at `/srv/bots/state` and `/srv/bots/checkout` plus `/home/bots`, as user `10001:10001`, with `node /srv/bots/checkout/.skilled/bin/bots.cjs` as the CLI. The checkout volume is staged with the bot definitions plus the stand-in CLI fixture at that path. Exit 0 passes, exit 1 fails a row or finds a silent skip, exit 2 means the drill could not run. A way-back row reads REFUSED only when the reader names the kind or the item or carries a full refusal reason code. Needs the backend packages installed in the checkout that hosts the script. `UPGRADE_DRILL_KEEP=1` keeps the temp workspace for inspection. Exports `KINDS`, `parseArgs` and `checkKind`. |
| `engine-files.mjs` | Lists every engine file the bots load, one repository path per line in sorted order. It walks the entry scripts and the backend folders and follows type-only imports and paths an engine file builds at run time. `--with-factory` also starts the walk from `factory/`. It fails on a relative path it cannot resolve. Exports `collectEngineFiles`. |
| `cloud-spike.cjs` | A spike harness for handing a run to a vendor's cloud sandbox. `--vendor claude` starts a Claude Code cloud session, `--vendor codex` runs `codex cloud exec` and polls `codex cloud status`, and `--vendor routine` fires a Claude Code scheduled task's API trigger from `BOTS_SPIKE_ROUTINE_URL` and `BOTS_SPIKE_ROUTINE_TOKEN`. It prints one JSON line with `vendor`, `id`, `url`, `state` and `finished`. A Claude session finishes when its Stop-hook reply file appears in `BOTS_SPIKE_REPLY_DIR`, since the Claude CLI has no status call. The line also says whether the start was `sent`, names the `binary` that ran, whether it is a `fake`, and whether `--live` was set. `--call-seconds` (default 60) bounds each vendor call. Without `--live` it refuses any vendor binary outside `cloud-spike-fakes/` and any trigger URL whose host is not a loopback address, and it never follows a redirect, so a test never spends plan usage; with `--live` it refuses a fake first on PATH. The trigger token never reaches a vendor CLI and is scrubbed from output in its raw and encoded forms. Exits 0 done, 1 failed, 2 refused, 3 unavailable (nothing went out, or the answer proves no task was created: an HTTP 4xx, a Claude `ok: false` line or a Codex usage error), 4 unfinished and 5 started-unknown (the start went out and then something failed, so the vendor may hold the task and the line carries what came back for stopping it). Wired into nothing else. |
| `cloud-spike-fakes/` | Fake `claude` and `codex` executables for the harness and its test, printing the output shapes the vendors document. |
| `cloud-server.cjs` | The server half of `bots cloud`, in plain Node with no package. The Mac sends this text with each call, so the image needs no rebuild when it changes, and standard input stays free for the task, the message or a package. Words on its command line are only safe segments or plain numbers. It stores one streamed shallow pack per start in the per-project bare repository, makes one copy per job by hand from linked pack files, trusts the copy, starts and resumes background sessions with the no-worktree setting and strict config, answers list and show data in one call, streams fetch bundles out in chunks, and removes a job only through the one checked folder under the jobs folder after its session stopped. One lock per job covers start, tell, stop and remove, and one lock per project covers the bare repository, its pack, shallow line and refs. A start writes a starting record before its folder and completes it once the session is known, so a cut start stays a failed job that remove cleans up. A failed start stops the session by the short id its start printed and removes what it made, unless that stop cannot be proven. Removal compares the record identity and hashes ignored folders file by file. The app switch writes the app copy MCP server names as disabled in its trust entry. Exits 0 done, 1 failed and 2 refused. |

---

## 4. BOUNDARIES

| Boundary | Rule |
|---|---|
| Setup | `setup-bootstrap.cjs` is plain CommonJS and loads no package. The CLI requires it for `bots setup` before any backend module loads. |
| Keys | No key of the vault reaches a disk or an argument or the environment or a message in `server-vault.sh` or `mac-unlock.sh`. The public backup key is no secret and stands in the settings of `server-vault.sh`. |
| Drill | `upgrade-drill.cjs` writes only inside its own temp workspace and it never repairs what it finds. |

---

## 5. VALIDATION

Run from the repository root. The syntax checks read the scripts and change nothing:

```bash
node --check .skilled/skills/system-skilled-bots/backend/scripts/setup-bootstrap.cjs
node --check .skilled/skills/system-skilled-bots/backend/scripts/upgrade-drill.cjs
node --check .skilled/skills/system-skilled-bots/backend/scripts/cloud-spike.cjs
node --check .skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs
node --check .skilled/skills/system-skilled-bots/backend/scripts/engine-files.mjs
bash -n .skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh
bash -n .skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh
bash -n .skilled/skills/system-skilled-bots/backend/scripts/mac-backup.sh
bash -n .skilled/skills/system-skilled-bots/backend/scripts/server-space.sh
bash -n .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh
```

Expected result: no output and exit 0 from each command.

---

## 6. RELATED

- [Backend README](../README.md)
- [Definition checker](../../scripts/README.md)
- [App scripts](../../app/scripts/README.md)
- [Install guide section 3.16](../../INSTALL-GUIDE.md)
