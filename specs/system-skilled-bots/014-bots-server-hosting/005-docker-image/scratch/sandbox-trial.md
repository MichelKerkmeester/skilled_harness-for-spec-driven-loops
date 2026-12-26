# Sandbox trial

Date of the runs: 2026-12-26.
Host for every run in the table: the Mac in this workspace with Docker Desktop.
The Docker server printed `29.10.2 linux arm64` and kernel `7.0.14-linuxkit`.
Every container run used the name prefix `sw-sandbox-` and a memory limit of 2g.
Every run dropped every capability with `--cap-drop ALL`.
Every run set `no-new-privileges:true`.
No run used privileged mode and no run added a capability and no run switched the call filter off.
No tool in this trial made a model call and no tool in this trial signed in anywhere.
Each run started only a version probe or a help page or a doctor probe or a sandbox command with `/bin/true` as its payload.

## Ubuntu with apparmor: not tried

This host is not a Ubuntu host.
The kernel that served the containers is the Linuxkit kernel of Docker Desktop.
No virtual machine tool stands installed on this Mac for a Ubuntu guest.
The probe for `lima` and `colima` and `qemu-system-aarch64` and `qemu-system-x86_64` and `tart` and `multipass` and `limactl` printed `not found` for each name.
The Ubuntu row is therefore marked not tried for every tool.
A ready script stands at `scratch/ubuntu-apparmor-trial.sh` in this folder with its executable bit set.
The script prints the host kernel and the apparmor state and then runs the default profile row and the final profile row with the same bwrap command used here.
The script touches Docker images and containers only under the `sw-sandbox-` prefix.

## The bwrap primitive

The trial image came from `debian:bookworm-slim` with bubblewrap installed in it.
The image tag was `sw-sandbox-debian:trial`.
The container user was the normal user `bot` with uid 10001.
The payload command was the one command named for this trial.

```text
bwrap --unshare-user --unshare-pid --unshare-net --ro-bind / / --dev /dev -- /bin/true
```

Rows printed for the default Docker profile and for profiles built from the kept base profile in steps.

| Profile | Added calls in the file | Printed result | Exit |
| --- | --- | --- | --- |
| Docker default with no profile file | none | `bwrap: No permissions to create a new namespace` | 1 |
| stage0 kept base profile as a file | none | `bwrap: No permissions to create a new namespace` | 1 |
| stage1 | clone plus clone3 plus unshare | `bwrap: Failed to make / slave: Operation not permitted` | 1 |
| stage2 | stage1 plus mount plus umount plus umount2 | `bwrap: pivot_root: Operation not permitted` | 1 |
| stage3 | stage2 plus setns | `bwrap: pivot_root: Operation not permitted` | 1 |
| stage4 | stage3 plus pivot_root plus chroot | empty output | 0 |

Ablation rows removed one call at a time from the eight call set of clone plus clone3 plus unshare plus mount plus umount plus umount2 plus pivot_root plus chroot.
The payload command stayed the same in every ablation row.

| Call removed | Printed result | Exit | Verdict |
| --- | --- | --- | --- |
| clone | `bwrap: No permissions to create a new namespace` | 1 | keep |
| clone3 | empty output | 0 | drop |
| unshare | `bwrap: unshare user ns: Operation not permitted` | 1 | keep |
| mount | `bwrap: Failed to make / slave: Operation not permitted` | 1 | keep |
| umount | empty output | 0 | drop |
| umount2 | `bwrap: unmount old root: Operation not permitted` | 1 | keep |
| pivot_root | `bwrap: pivot_root: Operation not permitted` | 1 | keep |
| chroot | empty output | 0 | drop |

The setns call was dropped on the stage3 row because that row still failed at pivot_root with the same printed line.
The final profile at `.skilled/skills/system-skilled-bots/docker/seccomp.json` adds clone plus mount plus pivot_root plus umount2 plus unshare to the kept base profile and nothing else.
The final profile row with the payload command printed empty output and exited 0.
The same command as user `bot` printed `uid=10001(bot) gid=10001(bot) groups=10001(bot)` for an `id` probe in the tools image and then exited 0 for the payload command.

Reason per added call:

| Call | Failure it removes in this trial |
| --- | --- |
| unshare | `bwrap: unshare user ns: Operation not permitted` |
| clone | `bwrap: No permissions to create a new namespace` |
| mount | `bwrap: Failed to make / slave: Operation not permitted` |
| pivot_root | `bwrap: pivot_root: Operation not permitted` |
| umount2 | `bwrap: unmount old root: Operation not permitted` |

A bind variant without a fresh proc mount passed under the five call set.
That variant bound the bot home folder onto itself inside bwrap and wrote one file through the bind.
The probe mount variant failed under the five call set and under the eight call set with the same printed line `bwrap: Can't mount proc on /proc: Operation not permitted`.
The container mount table shows masked proc folds from Docker such as `/proc/bus` and `/proc/irq` and `/proc/kcore`.
That failure therefore stands outside the added calls and it belongs to the open proc question for a later operator decision.

