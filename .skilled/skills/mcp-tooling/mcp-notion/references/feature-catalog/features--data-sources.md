---
title: "mcp-notion: DATABASES AND DATA SOURCES (6 TOOLS)"
description: "Feature catalog for the DATABASES AND DATA SOURCES (6 TOOLS) category of the mcp-notion skill."
version: 0.1.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Create a data source"
  - "notion_create-a-data-source"
  - "define a new Notion data source schema"
  - "Retrieve a data source"
  - "notion_retrieve-a-data-source"
  - "read a Notion data source's schema"
  - "Update a data source"
  - "notion_update-a-data-source"
  - "add or change a column on a Notion data source"
  - "Query a data source"
  - "notion_query-data-source"
  - "filter and sort rows in a Notion data source"
  - "List data source templates"
  - "notion_list-data-source-templates"
  - "see the page templates on a Notion data source"
  - "Retrieve a database"
  - "notion_retrieve-a-database"
  - "list the data sources inside a Notion database"
---

# mcp-notion: DATABASES AND DATA SOURCES (6 TOOLS)

The Notion API 2.0.0 abstraction: a **database** is a container that holds one or more **data sources**, and a data source carries the schema and rows (each row is a page). Query targets the data source.

## Create a data source

**Create a data source (`notion_create-a-data-source`)**

Create a new data source schema under a page or database through the confirmed notion_create-a-data-source tool.

`notion_create-a-data-source` creates a new data source — a table with its own `properties` schema — under a parent page or an existing database container. It defines the schema only; rows are added afterward with `create-a-page` targeting the new data source's `data_source_id`.

