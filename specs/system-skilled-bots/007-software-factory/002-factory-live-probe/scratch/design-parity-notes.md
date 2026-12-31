### figma
**Figma access for a trusted fetcher: report**

Marks: **R** = read (URL or path:line). **I** = inferred. Doc pages for rate limits, file endpoints, webhooks and the changelog were read as raw text. The other doc pages were read through WebFetch summaries, so their exact wording is unverified.
`D` = https://developers.figma.com/docs . `W` = /Users/michelkerkmeester/worktrees/public/792-software-factory . REST base is `https://api.figma.com`.

## Bottom line
- **I:** A trusted program can fetch node JSON, rendered PNG or SVG, components, styles, dev resources and dev status with a scoped personal token over plain REST. It needs no MCP server or Figma Desktop.
- **I:** It can write these into `F/bots-state/job/input/` before the drain. This matches the contract: bots reach no connector and hold no secrets (`W/specs/system-skilled-bots/007-software-factory/shared-contract.md` §3, §8).
- Variables need Enterprise. Code Connect mappings have no documented REST read.

## Endpoints

**Files** (R: D/rest-api/file-endpoints/)

| Endpoint | Scope | Tier |
|---|---|---|
| `GET /v1/files/:key` (`version, ids, depth, geometry, plugin_data, branch_data`) | `file_content:read` | 1 |
| `GET /v1/files/:key/nodes?ids=` | `file_content:read` | 1 |
| `GET /v1/images/:key?ids=&scale=0.01–4&format=jpg\|png\|svg\|pdf` (also `use_absolute_bounds`, `contents_only`, `svg_*`, `version`) | `file_content:read` | 1 |
| `GET /v1/files/:key/images` (image fills) | `file_content:read` | 2 |
| `GET /v1/files/:key/meta` | `file_metadata:read` | 3 |
| `GET /v1/files/:key/versions` (D/rest-api/version-history-endpoints/) | `file_versions:read` | 2 |

- Rendered images: "The image assets will expire after 30 days." "Images up to 32 megapixels can be exported"; larger ones are scaled down.
- Image fills: URLs "will expire after no more than 14 days".
- Entries in `nodes` and `images` can be null.
- **I:** Download the bytes at fetch time and never hand a URL to the bot or the handover.

**Fields useful for comparison** (R: D/rest-api/file-node-types/): `absoluteBoundingBox`, `absoluteRenderBounds`, `layoutMode`, `layoutSizing*`, `padding*`, `itemSpacing`, axis alignment, grid fields, `styles`, `componentId`, `componentProperties`, `componentPropertyDefinitions`, `overrides`, and `devStatus` (Ready for dev, Completed or null).

**Components, sets and styles** (R: D/rest-api/component-endpoints/), all Tier 3:
- `GET /v1/files/:file_key/components`, `/component_sets`, `/styles`: `library_content:read`.
- `GET /v1/teams/:team_id/components`, `/component_sets`, `/styles`: `team_library_content:read`, paginated.
- `GET /v1/components/:key`, `/v1/component_sets/:key`, `/v1/styles/:key`: `library_assets:read`.
- The lists cover published items only, and branch keys do not work.
- **I:** For unpublished components, use the nodes endpoint on the COMPONENT or COMPONENT_SET node id.

**Variables** (R: D/rest-api/variables-endpoints/):
- `GET /v1/files/:file_key/variables/local` and `/published`: `file_variables:read`, Tier 2.
- `POST /v1/files/:file_key/variables`: `file_variables:write`, Tier 3.
- "This API is available to full members of Enterprise orgs."
- File JSON carries `boundVariables` with `variableId`.
- **I:** Without Enterprise, the program sees ids and resolved paint and number values, but no token names through REST.

**Dev Resources** (R: D/rest-api/dev-resources-endpoints/), Tier 2:
- `GET /v1/files/:file_key/dev_resources?node_ids=`: `file_dev_resources:read`.
- `POST` and `PUT /v1/dev_resources`, `DELETE /v1/files/:file_key/dev_resources/:dev_resource_id`: `file_dev_resources:write`.
- Limit of 10 per node, no duplicate URL, main file key only. A 200 can still carry per-item errors.
- **I:** This could link a node to its ClickUp task or route.

**Code Connect**
- Needs a Dev or Full seat on Professional, Organization or Enterprise. Professional allows one library and one framework. (R: D/code-connect/)
- The CLI token needs Code Connect **Write** and File content **Read** (R: D/code-connect/quickstart-guide/). Templates are `*.figma.ts|js` files with a `// url=` comment naming the component.
- CI command: `npx figma connect publish` (R: D/code-connect/ci-cd/).
- A `file_code_connect:write` scope exists, and plan access tokens cannot use it on REST (R: D/rest-api/plan-access-tokens/).
- I found no REST endpoint that reads mappings. The MCP server does (`get_code_connect_map`).
- **I:** The fetcher can read the node-to-code map from the repository's own template files, with no Figma call.

**Webhooks** (R: D/rest-api/webhooks/, /webhooks-endpoints/, /webhooks-events/)
- `POST|GET /v2/webhooks`, `GET|PUT /v2/webhooks/:webhook_id`: `webhooks:write` or `webhooks:read`, Tier 2.
- Events read: `LIBRARY_PUBLISH`, `FILE_COMMENT`, `DEV_MODE_STATUS_UPDATE` (node_id, status, change_message, related_links). `FILE_UPDATE` fires after about 30 minutes without edits.
- Limits: 20 per team, 5 per folder, 3 per file. File webhooks total 150, 300 or 600 on Professional, Organization or Enterprise.
- The passcode is at most 100 characters. A failed delivery is retried after 5 minutes, 30 minutes and 3 hours.
- **I:** The contract's feeder polls and takes no webhook (§11). The operator's trigger is ClickUp anyway.

