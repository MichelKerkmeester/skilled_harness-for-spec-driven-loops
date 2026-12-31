# Bots on one Linux host, with the Docker image

The image holds the five AI tools, Node, the terminal screen, `agent-browser` with Chromium, `age`, `cloudflared` and `ps`. It does not hold this repository. Your checkout, your bot state and your logins live on named volumes and outlive the container. Nothing is published, so you build the image yourself on the host.

The compose files start three services from that one image. The `bots` service runs the bots. The `agents` service runs ordinary Claude Code jobs that you start with `bots cloud`, in a second container with its own home and work folder and no bot volume. The `agents` service has no open port, drops every capability and mounts no Docker socket. Its memory limit is 12 GiB. Its own logins live in its own home, apart from the bot logins. The small `tools` service fetches the newest AI tools for `bots` each day.

## 1. OVERVIEW

This guide builds the image on one Linux host, starts the services, logs each tool in and checks the result. It then covers updates, backups, the encrypted vault form and removal.

## First run in ten steps

1. Install Docker with the Compose plugin on the Linux host. Check: `docker compose version` prints a version.
2. Clone this repository on the host and enter the docker folder:
   ```bash
   git clone <repository-url>
   cd <repository>/.skilled/skills/system-skilled-bots/docker
   ```
3. Choose the time zone before the first schedule and export it in your shell:
   ```bash
   export TZ=Europe/Amsterdam
   date
   ```
   The `date` output must show the local time of that time zone. Replace the example with your own zone.
4. Build the image:
   ```bash
   docker compose --env-file versions.env build
   ```
5. Start the container. On a host with AppArmor, such as Ubuntu, load the profile of the container first:
   ```bash
   sudo install -m 0644 apparmor-profile /etc/apparmor.d/skilled-bots
   sudo apparmor_parser -r /etc/apparmor.d/skilled-bots
   ```
   This is needed once per host. The host loads the file again at every boot. `cat /sys/module/apparmor/parameters/enabled` prints `Y` on a host with AppArmor, and a host without it skips these two lines. Then start:
   ```bash
   docker compose --env-file versions.env up -d
   ```
   With no checkout on its volume yet, the container stays up, stays unhealthy and prints the clone step as its next step.
6. Clone this repository onto the checkout volume:
   ```bash
   docker compose --env-file versions.env exec bots git clone <repository-url> /srv/bots/checkout
   ```
7. Restart the container so the start file installs the npm packages of the checkout and starts the host process:
   ```bash
   docker compose --env-file versions.env restart bots
   ```
8. Wait until the container is healthy. The first start downloads the npm packages and can take a few minutes:
   ```bash
   docker compose --env-file versions.env ps
   docker compose --env-file versions.env logs bots
   ```
   The status must read `(healthy)`.
9. Log in each tool your bots use, as the login table below shows. Then prove the five tool versions:
   ```bash
   docker compose --env-file versions.env exec bots claude --version
   docker compose --env-file versions.env exec bots codex --version
   docker compose --env-file versions.env exec bots opencode --version
   docker compose --env-file versions.env exec bots pi --version
   docker compose --env-file versions.env exec bots vibe --version
   ```
   Vibe prints the version its row holds in `versions.env`. The other four print that version or a newer one, because they update each day.
10. Write a first bot from the template, commit it in the checkout volume, install its schedule and enable it:
    ```bash
    docker compose --env-file versions.env exec bots sh -c 'mkdir -p bots/digest && cp .skilled/skills/system-skilled-bots/assets/bot-template.txt bots/digest/BOT.md'
    ```
    Edit `bots/digest/BOT.md` inside the container until its id reads `digest` and its body is not empty. Replace its trigger line `trigger: {kind: manual}` with `trigger: {kind: cron, expression: "0 9 * * *"}` so the schedule install writes a job file. The template bot works in its own copy of the checkout. The start file puts these copies in `/home/bots/worktrees` on the home volume, unless you set another folder with `git config speckit.worktreeBase`. Then commit it and install the schedule:
    ```bash
    docker compose --env-file versions.env exec bots git -C /srv/bots/checkout add -A
    docker compose --env-file versions.env exec bots git -C /srv/bots/checkout -c user.email=you@example.invalid -c user.name=you commit -m "first bot"
    docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs schedule install digest
    docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs enable digest
    ```
    Install the queue job once per host. It starts a run again after you answer its question, and without it an answered run stays queued:
    ```bash
    docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs schedule install drain
    docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs enable drain
    ```
    Check with `docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs list` that the bot reads as scheduled.

