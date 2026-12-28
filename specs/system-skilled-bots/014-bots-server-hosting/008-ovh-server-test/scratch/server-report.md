# Server report

One row per step. A step counts as passed only when it ran on the rented server and its printed result stands here.

## Before renting

Checked on 2026-12-27 on commit c3cdf131763. No server was rented on that day.

| Phase | Status | Completed | Open tasks |
|---|---|---|---|
| 001-container-disk-warning | Complete | 2026-12-27 | 0 |
| 002-private-access-guide | Complete | 2026-12-27 | 0 |
| 003-backup-and-restore | Complete | 2026-12-27 | 0 |
| 004-jobs-without-systemd | Complete | 2026-12-27 | 0 |
| 005-docker-image | Complete | 2026-12-27 | 0 |
| 006-upgrade-and-rollback-test | Complete | 2026-12-27 | 0 |
| 007-linux-pictures | Complete | 2026-12-27 | 0 |

- `validate.sh specs/system-skilled-bots/014-bots-server-hosting --recursive --strict` printed `RESULT: PASSED` 13 times and exited 0.
- GitHub run 52074449028 is green in all ten jobs on f7bb4c5255a. Image run 52067930970 is green on amd64 and arm64.

## Size to rent

Rented size: the Contabo Cloud VPS 8 with 8 cores, 24 GB of memory, 300 GB of SSD and a port of 600 Mbit/s, in the European Union, with Ubuntu 24.04 and a term of 1 month. Contabo listed it on 2026-12-27 for 15.50 euro a month, on https://contabo.com/en/vps/cloud-vps-core-8. With 21% VAT that is 18.76 euro, the price in the order form of the operator. The operator chose it on 2026-12-27, because OVH is sold out in Europe. Auto Backup, private networking, object storage and monitoring stay off.

The smallest size that the measured use allows is 4 cores with 8 GB and 75 GB. The rest is room for several bots at once.

| Need | Measured use | Rented |
|---|---|---|
| Memory for the build | A build from nothing passed in 89 seconds in a builder held to 4 GB without swap and 4 cores. Nothing was killed. The 4 GB filled up, mostly with file cache | 24 GB |
| Memory for the bots | `compose.yaml` limits the container to 2 GB | in the same 24 GB |
| Disk for the image | 4.3 GB, and 5.4 GB for the build cache | 300 GB |
| Disk for the repository | 5.5 GB per clone: 3.0 GB of files and 2.5 GB of history. The guide makes two clones, one on the host and one on the volume | in the same 300 GB |
| Disk for the way without the image | 2.3 GB for the build of the terminal screen and 0.1 GB of npm packages | in the same 300 GB |

That is about 23 GB before the system, the logs and the run records. The size below it, 2 cores with 4 GB and 40 GB, leaves no memory for a build beside running bots. The build was measured on arm64 on a Mac. The amd64 build ran on GitHub, where its use was not measured.

## The disk

The install guide asks for an encrypted disk. A disk that waits for a typed passphrase at boot would stop bots from coming back by themselves after a reboot, which this phase has to prove. The operator chose on 2026-12-27 a normal disk with an encrypted folder that the MacBook unlocks. Phase 013 built it, and its trials passed on 2026-12-27.

## What the operator hands over

1. The address of the server. The order form sets a password for `root` and takes no key, so the public key of this Mac is added in the control panel after the order. The password stays in the password manager of the operator.
2. A Tailscale account with this Mac signed in to it.
3. Access to a console in the Contabo control panel, tried once before SSH is closed. The order page names no console, so this is checked first.

Read in the control panel on 2026-12-27: the server runs, a Cloud VPS 8 (2026) with 8 cores, 24 GB, 300 GB and Linux in the region EU. Its address stands in the control panel and not here, because this repository is public. A VNC console is there and enabled, not tried yet. The panel keeps saved keys for an install or a reinstall and offers a reset of the credentials for a running server. The operator copies the public key of the Mac over with one login instead, so nothing on the server is reset.

## On the server