## Tokens
- **Personal token:** header `X-Figma-Token`, acts "as if they were the user who generated the token", limited by its scopes (R: D/rest-api/personal-access-tokens/).
- Maximum expiry is **90 days**, and non-expiring tokens can no longer be created (R: D/rest-api/changelog/). The factory needs a rotation reminder.
- **I:** Scopes limit endpoints, not files. A forum-search summary of a help mirror says access cannot be narrowed to particular files (not verified officially).
- **Plan access token:** Organization or Enterprise only, admin-created, up to 365 days, optional allowlist of files, folders or teams. It cannot use `/v1/me`, or endpoints needing `file_code_connect:write`, `file_variables:write` or `file_comments:write`. (R: D/rest-api/plan-access-tokens/)
- **OAuth app:** required for some APIs, such as Activity Logs and Discovery (R: D/rest-api/authentication/).
- **Suggested read-only scope set (I):** `file_content:read`, `file_metadata:read`, `file_versions:read`, `library_content:read`, `library_assets:read`, `file_dev_resources:read`, plus `file_variables:read` on Enterprise. Comments need `file_comments:read|write` (R: D/rest-api/scopes/).
- `files:read` is deprecated (same page).

## Rate limits
R: D/rest-api/rate-limits/. The Starter column is one merged cell for both seat types (read from the table HTML).

| Tier | View/Collab, any plan | Starter, Dev/Full | Professional | Organization | Enterprise |
|---|---|---|---|---|---|
| 1 (file, nodes, images) | up to 20 **per month** | up to 20 per month | 10/min | 15/min | 20/min |
| 2 | up to 5/min | up to 5/min | 25/min | 50/min | 100/min |
| 3 | up to 10/min | up to 10/min | 50/min | 100/min | 150/min |

- The Professional to Enterprise columns apply to Dev and Full seats.
- The limit follows the plan **the file lives in**, not the token owner's best plan. The same page's prose says Starter is "up to 6 per month", which contradicts the table's 20.
- Personal tokens are counted per user per plan, plan tokens per token per plan.
- A 429 carries `Retry-After`, `X-Figma-Plan-Tier`, `X-Figma-Rate-Limit-Type` (`low` or `high`) and `X-Figma-Upgrade-Link`.
- **I:** One check costs at least two Tier 1 calls (nodes, and one batched images call). A Starter file or a View seat allows about 10 checks a month at best. Cache by file `version`.

## How this repository reaches Figma today
| Route | Auth | Notes | Evidence |
|---|---|---|---|
| Official remote MCP `https://mcp.figma.com/mcp` | OAuth, approved clients only | Claude Code and Codex yes, Code Mode gets 403 | R: `W/.skilled/skills/mcp-tooling/mcp-figma/references/mcp-wiring.md:38,58-61,75-79` |
| `figma` manual, `figma-console-mcp@latest` | Personal token `figma_FIGMA_ACCESS_TOKEN`; Desktop Bridge for writes | 155 tools with `FIGMA_TOOLSETS=all`, unpinned version | R: `W/.utcp_config.json:135-153`, `W/.env.example:66-67`, `mcp-figma/SKILL.md:115` |
| `figma-ds-cli` | none, drives Figma Desktop | local daemon on 127.0.0.1:3456 | R: `mcp-figma/SKILL.md:92-98` |

- My search of `mcp-tooling` and `mcp-code-mode` found no direct `api.figma.com` or `X-Figma-Token` code.
- A five-pass frame-versus-build check already exists: same width, state by state, rendered and source tokens, variable to token, range and access. Its verdict is `INCOMPLETE` if any pass did not run. (R: `W/.skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md` §5; playbook `W/.skilled/skills/mcp-tooling/mcp-figma/manual-testing-playbook/figma-to-code/check-built-screen.md`)
- **I:** All three routes are unsuitable for the bot (connector, or needs Desktop). The bot can reuse the five passes, with REST files replacing the Figma-side transport. Pass 4 then degrades without Enterprise.
- **I:** The contract's sandbox facts (no network, no listening on 127.0.0.1) mean the live "after" capture probably also needs a trusted program. That covers running the app, screenshots and forced states, both before and after the bot's edit.

**MCP limits, for comparison** (R: D/figma-mcp-server/rate-limits-access/): View/Collab up to 20 a month. Full seats 5,000, 7,500 or 10,000 a day on Professional, Organization or Enterprise. Dev seats 200, 200 or 600.

## Open unknowns
1. The operator's Figma plan and seat, and which plan owns the company design files. This decides rate limits, variables and Code Connect.
2. Whether the company publishes its library and already has Code Connect templates. Target repositories were not inspected.
3. Whether a Code Connect mapping read exists over REST. None was found, which is not proof of absence.
4. Whether `thumbnail_url` in component responses expires, and whether downloading a rendered image URL needs the token.
5. Whether the webhooks or Dev Resources endpoints need a paid plan or seat beyond the rate table. Starter file webhooks are not listed.
6. Whether an admin will issue a plan access token (Organization or Enterprise), and whether its rate limits suffice.
7. How a ClickUp task names its Figma node and app route (URL field, description or dev resource). The pairing needs a fixed convention.
8. How closely a REST `/v1/images` render matches the Desktop canvas (fonts, effects). This needs a live test.
9. Whether `W/.env` holds a working token. It was not read.

### repo
**Repo-reuse report for a design parity bot**

All paths are under `W=/Users/michelkerkmeester/worktrees/public/792-software-factory`, and `S=W/.skilled/skills`. "read" means seen in a file or command output, "inferred" means reasoned. Nothing was launched, so every headless or sandbox verdict that was not measured is inferred. I changed no file.

## Bottom line
- **The method exists as a document, not a program.** `figma-to-code.md` defines the check, but I found no comparer, and no `api.figma.com` caller in `.skilled` or `specs` (read, grep).
- **No report engine embeds design, before and after images today.** `create-diff` is text only. `proof.ts` and a screenshots page show base64 `<img>` pairs that could serve as a pattern.
- **Every Figma route in the repo is an MCP server or drives Figma Desktop.** The contract refuses bots that reach connectors, so Figma export has to be new trusted-program code (inferred).
- **Capture tools need Chrome and, mostly, a port or daemon.** Run them outside the bot sandbox (inferred from the measured `listen` EPERM).