The Code Mode callable form is `notion["notion_create-a-data-source"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the parent page or database shared with the integration in the Notion UI with insert-content capability granted.

`notion_create-a-data-source` calls `POST /v1/data_sources` under API version `2025-09-03`. Inputs are `parent` (a `page_id` or a `database_id`), `title`, and `properties` (the schema config, keyed by column name). The minimum viable schema is a single `title` property; other columns use the type configs documented in `references/property-types.md` and `references/database-model.md` (select options, relation targets, rollup functions, formula expressions).

There is no `create-a-database` tool in the official 24-tool catalog — this is the only creation path in the domain, and it always produces a data source, never a bare database container. When the parent is a `page_id`, Notion implicitly creates the database container to hold it; when the parent is an existing `database_id`, the new data source joins that container alongside any siblings it already has. Expressions and relation targets are validated on save; an invalid expression or a relation pointing at an unshared data source is rejected, not silently stored.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Shared | Documents the schema-config example this tool's `properties` input follows, and the property/relation/rollup shapes. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/data-sources/create-a-data-source.md`](../../manual-testing-playbook/data-sources/create-a-data-source.md) | Manual playbook | Exercises a scratch data-source creation as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Update a data source](#update-a-data-source) — edits the schema this tool defines.
- [Retrieve a database](#retrieve-a-database) — confirms the container a `database_id` parent belongs to.

## Retrieve a data source

**Retrieve a data source (`notion_retrieve-a-data-source`)**

Read a data source's property schema and definitions through the confirmed notion_retrieve-a-data-source tool.

`notion_retrieve-a-data-source` reads one data source's `properties` schema and definitions by its `data_source_id` — the column names, types, and type-specific config (select options, relation targets, rollup functions, formula expressions) that every row in the data source must conform to. It is the schema read, not the row read; rows come from `query-data-source`.

The Code Mode callable form is `notion["notion_retrieve-a-data-source"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the data source (or its parent database) shared with the integration in the Notion UI.

`notion_retrieve-a-data-source` calls `GET /v1/data_sources/{data_source_id}` under API version `2025-09-03`. The only required input is `data_source_id`; the response returns the data source's `title`, `parent`, and a `properties` map keyed by column name. This schema is load-bearing for every subsequent write or filter: the returned property shapes drive the correct payload for `update-page-properties`, `create-a-page`, and the `filter`/`sorts` in `query-data-source` — writing an undefined `select` option or a wrong-typed value against the schema fails.

Read this schema before writing rows, not after a failed write. A `restricted_resource` or 404-style error means the data source (or its parent database) was never shared with the integration; re-share it in the Notion UI and retry.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Shared | Documents the schema-first workflow and the property/relation/rollup config shapes this read returns. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/data-sources/retrieve-a-data-source.md`](../../manual-testing-playbook/data-sources/retrieve-a-data-source.md) | Manual playbook | Exercises a scratch data-source schema read as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a database](#retrieve-a-database) — discovers the container and its data-source ID list this tool reads from.
- [Update a data source](#update-a-data-source) — mutates the same schema this tool reads.

## Update a data source

**Update a data source (`notion_update-a-data-source`)**

Edit a data source's title, description, or property schema through the confirmed notion_update-a-data-source tool.

`notion_update-a-data-source` edits a data source's `title`, `description`, or `properties` schema — adding, renaming, retyping, or removing columns. It is a schema mutation, not a row mutation: row values are written with `update-page-properties`, not this tool.

The Code Mode callable form is `notion["notion_update-a-data-source"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the data source shared with the integration in the Notion UI with update capability granted.

`notion_update-a-data-source` calls `PATCH /v1/data_sources/{data_source_id}` under API version `2025-09-03`. Inputs are `data_source_id` plus any of `title`, `description`, and `properties` (the schema config for changed columns) — only supplied fields change. **Schema edits apply to every existing row immediately**: retyping a column, removing a `select` option in use, or deleting a relation a rollup depends on affects live data the moment the call succeeds, not on next read.

Read the current schema with `retrieve-a-data-source` before editing it, since property configs (relation targets, rollup function names, formula expressions) are validated on save — an invalid expression or a relation pointing at a data source not shared with the integration is rejected, not silently stored.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Shared | Documents the property/relation/rollup/formula config shapes this tool writes, and the cross-property dependency rules. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/data-sources/update-a-data-source.md`](../../manual-testing-playbook/data-sources/update-a-data-source.md) | Manual playbook | Exercises a scratch data-source schema edit as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Create a data source](#create-a-data-source) — defines the initial schema this tool later edits.
- [Retrieve a data source](#retrieve-a-data-source) — read-only counterpart used to confirm the current schema before editing.

## Query a data source

**Query a data source (`notion_query-data-source`)**

Filter and sort a data source's rows, paginated, through the confirmed notion_query-data-source tool.

`notion_query-data-source` filters and sorts the rows (pages) of one data source, paginated. It is the row-level read counterpart to `retrieve-a-data-source`'s schema read, and the tool most agent workflows reach for when a user asks to "find", "list", or "filter" items in a Notion table.

The Code Mode callable form is `notion["notion_query-data-source"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the data source shared with the integration in the Notion UI.

`notion_query-data-source` calls `POST /v1/data_sources/{data_source_id}/query` under API version `2025-09-03`. Inputs are `data_source_id`, an optional `filter` (per-property operators nested under `and` / `or`), optional `sorts`, and the pagination pair `start_cursor` / `page_size`. This is the API 2.0 breaking change this catalog's data model is built around: **the query targets a `data_source_id`, not a `database_id`** — passing a database ID here fails with a `validation_error`. Resolve the ID with `retrieve-a-database` first if only a database ID is on hand.

Results paginate via `has_more` / `next_cursor`, and `relation`, `people`, and `rich_text` values in a returned page may be truncated past ~25 items (use the direct-API page-property-item gap fill for a full read). **An empty `results` array (`[]`) is a valid outcome** — a genuinely empty or filtered-out data source, or an integration without access, never a signal to fabricate rows.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Shared | Documents the filter/sort shapes, pagination, and the data-source-not-database targeting rule. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/data-sources/query-data-source.md`](../../manual-testing-playbook/data-sources/query-data-source.md) | Manual playbook | Exercises a scratch data-source row query, including an empty-result case, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern, including the read-only data-source query example. |

### Related

- [Retrieve a data source](#retrieve-a-data-source) — reads the schema that shapes this tool's filter and sort inputs.
- [List data source templates](#list-data-source-templates) — a lighter-weight companion listing for the same data source.

## List data source templates

**List data source templates (`notion_list-data-source-templates`)**

List a data source's page templates through the confirmed notion_list-data-source-templates tool.

`notion_list-data-source-templates` lists the page templates configured on a data source — the pre-filled "New" button options a Notion user sees when adding a row by hand (e.g. "Meeting notes", "Bug report"). It is a low-priority lookup: most agent workflows create rows directly with `create-a-page` rather than instantiating a template.

The Code Mode callable form is `notion["notion_list-data-source-templates"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the data source shared with the integration in the Notion UI.

`notion_list-data-source-templates` calls `GET /v1/data_sources/{data_source_id}/templates` under API version `2025-09-03`. The only required input is `data_source_id`; the response returns the data source's configured page templates. Most data sources — including any newly created via `create-a-data-source` — have no templates configured, so **an empty result is a valid and common outcome**, never a signal that the call failed or that a template should be fabricated.

A `restricted_resource` or 404-style error usually means the data source was never shared with the integration; re-share it in the Notion UI and retry.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Shared | Documents the data-source hierarchy this template listing sits under. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/data-sources/list-data-source-templates.md`](../../manual-testing-playbook/data-sources/list-data-source-templates.md) | Manual playbook | Exercises a scratch data-source template listing, including the common empty-result case, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a data source](#retrieve-a-data-source) — reads the schema of the same data source this tool lists templates for.
- [Query a data source](#query-a-data-source) — reads rows from the same data source instead of its template configuration.

## Retrieve a database

**Retrieve a database (`notion_retrieve-a-database`)**

Read a Notion database container's metadata and data-source IDs through the confirmed notion_retrieve-a-database tool.

`notion_retrieve-a-database` reads a Notion database **container's** metadata by its `database_id` — title, icon, cover, and (critically) the list of data-source IDs the container holds. It does not return rows: a database is a shell, and every row lives one level down in a data source.

The Code Mode callable form is `notion["notion_retrieve-a-database"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the target database shared with the integration in the Notion UI.

`notion_retrieve-a-database` calls `GET /v1/databases/{database_id}` under API version `2025-09-03`. The only required input is `database_id`; the response carries container-level metadata plus the `data_source_id` list the database currently holds. This is the entry point of the API 2.0 hierarchy — **database (container) → data source (schema + rows) → page (row)** — and the first call whenever an agent has only a `database_id` and needs a `data_source_id` to query, read a schema, or write rows.

There is no MCP tool to *create* a database container — only its data sources (`create-a-data-source`, §5 of `references/mcp-tools.md`); a scratch database container must already exist and be shared with the integration before this tool can be exercised. A `restricted_resource` or 404-style error usually means the database was never shared with the integration, not that it does not exist; re-share it in the Notion UI and retry rather than assuming it was deleted.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Shared | Documents the database → data-source → page hierarchy and the migration rule for holding only a `database_id`. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/data-sources/retrieve-a-database.md`](../../manual-testing-playbook/data-sources/retrieve-a-database.md) | Manual playbook | Exercises a scratch-database container read as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a data source](#retrieve-a-data-source) — reads the schema of one data-source ID this tool discovers.
- [Create a data source](#create-a-data-source) — adds a new data source under this container.