## Logins

Logins live in the home volume at `/home/bots`, so they survive a rebuilt image. The state volume holds the bot state, the secrets store and the schedules.

| Tool | Headless login | Where it lives |
|---|---|---|
| Claude Code | Run `claude setup-token` on a machine with a browser, then store the token in the vault file store as section 3.10 of the install guide shows | The vault under the state volume |
| Codex | Run `codex login --device-auth` inside the container, or bring `auth.json` in with the one way below | `/home/bots/.codex/auth.json` |
| OpenCode | Run `opencode auth login` inside the container | `/home/bots/.local/share/opencode/auth.json` |
| Pi-Bolt | Run `pi auth login <provider> --no-browser` inside the container for a sign-in with a code, or `--api-key` instead for a key | `/home/bots/.pi/agent/auth.json` |
| Mistral Vibe | Run `vibe --setup` inside the container, finish the sign-in in a browser on any device and leave `MISTRAL_API_KEY` unset. All Vibe runs share this sign-in, so never copy its files elsewhere: a copy revokes the other | `/home/bots/.vibe`. Runs bill the Vibe plan |
| Mistral Vibe on an API key | Only when you choose to pay per token. Put `MISTRAL_API_KEY` in the owner-only host settings file and set `metered: true` in the bot definition. Every job then sees that key, so add `--metered` to each `schedule install`, also for bots of another tool. Without it the install refuses with `metered-key-in-unit` | The host settings file on the state volume. This bills the Mistral API budget |

### Logins in the `agents` container

The `agents` container keeps its own logins in its own home volume `agents-home`, the home folder of that container. A Claude `setup-token` login lets jobs run but does not turn the Claude app switch on. These logins stay apart from the bot logins in `home`.

| Tool | Login command | Where it lives |
|---|---|---|
| Claude Code | Run `claude auth login` inside `agents` for a full Claude subscription login | The `agents` home volume (`agents-home`) |
| OpenCode Go | Run `opencode auth login` inside `agents` and pick OpenCode Go | The `agents` home volume (`agents-home`) |
| Codex | Run `codex login --device-auth` inside `agents` | The `agents` home volume (`agents-home`) |
| Pi-Bolt | Run `pi auth login <provider>` inside `agents` (`pi` and `pi-bolt` are the same program there after the first update). Add `--no-browser` for a sign-in with a code or `--api-key` for a key | `~/.pi/agent/auth.json` in the `agents` home volume |

### Bring a login file in

Use this one way, so the file belongs to the bots user and stays writable when Codex renews it:

```bash
docker compose --env-file versions.env exec -T bots sh -c 'mkdir -p ~/.codex && cat > ~/.codex/auth.json && chmod 600 ~/.codex/auth.json' < ~/.codex/auth.json
```

A file copied with a plain copy can belong to your host user instead. The bots user could then read it but never renew it.

## Update

On a host with the encrypted vault form, add `-f compose.yaml -f compose.vault.yaml` to each command below. A plain `up -d` replaces the container with one on empty volumes on the open disk.

Tools first. Edit the version and the two checksum lines of one tool in `versions.env`, then rebuild and recreate the container. A move of Vibe also changes the two wheel URL lines in `versions.env`, because each wheel file name carries the Vibe version and the build refuses a wheel that does not:

```bash
docker compose --env-file versions.env build
docker compose --env-file versions.env up -d
```

When `apparmor-profile` changed with an update, load it again with the two `sudo` lines of step 5 before `up -d`. All services share the one image, so a rebuild and an `up -d` update all of them.

The volumes stay untouched, so logins, schedules, agent jobs and open questions survive. The five tools of the image cannot update themselves, because their files belong to root and their own update settings are off. The daily updates below land beside them.

### The self-undoing update

The manual steps above arm nothing. Only the update command starts the timer that can put an update back by itself. Run it from the host checkout as root:

```bash
sudo .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh apply
```