## 1. sk-code / sk-code-frontend (FIGMA_TO_CODE)
- **Routing:** `FIGMA_TO_CODE` has weight 4 (`S/sk-code/ROUTER.md:280`) and loads `references/figma-to-code.md` and `frontend-practice.md` (`ROUTER.md:442-443`). The packet is read-only and "writes nothing" (`S/sk-code/sk-code-frontend/SKILL.md`, §1).
- **Entry:** a prompt that the hub routes. There is no script or CLI (read).
- **What it holds:**
  - A Figma-construct-to-CSS table and red flags (no copying the layer tree, no pasted px or hex).
  - Five passes (`figma-to-code.md:137-146`): same-width comparison at frame width W and scale 1, state by state, resolved-style token check (3a) and source literal check (3b), variable to token, range and accessibility.
  - "Pixel difference alone never fails" (`:141`).
  - A pass that cannot run is `NOT RUN` and the verdict is `INCOMPLETE` (`:150` section).
  - A report list: frame, node id, W, token package, capture paths, state matrix, value tables, lag list.
  - `bdg` recipes for viewport, colour scheme, forced pseudo-states, computed styles and the accessibility tree (`:161` onward). The doc says they ran live with bdg 0.6.10.
- **Figma inputs, in order (`:115-120`):** official Figma MCP, then `figma-console-mcp` through Code Mode, then `figma-ds-cli` (needs Figma Desktop and its daemon), then a static export.
- **Dependencies:** an AI to run the passes, a Figma transport, `bdg` and Chrome, and a running app.
- **Headless without a person or AI:** no. It is prose. Passes 3a, 3b and parts of 5 could be programmed; 1 and 2 need judgement (inferred).
- **Cannot:** fix code, compare images, map frames to routes or components, or check accessibility through the official MCP (`UNKNOWN` in its transport table).
- **Related verification rule:** `ROUTER.md:194` requires a screenshot and a clean console for changed frontend files.
- **Test coverage:** the Figma playbook scenario checks routing and the `INCOMPLETE` rule only.

## 2. sk-design / sk-design-md-generator
- **Does:** crawls a live site's real CSS into `tokens.json` and a `DESIGN.md`. An AI writes the prose phase.
- **Entry** (from the repo root; `SKILL.md` "Invocation"; command `/design:extract`):
  - `npx ts-node .../backend/scripts/extract.ts <url> --fast --output specs/<track>/<packet>/output`
  - `validate.ts <DESIGN.md> <tokens.json>`
  - `proof.ts <url> <tokens.json>`
- **Capture:** headless Playwright (`crawl.ts:878`, `extract.ts:327`). Full-page screenshots at 5 viewports (`crawl.ts:47,730-756`), dark-mode and interaction-state capture, and `--wait-for selector:`.
- **`proof.ts`:** screenshots the original and the generated preview (`:354`, `:420`), samples colour coverage and writes `proof.html` with two base64 images (`:266-270`, `:332`).
- **Dependencies:** `playwright` 1.62.1 is installed in `backend/node_modules` in both this worktree and the main checkout (read). `~/Library/Caches/ms-playwright` does not exist and `PLAYWRIGHT_BROWSERS_PATH` is unset, so Chromium is probably not installed (inferred). Node must be `^22.23.4 || ^24.22.1 || >=26.12.1` (`backend/package.json`); this Mac reports 26.13.0.
- **Headless without a person or AI:** yes for extract, validate and proof, given Chromium and network. The `DESIGN.md` prose needs an AI.
- **Cannot:** read Figma, compare a design with a page (proof compares only its own preview), or write outside a spec-folder style output (it refuses paths inside the skill). Signed-in pages: I saw no storage-state option in the grep (inferred). Whether it accepts localhost routes is unverified.
- **Note:** `sk-design` itself sends screen review and value decisions to `sk-code` (`S/sk-design/SKILL.md`, "When NOT to Use").

## 3. sk-doc / sk-create-diff
- **Does:** before and after report as one self-contained HTML file, unified or side by side.
- **Entry:** `/create:diff`, or `python3 S/sk-doc/sk-create-diff/scripts/create_diff.py snapshot|compare|compare-pair --before a --after b --report r.html --view side-by-side --label-before X --label-after Y --json`, then `validate_report.py r.html`.
- **Dependencies:** Python 3; `pdftotext` for PDFs.
- **Headless without a person or AI:** yes. `capabilities` ran here.
- **Cannot:** compare images or layout; `SKILL.md` puts screenshots out of scope. The validator's tag list has no `img` and its attribute list has no `src` (`validate_report.py`, `ALLOWED_TAGS`/`ALLOWED_ATTRS`), although the CSP allows `img-src data:` (`create_diff.py:990`). Images need a new renderer or a widened validator. It also compares two states, not three.
- **Reusable:** the code-change summary, the self-containment validator and CSP, and the multi-file aggregate markers.

## 4. mcp-browser-use

**mcp-chrome-devtools (`bdg`)**
- **Entry:** `bdg <url> [--headless] [--port 9222] [--user-data-dir] [--chrome-ws-url]`, `bdg dom screenshot <path>`, `bdg cdp <Domain.method> --params`, `bdg stop`.
- **Installed:** 0.6.10 at `/opt/homebrew/bin/bdg`, with Google Chrome.
- **Headless without a person or AI:** yes by design (`--headless` is in `--help`). It uses a daemon, port 9222 and `~/.bdg`, so it likely fails in the Codex sandbox (inferred).
- **Cannot:** `SKILL.md` says not to use it for visual regression. No image diff. One session on one port.
- This is the best fit for a trusted capture program (inferred).

**Headless signed-in profile**
- `S/mcp-browser-use/shared/scripts/headless-profile.sh start|status|stop|refresh|login|wipe [--browser aside|chrome]` serves loopback port 9333 (`:273-277`).
- The Aside copy "carries every login the user has in Aside" (aside `SKILL.md`, "Headless Signed-In Runs"). A bot must not reach it (inferred).
- The Chrome profile needs one human sign-in through `login`, then runs headless.
- The documented driver is the `chrome_devtools_headless` MCP manual.

