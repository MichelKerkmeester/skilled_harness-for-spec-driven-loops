---
title: "mcp-notion: COMMENTS (2 TOOLS)"
description: "Feature catalog for the COMMENTS (2 TOOLS) category of the mcp-notion skill."
version: 0.1.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Create a comment"
  - "notion_create-a-comment"
  - "add a comment to a Notion page"
  - "List comments"
  - "notion_list-comments"
  - "read Notion page comments"
---

# mcp-notion: COMMENTS (2 TOOLS)

Page and discussion-thread comments.

## Create a comment

**Create a comment (`notion_create-a-comment`)**

Add a page-level comment or reply to an existing discussion thread through the confirmed notion_create-a-comment tool.

`notion_create-a-comment` adds a comment to a Notion page or replies inside an existing discussion thread. It is `CMT-001`, one of the two tools in the Comments domain alongside `list-comments` (`CMT-002`) — the only comment-write tool in the 24-tool inventory.

The Code Mode callable form is `notion["notion_create-a-comment"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the target page shared with the integration in the Notion UI, with the integration's comment capability enabled.

`notion_create-a-comment` calls `POST /v1/comments` under API version `2025-09-03`. `parent` is EITHER a `page_id` (starts a new comment thread on a page) OR a `discussion_id` (replies inside an existing thread) — never both in the same call. `rich_text` carries the comment body as Notion rich-text objects. The response is the created comment object, carrying its own `id` and the `discussion_id` the comment belongs to.

There is no comment-delete tool anywhere in the 24-tool inventory — resolving or removing a comment happens in the Notion UI, not via MCP, so a scratch comment created for testing should be cleaned up by archiving its parent scratch page instead. A `restricted_resource` or 403 usually means the page was never shared with the integration, or the integration's capabilities are too narrow for comment insert — widen capabilities in the integrations dashboard and re-share the page rather than retrying blindly.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes comment writes to the Comments domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Comments). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/comments/create-a-comment.md`](../manual-testing-playbook/comments/create-a-comment.md) | Manual playbook | Exercises a scratch-page create-comment-list-archive cycle as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve comments](#retrieve-comments) — reads back the comment this tool creates.

## Retrieve comments

**List comments (`notion_list-comments`)**

List the unresolved comments on a Notion page or block through the confirmed notion_list-comments tool.

`notion_list-comments` lists the unresolved comments attached to a page or block, paginated. It is `CMT-002`, the read counterpart to `create-a-comment` (`CMT-001`) in the two-tool Comments domain.

The Code Mode callable form is `notion["notion_list-comments"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set, and the target page or block shared with the integration in the Notion UI.

`notion_list-comments` calls `GET /v1/comments` under API version `2025-09-03`. `block_id` accepts either a page ID or a block ID (a page is itself a block for this purpose). `start_cursor` pages through results when more than one page of comments exists — matching the pagination pattern used by `retrieve-block-children` and `list-all-users`.

Only **unresolved** comments are returned — resolved or closed discussion threads are excluded, so an empty results array is a valid outcome once every thread on a page has been resolved, and must never be read as "the read failed" or padded with fabricated rows. Comments are listed top-level per the given `block_id`; whether replies within a discussion thread are separately paginated by this same call is not documented in the tool table — confirm the exact nesting shape with `tool_info()` before parsing a response programmatically.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes comment reads to the Comments domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Comments). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/comments/list-comments.md`](../manual-testing-playbook/comments/list-comments.md) | Manual playbook | Exercises a read-only comment listing against a known shared page as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Create a comment](#create-a-comment) — writes the comments this tool lists.
