---
title: "mcp-notion: Feature Catalog"
description: "Current-state capability inventory for the mcp-notion mode — 24 official Notion MCP tools across 6 domains, 5 direct-API gap fills, and the Notion knowledge layer the mode encodes."
last_updated: "2026-08-21"
version: 0.1.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "notion feature catalog"
  - "notion mcp tools inventory"
  - "notion 24 tools by domain"
  - "notion api gap fills"
  - "Search"
  - "notion_search"
  - "search Notion by title"
---

# mcp-notion: Feature Catalog

This document combines the current feature inventory for the `mcp-notion` mode into a single reference. The root catalog acts as the system-level directory: it summarizes each capability area, describes what the mode does today, and points to the category files and reference docs that carry deeper implementation and validation detail.

Notion is an **MCP-only** surface: there is no purpose-built CLI. Every operation runs through the official server or a direct Notion REST call, invoked from Code Mode. This catalog is a **split package**: this root file is the directory and index, and each capability has its own heading in `feature-catalog-<category>.md` — 29 features across 7 categories (pages, blocks, data sources, comments, users, search and API gap fills), with search kept inline here. Backend selection (§2) and the knowledge-layer references (§10) have no category file and stay inline here as context; implementation and source-anchor detail for every entry below also lives in `../../SKILL.md` and the `../` set linked throughout.

## OVERVIEW

Use this catalog as the canonical inventory for the live `mcp-notion` feature surface. The numbered sections below group the mode by capability area — backend selection, the six MCP tool domains, the direct-API gap fills, and the knowledge layer — so a reader can move from this top-level summary into the reference docs without losing current-state context.

The `mcp-notion` mode routes Notion work across two backends (§2) and one direct-API escape hatch (§9): the **official Notion MCP** — `@notionhq/notion-mcp-server` (v2.5.x, **24 tools**), registered as the `notion` manual in `.utcp_config.json` and invoked via Code Mode `call_tool_chain({ code: "..." })` — covers all CRUD across pages, blocks, databases/data sources, comments, users, and search; **direct Notion REST calls** fill the 5 capabilities the MCP does not expose.

> **Verification posture.** The tool counts below reflect a source-confirmed inventory of `@notionhq/notion-mcp-server` v2.5.1 (24 tools, 6 domains) — see `../mcp-tools.md` for the full per-tool table and its verification status. Exact registered tool identifiers vary between the local stdio server (`create-a-page`, `retrieve-a-page`, …) and the remote server (`notion-create-pages`, …). **Confirm every tool name live** with `list_tools()` / `tool_info()` before composing a `call_tool_chain` — do not guess names from this catalog. The Notion API 2.0.0 migrated to **data sources** as the primary abstraction (replacing "databases"); markdown round-trip tools require API `2026-03-11`, most other tools pin `2025-09-03`.