It prints the exact commands and waits for one typed yes. Nothing changes before the yes. After the yes it tags the old image as `skilled-bots:before-upgrade`, arms the `bots-update-check` systemd timer with its units and writes the pending record `host-update.lock` in `/var/lib/server-update` at mode 0600 with the old image and the old checkout commits. That folder is root owned at mode 0700 and nothing the script writes stands in the state root, so nothing a bot writes there can steer the check. Only then does it change a container. It reads no commit from the host checkout. In the container it fetches, takes the commit of the upstream branch, writes it into the record and merges `--ff-only` to exactly that commit. It refuses before the yes when the checkout holds uncommitted work, is detached, holds commits that are not pushed or cannot go forward, because the way back could not keep them. It also refuses on a standby host.

The timer runs `server-update check` every 30 seconds over a window of 600 seconds of watch by default. Each check adds the time since the last one, never less than 0 and never more than two check intervals, and adds nothing while a pause holds. Three proofs must all hold before the window ends: the new version runs (the `bots` container runs the new image and its checkout reads the new commit), the host status is healthy and the heartbeat moves. When all three hold, the record is confirmed and removed and the timer and its units are gone. When the window ends without them, the check puts the old version back in this order: it retags the recorded old image id to the name the compose file reads, checks out the old commit, runs the two `npm ci` only when a package-lock.json differs between the two commits, then runs `up -d --no-build` and restarts. The git and npm steps run in a one-shot container of the old image, because the new container may be crashing and takes no exec. A failed step stays current, is tried at most five times and then ends as rollback-failed with the way by hand. When the docker daemon does not answer, a check does nothing, counts no try and says so in one line. The check writes `host-update-report.json` in `/var/lib/server-update`. The report names the failed proofs, the old and new versions and the result of each restore command. State data is never put back by itself.

A pause holds the countdown and never rolls back: a live backup mark, a restore staging folder, a standby role, a locked vault, the pause file `host-update-pause.lock` in `/var/lib/server-update` or a `bots` container in state `exited`. A `restarting` container is no pause. All pauses together past 24 hours stop the timer with a report that the update was never proved.

Read the outcome with `sudo /usr/local/sbin/server-update status --json`. The command installs itself there on the first apply. On a host with the encrypted vault form it reads the vault settings itself and uses both compose files. Pass `--compose-dir` and `--state-root` when they stand somewhere else, and `--window <seconds>` for a longer window.

### Daily tool updates

Claude Code, Codex, OpenCode and Pi-Bolt move to their newest release by themselves, for the bots and for the agent work. The first look comes at the start, then one each day, and one after an hour when an update failed. Only Vibe keeps the version of the image.

- **For `bots`** the `tools` service does it. It writes each release into the volume `tools`, which `bots` can only read, so no bot can change the program of the next run. The tools keep their path, so installed schedules need no change.
- **For `agents`** the container does it itself, in its home volume. It also updates Pi-Bolt, which checks the signature of its release, and from the first update on `pi` there starts that same program. A regular file named `pi` in `~/.local/bin` is moved aside to `pi.before-pi-bolt-<time>`, and the log says so.

The download must match the checksum of its release and the new program must print its own version before it takes over. When a check fails, the old version stays. A run or session keeps the version it started with. Pi-Bolt in `agents` is the exception: its own update replaces the program in place, so a session that is open at that moment can see new files. Its build before the update stays on disk. For all others the release before the newest stays on disk, and so does each one replaced in the last two days.

A new release is not tried on your bots first. When one breaks a bot, go back to the versions of the image and stay there:

```bash
docker compose --env-file versions.env stop tools
docker compose --env-file versions.env run --rm --entrypoint rm tools -rf /srv/bots-tools/.local/bin
```

This removes only the links, so a run that still uses the new release can end. A later `up -d` starts the updates again.

Each look writes one line per tool that begins with `agent-tools:` to the container log. To look at once, restart `tools` for the bots and run the updater in `agents` for the agent work:

```bash
docker compose --env-file versions.env restart tools
docker compose --env-file versions.env exec agents node /opt/bots/update-agent-tools.cjs
```

Bots next. Pull the new checkout revision onto the checkout volume and restart:

```bash
docker compose --env-file versions.env exec bots git -C /srv/bots/checkout pull
docker compose --env-file versions.env restart bots
```

**An update from a version before 0.8.0.0.** The bots code moved to other folders, and the start file of the old image looks in the old ones. A restart on the old image then stops with `no bots host serve process yet` and advises a pull that you already did. Use this order and restart nothing in between:

