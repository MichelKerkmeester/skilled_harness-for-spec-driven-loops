# Bots on one Linux host, with the Docker image

The image holds the five AI tools, Node, the terminal screen, `age`, `cloudflared` and `ps`. It does not hold this repository. Your checkout, your bot state and your logins live on named volumes and outlive the container. Nothing is published, so you build the image yourself on the host.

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
5. Start the container:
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
   Each line prints the version its row holds in `versions.env`.
10. Write a first bot from the template, commit it in the checkout volume, install its schedule and enable it:
    ```bash
    docker compose --env-file versions.env exec bots sh -c 'mkdir -p bots/digest && cp .skilled/skills/system-skilled-bots/assets/bot-template.txt bots/digest/BOT.md'
    ```
    Edit `bots/digest/BOT.md` inside the container until its id reads `digest` and its body is not empty. Replace its trigger line `trigger: {kind: manual}` with `trigger: {kind: cron, expression: "0 9 * * *"}` so the schedule install writes a job file. Then commit it and install the schedule:
    ```bash
    docker compose --env-file versions.env exec bots git -C /srv/bots/checkout add -A
    docker compose --env-file versions.env exec bots git -C /srv/bots/checkout -c user.email=you@example.invalid -c user.name=you commit -m "first bot"
    docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs schedule install digest
    docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs enable digest
    ```
    Check with `docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs list` that the bot reads as scheduled.

## Logins

Logins live in the home volume at `/home/bots`, so they survive a rebuilt image. The state volume holds the bot state, the secrets store and the schedules.

| Tool | Headless login | Where it lives |
|---|---|---|
| Claude Code | Run `claude setup-token` on a machine with a browser, then store the token in the vault file store as section 3.10 of the install guide shows | The vault under the state volume |
| Codex | Run `codex login --device-auth` inside the container, or bring `auth.json` in with the one way below | `/home/bots/.codex/auth.json` |
| OpenCode | Run `opencode auth login` inside the container | `/home/bots/.local/share/opencode/auth.json` |
| Pi | Sign in inside the container with the provider login of `pi` | `/home/bots/.pi/agent/auth.json` |
| Mistral Vibe | No plan login works on Linux. Put `MISTRAL_API_KEY` in the owner-only host settings file and set `metered: true` in the bot definition | The host settings file on the state volume. This bills the Mistral API budget |

### Bring a login file in

Use this one way, so the file belongs to the bots user and stays writable when Codex renews it:

```bash
docker compose --env-file versions.env exec -T bots sh -c 'mkdir -p ~/.codex && cat > ~/.codex/auth.json && chmod 600 ~/.codex/auth.json' < ~/.codex/auth.json
```

A file copied with a plain copy can belong to your host user instead. The bots user could then read it but never renew it.

## Update

Tools first. Edit the version and the two checksum lines of one tool in `versions.env`, then rebuild and recreate the container. A move of Vibe also changes the two wheel URL lines in `versions.env`, because each wheel file name carries the Vibe version and the build refuses a wheel that does not:

```bash
docker compose --env-file versions.env build
docker compose --env-file versions.env up -d
```

The volumes stay untouched, so logins, schedules and open questions survive. The five tools cannot update themselves, because their files belong to root and their own update settings are off.

Bots next. Pull the new checkout revision onto the checkout volume and restart:

```bash
docker compose --env-file versions.env exec bots git -C /srv/bots/checkout pull
docker compose --env-file versions.env restart bots
```

The start file checks that the npm packages of the pulled checkout load with the Node of the image. When they do not, it names the two `npm ci` commands to run.

## Backup and restore

Back the host up with the bots host backup command from inside the container:

```bash
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs host role standby
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs host backup /home/bots/backup.age --recipient <age-public-key>
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs host role active
```

The backup refuses while the host is active, so the first command puts it on standby. The last one lets the bots run again and asks you to type a yes. Leave it out when this host is being replaced, so only one host fires the schedules.

Replace `<age-public-key>` with your age public key. The backup file sits outside the state root in this example. The backup is encrypted with `age`, which the image holds for this job. Keep the backup and its key off the host. Restore it with the matching host restore command before the first schedule on a new host, then log each tool in again as the table above shows. A login that a tool version change invalidates must be proven again before scheduled runs count it as done.

## Terminal screen

Open the terminal screen from the checkout:

```bash
docker compose --env-file versions.env exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs ui
```

The screen binary is built into the image at `/usr/local/bin/bots-ui`, so the host needs no Rust toolchain. Add `--version` after `ui` to print the version of that binary without opening the screen.

## Remove

Stop the container without deleting data:

```bash
docker compose --env-file versions.env down
```

Delete the volumes too, with every login and schedule in them:

```bash
docker compose --env-file versions.env down -v
```

## What the settings mean

- The container runs as the `bots` user, never as root.
- Every capability is dropped and `no-new-privileges` is set.
- The call filter in `seccomp.json` stays on. A tool whose sandbox cannot start under it is refused rather than run without a sandbox.
- No port is open and no Docker socket is mounted. Reach the container with `docker compose exec`.
- Chromium and its fonts are in the image, but the shipped settings refuse its sandbox and the capture lock. So a design check of the software factory refuses its pictures in this container with `capture-unavailable` or the words of the lock, and never takes them without a sandbox. Section 15.8 of the user guide says where pictures do work.
- Memory is limited to 2 GiB, shared memory to 1 GiB within it, and container logs stop at 10 MiB per file.
- A stop gives running jobs 30 seconds to end. A crash or a host reboot starts the container again.
- The time zone from step 3 reaches every scheduled job.

## When a step fails

| Symptom | Next step |
|---|---|
| The container stays unhealthy with no checkout message | Run the logs command of step 8 and clone the repository as step 6 shows |
| The start file names a folder it cannot write | Make the folder writable by user 10001, or remove the volume and start again so it takes the ownership of the image folder |
| The start file names a Mac folder | Use the named volumes from `compose.yaml` instead of a folder of the Mac |
| The start file names missing npm packages | Run the two `npm ci` commands it prints, then restart the container |
| A tool prints a version that differs from `versions.env` | Rebuild with `docker compose --env-file versions.env build` and read its error |