| Metric | Value |
|--------|-------|
| Official MCP tools | 24 (pages 7, blocks 5, databases/data-sources 6, comments 2, users 3, search 1) |
| Direct-API gap fills | 5 (file uploads, views, page property items, async tasks, daily notes) |
| Total capabilities | 29 (24 MCP tools + 5 direct-API gap fills) |
| CLI | None — Notion is MCP-only |
| MCP server | `notion` — `@notionhq/notion-mcp-server` via `npx -y`, `NOTION_TOKEN` env var, registered in `.utcp_config.json` |
| MCP invocation | `notion.notion_<tool_name>` via Code Mode — confirm every name with `tool_info()` / `list_tools()`, do not guess |
| Env key | `notion_NOTION_TOKEN` (resolved into the manual's `NOTION_TOKEN`) |

Routing is **operation-based**: CRUD operations go through the MCP (§3-§8); the 5 gap capabilities go through direct REST (§9). Backend selection and the full routing pseudocode live in §2 and the `## 3. MACHINE ROUTER` section of `../../ROUTER.md`.

## BACKEND SELECTION

Notion ships two backends. They split cleanly by runtime, and the mode routes between them. Smart-router selection: interactive + OAuth available → remote MCP; else headless + `NOTION_TOKEN` → local stdio plus direct API for the 5 gaps; else escalate to the install guide. See the `## 3. MACHINE ROUTER` section of `../../ROUTER.md` for the full routing pseudocode.

### Local stdio backend (registered)

The `notion` manual in `.utcp_config.json` targets `npx @notionhq/notion-mcp-server`, authenticated with `NOTION_TOKEN`. Tool names are hyphenated (`create-a-page`, `retrieve-a-page`, …).

Headless-capable — the only backend Code Mode can drive, since Code Mode has no browser. Notion is deprecating the open-source local server in favor of the remote one; this is a **known risk to track**, not a wrong choice.

No category file holds this entry.

### Remote backend (recommended by Notion)

`https://mcp.notion.com/mcp`, authenticated via OAuth. Tool names use a `notion-` prefix (`notion-create-pages`, …) plus async-task tools the local server lacks.

Interactive-only — the OAuth flow requires a browser, so it cannot run headless in Code Mode. Use for interactive sessions with a browser, not for the mode's default headless path.

No category file holds this entry.

## PAGES (7 TOOLS)

Page create/read/update, trash lifecycle, and Markdown round-trip.

### Create a page

Create a page under a parent page or data source, with initial properties and content.
Runs under API `2025-09-03`; the parent may be a `page_id` or a `data_source_id`.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#create-a-page)

### Retrieve a page

Read a page's properties and metadata by ID.
Property values past ~25 items truncate — use the direct-API page-property-item gap fill (§9) for the full paginated list.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#retrieve-a-page)

### Update page properties

Patch a page's property values.
Runs under API `2025-09-03`; only the supplied properties change.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#update-page-properties)

### Archive a page

Move a page to trash.
A soft, reversible delete — there is no hard-delete endpoint for pages.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#archive-a-page)

### Move a page

Move a page to a different parent page or data source.
`POST /v1/pages/{page_id}/move`; runs under API `2025-09-03`.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#move-a-page)

### Fetch page as Markdown

Render a page's block content to Markdown.
Requires API `2026-03-11` — the default `2025-09-03` pin does not expose this tool.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#fetch-page-as-markdown)

### Update page from Markdown

Write Markdown content into a page's blocks.
Requires API `2026-03-11`, matching `Fetch page as Markdown`.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#update-page-from-markdown)

## BLOCKS (5 TOOLS)

Block-level content read and mutation. Blocks are the paragraphs, headings, lists, and embeds that make up page content.

### Retrieve a block

Read a single block by ID.
Runs under API `2025-09-03`, the pin shared by every non-markdown tool.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#retrieve-a-block)

### Retrieve block children

List the child blocks of a page or block.
Paginated — a full listing may need repeated calls with a continuation cursor.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#retrieve-block-children)

### Append block children

Add one or more blocks to a page or block.
Accepts multiple block objects in one call; runs under API `2025-09-03`.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#append-block-children)

### Update a block

Edit a block's type-specific content.
The payload shape is type-specific — a paragraph block and a heading block take different fields.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#update-a-block)

### Delete a block

Move a block to trash.
Reversible, matching the page-level archive/restore model.

See [features--pages-and-blocks.md](features--pages-and-blocks.md#delete-a-block)

## DATABASES AND DATA SOURCES (6 TOOLS)

The Notion API 2.0.0 abstraction: a **database** is a container that holds one or more **data sources**, and a data source carries the schema and rows (each row is a page). Query targets the data source.

### Create a data source

Create a new data source (schema) under a database or parent.
Defines the schema only; rows are added afterward via `Create a page` targeting the new data source.

See [features--data-sources.md](features--data-sources.md#create-a-data-source)

### Retrieve a data source

Read a data source's schema and property definitions.
Runs under API `2025-09-03`; the returned schema drives every property write and filter against it.

See [features--data-sources.md](features--data-sources.md#retrieve-a-data-source)

### Update a data source

Edit a data source's schema and properties.
Schema edits apply to all existing rows immediately.

See [features--data-sources.md](features--data-sources.md#update-a-data-source)

### Query a data source

Filter and sort the rows (pages) of a data source.
Targets a data-source ID, not a database ID — the v2.0.0 breaking change this catalog's data model is built around.

See [features--data-sources.md](features--data-sources.md#query-a-data-source)

### List data source templates

List a data source's page templates — the pre-filled "New" button options a user sees when adding a row by hand.
`GET /v1/data_sources/{id}/templates`; most data sources have no templates configured, so an empty result is a valid outcome, not a failure.

See [features--data-sources.md](features--data-sources.md#list-data-source-templates)

### Retrieve a database

Read a database container's metadata and its data-source list.
Row-level reads still go through the data-source tools above, not this one.

See [features--data-sources.md](features--data-sources.md#retrieve-a-database)

## COMMENTS (2 TOOLS)

Page and discussion-thread comments.

### Create a comment

Add a comment to a page or an existing discussion thread.
Runs under API `2025-09-03`.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#create-a-comment)

### Retrieve comments

List the comments on a block or page.
Paginated, matching the block-children listing pattern.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#retrieve-comments)

## USERS (3 TOOLS)

Workspace user directory and integration identity.

### List users

Enumerate the workspace's users.
Paginated.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#list-users)

### Retrieve a user

Read a single user by ID.
Runs under API `2025-09-03`.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#retrieve-a-user)

### Retrieve your bot user

Read the integration's own bot user — the owner of the `NOTION_TOKEN`.
Use as a connectivity/auth preflight before other calls.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#retrieve-your-bot-user)

## SEARCH (1 TOOL)

Workspace-wide discovery of shared pages and data sources.

### Search

Find pages and data sources the integration can access.
**Title-only** — there is no full-text content search. A structural platform limit, not a fillable gap.

**Search (`notion_search`)**

Search shared pages and data sources by title through the confirmed notion_search tool - no full-text content search.

`notion_search` finds pages and data sources shared with the integration, matched by **title**. It is `SRCH-001`, the sole tool in the Search domain and the primary discovery path when a page or data-source ID is not already known.

The Code Mode callable form is `notion["notion_search"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

#### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set, and the target content shared with the integration — `search` only returns what has been explicitly shared, it is not a workspace-wide index.

`notion_search` calls `POST /v1/search` under API version `2025-09-03`. `query` matches against object **title** text; `filter` narrows results to `page` or `data_source`; `sort` orders by `last_edited_time`; `start_cursor` and `page_size` paginate. An empty `query` string returns all shared content ordered by recency — useful as a "what is currently shared with this integration" probe.

`search` is **title-only** — there is no full-text body-content search. This is a structural platform limit, not a fillable gap: a query that matches text inside a page's body but not its title returns no hit for that page. This must be proven with a real title-matching query alongside a real body-only-phrase query, not assumed — see the matching playbook scenario, which runs both and confirms the second returns no result. Do not treat a search miss as evidence a page does not exist: it may simply not be shared with the integration, or the query may be matching body text this tool structurally cannot see.

#### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes discovery-by-title requests to the Search domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and the title-only limit (§5 Search). |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/search/search.md`](../../manual-testing-playbook/search/search.md) | Manual playbook | Proves title match succeeds and a body-only phrase returns no result, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

#### Related

- [Retrieve your bot user](features--users-comments-and-gap-fills.md#retrieve-your-bot-user) — the connectivity preflight that should pass before search is attempted.

## API-GAP FILLS (5 DIRECT-API CAPABILITIES)

Five capabilities the MCP does not expose. Each is reachable with a direct Notion REST call using the same `NOTION_TOKEN`. These are **tooling gaps** — fillable — as opposed to the structural gaps (hard delete, full-text search, headless views on the remote backend) which are inherent and out of scope.

### File uploads

5 REST endpoints (create upload, send contents, complete multi-part, attach) with no MCP tool.
Direct API, then attach the file object to a page or block.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#file-uploads)

### Views

6+ REST endpoints for database views with no MCP tool.
Direct API.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#views)

### Page property items (non-truncated)

`retrieve-a-page` truncates relation, rollup, and people properties past ~25 items.
The direct-API property-item endpoint returns the full paginated list.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#page-property-items-non-truncated)

### Async-task polling

The local backend does not expose long-running task status (e.g. large exports or duplications).
Direct API poll on the task, or use the remote MCP (§2), which exposes async-task tools natively.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#async-task-polling)

### Daily notes

No API endpoint exists for daily notes.
Knowledge-layer convention: `create-a-page` into a "Daily Notes" data source keyed by date.

See [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md#daily-notes)

## KNOWLEDGE-LAYER REFERENCES

Operating a Notion workspace correctly requires more than tool calls. The mode encodes three knowledge pillars plus operational doctrine; the reference docs linked below carry the detail.

### Hierarchy

The database → data-source → page model.

Queries target data sources, not databases — see `../database-model.md`.

No category file holds this entry.

### Property types

The 22 Notion property types with their schema, value, filter, and sort semantics.

Full detail in `../property-types.md`.

No category file holds this entry.

### Relational and computed model

Relations (single and dual), rollups (14 aggregation functions), and Formulas 2.0 (~50 functions).

Full detail in `../database-model.md`.

No category file holds this entry.

### Operational doctrine

Rate limits and per-operation API-version pinning.

3 requests/second per integration (honor `Retry-After` with backoff and jitter); `2025-09-03` for most tools, `2026-03-11` for the Markdown round-trip. Full detail in `../troubleshooting.md`.

No category file holds this entry.