1. Stand the bots down with `bots host role standby`, so no scheduled run starts halfway.
2. Pull the clone on the host that holds this folder, then run the `build` line above.
3. Pull the checkout on the volume with the `git pull` line above, but skip the `restart` line.
4. Install the packages at their new place with `docker compose --env-file versions.env exec bots npm --prefix /srv/bots/checkout/.skilled/skills/system-skilled-bots/backend ci`.
5. Run the `up -d` line above, which starts the new image, then `bots host role active`.

The start file checks that the npm packages of the pulled checkout load with the Node of the image. When they do not, it names the two `npm ci` commands to run.

## Limit the build cache

Each build leaves a cache on the host. One build of this image left about 7 GB. One command sets how much Docker keeps, and section 3.18 of [../INSTALL-GUIDE.md](../INSTALL-GUIDE.md) helps you choose the size and a warning for a full disk:

```bash
sudo bash .skilled/skills/system-skilled-bots/backend/scripts/server-space.sh setup --cache-gb 10
```

It writes this block into `/etc/docker/daemon.json` and keeps your other settings. You can also write it by hand:

```json
{
  "builder": {
    "gc": {
      "enabled": true,
      "defaultKeepStorage": "10GB"
    }
  }
}
```

The limit works after `sudo systemctl restart docker`. That restart stops every container, so look for running work first.

## Backup and restore

Back the host up with the bots host backup command from inside the container:

```bash
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs host role standby
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs host backup /home/bots/backup.age --recipient <age-public-key>
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs host role active
```

The backup refuses while the host is active, so the first command puts it on standby. The last one lets the bots run again and asks you to type a yes. Leave it out when this host is being replaced, so only one host fires the schedules.

Replace `<age-public-key>` with your age public key. The backup file sits outside the state root in this example. The backup is encrypted with `age`, which the image holds for this job. Keep the backup and its key off the host. Restore it with the matching host restore command before the first schedule on a new host, then log each tool in again as the table above shows. A login that a tool version change invalidates must be proven again before scheduled runs count it as done.

**Without standing the host down by hand.** In this container one command does all three steps. It holds the jobs, lowers the role, waits at most 10 minutes for a busy run, packs and gives the role back:

```bash
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs host backup /home/bots/backup.age --give-role-back --recipient <age-public-key>
```

The channel listeners, the event intake and the bridge stop for that time and start again after it. The `bots host serve` process of the container gives the role back when the backup is killed or the container restarts. The command exits 7 when a run stayed busy. With `-` in the place of the file the encrypted bytes go to standard output and every message goes to standard error. In the vault form your Mac can fetch such a backup each night, as section 3.19 of [../INSTALL-GUIDE.md](../INSTALL-GUIDE.md) shows.

## Encrypted vault form (optional)

Use this form only after the vault setup in section 3.16 of [../INSTALL-GUIDE.md](../INSTALL-GUIDE.md). That section covers the recovery key. It covers a lost Mac. It covers a lost server as well.

This form uses both compose files together. `compose.yaml` comes first. `compose.vault.yaml` comes after it. Every compose command in this file needs both `-f` options on such a host, also the ones under Update and Remove:

```bash
docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml build
docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml up -d
docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml ps
docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml exec bots cat /var/log/bots/container.log
docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml down
```

A plain `up -d` without them replaces the container with one on empty volumes on the open disk. The bots then run without their logins, and a new login lands outside the vault. When that happened, run the `up -d` line above, make each login new that you made in between and remove the plain volumes.

The volumes `checkout-vault`, `state-vault` and `home-vault` bind to folders in the vault. The folders `tmp` and `var-tmp` and `logs` bind there as well. The `agents` service uses five folders of its own in the vault: `agents-home-vault`, `agents-work-vault`, `agents-tmp`, `agents-var-tmp` and `agents-logs`. They bind to `agents-home`, `agents-work`, `agents-tmp`, `agents-var-tmp` and `agents-logs` under `/srv/bots-vault`. The vault folder is always `/srv/bots-vault`. `down -v` removes the volume names only and the files stay in the vault. Only the downloaded releases of `tools` go, and they come back at the next start. The root filesystem of `bots` and `agents` stays read only, and Docker writes no log file for them. The `tools` service runs as in the plain form, because it holds only public programs. Container output goes to `/var/log/bots/container.log` inside the vault. The log of `agents` is `/srv/bots-vault/agents-logs/container.log` on the host. The health check runs as in the plain form and `ps` shows `healthy`. Its words go nowhere, because Docker keeps them on the open disk. `docker compose logs` therefore shows nothing for these two. When a container is not healthy or not running, read `sudo cat /srv/bots-vault/logs/container.log` for `bots` or `sudo cat /srv/bots-vault/agents-logs/container.log` for `agents` on the host. A `bots` log above 10 MiB moves aside at the next start. An `agents` log above 10 MiB moves aside at the next start. The running `agents` container also checks its log every 60 rounds of its loop. It copies the log aside and clears it when the log passes 10 MiB.