| Step | Task | Result |
|---|---|---|
| Key-only SSH, firewall and updates | T003 | Passed: a password login is refused with `Permission denied (publickey)`, ufw lets only SSH in, updates and a reboot are done. A scan of all 65535 TCP ports from outside on 2026-12-27 found only port 22. Passed for this step |
| Set up with the image | T004 | Passed on 2026-12-27: README steps 1 to 10. The build took 4 min 41 s, the container is healthy, the five tools print the versions of `versions.env` and the container runs as `skilled-bots (enforce)`. The scheduled stub bot fired at 13:00, asked its question in its own copy and ended after the answer through the queue job. Three faults of the README and the code were repaired in the repository first, named below |
| Set up without the image | T004 | Passed on 2026-12-27: user `bots` without sudo, Node 24.24.0, systemd user timers. The checker printed only PASS, the bot fired at 13:12:23, asked and ended after the answer at 13:13:50 |
| Tailscale and Mosh, SSH closed from outside | T005 | Passed on 2026-12-27. A scan of all 65535 TCP ports of the public address from 14:27 to 14:40 found no open port, every one timed out. The same scan found ports 22 and 443 of a control host open. SSH works over Tailscale on a direct way. The Contabo firewall is assigned and closed public SSH on 2026-12-27 at 14:26: a login over the public address times out and Tailscale still answers. Adding the rule again opened SSH within a minute and removing it closed SSH again. `bots ui` opened over SSH and over Mosh. Over Mosh it drew on top of old shell text, repaired in the repository and tried with the repaired build |
| Reboot and hard kill | T006 | Passed on 2026-12-27, rows below. Two hard resets, one clean reboot and one hard kill of the container. Bots, container, AppArmor profile and Tailscale came back by themselves in 21 to 39 seconds. No slot has two runs |
| Unlock from the Mac after three restarts and one with the Mac asleep | T013 | Passed on 2026-12-28 with a replacement for the last restart that the operator accepted, `scratch/unlock-restarts.txt`. Three restarts with the Mac online passed: the folder opened within 96 seconds of each restart, nothing was typed and the missed run was made up once. The fourth ran with the unlock job taken away in place of a sleeping Mac, because the operator cannot put this Mac to sleep: the folder stayed locked for five minutes and the missed run was made up once. Asked whether that counts in place of the restart with the Mac asleep, the operator answered "Yes, accept it (Recommended)" on 2026-12-28. A restart with the Mac really asleep did not run, so the start of the job when a Mac wakes is not shown |
| Backup restored on a second machine, update and way back | T007 | Passed on 2026-12-27. A backup of 66 files went from the server to a container on the Mac. 64 files came back the same. The status index, the list of roots, the queue log and the waiting request, which went to quarantine, differ. A wrong key was refused and wrote nothing. The restored host was standby and drained nothing, then ran a bot once it was active, `scratch/backup-move.txt`. `upgrade-drill.cjs --from v4.2.2.2` printed `RESULT: PASS` with 7 rows each for the fill, the update and both ways back |
| Sandbox of each tool and the pictures | T008 | Passed on 2026-12-28. The tools passed on 2026-12-27, rows below. The pictures ran on the host as the user `bots` on commit 05279e47abd, after the profile for `/usr/bin/bwrap` that the operator approved was loaded: 123 passed, 0 failed and 1 skipped, `tests/start-chromium.vitest.ts` on user spaces. The lock starts with exit 0, another program that asks for a user space is still refused, and the container still prints `skilled-bots (enforce)` |
| 24 hours of stub bots | T009 | Passed on 2026-12-28. The slots from 2026-12-27T15:00Z to 2026-12-28T14:45Z are 96 with the image and 96 without it. Each has exactly one run, none is missed and none is double, and all 192 runs ended with the reason `converged`. The latest start was 12 seconds after its slot with the image and 71 seconds without it. The server was not restarted in between |

## Notes of the first day, 2026-12-27

