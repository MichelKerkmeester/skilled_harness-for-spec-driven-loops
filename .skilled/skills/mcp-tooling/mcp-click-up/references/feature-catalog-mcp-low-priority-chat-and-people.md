---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: LOW PRIORITY (30 TOOLS)"
description: "Feature catalog for the OFFICIAL CLICKUP MCP: LOW PRIORITY (30 TOOLS) category of the mcp-click-up skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "implementation"
trigger_phrases:
  - "clickup_get_chat_channels"
  - "chat channels"
  - "list channels"
  - "clickup_send_chat_message"
  - "send chat message"
  - "post to channel"
  - "clickup_update_chat_message"
  - "edit chat message"
  - "resolve chat message"
  - "clickup_react_to_chat_message"
  - "react to chat message"
  - "add emoji reaction"
  - "clickup_get_chat_channel_messages"
  - "read chat"
  - "channel messages"
  - "clickup_get_chat_message_replies"
  - "chat thread replies"
  - "clickup_delete_chat_message"
  - "delete chat message"
  - "remove chat reply"
  - "clickup_create_reminder"
  - "create reminder"
  - "remind me"
  - "clickup_search_reminders"
  - "my reminders"
  - "overdue reminders"
  - "clickup_update_reminder"
  - "update reminder"
  - "complete reminder"
  - "clickup_get_workspace_members"
  - "workspace members"
  - "list users"
  - "clickup_find_member_by_name"
  - "find member"
  - "look up user"
  - "clickup_resolve_assignees"
  - "resolve assignees"
  - "user id for me"
  - "clickup_get_user"
  - "clickup current user"
  - "clickup timezone"
---

# mcp-click-up: OFFICIAL CLICKUP MCP: LOW PRIORITY (30 TOOLS)

Document pages and their attachments, task attachments, chat, reminders, members, time in status, and the operator catalog.

## clickup_get_chat_channels

List the workspace's chat channels.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_chat_channels` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

