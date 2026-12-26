# Read-through of the new parts in section 3.12

The persona for this pass knows neither tool and has finished the host steps above these parts in section 3.12. Each command in the Tailscale part and in the Mosh part gets one row below. The state column uses tried for a command run in the container trial with its output seen. The state column uses documented for a command whose form comes from the official pages in `sources.md` with no live run.

## Tailscale part commands

| Command | Where it runs | State | Evidence |
|---|---|---|---|
| `curl -fsSL https://tailscale.com/install.sh \| sh` | Server over the existing SSH session | Documented | The install script address answered HTTP 200 to a head request in the container. The pipeline form comes from the Tailscale Linux install page. The script was not executed because it needs a real server with sudo. |
| `sudo tailscale up` | Server | Documented | The form comes from the Linux install page and the CLI reference page for `up`. The sign-in page step needs an account so no run was made. |
| `tailscale status` | Server | Documented | The CLI reference page shows the status table shape with the address in the first column. No daemon or account existed in the container for a live run. |
| `tailscale ip -4` | Server | Documented | The CLI reference page shows `tailscale ip -4` with an example `100.x` output. |
| `ssh <user>@<server-tailscale-address>` | Laptop or phone device | Documented | The same SSH form ran over loopback in the container with `SSH_OK` printed. The Tailscale SSH page shows plain SSH to a `100.x` address as a supported form. The tailnet route itself was not tried. |
| `hostname` | Server in the new session | Tried | The command exists in the container and printed the container name. |
| `ssh -o BatchMode=yes -o ConnectTimeout=10 <user>@<server-public-address> true` | Device on a network outside the tailnet | Partly tried | The container run against a closed local port printed `Connection refused` and exited 255. The `Connection timed out` wording for a dropped packet was not reproduced because no firewall drop was set up. |
| `ssh <user>@<server-tailscale-address>` again | Laptop after the outside check | Documented | Same form as the second session step above. The order in the guide confirms this session before the first public session closes. |
| `sudo ufw allow in on tailscale0 to any port 22 proto tcp` | Server with ufw as the host firewall | Parser tried in a container | An Ubuntu 24.04 container accepted the rule form and printed `Rules updated` with exit 0. The iptables step then failed in the container with permission denied. No real VM host firewall was changed. |

The admin console steps carry no shell command. The Machines list and the Disable key expiry choice come from the Linux install page. The provider firewall rule removal is a console action in the provider page the reader already used for the host table at the top of section 3.12.

## Mosh part commands

| Command | Where it runs | State | Evidence |
|---|---|---|---|
| `sudo apt-get update` | Server | Tried in the container form | `apt-get update` ran inside the Debian container before the package install with exit 0. The sudo prefix points at the Ubuntu VM where sudo is the normal path in this section. The container had no sudo binary because it ran as root. |
| `sudo apt-get install -y mosh` | Server | Tried in the container form | The same install inside the container added `mosh` and `mosh-server` with version lines printed for both. |
| `mosh --version` | Server and device | Tried | The container printed `mosh 1.4.0 [build mosh 1.4.0]`. |
| `locale` | Server and device and inside Mosh | Tried | The container printed `LC_CTYPE="POSIX"` by default and `LC_CTYPE="en_US.UTF-8"` after the export. |
| `sudo apt-get install -y locales` | Server | Tried in the container form | The locales package was installed inside the container as part of the trial package set. |
| `sudo locale-gen en_US.UTF-8` | Server | Tried in the container form | `locale-gen en_US.UTF-8` ran inside the container with exit 0 and generated the locale. The rerun also exited 0. |
| `export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8` on the server after `locale-gen en_US.UTF-8` and on a macOS device and `export LANG=C.UTF-8 LC_ALL=C.UTF-8` on a Linux device | Server shell and device shell | Tried in the forms named in the probe column | The server form ran in the original trial container after that locale was generated there. The macOS device form was not run on the Mac in this run. The Linux device form with the substituted example name `C.UTF-8` was tried in the repair probe container with a locale list holding `C.utf8` and no `en_US` entry. The plain connect then printed the marker and exited 0. The old single device form with `en_US.UTF-8` copied literally into that same container printed `Cannot set` warnings next to an `LC_CTYPE="en_US.UTF-8"` line and the plain connect exited 10 with the refusal. |
| `mosh --server="LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 mosh-server" <user>@<server-tailscale-address>` on a macOS device after its device export and the same combined form with `C.UTF-8` in both places on a Linux device | Device | Tried in the substituted Linux form | The combined form tried in the repair probe container is the substituted `C.UTF-8` form with the device export first. It printed the marker and exited 0. The old combined form with `en_US.UTF-8` copied literally into that same container exited 10 with the refusal. The macOS combined form was not run on the Mac in this run. The server prefix alone is now marked as optional extra text in the guide. |
| `sudo ufw allow in on tailscale0 to any port 60000:61000 proto udp` | Server with ufw as the host firewall | Parser tried in a container | An Ubuntu 24.04 container accepted the rule form and printed `Rules updated` with exit 0 for both ufw forms. The iptables step then failed in the container with permission denied. No real VM host firewall was changed. |
| `brew install mosh` | macOS device | Documented | The brew binary exists on this Mac. The formula name and the install line come from the macOS section of the Mosh home page. The install was not run on the Mac. |
| `sudo apt-get install -y mosh` on a Linux device | Linux device | Tried in the container form | Same package install evidence as the server row above. |
| `mosh <user>@<server-tailscale-address>` | Device | Tried over loopback | The container harness and the tmux sessions connected with this form to `root@127.0.0.1` many times. The tailnet address form is documented in the Tailscale part rows above. |
| `cd <checkout>` | Server shell in Mosh | Tried as a shell builtin | The placeholder stands for the clone path the reader chose in step 2 of section 3.12. |
| `alias bots='node .skilled/bin/bots.cjs'` | Server shell in Mosh | Documented | The line is the exact alias from section 3.3 of the same guide. It was added during the read-through because a fresh Mosh login shell starts outside the checkout. |
| `bots ui` | Server checkout in Mosh | Tried as the built binary | The built `bots-ui` binary ran through Mosh in the container trial and drew the screen. The binary printed `bots-ui 0.1.0 contract 2`. The `bots --help` output in the container named the screen verb form. |
| `exit` | Shell prompt in Mosh | Tried in effect | Ending the server probe closed the Mosh session in the harness runs. |

## Findings from the read-through

- The Mosh connect step first lacked a `cd` to the checkout and lacked the alias line for a fresh login shell. Both lines were added before this record was finished.
- The locale step first named only the server. The device now appears in the first sentence of that step.
- The public SSH session stays open through the firewall removal and through the outside check. The guide closes it only after the tailnet session works again.
- No step sends the reader to a second web page for a needed fact. The only web destinations are the install script and the download page and the sign-in page that the commands themselves print.
- Residual risk one: a host firewall on the VM itself can still block the Tailscale interface. The guide now names the `tailscale0` allowance with the ufw form for TCP 22 and for UDP 60000 to 61000. A host firewall of another kind still needs the same allowance in its own form.
- Residual risk two: a reader who trimmed the tailnet policy file gets no policy recipe here. The guide path needs the default reach between the reader devices and the server.
- Residual risk three: the `tailscale status` first rows and the admin console menu wording come from the official pages with no live account run. The `Documented, not run here` line at the head of the Tailscale part covers those rows.

## Verdict

Every shell command in the two new parts exists in the form written. Commands that need a rented server or an account or a tailnet stay marked as documented with no invented output. Container-tried commands carry the exact outputs recorded in `mosh-check.md`.