**mcp-aside-devtools**
- **Entry:** `aside exec "<task>"` (AI agent) or `aside repl "<js>"` (deterministic, Playwright-style).
- **Example:** `examples/repl-evidence-capture.sh [url]`. The REPL deletes its files on exit.
- **Dependencies:** the Aside app running and a signed-in account.
- **Headless:** no. The CLI works in the visible app; only the profile copy is headless. `exec` needs an AI and can pause on MFA, CAPTCHA or approvals.
- **Cannot:** raw CDP, forced pseudo-states or media emulation (`figma-to-code.md`, last Capture Mechanics bullet).

**mcp-bladebro**
- **Entry:** `bladebro nav <url>`, `bladebro vision` (screenshot), `bladebro act eval`, `bladebro run '<json>'`, `--no-daemon`, `bladebro stop`.
- **Installed:** 4.8.2.
- **Headless:** its `rb visible off` lane runs `--headless=new`. It auto-starts a daemon.
- **Cannot:** raw CDP, HAR, Lighthouse, or drive Aside's binary.

## 5. system-deep-loop loop mode
- **Does:** a bounded work loop with `goal.md`, `loop.md` and `loop-state.jsonl`, with verify commands, baselines, a failure cap (default 3), protected-file hashes, pinned verifiers and isolated copies.
- **Entry:** `/deep:loop`, or `node S/system-deep-loop/deep-loop/scripts/loop.cjs check|next|start|record|status --packet <dir>`.
- **Dependencies:** Node only.
- **Headless:** the script is deterministic, but it "never dispatches assistants", so the fixing needs an AI orchestrator.
- **Cannot:** run a verify longer than 120 s under `record`.
- **Reusable:** the pinned verifier and protected hashes, so a fixer cannot edit its own comparer or reference images. Whether it can run inside one sandboxed bot run is UNKNOWN.

## 6. system-skilled-bots recipes
- Eight recipes. Entry: `/bots:create <id> --recipe <name>` or `scripts/recipe-instantiate.cjs <name> . --param bot_id=…`; gate with `--check` (`assets/recipes/README.md`).
- **`clickup-code-review`:** ClickUp `taskStatusUpdated` with `after.status` equal to "code review", `cli-codex`, `worktree`, `local-delivery`, 900 s, writes only `reviews/`. The operator's status is "ready for code review", which is a parameter.
  - It needs a webhook intake, but the factory contract polls and takes no webhook (`shared-contract.md` §11).
  - The task event carries only a name and id, and the bot finds a branch by that id.
- **`review-then-fix`:** manual, asks before fixing.
- **Connectors:** `apps` narrows MCP servers only for worktree runs. "A shared bot that declares none still reaches every server" (`skilled-bot-creation/references/bot-definition.md:58`).
- **Channels:** inbound attachments are refused (`channel-discord.ts:672-685`). Whether outbound images can be sent is unverified (`channel-queue.ts:551` mentions file parts).
- **Fit:** none captures or compares screens. A factory parity recipe would be new (contract §9).

## 7. Other capture and screenshot code
- **Terminal screen harness:** `W/specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/008-screen-captures/scratch/capture/{capture.sh,render.py,sheet.py,window.sh}`. It renders tmux text frames to PNG with inventory and contact sheets, and the `--no-window` path is headless. It is terminal only, but the before-set and after-set pattern transfers.
- **Before/after image page:** `S/system-skilled-bots/assets/screenshots/terminal-screen/before-after.html` has two columns of base64 images. I did not find its generator.
- **Chart scratch scripts:** `specs/sk-design/hub-and-global/018-sk-design-parent-v2/001-sk-create-chart/020-external-reference-library/scratch/capture-{playwright,details}.cjs` (not read).
- **mcp-figma routes** (`mcp-tooling/mcp-figma/references/mcp-wiring.md`):
  - `figma-console-mcp` has `figma_take_screenshot` and `figma_check_design_parity` (`:176`). I did not read what the latter compares.
  - The `figma` manual is in `W/.utcp_config.json:135-148` and needs `figma_FIGMA_ACCESS_TOKEN`.
  - `figma-ds-cli` is at `/opt/homebrew/bin` and needs Figma Desktop.
- **Missing image tools:** `ffmpeg`, `magick` and `compare` are not on PATH. I saw no pixelmatch or odiff use in skill code.

## 8. Earlier work in specs/
- `007-software-factory/decision-record.md:53` (Q017): "The design parity bot joins this packet as phase 008."
- `007-software-factory/002-factory-live-probe/scratch/design-parity-research-workflow.js` is the script for this research. It holds no findings.
- `specs/mcp/mcp-browser-use/001-mcp-browser-use-hub/009-sk-code-browser-evidence/spec.md` (Complete) added the browser evidence rule.
- `specs/sk-code/code-surfaces/006-frontend-upstream-proposals/` and `specs/sk-design/hub-and-global/021-deprecate-fundamentals/001-frontend-upgrade` mention `figma-to-code` (grep only, not read).
- `specs/mcp/mcp-tooling/clickup-figma/002-figma-hosted-from-cli-children` and `004-figma-console-mcp-code-mode` cover the Figma wiring (titles and grep only).
- I found no earlier built visual-comparison or design-parity program. The `visual regression` or `pixelmatch` hits I listed look unrelated by path (not opened).

## Open unknowns
1. Can headless Chrome or Playwright launch at all inside the Codex `workspace-write` sandbox? Playwright uses a pipe, not a port, so the EPERM result does not settle it.
2. Is Playwright Chromium installed anywhere else, and does `extract.ts` work against a localhost route?
3. Can the fixer bot view PNGs (design and captures) in `cli-codex`, and does the runtime pass images? I saw no such flag in the grep, which was not exhaustive.
4. Which Figma route a trusted program may use: REST with a personal token (not in this repo), `figma-console-mcp` outside the bot, or a manual export. Plan limits on variables are unchecked.
5. What `figma_check_design_parity` actually compares.
6. Where the mapping from Figma node to route, story or component state lives. I found none in the skills read; Code Connect is only named.
7. Which command serves the target app and its component previews. The profile `commands` has `setup`, `test`, `lint` and `build`, with no serve or preview entry (`shared-contract.md` §4).
8. How signed-in or seeded pages get captured without exposing the operator's profile.
9. How images reach a person in a pull request. Not investigated here.
10. Who wrote `before-after.html`, and whether it can be reused.

