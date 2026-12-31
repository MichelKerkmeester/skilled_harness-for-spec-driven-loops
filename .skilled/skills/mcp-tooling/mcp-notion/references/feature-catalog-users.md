---
title: "mcp-notion: USERS (3 TOOLS)"
description: "Feature catalog for the USERS (3 TOOLS) category of the mcp-notion skill."
version: 0.1.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "List all users"
  - "notion_list-all-users"
  - "list Notion workspace users"
  - "Retrieve a user"
  - "notion_retrieve-a-user"
  - "look up a Notion user by ID"
  - "Retrieve your bot user"
  - "notion_retrieve-bot-user"
  - "check the Notion integration identity"
---

# mcp-notion: USERS (3 TOOLS)

Workspace user directory and integration identity.

## List users

**List all users (`notion_list-all-users`)**

Enumerate every user in the connected Notion workspace, paginated, through the confirmed notion_list-all-users tool.

`notion_list-all-users` enumerates the workspace's users — both `person` and `bot` type objects — paginated. It is `USR-001`, the broadest of the three Users-domain tools alongside `retrieve-a-user` (`USR-002`) and `retrieve-bot-user` (`USR-003`).

The Code Mode callable form is `notion["notion_list-all-users"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json` and `NOTION_TOKEN` set. Unlike page/block tools, no content-sharing step is required — user listing is scoped to the workspace, not to a shared page.

`notion_list-all-users` calls `GET /v1/users` under API version `2025-09-03`. `start_cursor` and `page_size` paginate the result; a full listing may need repeated calls following the returned `next_cursor` until `has_more` is `false`.

The response mixes `person` and `bot` type user objects in one array. An integration whose capabilities do not include "Read user information including email addresses" still receives user rows, but with narrowed fields (no email) rather than a 403 — check the integration's capabilities in the dashboard before concluding a missing field is a bug. Because the calling integration is always itself a member of the workspace, a real workspace should never return a fully empty array; an empty result here is unlikely, unlike the comment and search read tools, and should prompt re-checking the token rather than being treated as routine.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes user-directory reads to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Users). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/users/list-all-users.md`](../manual-testing-playbook/users/list-all-users.md) | Manual playbook | Exercises a read-only paginated user listing as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a user](#retrieve-a-user) — targeted single-user read, typically sourced from this tool's results.
- [Retrieve your bot user](#retrieve-your-bot-user) — the integration's own identity, always present in this tool's results.

## Retrieve a user

**Retrieve a user (`notion_retrieve-a-user`)**

Read a single Notion workspace user by ID through the confirmed notion_retrieve-a-user tool.

`notion_retrieve-a-user` reads one user object by `user_id`. It is `USR-002`, the targeted counterpart to `list-all-users` (`USR-001`) in the three-tool Users domain.

The Code Mode callable form is `notion["notion_retrieve-a-user"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set, and a specific `user_id` already in hand — this tool has no discovery path of its own.

`notion_retrieve-a-user` calls `GET /v1/users/{user_id}` under API version `2025-09-03`. The only input is `user_id`; the response is a single `person` or `bot` type user object, matching the row shape returned by `list-all-users`.

Because this tool takes an opaque ID and nothing else, a valid `user_id` must always be sourced first — typically from `list-all-users` (§USR-001) or from `retrieve-bot-user` (§USR-003) when the target is the integration's own identity — never fabricated or guessed. A 404 means the ID does not exist or is not visible to the calling integration, matching the same "not shared" semantics as page/block 404s; user-read capability affects whether email/detail fields populate, matching `list-all-users`.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes targeted user reads to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Users). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/users/retrieve-a-user.md`](../manual-testing-playbook/users/retrieve-a-user.md) | Manual playbook | Exercises a targeted user read sourced from `list-all-users`, SKIP-able when no user ID is discoverable. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [List users](#list-users) — the usual source of the `user_id` this tool requires.
- [Retrieve your bot user](#retrieve-your-bot-user) — the no-input alternative when the target is the integration's own identity.

## Retrieve your bot user

**Retrieve your bot user (`notion_retrieve-bot-user`)**

Read the calling integration's own bot identity - the owner of NOTION_TOKEN - through the confirmed notion_retrieve-bot-user tool.

`notion_retrieve-bot-user` reads the integration's own bot user object — the identity behind the active `NOTION_TOKEN`. It is `USR-003`, the only Users-domain tool that takes no input.

This tool is the **connectivity and auth preflight for the entire mcp-notion mode**, and the **critical-path gate every other scenario in this mode depends on**: a successful call proves the token is valid and the manual is reachable before any page, block, data-source, comment, user, or search call is attempted. If this call fails, every other tool in the 24-tool inventory should be treated as blocked rather than tested independently.

The Code Mode callable form is `notion["notion_retrieve-bot-user"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json` and `NOTION_TOKEN` set — nothing else. No page or database sharing is required, since this tool reads the integration's own identity, not workspace content, which is exactly why it doubles as the mode's cheapest and safest preflight call.

`notion_retrieve-bot-user` calls `GET /v1/users/me` under API version `2025-09-03` with no input. The response is a `bot` type user object carrying `bot.owner` (a workspace or user owner) and `bot.workspace_name`, alongside the standard user fields (`id`, `type`, `name`).

A 401 here means `NOTION_TOKEN` is missing or invalid — resolve that before attempting any other tool in any domain. Because this call needs no sharing state and no target ID, run it first whenever validating the mode end to end: it is the single cheapest signal that the whole Notion integration is reachable.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes connectivity/auth preflight checks to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and no-input contract (§5 Users). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/users/retrieve-bot-user.md`](../manual-testing-playbook/users/retrieve-bot-user.md) | Manual playbook | Runs the no-input connectivity preflight as the critical-path gate for the mode's other scenarios. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [List users](#list-users) — the bot user always appears as one row in this tool's results.
- [Retrieve a user](#retrieve-a-user) — accepts this tool's returned `id` as a valid `user_id` input.
