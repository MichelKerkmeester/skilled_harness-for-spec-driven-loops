# Findings of the lead before the review

Read on 2026-12-27 in the copies of the three workers. Every fault below is repaired in the merged copy, each with a case or a trial row.

## `scripts/mac-unlock.sh`

| No | Fault | Repair |
|----|-------|--------|
| 1 | P0. `ssh -S <socket>` opens a new connection of its own when the shared one is gone. The key could then go to a copy that took over after the address check | Give each call through the shared connection `-o ProxyCommand=/usr/bin/false`, so a lost connection ends in an error. Add a case that looks for it on both `status` calls and on `unlock` |
| 2 | P1. The lock is a folder with a pid file. After a crash or a restart of the Mac the file can be empty or name a living stranger, and every later pass ends silently with exit 0 | Use a kernel lock as `run_locked` in `browser-auto-update.sh` does, with `lockf` on macOS and `flock` elsewhere |
| 3 | P1. A normal pass also sends the key while the server says `pairing`. The old Mac could then pair itself again in place of the new one | A pass hands the key over only for `locked`. Only `pair` answers `pairing` |
| 4 | P1. Exit 3 of the server means the vault is open and the bots did not start. The script logs that the unlock was not confirmed, tells nobody and is silent from the next pass on | Log it and notify once |
| 5 | P1. Exit 2 stands for a wrong key and for a refusal such as readable swap, so the Mac names the wrong cause | Contract change: the server ends with 4 when it refuses before it tries the key. The Mac logs that and notifies once |
| 6 | P1. No `ServerAliveInterval`, so a server that stops answering holds the pass, and `launchd` starts no second one | `ServerAliveInterval=5` and `ServerAliveCountMax=3` |
| 7 | P2. `ssh-keyscan` without `-t` returns three keys and three fingerprints, and some versions print comment lines on standard output | `-t ed25519`, and drop lines that start with `#`. The server prints the fingerprint of the same key |

## `scripts/server-vault.sh`

The worker was still at work, so the lead stopped it, read the script and wrote it again. Its cases had passed because the stand-ins accepted what the real programs refuse. They now keep real key slots, a mount state and real locks.

| No | Fault | Repair |
|----|-------|--------|
| 9 | P0. The key of the Mac was taken away with `luksRemoveKey` and the recovery key as its input. That command removes the key it is given | `luksKillSlot` for slot 1, only when slot 0 is there |
| 10 | P0. Setup mounted the new file before it was formatted, and the loop for the recovery key never ended with the real `od` | Format first, take the signs from `/dev/urandom` with `tr` |
| 11 | P0. The door user had `nologin` as its shell. `sshd` starts the allowed command through that shell | `/bin/sh`, as in the door trial |
| 12 | P1. Setup ended with a locked vault, while the next step of the guide needs it open | It stays open |
| 13 | P1. A setup that stopped half way left a vault whose key nobody had | The file gets its name after the recovery key was typed back |
| 14 | P1. An open file that was not mounted counted as `unlocked` for ever | `unlocked` needs both, and an unlock closes the half open one first |
| 15 | P1. The folder below the vault was no longer sealed after the first unlock | It stays sealed below the mount |
| 16 | P1. A server whose Docker was not ready yet reported that no image exists. A missing image was built during an unlock | Wait up to 60 seconds, ask for the image by name, `--no-build` |
| 17 | P1. An SSH line with a line end in it could add a second key without limits | Only one `ssh-ed25519` line is accepted, its comment is dropped |
| 18 | P1. The time zone of the first start and of a later unlock could differ and move every schedule | `--time-zone` at setup |

## `docker/compose.vault.yaml`

| No | Fault | Repair |
|----|-------|--------|
| 8 | P1. The health check is switched off with `NONE`, so nobody sees a container that is up and does not work | Keep the check of `compose.yaml` and send its output to `/dev/null`. Only times and exit codes then reach the open disk. The guide and `docker/README.md` say `healthy` again |

## Found later in the merged copy

| No | Fault | Repair |
|----|-------|--------|
| 19 | P1. A server with IPv4 and IPv6 can answer the Mac from either address, so another network could keep the bots locked | `mac-unlock.sh add-address` after a look into the panel of the provider |
| 20 | P1. The guide enlarged the vault with `truncate`, which reserves nothing. A full disk then breaks the open vault | `fallocate` |
| 21 | P1. The guide closed the vault with `lock` while the job of the Mac opens it again within a minute | The guide and the script say to stop the job first |
| 22 | P0. `-M` beside `ControlMaster=yes` makes `ssh` ask a person about each session, so every status and every unlock was refused. The end-to-end trial found it, the stand-ins could not | Only `ControlMaster=yes` |
