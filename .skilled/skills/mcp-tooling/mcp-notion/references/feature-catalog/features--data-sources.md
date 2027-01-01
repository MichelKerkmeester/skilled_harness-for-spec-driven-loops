---
title: "mcp-notion: Databases and data sources (6 tools)"
description: "Feature catalog for the databases and data sources (6 tools) category of the mcp-notion skill."
version: 0.1.4.0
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

# mcp-notion: Databases and data sources (6 tools)

[All features](feature-catalog.md) · [Create a data source](#create-a-data-source) · [Retrieve a data source](#retrieve-a-data-source) · [Update a data source](#update-a-data-source) · [Query a data source](#query-a-data-source) · [List data source templates](#list-data-source-templates) · [Retrieve a database](#retrieve-a-database) · [Search](#search)

---

## Create a data source

Use this to add a new table with its own column schema under a parent page or an existing database.

**Example:** `notion["notion_create-a-data-source"]`

### How it works

- Call the tool `notion_create-a-data-source` in Code Mode as `notion["notion_create-a-data-source"]`, with bracket access because the hyphen in the tool name is not a valid JavaScript dot-identifier.
- Confirm the exact callable and input schema with `list_tools()` and `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the parent page or database shared with the integration in the Notion UI with insert-content capability granted.
- The tool calls `POST /v1/data_sources` under API version `2025-09-03`. Its inputs are `parent` (a `page_id` or a `database_id`), `title` and `properties` (the schema config, keyed by column name).
- The minimum viable schema is a single `title` property. Other columns use the type configs documented in `references/property-types.md` and `references/database-model.md` (select options, relation targets, rollup functions, formula expressions).
- When the parent is a `page_id`, Notion implicitly creates the database container to hold the new data source. When the parent is an existing `database_id`, the new data source joins that container alongside any siblings it already has.

### Limits

- It defines the schema only. Rows are added afterward with Create a page (`create-a-page`) targeting the new data source's `data_source_id`.
- There is no `create-a-database` tool in the official 24-tool catalog. This is the only creation path in the domain. It always produces a data source, never a bare database container.
- Expressions and relation targets are validated on save. An invalid expression or a relation pointing at an unshared data source is rejected, not silently stored.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Document | Documents the schema-config example this tool's `properties` input follows and the property/relation/rollup shapes. |
| [`../manual-testing-playbook/data-sources/create-a-data-source.md`](../../manual-testing-playbook/data-sources/create-a-data-source.md) | Playbook | Exercises a scratch data-source creation as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Update a data source](#update-a-data-source): edits the schema this tool defines.
- [Retrieve a database](#retrieve-a-database): confirms the container a `database_id` parent belongs to.

---

## Retrieve a data source

Use this to read the column schema of one data source before you write rows or filters against it. It is the schema read, not the row read.

**Example:** `notion["notion_retrieve-a-data-source"]`

### How it works

- Call the tool `notion_retrieve-a-data-source` in Code Mode as `notion["notion_retrieve-a-data-source"]`, with bracket access because the hyphen in the tool name is not a valid JavaScript dot-identifier.
- Confirm the exact callable and input schema with `list_tools()` and `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the data source (or its parent database) shared with the integration in the Notion UI.
- The tool calls `GET /v1/data_sources/{data_source_id}` under API version `2025-09-03`. The only required input is `data_source_id`. The response returns the data source's `title`, `parent` and a `properties` map keyed by column name.
- The returned schema gives the column names, types and type-specific config (select options, relation targets, rollup functions, formula expressions) that every row in the data source must conform to.
- This schema is load-bearing for every later write or filter. The returned property shapes drive the correct payload for `update-page-properties`, `create-a-page` and the `filter`/`sorts` in `query-data-source`. Writing an undefined `select` option or a wrong-typed value against the schema fails.
- Read this schema before writing rows, not after a failed write. Rows themselves come from `query-data-source`, not from this tool.

### Limits

- A `restricted_resource` or 404-style error means the data source (or its parent database) was never shared with the integration. Re-share it in the Notion UI and retry.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Document | Documents the schema-first workflow and the property/relation/rollup config shapes this read returns. |
| [`../manual-testing-playbook/data-sources/retrieve-a-data-source.md`](../../manual-testing-playbook/data-sources/retrieve-a-data-source.md) | Playbook | Exercises a scratch data-source schema read as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a database](#retrieve-a-database): discovers the container and its data-source ID list this tool reads from.
- [Update a data source](#update-a-data-source): mutates the same schema this tool reads.

---

## Update a data source

Use this to edit a data source's `title`, `description` or column schema, for example to add, rename, retype or remove a column.

**Example:** `notion["notion_update-a-data-source"]`

### How it works

- Call the tool `notion_update-a-data-source` in Code Mode as `notion["notion_update-a-data-source"]`, with bracket access because the hyphen in the tool name is not a valid JavaScript dot-identifier.
- Confirm the exact callable and input schema with `list_tools()` and `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the data source shared with the integration in the Notion UI with update capability granted.
- The tool calls `PATCH /v1/data_sources/{data_source_id}` under API version `2025-09-03`. Its inputs are `data_source_id` plus any of `title`, `description` or `properties` (the schema config for changed columns). Only supplied fields change.
- Read the current schema with `retrieve-a-data-source` before editing it. Property configs (relation targets, rollup function names, formula expressions) are validated on save.

### Limits

- This is a schema mutation, not a row mutation. Row values are written with `update-page-properties`, not this tool.
- Schema edits apply to every existing row immediately. Retyping a column, removing a `select` option in use or deleting a relation a rollup depends on affects live data the moment the call succeeds, not on next read.
- An invalid expression or a relation pointing at a data source not shared with the integration is rejected on save, not silently stored.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Document | Documents the property/relation/rollup/formula config shapes this tool writes and the cross-property dependency rules. |
| [`../manual-testing-playbook/data-sources/update-a-data-source.md`](../../manual-testing-playbook/data-sources/update-a-data-source.md) | Playbook | Exercises a scratch data-source schema edit as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Create a data source](#create-a-data-source): defines the initial schema this tool later edits.
- [Retrieve a data source](#retrieve-a-data-source): read-only counterpart used to confirm the current schema before editing.

---

## Query a data source

Use this to find, list or filter items in a Notion table. It is the tool most agent workflows reach for. It filters and sorts the rows (pages) of one data source with pagination. It is the row-level read counterpart to the schema read of `retrieve-a-data-source`.

**Example:** `notion["notion_query-data-source"]`

### How it works

- Call the tool `notion_query-data-source` in Code Mode as `notion["notion_query-data-source"]`, with bracket access because the hyphen in the tool name is not a valid JavaScript dot-identifier.
- Confirm the exact callable and input schema with `list_tools()` and `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the data source shared with the integration in the Notion UI.
- The tool calls `POST /v1/data_sources/{data_source_id}/query` under API version `2025-09-03`. Its inputs are `data_source_id`, an optional `filter` (per-property operators nested under `and` / `or`), optional `sorts` and the pagination pair `start_cursor` / `page_size`.
- This is the API 2.0 breaking change this catalog's data model is built around: the query targets a `data_source_id`, not a `database_id`.
- Results paginate via `has_more` / `next_cursor`.

### Limits

- Passing a database ID here fails with a `validation_error`. Resolve the ID with `retrieve-a-database` first if only a database ID is on hand.
- `relation`, `people` and `rich_text` values in a returned page may be truncated past ~25 items. Use the direct-API page-property-item gap fill for a full read.
- An empty `results` array (`[]`) is a valid outcome: a genuinely empty or filtered-out data source, or an integration without access. It is never a signal to fabricate rows.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Document | Documents the filter/sort shapes, pagination and the data-source-not-database targeting rule. |
| [`../manual-testing-playbook/data-sources/query-data-source.md`](../../manual-testing-playbook/data-sources/query-data-source.md) | Playbook | Exercises a scratch data-source row query, including an empty-result case, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern, including the read-only data-source query example. |

### Related

- [Retrieve a data source](#retrieve-a-data-source): reads the schema that shapes this tool's filter and sort inputs.
- [List data source templates](#list-data-source-templates): a lighter-weight companion listing for the same data source.

---

## List data source templates

Use this to see the page templates configured on a data source. These are the pre-filled "New" button options a Notion user sees when adding a row by hand (e.g. "Meeting notes", "Bug report").

**Example:** `notion["notion_list-data-source-templates"]`

### How it works

- Call the tool `notion_list-data-source-templates` in Code Mode as `notion["notion_list-data-source-templates"]`, with bracket access because the hyphen in the tool name is not a valid JavaScript dot-identifier.
- Confirm the exact callable and input schema with `list_tools()` and `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the data source shared with the integration in the Notion UI.
- The tool calls `GET /v1/data_sources/{data_source_id}/templates` under API version `2025-09-03`. The only required input is `data_source_id`. The response returns the data source's configured page templates.

### Limits

- This is a low-priority lookup. Most agent workflows create rows directly with `create-a-page` rather than instantiating a template.
- Most data sources, including any newly created via `create-a-data-source`, have no templates configured. An empty result is a valid and common outcome, never a signal that the call failed or that a template should be fabricated.
- A `restricted_resource` or 404-style error usually means the data source was never shared with the integration. Re-share it in the Notion UI and retry.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Document | Documents the data-source hierarchy this template listing sits under. |
| [`../manual-testing-playbook/data-sources/list-data-source-templates.md`](../../manual-testing-playbook/data-sources/list-data-source-templates.md) | Playbook | Exercises a scratch data-source template listing, including the common empty-result case, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a data source](#retrieve-a-data-source): reads the schema of the same data source this tool lists templates for.
- [Query a data source](#query-a-data-source): reads rows from the same data source instead of its template configuration.

---

## Retrieve a database

Use this to read a Notion database container's metadata by its `database_id`: title, icon, cover and the list of data-source IDs the container holds.

**Example:** `notion["notion_retrieve-a-database"]`

### How it works

- Call the tool `notion_retrieve-a-database` in Code Mode as `notion["notion_retrieve-a-database"]`, with bracket access because the hyphen in the tool name is not a valid JavaScript dot-identifier.
- Confirm the exact callable and input schema with `list_tools()` and `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the target database shared with the integration in the Notion UI.
- The tool calls `GET /v1/databases/{database_id}` under API version `2025-09-03`. The only required input is `database_id`. The response carries container-level metadata plus the `data_source_id` list the database currently holds.
- This is the entry point of the API 2.0 hierarchy, where a database (container) holds data sources (schema + rows) and each row is a page. It is the first call whenever an agent has only a `database_id` and needs a `data_source_id` to query, read a schema or write rows.

### Limits

- It does not return rows. A database is a shell and every row lives one level down in a data source. Row-level reads go through the data-source tools, not this one.
- There is no MCP tool to create a database container, only its data sources (`create-a-data-source`, §5 of `references/mcp-tools.md`). A scratch database container must already exist and be shared with the integration before this tool can be exercised.
- A `restricted_resource` or 404-style error usually means the database was never shared with the integration, not that it does not exist. Re-share it in the Notion UI and retry rather than assuming it was deleted.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes database/data-source ops to the Databases and data sources domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Databases / Data Sources). |
| [`database-model.md`](../database-model.md) | Document | Documents the database → data-source → page hierarchy and the migration rule for holding only a `database_id`. |
| [`../manual-testing-playbook/data-sources/retrieve-a-database.md`](../../manual-testing-playbook/data-sources/retrieve-a-database.md) | Playbook | Exercises a scratch-database container read as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a data source](#retrieve-a-data-source): reads the schema of one data-source ID this tool discovers.
- [Create a data source](#create-a-data-source): adds a new data source under this container.

---

## Search

Use this to find pages and data sources shared with the integration when you do not already know an ID. It matches by title. It is `SRCH-001`, the sole tool in the Search domain and the primary discovery path.

**Example:** `notion["notion_search"]`

### How it works

- Call the tool `notion_search` in Code Mode as `notion["notion_search"]`, using bracket access.
- Confirm the exact callable and input schema with `list_tools()` and `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set and the target content shared with the integration. `search` only returns what has been explicitly shared. It is not a workspace-wide index.
- The tool calls `POST /v1/search` under API version `2025-09-03`. `query` matches against object title text. `filter` narrows results to `page` or `data_source`. `sort` orders by `last_edited_time`. `start_cursor` and `page_size` paginate.
- An empty `query` string returns all shared content ordered by recency, useful as a probe of what is currently shared with this integration.

### Limits

- Search is title-only. There is no full-text body-content search. This is a structural platform limit, not a fillable gap. A query that matches text inside a page's body but not its title returns no hit for that page.
- Prove the title-only limit with a real title-matching query alongside a real body-only-phrase query, not by assumption. The matching playbook scenario runs both and confirms the second returns no result.
- Do not treat a search miss as evidence that a page does not exist. The page may simply not be shared with the integration, or the query may match body text this tool structurally cannot see.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes discovery-by-title requests to the Search domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and the title-only limit (§5 Search). |
| [`../manual-testing-playbook/search/search.md`](../../manual-testing-playbook/search/search.md) | Playbook | Proves title match succeeds and a body-only phrase returns no result, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve your bot user](features--users-comments-and-gap-fills.md#retrieve-your-bot-user): the connectivity preflight that should pass before search is attempted.