- The server has 8 cores, 23 GB, a 290 GB root disk, no swap and Ubuntu 24.04.5 with kernel 6.8.0-163 after the reboot. The image shows as 1.2 GB on it and its build cache as 6.8 GB.
- A clone from GitHub took 3 min 42 s on the host and 2 min 54 s on the volume.
- Fault in the guide: section 3.16 names `/etc/apt/apt-conf.d/50unattended-upgrades`. The folder is `/etc/apt/apt.conf.d/`. To repair in the repository.
- The console is reachable and not tried yet, so public SSH stays open until the operator signed in there once.
- The scheduled bot failed three times by the README alone, each repaired in the repository. First, `schedule install` refused `state-home-changed`, because the image names a state root and no identity, commit b6cab5217f4. Second, the run was refused `worktree-base-unconfigured`, because nothing named a folder for bot copies, commit 066188f0a1f. Third, an answered run stayed queued, because the README did not install the queue job.
- The server runs these commits as patches on its own checkouts, because nothing is pushed.
- One copy of a bot takes 3.4 GB on the server. Phase 014 makes it smaller.
- Contabo offers its own firewall and none is assigned. It drops all inbound traffic until it has rules.
- An open `bots ui` is not free. Four screens left open after the Mosh test held the container at about six of the eight cores, because each starts new node processes to refresh. After they were stopped the container fell to 0.55% of one core. A screen over Mosh stays open on the server when its client goes away, so it has to be quit with `Ctrl+D` pressed twice. The install guide named `q`, which does nothing. That may be why the screens stayed open. The guide is repaired in the README phase. The load itself is not repaired.

## Reboot and hard kill, 2026-12-27

A quiet bot fires every 15 minutes, with the image and without it. Times are of the server, Europe/Amsterdam.

| Slot | What happened | With the image | Without the image |
|---|---|---|---|
| 13:30 | Hard reset at 13:30:20, back at 13:30:59 | One run, cut off, reads failed | No record, see below |
| 13:45 | Clean reboot at 13:44:50, back at 13:45:24 | One run, done | One run, done |
| 14:00 | Hard kill of the container at 14:00:15 | One run, cut off, reads failed | One run, done |
| 14:15 | Hard reset at 14:15:40, back at 14:16:01 | One run, cut off, reads failed | One run, cut off, has its record |
| 14:30 | Nothing | One run, done | One run, done |

- A run that was cut off is never started again by itself, which is the design. Its record appears when the next slot starts.
- The 13:30 slot without the image has no record. The timer started the job at 13:30:21, about a second before the machine went down, and it was the first fire of that bot. A later fire names a lost slot as skipped, but a first fire has no earlier one to count from. The second hard reset at 14:15 hit a run in flight and kept its record.
- A port check with `nc` from the Mac reported every port as open, because the VPN on the Mac answers. The checks here use a real SSH login and a scan over the normal network of the Mac.

## Sandbox of each tool, 2026-12-27

The container runs as `skilled-bots (enforce)` with no capability, and Ubuntu keeps `kernel.apparmor_restrict_unprivileged_userns = 1`. No model ran.

| Check | Result |
|---|---|
| The five tools start | claude 2.1.358, codex 0.180.0, opencode 2.6.7, pi 1.12.0 and vibe 3.2.9 |
| `bwrap` of the system and of Codex, flags of the shipped check | Both start, exit 0 |
| `codex sandbox`, a write in read-only mode | Refused, `Read-only file system` |
| `codex sandbox`, a write in the work folder with `workspace-write` | Allowed |
| `codex sandbox`, a write outside it with `workspace-write` | Refused, no file was left |
| `codex sandbox`, a connection to the internet | Refused, `EPERM` |
| `docker/check-image.sh` on the server | Exit 0, all eleven parts, the browser among them |

- `bwrap` with a process space and a fresh `/proc` of its own is refused in the container with `Can't mount proc on /proc`. The trial of phase 005 found the same. The shipped tools do not start it that way.
- On the host the picture lock ends with `loopback: Failed RTM_NEWADDR: Operation not permitted` for the user `bots`. bubblewrap 0.9.0, two font packages and Google Chrome 159 were installed there with `apt` for this trial.
- The user guide, section 15.8, contradicts itself: it sends such a host to the container, and the next paragraph says that the container does not allow the lock. Repaired in the repository on 2026-12-27, with the same words in the refusal of the capture.
- A hard kill while git makes a copy leaves a part of a copy behind. `bots host trees` names three of them and the clean-up keeps them, because it cannot prove that they hold no work.
- The timer without the image starts a run up to a minute late, 54 seconds in most slots. The record calls that on time.

## Moved out of this test

The clean-up when the server is given back, REQ-008, is no step of this test any more. The operator keeps the server for the agents and answered "Yes, move it (Recommended)" on 2026-12-28 to the question whether it may move to the day the server is cancelled. It did not run. On that day: revoke each login that was used there, delete the encrypted folder and its recovery key, remove the server from Tailscale and take the unlock job off the Mac with `mac-unlock.sh remove-job`.