### fit
# Design parity bot: fit with the factory

"Contract" below means `/Users/michelkerkmeester/worktrees/public/792-software-factory/specs/system-skilled-bots/007-software-factory/shared-contract.md`. Phase paths are relative to the same folder. Q017 (`decision-record.md:53`, read) already places this bot in the packet as phase 008. No 008 folder exists yet (read: `ls`).

## A. Facts that shape the design (read)

- `002-factory-live-probe/probe-results.md` §3: `listen` on loopback gives EPERM, the network is refused, commit is refused, the job file is readable and not writable, and tests using a temp folder pass.
- Contract:98: `job/input/` holds "Diff, log tail, findings and changed-file list for the current run".
- `runtime/lib/seatbelt.ts:154`: the runtime's own profile is `(allow default)(deny file-write*)`, so it does not block network.
- `006-fixer-and-review-rotation/plan.md:142`: "The factory bots set neither check, because a check runs outside the sandbox".
- `codex exec --help` (0.177.4) has `-i, --image` "to attach to the initial prompt". A grep for `--image` in the deep-loop `runtime/lib` found nothing. Inferred: the runtime passes no image to a run today.

## B. Who captures, and when

**A new host program, not the bot.** Suggested file: `runtime/factory/capture.ts` (inferred).

| Source | How |
|---|---|
| Design PNGs | Figma REST `GET /v1/images/:key` with `ids`, `scale` 0.01-4, scope `file_content:read`, URLs expire after 30 days, 32 MP cap ([docs](https://developers.figma.com/docs/rest-api/file-endpoints/)) |
| Design values | File-nodes JSON, written into `job/input/` (inferred) |
| Code screenshots | The program builds, serves on loopback and drives headless Chrome. Chrome is installed (read) |
| Component mapping | A committed map of node id to route or story, state and viewport. Code Connect files could seed it (inferred) |

This needs no connector, so it respects the connector refusal (`004-feeder-and-ticket-trackers/spec.md:159`).

**Rate limits** ([docs](https://developers.figma.com/docs/rest-api/rate-limits/)):
- View and Collab seats get up to 20 Tier 1 requests per month.
- Dev and Full seats get 10-20 per minute.
- A file on a Starter plan gets Starter limits.

So a Dev or Full seat is needed, plus a cache keyed by node and file version.

**Capturing runs bot-edited code on the host.** The "after" build executes files the bot wrote, outside the Codex sandbox, as the OS user who can reach the vault. The capture program therefore needs its own confinement (inferred): network denied except loopback, no vault or home read, writes only to a capture folder. Today's seatbelt helper does not do this. This is the largest new risk.

**Capture points:**
1. **Before:** after `prepareClone`, at the base or head commit, before the enqueue. The inputs are the design PNG, the before PNG and a pixel diff.
2. **Inside the loop:** see C.
3. **After (authoritative):** after the run, the program captures again from the exact tree to be published. The bot's own pictures are never evidence.

## C. The fix loop with one sandboxed process

| Option | Assessment |
|---|---|
| **1. Capture broker (recommended)** | The bot writes `request-<n>.json` to an exchange folder under the system temp dir and polls. The host program captures and writes `after-<n>.png` and `diff-<n>.json`. No port and no network. The feeder can poll during the drain, since the run "is awaited and does not block timers" (`004/plan.md`, runtime table). Unmeasured: that the sandboxed child can write that exact folder, and can open a PNG mid-run |
| 2. One run per iteration | The clone is reset between runs (dirty work goes to `refs/factory/kept/`, contract §3), so it needs `workCommit` trees from phase 006 and a commit per iteration. It also spends `runsPerDay: 6` |
| 3. Park and resume with a question | Breaks the meaning of a question. Answers come from a person through a terminal or channel (contract §7) |
| 4. Browser inside the sandbox | Cannot use a loopback server. Headless Chrome with `file://` under Codex seatbelt is unmeasured |

Limits for option 1: at most N captures per run (for example 5), a per-capture timeout, and all of it inside `runSeconds: 3600`.

## D. New names (all proposals, inferred)

- **Rule:** `rules/parity.ts`, `kind: parity`. Contract:69 fixes the order "fix, review, ticket, upkeep", so parity needs a place in it.
- **Bot:** `factory-parity`, `cli-codex`, `workspace-write`, `worktree` isolation, stops `protected-path`.
- **Trigger:**
  - A new verb `factory.cjs parity <task-id | figma-url>` for "on command".
  - A second trigger state for "rdy for code review". `trackers[]` has one `triggerState` and no rule selector (contract:123), so add a `rule` key or a `parityState`.
  - Contract:139 already gives `clickup-<task id>` to tickets.
- **Profile:**
  - `design: {tokenSecret, fileKeys, mapFile}`
  - `commands.build` / `commands.preview` (or a static story build)
  - `capture: {viewports, scale}`
  - `limits.maxScreens`, `limits.maxCaptures`, `limits.maxImageBytes`, `limits.diffThreshold`
- **Job inputs:** `design/<node>.png`, `design/<node>.json`, `before/<node>.png`, `diff/<node>.png`, `capture-map.json`. Plus job fields `exchangeDir`, `headBranch`.
- **Item ids:** `parity-clickup-<id>` for a task, `parity-<filekey>-<node>-<yyyy-mm-dd>` for a command. Colons in node ids must be replaced to stay a safe segment.
- **Result words:**
  - Reuse `done`, `no-change`, `blocked`, `red-base`, `gave-up`.
  - Add `partial`: fixed some, differences remain, publish and say so.
  - Add `unmapped`, or reuse `blocked` with that reason.
  - Findings come as a strict JSON block, as the reviewer does (contract:171).
- **Endings:**
  - A new column in the §5 table.
  - `no-change`, `partial`, `gave-up` and a refused publish must still produce the side-by-side. Today only a publish job sends anything.
- **Publish job:** an `evidence` field (file list and digests), or a separate `evidence` step between `pushed` and `linked`, with new kill-table rows.

## E. Getting images to a person

| Route | Finding | Cost |
|---|---|---|
| REST API attach | No documented endpoint ([community #46951](https://github.com/orgs/community/discussions/46951)) | Not available |
| `gh pr comment --attach` | Exists: the local gh 2.108.0 help lists it. Needs push access ([docs](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli)). **GitHub App installation tokens get 404**, issue open ([cli/cli#14309](https://github.com/cli/cli/issues/14309)). OAuth works, PATs are reported to work | Needs a user token in the vault, against contract §8. Fine-grained PAT support is not confirmed |
| Undocumented upload host | Same token limit | Do not use |
| **Files on a separate evidence branch** | The publisher pushes an orphan commit of PNGs with `contents: write`. The comment links `blob/<sha>/x.png?raw=true`. Relative `blob/...?raw=true` image links are documented for PR comments ([docs](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax)). Inline rendering in a private repo is inferred | Breaks the D11 branch rule, grows the repo, needs deletion rules |
| Images committed on the PR branch | Renders | Pollutes the diff and main, hits `maxDiffFiles` and the 1 MiB `file-size` rule (`003/plan.md:125`) |
| Workflow artifacts | The REST page has no upload, download is zip only, URL lasts 1 minute ([docs](https://docs.github.com/en/rest/actions/artifacts)) | Needs a CI change, not inline |
| **Local HTML report** | Self-contained three-column page under `F/evidence/<item>/` | No new rights. Visible only on this Mac |

A markdown table `Design | Before | After`, followed by findings and changes, gives the side by side. Do not hotlink Figma URLs, because they expire.

**Recommendation:** always write the local HTML report, and use the evidence branch for inline PR images, subject to an operator yes.

## F. Conflicts and contract changes

| # | Quoted line | Conflict | Change |
|---|---|---|---|
| 1 | `006/spec.md:109` "Pull requests from a fork or opened by a person - the factory only repairs what it opened." | A task in "ready for code review" normally already has a person's branch or PR | Operator choice: (a) a factory PR targeting that branch, (b) push to the person's branch, (c) report only there. (a) is the safest (inferred). `base` is one string today |
| 2 | `006/spec.md:188` "After a person pushes, no run starts..." | Same | Same decision |
| 3 | Contract:279 "push branches of the profile's template, and nothing else"; `decision-record.md:45` (Q009) | Evidence branch, or pushing to a person's branch | Amend D11 with a named `factory-evidence/<item>` pattern |
| 4 | Contract:97 "`job/current.json` \| The one file a bot reads"; the child "cannot write it" | The broker needs a two-way exchange folder | Add the folder to §3 and §5. Everything in it is untrusted to the host program: fixed schema, node ids from the map only, no commands or paths |
| 5 | Contract:128 "Only the `upkeep` rule may have more than one bot"; `bots` `rule` list | New rule | Add `parity` |
| 6 | Contract:69 rule order | New rule | Place it, for example after review and before ticket |
| 7 | §8 tokens (GitHub App, ClickUp) | New Figma token, and possibly a user token for `--attach` | New row. The capture program reads it, never the bot |
| 8 | `003/plan.md:137` "**Added lines, not whole files.**" | The secret scan is textual. Screenshots can show secrets or personal data | A rule for evidence files: size cap, origin only from the capture program, seed or test data only |
| 9 | §2 modules | No capture, design or report module | Add `capture.ts`, `design-figma.ts`, `evidence.ts`, `rules/parity.ts`, and `host-check` for Chrome and confinement |
| 10 | `006/plan.md:142` (quoted in A) | Capture is exactly such a check outside the sandbox | State the confinement requirement in the contract before phase 008 |

Dependencies (inferred): phases 003, 004 and 006 first (publisher, feeder, `workCommit`). Figma was turned off in Codex for the probe (Q016), and this design keeps it off.

## G. Open unknowns

1. Can the sandboxed Codex child view a PNG written during the run? If it cannot, the loop only gets numeric and JSON diffs. This needs a probe.
2. Can it write the chosen temp exchange folder, and can the feeder serve it during the drain?
3. Can a second seatbelt profile run the project build plus headless Chrome while denying external network and vault reads?
4. Do `?raw=true` blob images render inline in a private PR comment? Does an evidence push trigger any workflow?
5. Which Figma seat and plan own the files? This decides 20 calls a month or per minute.
6. How does a task name its Figma node, its branch or PR, and its route or story? Is there a mapping convention or Code Connect in the target repo?
7. What is the target app's stack? Can it be built and served with seed data and no secrets or login?
8. For a person's PR: option (a), (b) or (c) in F1?
9. Does the operator accept an evidence branch, or a user PAT for `--attach`, or local reports only?
10. What counts as "aligned": pixel threshold, token values, or the bot's judgment with a person's review? Font rendering differs between Figma and Chrome (inferred).
11. ClickUp does not name who changed a status (`004/spec.md`, risks). Is list access enough as the trigger gate?

### compare
# Comparing a Figma design with a rendered page

Every statement is tagged **[read]** (with a source) or **[inferred]**. Web pages were read through a fetch tool that summarises them, so check exact wording and numbers before quoting. I changed no files.

## 0. Constraints from this host

- **[read]** The contract names `workspace-write` for the fixer and `read-only` for the reviewer. Recipes set no grants or bypass, secrets are held by name in the vault, and a host check looks for connector servers (`/Users/michelkerkmeester/worktrees/public/792-software-factory/specs/system-skilled-bots/007-software-factory/shared-contract.md:62, 232, 253-260`).
- **[inferred, from the measured facts in the task]** A UI bot cannot call the Figma MCP server or REST API itself. It also probably cannot start a dev server on 127.0.0.1.
- **[inferred]** So a trusted program outside the sandbox must export the Figma data, capture "before" and "after", run the deterministic checks and build the side-by-side. The bot reads these from `job/input/` and edits code.
- **[inferred, risk]** Capturing "after" means building and running code the agent wrote, outside the sandbox. That capture step needs its own isolation: no secrets and no network beyond the preview.
- **[read]** Playwright's `route.fulfill()` answers requests "without touching the network" (https://playwright.dev/docs/network). **[inferred]** A static build or Storybook could therefore be rendered with no listening port. Whether a browser launches inside the Codex sandbox at all is unknown.

## 1. Pixel and perceptual diff tools

| Tool | What it does **[read]** |
|---|---|
| pixelmatch (https://github.com/mapbox/pixelmatch) | Per-pixel `threshold`, default 0.1. Ignores detected anti-aliased pixels unless `includeAA`. Uses OKLab with HyAB distance. Images must be the same size. |
| odiff (https://github.com/dmtrKovalenko/odiff) | YIQ difference, `antialiasing`, rectangular `ignoreRegions`, `threshold`, `failOnLayoutDiff`, can compare differing layouts. |
| Playwright `toHaveScreenshot` (https://playwright.dev/docs/api/class-pageassertions) | Uses pixelmatch. YIQ `threshold` default 0.2, `maxDiffPixels`, `maxDiffPixelRatio`, `mask`, `animations: disabled`, `caret: hide`, `scale: css`. Waits for two identical consecutive screenshots. |
| SSIM (https://arxiv.org/abs/2006.13846) | Can give unexpected, undefined or unintuitive results. |

- **[read]** SSIM's agreement with human ratings collapses under a few pixels of shift (search summary of https://arxiv.org/pdf/2012.11525).
- **[read]** Playwright says rendering varies with OS, version, settings and hardware, and to compare in the environment that made the baseline (https://playwright.dev/docs/test-snapshots).
- **[inferred]** These tools fit **code against code** (before vs after, same machine), where they prove what changed and catch collateral damage on other routes and stories. **Figma against browser** should be a heatmap for humans and a pointer for where to look, never pass/fail.

## 2. Why raw pixel diff against a Figma render raises false alarms

- **Text engines and fonts.** **[read, forum level only]** Figma renders text with its own engine. Users report weight, anti-aliasing and optical-size differences, different font files under the same family name, and "Auto" line height differing from CSS `normal` (https://forum.figma.com/t/font-in-browser-seem-bolder-than-in-the-figma/24656, https://forum.figma.com/ask-the-community-7/css-summary-why-fonts-look-different-in-figma-vs-the-browser-thinner-bolder-wrong-stroke-width-etc-54711).
- **Line boxes.** **[read]** CSS splits extra leading above and below the text (half-leading). `text-box-trim` changes this and support is version-dependent (https://developer.chrome.com/blog/css-text-box-trim). Figma's vertical trim changes parent dimensions (https://help.figma.com/hc/en-us/articles/360039956634-Explore-text-properties).
- **Sub-pixel geometry.** **[read]** DOM rects are fractional and reflect transforms (https://developer.mozilla.org/en-US/docs/Web/API/Element/getBoundingClientRect; the transform detail is the tool's gloss, not on the page). **[inferred]** A half-pixel offset lights up every edge.
- **Content.** **[inferred]** Mock text, images, avatars, dates and list lengths differ from live data. One longer string shifts everything below it, so the diff area says nothing about severity.
- **Export framing.** **[read]** `GET /v1/images` takes scale 0.01-4 and caps at 32 MP. `use_absolute_bounds` defaults to false and `contents_only` to true (https://developers.figma.com/docs/rest-api/file-endpoints/). **[inferred]** Wrong settings give size or crop mismatches. Shadows are in `absoluteRenderBounds`, not `absoluteBoundingBox`.

## 3. Computed styles and box geometry against node properties

This should be the primary evidence **[inferred]**.

| Figma **[read]** | DOM |
|---|---|
| `absoluteBoundingBox` | `getBoundingClientRect` (border box), made relative to the matched root |
| `layoutMode`, `itemSpacing`, `padding*` | flex/grid direction, `gap`, padding; also measure the distances between child rects |
| `TypeStyle.fontFamily`, `fontWeight`, `fontSize`, `lineHeightPx`, `letterSpacing` | computed font properties |
| `fills` (channels 0-1), effects | colour, background, shadow after normalising both sides |
| `constraints`, `textAutoResize` | expected behaviour when the width changes |
| `componentProperties`, `componentPropertyDefinitions` | code props |
| `boundVariables` | CSS custom property that should be used |

Sources: https://developers.figma.com/docs/rest-api/file-node-types/ and https://developers.figma.com/docs/rest-api/file-property-types/

Caveats:
- **[read]** `getComputedStyle` returns resolved values. `line-height: normal` stays the string `normal` (https://developer.mozilla.org/en-US/docs/Web/API/Window/getComputedStyle; the `normal` behaviour is the tool's inference).
- **[read]** The Variables REST API is for full members of Enterprise orgs only (https://developers.figma.com/docs/rest-api/variables-endpoints/). **[inferred]** Without it, compare resolved values, and check token *names* against a committed token map.
- **[inferred]** A matching value can still be hardcoded. Also check that a variable-bound property resolves through the matching `var(--token)` in the authored CSS.
- **[inferred]** Auto-layout and DOM nesting rarely match one to one (wrappers, margin vs gap). Compare visual distances and boxes, not tree structure.
- **[read]** Rate limits for file, node and image calls: View and Collab seats get up to 20 requests **per month**; Dev and Full seats get 10-20 per minute on Starter to Organization (https://developers.figma.com/docs/rest-api/rate-limits/). Cache exports by file version.

## 4. Matching nodes to elements and components

- **[read]** Code Connect templates map Figma variants, booleans and text to code props. It needs a Dev or Full seat on Professional or above (https://developers.figma.com/docs/code-connect/).
- **[read]** MCP `get_code_connect_map` returns each instance's code name and source location. `get_screenshot` renders one node per call as PNG (https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/).
- **[inferred]** Matching order:
  1. A committed manifest (`route or story id -> fileKey, nodeId, viewport, theme, props`), with `data-figma-node` attributes on elements.
  2. Code Connect for component instances.
  3. Text content, role and box overlap as a *proposal* that a person confirms once.
- **[inferred]** Report unmatched nodes and unmatched visible elements as findings. A silent non-match reads as a pass.
- **[inferred]** For variants, expand `variantOptions` and booleans into a matrix and require a story or preview for each cell. A missing prop or state is a finding. Hover, focus and active need driven interaction, since a Figma "State=Hover" variant is usually a CSS pseudo-class and not a prop.

## 5. Preview route and determinism

- **[read]** Storybook args define a component's state and can be set with `args=key:value;...`. URL values are limited to safe characters, and others are silently dropped (https://storybook.js.org/docs/writing-stories/args). `iframe.html?id=...&viewMode=story` renders one story without the toolbar (https://storybook.js.org/docs/sharing/embed). Themes can be a global read by a decorator (https://storybook.js.org/docs/essentials/toolbars-and-globals).
- **[inferred]** After navigation, assert that the intended props actually rendered. Without Storybook, a dev-only preview route with fixtures does the same job.
- **Widths.** **[inferred]** Compare exactly only at widths that have a Figma frame. Between them, check invariants only: no horizontal overflow, no clipped or overlapping text, sensible wrapping. Ask a person where the design is silent.
- **Dark mode.** **[read]** Playwright emulates `colorScheme` (https://playwright.dev/docs/emulation). **[inferred]** Class or attribute themes must be set separately. Compare only against the matching Figma mode or frame, else report "no design".
- **Dynamic content.** **[read]** Playwright offers `mask`, an injected `stylePath` stylesheet, and a clock (`setFixedTime`) (https://playwright.dev/docs/clock). **[inferred]** Prefer fixtures that reuse the Figma text over masks. List every masked area in the handover, and keep masks and tolerances in protected paths so the fixer cannot widen them to pass.
- **Fonts.** **[read]** `document.fonts.check()` returns true even for nonexistent fonts (https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/check). **[inferred]** Do not use it as proof. Await `document.fonts.ready`, check that each required `FontFace.status` is `loaded`, and compare a reference string's width. Fail the capture, not the design, on a fallback.

## 6. What vision models can and cannot do

- **DiffSpot [read]** (https://arxiv.org/html/2605.29615v1): web pages with one CSS property mutated, 13 models.
  - The best recall was 40.7% (Gemini 3.1 Pro), and hard-tier recall was below 23% for every model.
  - Claude Opus 4.7 had 31.2% recall and 0.4% false positives; GPT-5.4 had 30.5% and 0.4%. Some other models had 18-24% false positives.
  - Median recall was about 4% for line height and 13% for border radius. Text changes reached about 70% and justification 87% at best.
- **[read]** Vision models fail simple geometric tasks with overlapping or close shapes (https://arxiv.org/abs/2407.06581).
- **[read]** Multimodal judges are often overruled by their preference for a response even when the visual evidence is encoded. Chain-of-thought lowered accuracy by 6-34 points in that setup (https://arxiv.org/html/2612.03224v1, not a UI task).
- **[read, search summary]** Input order changes answers (https://arxiv.org/pdf/2606.26079).
- **[read]** Anthropic says localisation is approximate and results need review. Large images are downscaled: 2576 px long edge on Claude 4.7 and later, 1568 px otherwise (https://platform.claude.com/docs/en/build-with-claude/vision).
- **[read]** GVT, a pre-LLM system, detected design violations in Android apps from GUI metadata plus computer vision and was used at Huawei (https://arxiv.org/abs/1802.04732).

**[inferred]** Consequences:
- "The model sees no difference" is **no evidence** of parity.
- A difference the model reports is a lead to confirm by measurement.
- Send section or component crops with labels, not one tall page.
- Never let the model that fixed the code be the one that certifies the result.

## 7. Who decides what

**A program decides exactly** (given a manifest and agreed tolerances; all **[inferred]**, and the tolerances are proposals, not evidence):
- Capture validity: fonts loaded, stable frame, correct viewport, theme and props, no console or asset errors.
- Typography values (exact), colours, radius, border and shadow after normalisation (exact).
- Size, padding, gap and position (about ±1 px; larger for text-driven widths).
- Token usage rather than a hardcoded value.
- Text strings, with fixtures.
- Presence of each mapped node, variant, prop and state.
- Overflow, clipping and overlap.
- Before/after pixel diff on unaffected stories, routes and widths.
- Contrast ratio on solid backgrounds.
- Tests, lint and build.

**A model judges** (advisory, with a crop and a measurement where possible):
- Icon or image identity and crop.
- Visual hierarchy, optical alignment and missing decoration.
- Whether a heatmap region is rendering noise, content or a real defect.
- Proposed node matches.
- The likely code cause, and the wording of findings.

**A person decides:**
- Whether the design or the code is right when they disagree (stale frame, design off the grid, accessibility conflict).
- Widths, themes and states with no design.
- Intentional deviations (record them once as exceptions).
- Motion and feel.
- Final visual sign-off and merge.

**Handover [inferred]:** the program, not the model, composes it per screen or variant:
- Design, before (base commit) and after (publish tree) side by side at one scale and crop, plus a diff overlay.
- A table of `property | Figma | before | after | verdict`.
- The changed files.
- A separate "not checked / masked / unmatched" list.

## Open unknowns

1. Can Chromium or WebKit run inside the Codex `workspace-write` or Claude `read-only` sandbox on this Mac, over `file://` or route interception?
2. Where does the trusted capture run, and how is agent-written code contained there? The contract has no program or verb for it.
3. How does a Figma token and export reach the factory, and does the publisher or tracker path allow image attachments on a pull request or ClickUp task? The publish job carries `text` only.
4. A "ready for code review" ClickUp trigger and a fix on an existing branch do not obviously match one current rule. The `ticket`, `review` and `fix` rules need checking.
5. Which Figma plan and seat applies? This decides Variables API access, Code Connect and rate limits.
6. Does the target repo have Storybook or a preview route, and are Figma frames linked from ClickUp tasks?
7. Real false-positive rates for the tolerances above. I found no primary study of Figma-export against browser-render diffing.
8. DiffSpot tests older models and self-mutated pages. Current-model performance on a design-vs-render pair, with DOM measurements supplied, is unmeasured. A local seeded-defect set would answer it.
9. Not researched or not confirmed: FLIP, hosted visual-testing services, `getPlatformFontsForNode` as a font-fallback check, and the full Playwright screenshot options.