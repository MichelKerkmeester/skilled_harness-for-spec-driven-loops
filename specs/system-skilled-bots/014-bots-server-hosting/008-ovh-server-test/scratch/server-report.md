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

## On the server

| Step | Task | Result |
|---|---|---|
| Key-only SSH, firewall and updates | T003 | Not run |
| Set up with the image | T004 | Not run |
| Set up without the image | T004 | Not run |
| Tailscale and Mosh, SSH closed from outside | T005 | Not run |
| Reboot and hard kill | T006 | Not run |
| Unlock from the Mac after three restarts and one with the Mac asleep | T013 | Not run |
| Backup restored on a second machine, update and way back | T007 | Not run |
| Sandbox of each tool and the pictures | T008 | Not run |
| 24 hours of stub bots | T009 | Not run |
| Logins revoked and server cleaned when it is given back | REQ-008 | Not run |
