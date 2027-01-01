---
title: "mcp-notion: Feature Catalog"
description: "Current-state capability inventory for the mcp-notion mode — 24 official Notion MCP tools across 6 domains, 5 direct-API gap fills, and the Notion knowledge layer the mode encodes."
last_updated: "2026-08-21"
version: 0.1.8.0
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

## Overview

mcp-notion works with a Notion workspace through the official Notion MCP server and direct Notion REST calls. Use it from Code Mode to create, read and update Notion pages, blocks and data sources, to add and read comments, to list users and to search shared pages and data sources by title.

| Category | Features | Details |
|---|---|---|
| [Backend selection](#backend-selection) | 2 | [features--backends-and-knowledge.md](features--backends-and-knowledge.md) |
| [Pages (7 tools)](#pages-7-tools) | 7 | [features--pages-and-blocks.md](features--pages-and-blocks.md) |
| [Blocks (5 tools)](#blocks-5-tools) | 5 | [features--pages-and-blocks.md](features--pages-and-blocks.md) |
| [Databases and data sources (6 tools)](#databases-and-data-sources-6-tools) | 6 | [features--data-sources.md](features--data-sources.md) |
| [Comments (2 tools)](#comments-2-tools) | 2 | [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md) |
| [Users (3 tools)](#users-3-tools) | 3 | [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md) |
| [Search (1 tool)](#search-1-tool) | 1 | [features--data-sources.md](features--data-sources.md) |
| [API-gap fills (5 direct-API capabilities)](#api-gap-fills-5-direct-api-capabilities) | 5 | [features--users-comments-and-gap-fills.md](features--users-comments-and-gap-fills.md) |
| [Knowledge-layer references](#knowledge-layer-references) | 4 | [features--backends-and-knowledge.md](features--backends-and-knowledge.md) |

---

## Backend selection

The mode chooses a backend by runtime: a browser with OAuth selects the remote MCP, a headless run with `NOTION_TOKEN` selects the local stdio server plus direct API for the 5 gaps, and the install guide is the fallback. The full routing pseudocode is in the `## 3. MACHINE ROUTER` section of `../../ROUTER.md`.

| Feature | What it does |
|---|---|
| [Local stdio backend (registered)](features--backends-and-knowledge.md#local-stdio-backend-registered) | Runs headless Notion work in Code Mode through the local stdio server registered as the notion manual. |
| [Remote backend (recommended by Notion)](features--backends-and-knowledge.md#remote-backend-recommended-by-notion) | Serves interactive Notion sessions through the hosted remote endpoint with OAuth sign-in. |

---

## Pages (7 tools)

Covers page create, read, update, trash lifecycle and Markdown round-trip.

| Feature | What it does |
|---|---|
| [Create a page](features--pages-and-blocks.md#create-a-page) | Create a new Notion page under a parent page or data source, with optional properties, content blocks, icon and cover. |
| [Retrieve a page](features--pages-and-blocks.md#retrieve-a-page) | Read a single Notion page's properties and metadata by ID, with an optional filter to narrow the response. |
| [Update page properties](features--pages-and-blocks.md#update-page-properties) | Patch a Notion page's property values, icon or cover by ID, changing only the supplied properties. |
| [Archive a page](features--pages-and-blocks.md#archive-a-page) | Move a Notion page to trash, a reversible soft delete with no hard-delete endpoint. |
| [Move a page](features--pages-and-blocks.md#move-a-page) | Move an existing Notion page to a different parent page or data source without recreating its content. |
| [Fetch page as Markdown](features--pages-and-blocks.md#fetch-page-as-markdown) | Read a Notion page's block content as Markdown in one token-efficient call. |
| [Update page from Markdown](features--pages-and-blocks.md#update-page-from-markdown) | Write Markdown into a Notion page's blocks, as a full replace or a targeted find-and-replace. |

---

## Blocks (5 tools)

Block-level content read and mutation. Blocks are the paragraphs, headings, lists and embeds that make up page content.

| Feature | What it does |
|---|---|
| [Retrieve a block](features--pages-and-blocks.md#retrieve-a-block) | Read a single Notion block object, such as a paragraph or heading, by its ID. |
| [Retrieve block children](features--pages-and-blocks.md#retrieve-block-children) | List the child blocks of a page or block, paginated with cursors until the listing is complete. |
| [Append block children](features--pages-and-blocks.md#append-block-children) | Add new content blocks to a Notion page or block in one call. |
| [Update a block](features--pages-and-blocks.md#update-a-block) | Edit an existing Notion block's type-specific content in place or move the block to trash. |
| [Delete a block](features--pages-and-blocks.md#delete-a-block) | Move a single Notion block to trash by ID, a reversible soft delete like the page archive. |

---

## Databases and data sources (6 tools)

| Feature | What it does |
|---|---|
| [Create a data source](features--data-sources.md#create-a-data-source) | Create a data source schema under a parent page or database and add rows to it later with create-a-page. |
| [Retrieve a data source](features--data-sources.md#retrieve-a-data-source) | Read one data source schema by ID and use it to shape every later property write and filter. |
| [Update a data source](features--data-sources.md#update-a-data-source) | Change a data source title, description or column schema and apply the edit to every existing row at once. |
| [Query a data source](features--data-sources.md#query-a-data-source) | Filter and sort the rows of one data source with pagination, targeting a data source ID not a database ID. |
| [List data source templates](features--data-sources.md#list-data-source-templates) | List the page templates of a data source with GET /v1/data_sources/{id}/templates and treat an empty result as valid. |
| [Retrieve a database](features--data-sources.md#retrieve-a-database) | Read a database container's metadata and its data source ID list, never its rows. |

---

## Comments (2 tools)

| Feature | What it does |
|---|---|
| [Create a comment](features--users-comments-and-gap-fills.md#create-a-comment) | Adds a comment to a page or a reply to a discussion thread. |
| [Retrieve comments](features--users-comments-and-gap-fills.md#retrieve-comments) | Lists the unresolved comments on a page or block, with pagination. |

---

## Users (3 tools)

| Feature | What it does |
|---|---|
| [List users](features--users-comments-and-gap-fills.md#list-users) | Lists every user in the connected Notion workspace, people and bots, with pagination. |
| [Retrieve a user](features--users-comments-and-gap-fills.md#retrieve-a-user) | Reads a single Notion workspace user by ID. |
| [Retrieve your bot user](features--users-comments-and-gap-fills.md#retrieve-your-bot-user) | Reads the integration's own bot identity with no input, as the mode's connectivity preflight. |

---

## Search (1 tool)

| Feature | What it does |
|---|---|
| [Search](features--data-sources.md#search) | Find shared pages and data sources by title only, with no full-text content search. |

---

## API-gap fills (5 direct-API capabilities)

Five capabilities the MCP does not expose, four by direct Notion REST call with the same `NOTION_TOKEN` and daily notes by a convention on existing MCP tools. The structural gaps, such as hard delete, full-text search and headless views on the remote backend, are inherent and out of scope.

| Feature | What it does |
|---|---|
| [File uploads](features--users-comments-and-gap-fills.md#file-uploads) | Uploads a file to Notion by direct REST call and attaches it to a page or block. |
| [Views](features--users-comments-and-gap-fills.md#views) | Creates, queries and manages saved database views by direct REST call. |
| [Page property items (non-truncated)](features--users-comments-and-gap-fills.md#page-property-items-non-truncated) | Reads the full value of a paginated page property that retrieve-a-page truncates. |
| [Async-task polling](features--users-comments-and-gap-fills.md#async-task-polling) | Polls the status of a long-running Notion task by direct REST call on the local backend. |
| [Daily notes](features--users-comments-and-gap-fills.md#daily-notes) | Resolves today's daily note through a query-then-create convention on existing MCP tools. |

---

## Knowledge-layer references

| Feature | What it does |
|---|---|
| [Hierarchy](features--backends-and-knowledge.md#hierarchy) | Explains the database to data source to page model and that queries target data sources. |
| [Property types](features--backends-and-knowledge.md#property-types) | Lists the 22 Notion property types with their schema, value, filter and sort behavior. |
| [Relational and computed model](features--backends-and-knowledge.md#relational-and-computed-model) | Covers relations, rollups with 14 aggregation functions and Formulas 2.0 with about 50 functions. |
| [Operational doctrine](features--backends-and-knowledge.md#operational-doctrine) | Keeps calls within the 3 requests/second limit with Retry-After backoff and pins the API version per tool. |

---

## Notes

- Notion is MCP-only. There is no CLI.
- The environment key is `notion_NOTION_TOKEN`, resolved into the manual's `NOTION_TOKEN`.
- The mode exposes 29 capabilities in total, 24 MCP tools and 5 direct-API gap fills.
