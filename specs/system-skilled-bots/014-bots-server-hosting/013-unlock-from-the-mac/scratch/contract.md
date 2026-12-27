# Contract between the parts

The two scripts, the compose file and the guide are built side by side. This page is what they agree on. A builder who finds it wrong says so in the report and does not change it alone.

## Words

- vault: one LUKS2 file on the server, mounted at `/srv/bots-vault`.
- door: the SSH user `bots-unlock` on the server, whose key can only say `status` and `unlock`.
- key of the Mac: 64 hex signs, no line end. Recovery key: 40 signs from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` shown as 8 groups of 5 with `-`. On input, spaces and `-` are dropped and small letters are raised.
- public address: the internet address from which Tailscale on the Mac reaches the server directly.

## Order of setup for the operator

1. Mac: `mac-unlock.sh init` makes both keys and prints the server command with the SSH public key in it.
2. Server: `sudo server-vault.sh setup --size <GB> --ssh-key '<public key line>'` makes the vault, shows the recovery key once, asks for it back, prints the fingerprint of the SSH host key, then waits up to 15 minutes for the Mac.
3. Mac: `mac-unlock.sh pair <name or address in Tailscale>` shows the fingerprint and the public address, asks for `yes`, stores both and hands the key over.
4. Server: copy nothing. The operator follows `docker/README.md` with both compose files.
5. Mac: `mac-unlock.sh install-job`.

## `scripts/server-vault.sh`, on Ubuntu 24.04 and newer, as root

| Verb | What it does |
|------|--------------|
| `setup --size <GB> --ssh-key <line> [--compose-dir <dir>] [--time-zone <zone>]` | Refuses: not root, `cryptsetup` or `docker` missing, an existing vault, too little free disk, readable swap. Installs itself to `/usr/local/sbin/server-vault`, the door to `/usr/local/sbin/server-vault-door`, one sudoers file checked with `visudo -c`, the user with a locked password and a home that root owns. Reserves the whole file with `fallocate`. Formats it with the recovery key in key slot 0. Opens and mounts it, makes the subfolders `checkout`, `state`, `home`, `tmp`, `var-tmp`, `logs` for user and group 10001 at mode 0700, then goes on as `pair` and leaves the vault open. The file gets its real name only after the recovery key was typed back, so a setup that stops half way leaves no vault |
| `pair [--ssh-key <line>]` | Asks for the recovery key unless setup just had it, waits for a key through the door and puts it into key slot 1, replacing an older one. Works on an open vault only |
| `status` | One word: `none`, `pairing`, `locked` or `unlocked` |
| `unlock` | Key on standard input, or typed without echo when standard input is a terminal. While the state is `pairing` it hands the key to the waiting `pair` and prints `paired`. While `locked` it opens, mounts and starts the container and prints `unlocked`. While `unlocked` it makes sure the container runs and prints `unlocked` |
| `lock` | Stops the container, unmounts and closes. Prints `locked` |
| `remove-mac-key` | Asks for no key. Clears the authorized key of the door and then key slot 1. Refuses when slot 0, the recovery key, is missing. The vault stays as it is |

- Exit codes: 0 done, 1 wrong use or not root, 2 a wrong key, 3 the vault is open and the container did not start, 4 a refusal or a fault that says nothing about the key. The 4 was added after the first build, so the Mac can name the right cause.
- Files: vault `/var/lib/server-vault/vault.img` in a folder with mode 0700, settings `/etc/server-vault.conf` (plain `NAME=value` lines that are read and never executed: vault file, mount place, compose folder, time zone), runtime files in `/run/server-vault` with mode 0700.
- No key ever on disk, in an argument, in the environment or in a message. Hand it to `cryptsetup` on standard input or on a file descriptor from the `printf` builtin. During `pair` the key goes through a named pipe in `/run/server-vault`.
- A key shorter than 32 signs or longer than 512 is refused before `cryptsetup` starts.
- The mount place exists while locked as an empty folder with mode 0000 and the immutable flag, so nothing can be written in its place.
- Before each open: refuse swap that is neither `zram` nor on a `crypt` device, and name `sudo swapoff -a` and the line in `/etc/fstab`. Write `|/bin/false` to `/proc/sys/kernel/core_pattern`, because a crash dump of a bot would land on the open disk.
- One lock with `flock`. The second unlock waits for the first and then finds it open. A wrong key waits 2 seconds before it answers.
- The container: `docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml up -d` in the compose folder, with `TZ` from the settings. No `--build`. When no image exists yet, unlock still succeeds and says that the image must be built.
- Door: `authorized_keys` belongs to root and holds `restrict,from="100.64.0.0/10,fd7a:115c:a1e0::/48",command="/usr/local/sbin/server-vault-door" <key>`. The door accepts exactly `status` and `unlock`, compared as whole strings. The sudoers rule names exactly these two commands.
- Test seam: `SERVER_VAULT_TEST_ROOT` puts a folder in front of every absolute path and skips the root check. `sudo` drops the variable, so the door cannot reach it.

## `scripts/mac-unlock.sh`, on macOS with bash 3.2

| Verb | What it does |
|------|--------------|
| `init` | Makes the two keys once and never overwrites them. Prints the server command |
| `pair <host>` | Resolves the host to its Tailscale address with `tailscale ip -4 <host>`, reads the host key over that address, reads the public address, asks for `yes`, stores all three, sends the key and expects `paired` |
| `add-address <address>` | Accepts one more public address of the same server, for a server with IPv4 and IPv6 |
| `unlock` | One pass, the same the job makes: ask, check, hand over |
| `status` | Job there or not, last lines of the log, stored server |
| `install-job`, `remove-job` | A `launchd` agent `com.skilled.bots-unlock` every 60 seconds that runs a copy of the script. `remove-job` is the one command that stops the unlock at once |

- Files in `${BOTS_UNLOCK_HOME:-$HOME/.local/share/bots-unlock}`, mode 0700: `vault.key` and `ssh_key` at 0600, `known_hosts`, `server.conf` (read, never executed), `unlock.log`.
- `ssh` with `-F /dev/null`, only the own known hosts file, `GlobalKnownHostsFile=/dev/null`, `StrictHostKeyChecking=yes`, `UpdateHostKeys=no`, `BatchMode=yes`, `IdentitiesOnly=yes`, `IdentityAgent=none`, `ConnectTimeout=10`, no forwarding. Nothing asks the keychain.
- The address must lie in `100.64.0.0/10`. Anything else is refused at `pair` and again at each pass.
- Which machine answers. A started copy of the disk has the same host key and the same Tailscale address, see `scratch/copy-trial.txt`. Only the public address differs. So one pass goes like this:
  1. Open one SSH connection that stays open (`ControlMaster`), ask `status` through it. `unlocked`: done and silent, unless the last unlock opened the vault and the bots did not start. Then the pass goes on, because only an unlock starts them.
  2. While it is open, read the public address with `tailscale ping --until-direct -c 8 --timeout 3s <address>`. Its line reads `pong from <name> (<address>) via <public address>:<port> in <time>`. `via DERP(...)` or a timeout means there is no direct way.
  3. No direct way, or an address other than the stored one: send no key, write why, notify once.
  4. Ask `status` again through the same connection, then send the key through it. A copy that took over in between has no part in that connection.
- The program is `tailscale` on `PATH`, else `/Applications/Tailscale.app/Contents/MacOS/Tailscale` with `TAILSCALE_BE_CLI=1`, so no window opens.
- Log: one line for each change of the situation, never one for each quiet minute. At most 1 MiB, then the older half goes.
- Notification with `osascript` for each unlock, each refusal for another address and each wrong key, once per event. The text goes in as an argument, never into the script source.
- After a wrong key the job waits 10 minutes, after a refusal for another address it tries again each minute and stays silent.
- Exit codes: 0 done or nothing to do, 1 wrong use, 2 a refusal or a server out of reach.
- No key in an argument, in the environment or in a message.

## `docker/compose.vault.yaml`, used after `compose.yaml`

- The volumes `checkout`, `state` and `home` get new names with the ending `-vault`, driver `local`, `type: none`, `o: bind`, `device: /srv/bots-vault/<name>`. The place is fixed and no setting moves it. New volumes `tmp` on `/tmp`, `var-tmp` on `/var/tmp` and `logs` on `/var/log/bots`.
- `read_only: true`, so nothing can be written outside the vault. `/run` is a small `tmpfs` if the image needs it. Core dumps off with `ulimits`.
- Docker writes no log file: `logging: {driver: none}`. The start goes through a shell line that writes to `/var/log/bots/container.log` in the vault and moves the file aside at a start above 10 MiB. `tini` stays the first process and `start.sh` still gets the stop signal.
- The health check stays on. Its words go nowhere, because Docker keeps them on the open disk.
