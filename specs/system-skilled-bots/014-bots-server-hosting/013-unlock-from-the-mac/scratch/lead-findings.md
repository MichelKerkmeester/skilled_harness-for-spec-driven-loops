# Findings of the lead before the review

Read on 2026-12-27 in the copy of the Mac worker. None is repaired yet.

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

Written by another worker at the time of this note. Finding 5 needs its exit code 4 as well.

## `docker/compose.vault.yaml`

| No | Fault | Repair |
|----|-------|--------|
| 8 | P1. The health check is switched off with `NONE`, so nobody sees a container that is up and does not work | Keep the check of `compose.yaml` and send its output to `/dev/null`. Only times and exit codes then reach the open disk. The guide and `docker/README.md` say `healthy` again |

The rest of that part was read in its report only, not in its files.
