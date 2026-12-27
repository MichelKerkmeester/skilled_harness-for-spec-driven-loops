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

## Review round 1 of the second model

Two runs read the merged copy side by side, one the scripts, one the container file with the guide. No P0, three P1.

| No | Fault | Repair |
|----|-------|--------|
| 23 | P1. After an unlock whose bots did not start, the server says `unlocked` and the Mac never tried again | The Mac remembers it and sends the unlock again each minute until the bots start |
| 24 | P1. A plain `docker compose up -d` from the update section starts the bots on empty volumes on the open disk | Both READMEs and the guide say that each compose command needs both files, and how to repair it |
| 25 | P1. `BOTS_VAULT` could name a plain folder on the open disk as the vault | The setting is gone |
| 26 | P2. `pair --ssh-key` changed the door before the recovery key was checked, and ran beside a `lock` | Checked first, under the lock |
| 27 | P2. `remove-mac-key` emptied the door before it looked for the recovery key | The other way round |
| 28 | P2. A key could land in a plain file in `/run` when a pairing ended at that moment, and was read before dumps were switched off | Both closed |
| 29 | P2. A relative `--compose-dir`, impossible addresses in `add-address`, a relay after a direct answer, the verb behind the lock, two `init` at once | Each closed with a case |
| 30 | P2. Seven places in the guide: log rotation, `compose logs`, a missing `cd`, the plain checkout, a setup that stops, the lost Mac, the backup inside the vault | Text |

## Review round 2 of the second model

No P0, two P1. Full text in `review-2.md`.

| No | Fault | Repair |
|----|-------|--------|
| 31 | P1. The way back after an upgrade in the guide starts the bots without the vault file | The line for a vault host stands beside it |
| 32 | P1. The pairing pipe took a key of any length. The door checks the length before the pipe, so only root could write a short one | Checked at the pipe too |
| 33 | P2. A missing image counted as a started container, so the Mac did not try again | Exit 3, the Mac tries again each minute |
| 34 | P2. `remove-job` could end while a pass was still at work, and `add-address` wrote beside a pairing | Both take the lock |
| 35 | P2. Dumps were checked only for a locked vault, and the remove section named the wrong files | Checked always, text repaired |

Not repaired: the verb behind the lock can be called by a person who sets the variable by hand. That person already owns the key file.

## Found by the fourth run of the end-to-end trial

A bot whose time passed while the vault was locked did not run after the unlock. The cause was not in the vault. It was the memory of `runtime/lib/serve.ts` about what a job is still owed.

| No | Fault | Repair |
|----|-------|--------|
| 36 | P1. A job that had never run had no starting point, so its first missed run was forgotten | The state file keeps `dueAfterAt` for each job, set when the job is first seen |
| 37 | P1. A clean stop deleted the state file, so a planned restart or an upgrade forgot every missed run | The state file stays. The health check proves the pid and its start, so an old file never reads as a living process |
| 38 | P1. A catch-up stored the first missed time as the last one, so each later restart ran the job again for the next missed time | One start counts for everything missed until then. A paused or unloaded job is owed nothing for that time |

## Review round 3 of the second model

No P0, two P1, both in the repairs 36 to 38. The vault scripts had none. Full text in `review-3.md`.

| No | Fault | Repair |
|----|-------|--------|
| 39 | P1. A state file of the version before still forgot a job that had never run | Such a file says when it was last written and that the job waited, so the job is owed everything after that |
| 40 | P1. A job changed, paused or installed again while the process was down could start for a time from before | Each install, change and enable stamps `loadedAt` into the marker of the job. Nothing from before it is owed |
| 41 | P2. A clock set back before a restart ran a job a second time | A stored time up to a day ahead is kept |
| 42 | P2. The guide did not say what to do after an unlock nobody can explain | A new vault in four steps. A new key alone would not help |

Not repaired: a start refused by a broken host settings file is tried again at the next time or after a restart, not at once. A job whose program is missing counts as started. A job document that was broken and is repaired while the process runs is owed nothing for that time. All three were so before this phase, need a broken install first and name their cause in the log.

## Check of the repairs 39 to 42

The same second model read only these four repairs. It found one P1 and two P2. Full text in `review-4.md`.

| No | Fault | Repair |
|----|-------|--------|
| 43 | P1. A pause cut off by a crash leaves the marker of the job, and the next enable did not renew it | `enable` renews it for a job that was held |
| 44 | P2. The case for a paused job did not pause it | The case goes through the four verbs of a pause, and a second one through the half pause |
| 45 | P2. The guide made new logins before the restore | The restore comes first |

Not repaired: a generated job file edited by hand while the process is down can start once for a time from before. No command makes that edit, and a systemd timer does the same.