List chat channels in the workspace with pagination support.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `cursor` | string | no | cursor for pagination. Use the next_cursor value from the previous response to fetch the next page of results. |
| `limit` | number | no | Maximum number of channels to return (1-100). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use it to find a `channel_id` for the other chat tools.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_chat_channel_messages](#clickup_get_chat_channel_messages): clickup_get_chat_channel_messages
- [clickup_send_chat_message](#clickup_send_chat_message): clickup_send_chat_message

## clickup_send_chat_message

Post a chat message or threaded reply, with markdown support.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_send_chat_message` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Send a message or threaded reply to a chat channel. Provide parent_message_id for threaded replies. Supports markdown and post types.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `channel_id` | string | yes | ID of the chat channel to send the message to. Ignored when parent_message_id is set, a reply's channel is derived from its parent message. |
| `content` | string | yes | Message content to send (supports markdown). |
| `parent_message_id` | string | no | ID of the parent message to reply to. When provided, the message is sent as a threaded reply instead of a top-level channel message. Use clickup_get_chat_channel_messages to find the message ID. |
| `type` | string (`message`, `post`) | no | Type of message to send. |
| `content_format` | string (`text/md`, `text/plain`) | no | Format of the message content. |
| `assignee` | string | no | User ID to assign the message to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `group_assignee` | string | no | Group ID to assign the message to. |
| `followers` | array | no | Array of user IDs to add as followers of the message. Use clickup_resolve_assignees to convert emails, usernames, or "me" to user IDs if needed. |
| `post_title` | string | no | Title for the post (required if type is 'post'). |
| `post_type` | string (`Update`, `Announcement`, `Idea`, `Discussion`) | no | Kind of post (required if type is 'post'). Resolved to the workspace's post subtype. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Sending reaches other people right away, so confirm the channel and text with the user first. Pass `parent_message_id` for a threaded reply.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_chat_channels](#clickup_get_chat_channels): clickup_get_chat_channels

## clickup_update_chat_message

Edit a chat message or reply you posted, or resolve or reassign it.

> **Live name (2026-11-06).** Call it as `clickup_official.clickup_official_clickup_update_chat_message` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.

Edit the text of a chat message or reply you posted, and for a post its title or type. It can also mark a message resolved or change its assignee.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the message or reply to edit. Use clickup_get_chat_channel_messages or clickup_get_chat_message_replies to find it. |
| `content` | string | no | The full new message in Markdown. Keep the file links and images from the read as they are. To add a file, upload it with clickup_request_attachment_upload and reference it as [title](#attachment#<attachment_id>) or ![title](#attachment#<attachment_id>). |
| `post_title` | string | no | New title. Posts only. |
| `post_type` | string (`Update`, `Announcement`, `Idea`, `Discussion`) | no | New kind of post. Posts only; a message can't become a post. |
| `resolved` | boolean | no | Mark the message resolved (true) or unresolved (false). |
| `assignee` | string | no | User to assign: user ID, email, username, or "me" (resolved automatically), or "unassigned" to clear. |
| `group_assignee` | string | no | Group ID to assign the message to. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

`content` replaces the whole message. Read it first, then send back the full Markdown with the change, keeping every file and image link as it was read, because a file left out is deleted. Only the author can change the text. Leave `content` out to change only the title, type, resolved state or assignee. Check `warnings` for content the API dropped.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_send_chat_message](#clickup_send_chat_message): clickup_send_chat_message

## clickup_react_to_chat_message

Add or remove your emoji reaction on a chat message.

> **Live name (2026-11-06).** Call it as `clickup_official.clickup_official_clickup_react_to_chat_message` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.

Add or remove the signed-in user's emoji reaction on a chat message or reply. Only the caller's own reactions change.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the chat message or reply to react to. Find it via clickup_get_chat_channel_messages or clickup_get_chat_message_replies. |
| `action` | string (`add`, `remove`) | yes | 'add' puts the authenticated user's reaction on the message; 'remove' takes it off. |
| `reaction` | string | yes | Primary emoji shortcode, lowercase, e.g. "+1", "heart", "eyes". Aliases such as "thumbsup" are not accepted. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use the primary lowercase shortcode, such as `+1`, `heart` or `white_check_mark`. Aliases such as `thumbsup` are refused. Adding a reaction already there, or removing one that is not, fails with a nothing-changed error.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_chat_channel_messages](#clickup_get_chat_channel_messages): clickup_get_chat_channel_messages

## clickup_get_chat_channel_messages

Read a chat channel's messages.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_chat_channel_messages` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get messages for a chat channel. Messages with has_replies=true have threads fetchable via clickup_get_chat_message_replies. Supports pagination. Channel URLs look like /<ws>/v/cn/<channel_id> or /<ws>/chat/r/<channel_id>.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `channel_id` | string | yes | ID of the chat channel to get messages from. |
| `cursor` | string | no | cursor for pagination. Use the next_cursor value from the previous response to fetch the next page of results. |
| `limit` | number | no | Maximum number of messages to return (1-100). |
| `content_format` | string (`text/plain`, `text/md`) | no | Response content format. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Messages with `has_replies` have threads, which `clickup_get_chat_message_replies` reads.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_chat_message_replies](#clickup_get_chat_message_replies): clickup_get_chat_message_replies

## clickup_get_chat_message_replies

Read the replies in a chat thread.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_chat_message_replies` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get threaded replies for a chat message by message_id. Supports pagination. Chat thread URLs (/<ws>/v/cn/<channel_id>/t/<id> or /<ws>/chat/r/<channel_id>/t/<id>) end in a chat message id, pass it here, not to clickup_get_task. That id is usually the thread root but can be a reply inside the thread; if no replies come back, find the thread root via clickup_get_chat_channel_messages on the channel.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the chat message to get replies from. |
| `cursor` | string | no | cursor for pagination. Use the next_cursor value from the previous response to fetch the next page of results. |
| `limit` | number | no | Maximum number of replies to return (1-100). |
| `content_format` | string (`text/plain`, `text/md`) | no | Response content format. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

A chat thread URL ends in a message ID. Pass it here, not to `clickup_get_task`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_chat_channel_messages](#clickup_get_chat_channel_messages): clickup_get_chat_channel_messages

## clickup_delete_chat_message

Delete a chat message, thread reply or post. It cannot be undone.

> **Live name (2026-11-06).** Call it as `clickup_official.clickup_official_clickup_delete_chat_message` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.

Delete a chat message, thread reply or post by its ID. This cannot be undone.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the chat message, reply or post to delete. Find it via clickup_get_chat_channel_messages or clickup_get_chat_message_replies. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Deleting a top-level message also deletes every reply in its thread, so pass a reply's own ID to remove only that reply. Confirm with the user before deleting a message that has replies or that someone else wrote. Task comments go through `clickup_delete_comment` instead.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_chat_message_replies](#clickup_get_chat_message_replies): clickup_get_chat_message_replies

## clickup_create_reminder

Create a personal reminder with a due date.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_reminder` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create a personal reminder in your ClickUp workspace. Requires title and due_date (YYYY-MM-DD or YYYY-MM-DD HH:MM format, uses your timezone).

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `title` | string | yes | Title for the reminder. Ask the user what they want to be reminded about. |
| `description` | string | no | Optional description with additional details for the reminder. |
| `due_date` | string | yes | Due date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format (e.g., '2025-12-31' or '2025-12-31 14:30'). Uses your user timezone. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

`due_date` uses `YYYY-MM-DD` or `YYYY-MM-DD HH:MM` in the user's timezone.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_search_reminders](#clickup_search_reminders): clickup_search_reminders
- [clickup_update_reminder](#clickup_update_reminder): clickup_update_reminder

## clickup_search_reminders

List and filter the user's reminders.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_search_reminders` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Search and list your reminders. Supports filtering by type, status, completion, and since date. Date filters use YYYY-MM-DD or YYYY-MM-DD HH:MM format (e.g., '2025-01-01') in your timezone. Paginated via cursor.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `due_date_status` | string (`TODO`, `LATER`, `DELETED`) | no | Filter reminders by due date status (TODO, LATER, DELETED) |
| `reminder_type` | string (`ASSIGNED_COMMENT`, `UNANSWERED_MENTION`, `APPROVAL`, `SAVED`, `REMINDER`) | no | Filter by type of reminder (ASSIGNED_COMMENT, UNANSWERED_MENTION, APPROVAL, SAVED, REMINDER) |
| `is_overdue` | boolean | no | Filter to show only overdue reminders |
| `is_completed` | boolean | no | Filter to show only completed or incomplete reminders |
| `limit` | number | no | Maximum number of reminders to return per page (default: 25, max: 100) |
| `cursor` | string | no | cursor for pagination. Use the next_cursor value from the previous response to fetch the next page of results |
| `since` | string | no | Filter reminders updated since this date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format (e.g., '2025-01-01' or '2025-01-01 09:00') |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Filter by status, type, completion or a since date. Results page with `cursor`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_update_reminder](#clickup_update_reminder): clickup_update_reminder

## clickup_update_reminder

Change a reminder or mark it complete.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_reminder` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Update a reminder by reminder_id. Supports title, description, due_date (YYYY-MM-DD or YYYY-MM-DD HH:MM, e.g. '2025-12-31'), and is_completed.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `reminder_id` | string | yes | The unique identifier (KSUID) of the reminder to update. |
| `title` | string | no | New title for the reminder. |
| `description` | string | no | New description for the reminder. |
| `due_date` | string | no | New due date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format (e.g., '2025-12-31' or '2025-12-31 14:30'). Uses your user timezone. |
| `is_completed` | boolean | no | Set to true to mark the reminder as completed, false to mark as incomplete. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Find the `reminder_id` with `clickup_search_reminders`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_search_reminders](#clickup_search_reminders): clickup_search_reminders

## clickup_get_workspace_members

List every member of the workspace.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_workspace_members` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

List all members in the workspace. Most tools resolve assignees automatically, use only when you need the full member list.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Most task tools resolve assignees on their own, so use this only when you need the full list.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_find_member_by_name](#clickup_find_member_by_name): clickup_find_member_by_name
- [clickup_resolve_assignees](#clickup_resolve_assignees): clickup_resolve_assignees

## clickup_find_member_by_name

Find one member by name or email.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_find_member_by_name` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get a member in the ClickUp workspace by name or email. Returns the member object if found, or null if not found.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name_or_email` | string | yes | The name or email of the member to find. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Returns null when nobody matches.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_resolve_assignees](#clickup_resolve_assignees): clickup_resolve_assignees

## clickup_resolve_assignees

Turn names, emails or `me` into numeric user IDs.

Turn names, emails or `me` into numeric user IDs.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_resolve_assignees` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Convert names, emails, or "me" to numeric ClickUp user IDs. Use when you need IDs for filters (e.g., search, filter_tasks). Most task tools resolve assignees automatically.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `assignees` | array | yes | Array of assignee names, emails, or "me" to resolve. Use "me" to refer to the currently authenticated user. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Needed before `clickup_filter_tasks` or `clickup_search` filters, which take numeric IDs only.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_filter_tasks](feature-catalog-mcp-high-priority.md#clickup_filter_tasks): clickup_filter_tasks
- [clickup_search](feature-catalog-mcp-high-priority.md#clickup_search): clickup_search

## clickup_get_user

Read the signed-in user, with their timezone and current time.

> **Live name (2026-11-06).** Call it as `clickup_official.clickup_official_clickup_get_user` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.

Get the authenticated user: ID, username and email, plus their ClickUp account timezone, week-start day and the current date and time in that timezone. It takes no required input.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Call it before working out a relative date such as today, this week or overdue, and resolve the date against `current_time`, because the agent's own clock can land on a different day for this user. Assignee fields take `me` directly, so no lookup is needed to act as the user.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_resolve_assignees](#clickup_resolve_assignees): clickup_resolve_assignees