An existing vault gets the five `agents` folders at its next unlock after the new `server-vault` script is installed. See section 3.17 of [../INSTALL-GUIDE.md](../INSTALL-GUIDE.md).

While the vault stays locked, its folders do not exist. Docker then refuses to start the container. That refusal is expected. Run `sudo server-vault unlock` on the server. Type the recovery key at the prompt to open the vault. Your Mac job sends the key for a normal restart.

## Terminal screen

Open the terminal screen from the checkout:

```bash
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs ui
```

The screen binary is built into the image at `/usr/local/bin/bots-ui`, so the host needs no Rust toolchain. Add `--version` after `ui` to print the version of that binary without opening the screen.

## Browser for bots

A bot asks for the browser in its `BOT.md` and the switch stays off until it does:

```yaml
browser: true
egress: {allow: ["example.com"]}
```

- Switch it off by removing `browser: true` or by setting it to `false`. The next run starts no browser and the bot gets no browser skill.
- The browser reaches only the sites in that bot's own `egress.allow` list. It does not get the model hosts the repository list adds for the executor. An empty list is refused `browser-needs-sites` and a value other than true or false is refused `browser-invalid`.
- The bot needs a Linux host and `egress.enforce` set to true in `bots/config.json`. A run without them is refused `browser-needs-linux` or `browser-needs-egress` before any child starts. `bots setup --check` shows a `host:browser` row for the bot and names each missing piece.
- On a host with AppArmor, load `apparmor-profile` as step 5 shows before the first browser run. The default Docker profile refuses mounts and the sandbox of Chromium then cannot start.
- All bots in the container run as the one `bots` user. A program of one bot can therefore reach the browser socket of another bot in the same container. Put bots that must not share a browser in separate containers or on separate hosts.
- The runner hands the browser server to each tool in the form that tool reads: a config file for Claude Code, dotted config keys for Codex, a config file for OpenCode, an extension file for Pi and a config entry for Vibe. Pi loads the extension file the runner writes under the run folder and the server stands ready before the first prompt.
- Only Codex bots and read-only Claude Code bots with their locked start can have the browser in this container. OpenCode, Pi and Vibe bots are refused before they start. Section 3.15 of the install guide names each refusal.

The bot opens an allowed page and acts on snapshot refs by command. It also takes a screenshot and reads a control position from the picture and clicks there with the mouse for pages that draw their controls with no labels. Chromium keeps its own sandbox on every start and a start that cannot turn it on ends with exit 3 and a named reason. Section 3.15 of [../INSTALL-GUIDE.md](../INSTALL-GUIDE.md) covers the switch, the site list and the limits in full.

## Remove

Stop all containers without deleting data:

```bash
docker compose --env-file versions.env down
```

Delete the volumes too, with every login, schedule, agent job and agent copy in them. In the encrypted vault form this deletes no login and no bot data. There, run the `down` line of that section, close the vault with `sudo server-vault lock` and delete `/var/lib/server-vault/vault.img`:

```bash
docker compose --env-file versions.env down -v
```

**Remove agent work alone.** This removes the `agents` container and its data and leaves the `bots` container and every bot volume untouched. In the plain form:

```bash
docker compose --env-file versions.env rm -s -f agents
docker volume rm skilled-bots_agents-home skilled-bots_agents-work
```

In the encrypted vault form, while the vault is open:

```bash
docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml rm -s -f agents
docker volume rm skilled-bots_agents-home-vault skilled-bots_agents-work-vault skilled-bots_agents-tmp skilled-bots_agents-var-tmp skilled-bots_agents-logs
sudo rm -rf /srv/bots-vault/agents-home /srv/bots-vault/agents-work /srv/bots-vault/agents-tmp /srv/bots-vault/agents-var-tmp /srv/bots-vault/agents-logs
```

