# Persistence per tool

This list names the folders that hold a login or a session for each tool.
It also names the folder that holds the program of each tool.
Program folders belong to the image and stay outside every volume.
Login folders and session folders belong on volumes so a recreated container keeps them.
Home paths below use the bot user home inside the container.

| Tool | Program home in the image | Login home to persist | Session and config homes to persist |
| --- | --- | --- | --- |
| claude | Root owned tree in the image system prefix. The trial image held the launcher at `/usr/local/lib/node_modules/@anthropic-ai/claude-code/bin/claude.exe` as the doctor probe printed. | The config dir at `~/.claude` by default with `.credentials.json` inside it. The override name is `CLAUDE_CONFIG_DIR`. This runtime also hands a vault token to a run through `CLAUDE_CODE_OAUTH_TOKEN` on a Linux host. | `~/.claude/projects/` for transcripts plus `~/.claude/settings.json` plus the file `~/.claude.json` beside the folder. |
| codex | Root owned tree in the image system prefix from the codex npm package. | `$CODEX_HOME/auth.json` with `~/.codex/auth.json` as the default home. The install guide asks for mode 0600 on that file. | The whole codex home at `~/.codex` by default. It holds `config.toml` plus `history.jsonl` plus the session store of the tool. |
| opencode | Root owned tree in the image system prefix from the `@opencode/cli@2.6.7` package at `/usr/local/lib/node_modules/@opencode/cli` with its platform binary inside that tree. | `~/.local/share/opencode/auth.json` in the data home of the tool. | The data home at `~/.local/share/opencode/` plus the config home at `~/.config/opencode/`. The config home holds `opencode.json` plus agents plus commands plus skills plus plugins. |
| pi | Root owned tree in the image system prefix from the pi coding agent package. | `~/.pi/agent/auth.json` inside the agent dir of pi. | The agent dir at `~/.pi/agent/` by default. It holds `settings.json` plus `models.json` plus `auth.json` plus the `sessions/` folder. The override name is `PI_CODING_AGENT_DIR`. |
| vibe | Root owned uv tool tree at `/root/.local/share/uv/tools/mistral-vibe` for the mistral-vibe package in the trial image. The launcher sits at `/usr/local/bin/vibe` as a symlink to `/root/.local/bin/vibe`. | No login file stands proven on Linux in this runtime. A run reads `MISTRAL_API_KEY` from the host settings through the environment with `metered: true` set on the bot. A token file route stays UNKNOWN in the spec. | `VIBE_HOME` with `~/.vibe` as the default home. This runtime writes `config.toml` plus `trusted_folders.toml` into a vibe home for a run. The exact session subfolder inside that home stays UNKNOWN in this list. |

## Reading notes per row

- claude: the upstream directory reference names `.credentials.json` as the login credential file to keep and names `projects/<project>/<session>.jsonl` files as transcripts.
  The install guide of this repository names the vault token route for a Linux host.
  Both homes persist because a container sign-in writes the credential file while a scheduled run can also receive the vault token.
- codex: the install guide of this repository names the auth file path and its mode.
  The upstream config page names `CODEX_HOME` as the state root with `config.toml` plus `auth.json` plus `history.jsonl` as common files inside it.
  Persisting the whole home covers the session store without cherry picking files that a tool version may move.
- opencode: the repository note at `.pi/custom-providers.md` names `~/.local/share/opencode/auth.json` as the credential store of opencode in prose without sharing it with pi.
  The upstream config page names `~/.config/opencode/opencode.json` as the global config file in the config home.
- pi: the install guide of this repository names `~/.pi/agent/auth.json` at mode 0600.
  The repository note at `.pi/custom-providers.md` names the agent dir defaults for `models.json` plus `settings.json` plus `auth.json`.
  The runtime recorder in this repository reads session files under `~/.pi/agent/sessions/`.
- vibe: the install guide of this repository names the metered key route for a Linux host and the refusal without `metered: true`.
  The fan-out builder in this repository sets `VIBE_HOME` per run and writes `config.toml` plus `trusted_folders.toml` into that home.
  A host home at `~/.vibe` therefore persists trust and config state across container recreations.

## Consequences for the image volumes

- Five login homes persist on volumes.
  They are the claude config dir plus the codex home plus the opencode data home plus the pi agent dir plus the vibe home.
- The opencode config home and the claude settings file plus the pi settings files also persist through those same homes.
  The opencode config home needs its own volume mount or a shared home volume that covers `~/.config/opencode/`.
- The file `~/.claude.json` sits beside the claude config dir.
  A volume plan that mounts only subfolders of home must mount that file through its parent home volume or it loses claude account state on recreation.
- No program tree lands on a volume in any row.
  A rebuild therefore gives newer tools from the new image while the homes above keep logins and sessions.
- Program trees stay owned by root in the image.
  The bot user then cannot write to a tool program or swap its binary inside a running container.

## UNKNOWN items

- The exact session subfolder name inside `VIBE_HOME` was not verified in this trial.
  Persisting the whole vibe home covers it either way.
- A vibe sign-in through a token file on Linux was not tried here.
  That question belongs to a separate trial with an operator yes.
- Exact cache homes for each tool were not listed because a cache can be rebuilt by the tool after a recreation.