## Rows per tool on this Mac host through Docker Desktop

The tools image tag was `sw-sandbox-tools:trial`.
It came from the local `node:22-bookworm` image with bubblewrap plus claude plus codex plus pi plus vibe installed from the public registries at their latest releases on the day of the trial plus opencode installed from the pinned package `@opencode/cli@2.6.7`.
The package that gives the opencode version line measured in the spec is `@opencode/cli` at version `2.6.7`.
Every probe in the tables below ran as the image user `bot` with uid 10001 in the ephemeral container home.
The smallest working setting column names the smallest profile in this trial that started the tool sandbox path.

| Tool | Sandbox surface in this runtime | Smallest working setting | Printed result | Exit |
| --- | --- | --- | --- | --- |
| claude | permission mode gate in this runtime plus an optional bubblewrap sandbox feature inside the tool | final profile for the bubblewrap path and default profile for the version and doctor probes | `2.1.358 (Claude Code)` and doctor as `bot` printed `1 warning found` | 0 |
| codex | preventive OS sandbox through its own `codex sandbox` command and bubblewrap on Linux | final profile | default profile printed the bwrap namespace line and final profile started `/bin/true` with empty output | 1 on default profile and 0 on final profile |
| opencode | permission rules only with no OS boundary flag in the help page of `@opencode/cli@2.6.7` | default profile for the version and help probes | `opencode v2.6.7` from the version probe of `@opencode/cli@2.6.7` | 0 |
| pi | tool allowlist only with no OS boundary flag in this runtime | default profile for the version and help probes | `1.12.0` from the version probe | 0 |
| vibe | tool allowlist plus hooks with no OS boundary flag in this runtime | default profile for the version and help probes | `vibe --version` as `bot` printed `vibe 3.2.9` | 0 |

Notes on the rows:

- claude has no sandbox subcommand that starts the bubblewrap feature without a model prompt in this trial shape.
  The version probe and the doctor probe started under the default profile and under the final profile.
  Doctor as `bot` exited 0 and printed `1 warning found` with the warning `Can't auto-update: npm global folder isn't writable`.
  The bubblewrap primitive rows above stand for the bubblewrap path of this tool.
- codex writes to a work folder were refused by the sandbox policy of the tool itself in the read-only default of the `codex sandbox` command.
  The printed line was `Read-only file system` for that write probe.
  The `/bin/true` payload in the same command exited 0 under the final profile.
- opencode from `@opencode/cli@2.6.7` printed `opencode v2.6.7` under the default profile and under the final profile with exit 0 in each run.
  Its help page listed the `debug` command under the final profile and its help page held no sandbox flag under either profile.
  No added call was proven necessary for this tool.
- pi printed a help page that lists the `--tools` allowlist flag and the `--no-tools` flag under the final profile.
  No added call was proven necessary for this tool.
- vibe printed its help page under the final profile with the signal that headless runs take a prompt file.
  The bare name `vibe` resolves as `bot` through the symlink `/usr/local/bin/vibe` to `/root/.local/bin/vibe` in the trial image.
  No added call was proven necessary for this tool.
  No prompt file was given in this trial.

A Node control probe printed `v22.24.0` under the default profile and under the final profile.
A Node worker thread probe printed `42` plus `worker-exit-0` under the final profile.
That control shows plain thread creation needs no added call beyond the kept base rules.

## Rows per tool on Ubuntu with apparmor

| Tool | System | Smallest working setting | Printed result |
| --- | --- | --- | --- |
| claude | Ubuntu LTS host with apparmor on | not tried | not tried on this Mac host |
| codex | Ubuntu LTS host with apparmor on | not tried | not tried on this Mac host |
| opencode | Ubuntu LTS host with apparmor on | not tried | not tried on this Mac host |
| pi | Ubuntu LTS host with apparmor on | not tried | not tried on this Mac host |
| vibe | Ubuntu LTS host with apparmor on | not tried | not tried on this Mac host |

The ready script that fills these rows stands at `scratch/ubuntu-apparmor-trial.sh`.
It bakes no result in advance and it prints each row exit code as it runs.

## Files from the trial

- `scratch/Dockerfile.bwrap-trial` built the debian trial image.
- `scratch/Dockerfile.tools-trial` built the tools trial image.
- `scratch/make-trial-profiles.py` built the stage profiles from the kept base profile.
- `scratch/make-ablation-profiles.py` built the one call removal profiles.
- `scratch/seccomp-stage0.json` through `scratch/seccomp-stage4.json` hold the stage profiles.
- `scratch/seccomp-full8.json` plus the `scratch/seccomp-minus-*.json` files hold the ablation profiles.
- `scratch/seccomp-minimal5.json` holds the five call candidate that became the final profile.
- `scratch/ubuntu-apparmor-trial.sh` stands ready for a Ubuntu host.

The final profile keeps the default action `SCMP_ACT_ERRNO` from the base profile.
The dangerous module and kernel and bpf calls stay behind capability rules in the kept base rules or stay absent from the file.
No row in this trial needed privileged mode and no row needed an added capability.