This loses every agent job, its copy and its record, the agent sessions and conversations, both logins of the `agents` container, the Claude app switch with its log and the agent logs. The bots keep their volumes and folders. The compose files still name the `agents` service, so a later `up -d` starts it again on empty volumes or folders. Remove the `agents` service and the `agents-net` network from the compose files when the service should stay gone. Section 7 of [../INSTALL-GUIDE.md](../INSTALL-GUIDE.md) has the same removal steps.

## What the settings mean

- The container runs as the `bots` user, never as root.
- Every capability is dropped and `no-new-privileges` is set.
- The call filter in `seccomp.json` stays on. A tool whose sandbox cannot start under it is refused rather than run without a sandbox.
- A bot that asks for a browser gets `agent-browser` with the Chromium of the image. Every start goes through `/opt/bots/start-chromium.sh`. It drops the switches that turn the sandbox off by name and ends with exit 3 when the sandbox probe fails. The probe makes a user space and calls `chroot` in it as the Chromium sandbox does. The call filter allows `chroot` unconditionally for that probe and `seccomp-allowlist.txt` holds the approved content of the whole filter. The policy at `/etc/chromium/policies/managed/bots.json` blocks `file:` and `chrome:` addresses. The start ends with exit 4 when an interface besides `lo` exists in its network. The tunnel devices that Linux puts into every new network pass only while they have no traffic, no route and no IPv6 address, because nothing can leave through them in that state. It ends with exit 5 when the installed policy is missing or differs from the shipped one.
- The profile in `apparmor-profile` replaces the default AppArmor profile of Docker on a host that has AppArmor. The default one refuses every mount, so no tool sandbox starts under it. Ours is the same profile with `mount` and `pivot_root` allowed. Because the container has no capability, a mount works only inside a user namespace of its own and never on the host.
- No port is open and no Docker socket is mounted. Reach the container with `docker compose exec`.
- Chromium and its fonts are in the image for the bot browser. The design check of the software factory does not go through the bot start script and still refuses its pictures in this container with `capture-unavailable` or the words of the lock, and never takes them without a sandbox. Section 15.8 of the user guide says where pictures do work.
- Memory is limited to 2 GiB for `bots`, 12 GiB for `agents` and 1 GiB for `tools`. The `agents` limit is the line `mem_limit: 12g` under `agents` in `compose.yaml`. Shared memory is 1 GiB within each limit. Container logs stop at 10 MiB per file. In the vault form the limit is checked at each start. The running `agents` container checks its log again every 60 rounds of its loop.
- All containers run as the `bots` user and have no open port or Docker socket. The `agents` and `tools` containers each have their own bridge network and never join the network of `bots`. `tools` holds no login and no bot data. Its volume stays outside the encrypted vault, because it holds only public programs.
- A stop gives running jobs 30 seconds to end. A crash or a host reboot starts the container again.
- The time zone from step 3 reaches every scheduled job.

## When a step fails

| Symptom | Next step |
|---|---|
| The start fails with `unable to apply apparmor profile` | Load the profile with the two `sudo` lines of step 5, then start again |
| A tool says `bwrap: Failed to make / slave: Permission denied` | The container runs under another AppArmor profile. Check that `docker compose config` shows `apparmor=skilled-bots`, then recreate the container |
| The container stays unhealthy with no checkout message | Run the logs command of step 8 and clone the repository as step 6 shows |
| The start file names a folder it cannot write | Make the folder writable by user 10001, or remove the volume and start again so it takes the ownership of the image folder |
| The start file names a Mac folder | Use the named volumes from `compose.yaml` instead of a folder of the Mac |
| The start file names missing npm packages | Run the two `npm ci` commands it prints, then restart the container |
| Vibe or another program prints a version that differs from `versions.env` | Rebuild with `docker compose --env-file versions.env build` and read its error. Claude Code, Codex, OpenCode and Pi-Bolt may be newer, because they update each day |
| The browser start ends with exit 3 | The sandbox probe failed. Read the reason after the colon and check that the container runs with the shipped call filter |
| The browser start ends with exit 4 | An interface besides `lo` exists in the network of the browser. Run the browser in its closed network with `lo` alone |
| The browser start ends with exit 5 | The installed Chromium policy is missing or differs from the shipped one. Rebuild the image so both files match again |
