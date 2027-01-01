---
title: "mcp-click-up: Official ClickUp MCP: Low priority (30 tools), MCP chat and people"
description: "Feature catalog for the official ClickUp MCP: low priority (30 tools) category of the mcp-click-up skill."
version: 1.0.5.0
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

# mcp-click-up: Official ClickUp MCP: Low priority (30 tools), MCP chat and people

[All features](feature-catalog.md) · [clickup_get_chat_channels](#clickup_get_chat_channels) · [clickup_send_chat_message](#clickup_send_chat_message) · [clickup_update_chat_message](#clickup_update_chat_message) · [clickup_react_to_chat_message](#clickup_react_to_chat_message) · [clickup_get_chat_channel_messages](#clickup_get_chat_channel_messages) · [clickup_get_chat_message_replies](#clickup_get_chat_message_replies) · [clickup_delete_chat_message](#clickup_delete_chat_message) · [clickup_create_reminder](#clickup_create_reminder) · [clickup_search_reminders](#clickup_search_reminders) · [clickup_update_reminder](#clickup_update_reminder) · [clickup_get_workspace_members](#clickup_get_workspace_members) · [clickup_find_member_by_name](#clickup_find_member_by_name) · [clickup_resolve_assignees](#clickup_resolve_assignees) · [clickup_get_user](#clickup_get_user)

---

## clickup_get_chat_channels

Use this to see the chat channels of your workspace and to find a `channel_id` for the other chat tools. The list pages with `cursor` and `limit`.

**Example:** Call `clickup_official.clickup_official_clickup_get_chat_channels` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `cursor` | string | no | cursor for pagination. Use the next_cursor value from the previous response to fetch the next page of results. |
| `limit` | number | no | Maximum number of channels to return (1-100). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Read a channel's messages](#clickup_get_chat_channel_messages)
- [Send a chat message](#clickup_send_chat_message)

---

## clickup_send_chat_message

Use this to send a message or a threaded reply to a chat channel. It supports markdown and post types.

**Example:** Call `clickup_official.clickup_official_clickup_send_chat_message` in Code Mode (live name on 2026-10-08).

### How it works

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

- Pass `parent_message_id` to send a threaded reply instead of a top-level channel message.
- Sending reaches other people right away, so confirm the channel and text with the user first.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [List chat channels](#clickup_get_chat_channels)

---

## clickup_update_chat_message

Use this to change the text of a chat message or reply you posted. For a post it can also change the title or type. It can mark the message resolved or change its assignee.

**Example:** Call `clickup_official.clickup_official_clickup_update_chat_message` in Code Mode (live name on 2026-11-06).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the message or reply to edit. Use clickup_get_chat_channel_messages or clickup_get_chat_message_replies to find it. |
| `content` | string | no | The full new message in Markdown. Keep the file links and images from the read as they are. To add a file, upload it with clickup_request_attachment_upload and reference it as [title](#attachment#<attachment_id>) or ![title](#attachment#<attachment_id>). |
| `post_title` | string | no | New title. Posts only. |
| `post_type` | string (`Update`, `Announcement`, `Idea`, `Discussion`) | no | New kind of post. Posts only. A message can't become a post. |
| `resolved` | boolean | no | Mark the message resolved (true) or unresolved (false). |
| `assignee` | string | no | User to assign: user ID, email, username, or "me" (resolved automatically), or "unassigned" to clear. |
| `group_assignee` | string | no | Group ID to assign the message to. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- `content` replaces the whole message. Read the message first, then send back the full Markdown with your change.
- Keep every file and image link as it was read, because a file left out is deleted.
- Leave `content` out to change only the title, type, resolved state or assignee.
- Check `warnings` for content the API dropped.
- The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on 2026-11-06.
- Confirm the call with `tool_info()` before first use.

### Limits

- Only the author can change the text.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Send a chat message](#clickup_send_chat_message)

---

## clickup_react_to_chat_message

Use this to react to a chat message or reply with an emoji. Only your own reactions change.

**Example:** Call `clickup_official.clickup_official_clickup_react_to_chat_message` in Code Mode (live name on 2026-11-06).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the chat message or reply to react to. Find it via clickup_get_chat_channel_messages or clickup_get_chat_message_replies. |
| `action` | string (`add`, `remove`) | yes | 'add' puts the authenticated user's reaction on the message. 'remove' takes it off. |
| `reaction` | string | yes | Primary emoji shortcode, lowercase, e.g. "+1", "heart", "eyes". Aliases such as "thumbsup" are not accepted. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Use the primary lowercase shortcode, such as `+1`, `heart` or `white_check_mark`.
- The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on 2026-11-06.
- Confirm the call with `tool_info()` before first use.

### Limits

- Aliases such as `thumbsup` are refused.
- Adding a reaction that is already there, or removing one that is not, fails with a nothing-changed error.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Read a channel's messages](#clickup_get_chat_channel_messages)

---

## clickup_get_chat_channel_messages

Use this to read a channel's messages, with paging.

**Example:** Call `clickup_official.clickup_official_clickup_get_chat_channel_messages` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `channel_id` | string | yes | ID of the chat channel to get messages from. |
| `cursor` | string | no | cursor for pagination. Use the next_cursor value from the previous response to fetch the next page of results. |
| `limit` | number | no | Maximum number of messages to return (1-100). |
| `content_format` | string (`text/plain`, `text/md`) | no | Response content format. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Messages with `has_replies` have threads, which `clickup_get_chat_message_replies` reads.
- Channel URLs look like `/<ws>/v/cn/<channel_id>` or `/<ws>/chat/r/<channel_id>`.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Read thread replies](#clickup_get_chat_message_replies)

---

## clickup_get_chat_message_replies

Use this to read the threaded replies under one chat message, with paging.

**Example:** Call `clickup_official.clickup_official_clickup_get_chat_message_replies` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the chat message to get replies from. |
| `cursor` | string | no | cursor for pagination. Use the next_cursor value from the previous response to fetch the next page of results. |
| `limit` | number | no | Maximum number of replies to return (1-100). |
| `content_format` | string (`text/plain`, `text/md`) | no | Response content format. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- A chat thread URL ends in a message ID. Pass it here, not to `clickup_get_task`.
- Chat thread URLs look like `/<ws>/v/cn/<channel_id>/t/<id>` or `/<ws>/chat/r/<channel_id>/t/<id>`.
- That ID is usually the thread root but can be a reply inside the thread.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Limits

- If no replies come back, find the thread root with `clickup_get_chat_channel_messages` on the channel.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Read a channel's messages](#clickup_get_chat_channel_messages)

---

## clickup_delete_chat_message

Use this to delete a chat message, thread reply or post by its ID.

**Example:** Call `clickup_official.clickup_official_clickup_delete_chat_message` in Code Mode (live name on 2026-11-06).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `message_id` | string | yes | ID of the chat message, reply or post to delete. Find it via clickup_get_chat_channel_messages or clickup_get_chat_message_replies. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Pass a reply's own ID to remove only that reply.
- Confirm with the user before deleting a message that has replies or that someone else wrote.
- The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on 2026-11-06.
- Confirm the call with `tool_info()` before first use.

### Limits

- This cannot be undone.
- Deleting a top-level message also deletes every reply in its thread.
- Task comments go through `clickup_delete_comment` instead.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Read thread replies](#clickup_get_chat_message_replies)

---

## clickup_create_reminder

Use this to remind yourself of something in your ClickUp workspace.

**Example:** Call `clickup_official.clickup_official_clickup_create_reminder` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `title` | string | yes | Title for the reminder. Ask the user what they want to be reminded about. |
| `description` | string | no | Optional description with additional details for the reminder. |
| `due_date` | string | yes | Due date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format (e.g., '2025-12-31' or '2025-12-31 14:30'). Uses your user timezone. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- `due_date` uses `YYYY-MM-DD` or `YYYY-MM-DD HH:MM` in the user's timezone.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Search reminders](#clickup_search_reminders)
- [Update a reminder](#clickup_update_reminder)

---

## clickup_search_reminders

Use this to search and list your reminders.

**Example:** Call `clickup_official.clickup_official_clickup_search_reminders` in Code Mode (live name on 2026-10-08).

### How it works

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

- Filter by status, type, completion or a since date.
- Date filters use `YYYY-MM-DD` or `YYYY-MM-DD HH:MM` in your timezone.
- Results page with `cursor`.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Update a reminder](#clickup_update_reminder)

---

## clickup_update_reminder

Use this to edit a reminder by its ID.

**Example:** Call `clickup_official.clickup_official_clickup_update_reminder` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `reminder_id` | string | yes | The unique identifier (KSUID) of the reminder to update. |
| `title` | string | no | New title for the reminder. |
| `description` | string | no | New description for the reminder. |
| `due_date` | string | no | New due date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format (e.g., '2025-12-31' or '2025-12-31 14:30'). Uses your user timezone. |
| `is_completed` | boolean | no | Set to true to mark the reminder as completed, false to mark as incomplete. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Find the `reminder_id` with `clickup_search_reminders`.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Search reminders](#clickup_search_reminders)

---

## clickup_get_workspace_members

Use this to list all members in the workspace.

**Example:** Call `clickup_official.clickup_official_clickup_get_workspace_members` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Most task tools resolve assignees on their own, so use this only when you need the full list.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Find a member by name](#clickup_find_member_by_name)
- [Resolve assignees](#clickup_resolve_assignees)

---

## clickup_find_member_by_name

Use this to look up one member of the ClickUp workspace by name or email.

**Example:** Call `clickup_official.clickup_official_clickup_find_member_by_name` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name_or_email` | string | yes | The name or email of the member to find. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Returns the member object when somebody matches, or null when nobody does.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Resolve assignees](#clickup_resolve_assignees)

---

## clickup_resolve_assignees

Use this when a tool needs numeric user IDs but you have names or emails. Most task tools resolve assignees automatically.

**Example:** Call `clickup_official.clickup_official_clickup_resolve_assignees` in Code Mode (live name on 2026-10-08).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `assignees` | array | yes | Array of assignee names, emails, or "me" to resolve. Use "me" to refer to the currently authenticated user. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Needed before `clickup_filter_tasks` or `clickup_search` filters, which take numeric IDs only.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on 2026-10-08.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Filter tasks](features--mcp-high-priority.md#clickup_filter_tasks)
- [Search the workspace](features--mcp-high-priority.md#clickup_search)

---

## clickup_get_user

Use this to see who you are signed in as. It returns your ID, username and email, plus your ClickUp account timezone, week-start day and the current date and time in that timezone. It takes no required input.

**Example:** Call `clickup_official.clickup_official_clickup_get_user` in Code Mode (live name on 2026-11-06).

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Call it before working out a relative date such as today, this week or overdue.
- Resolve the date against `current_time`, because the agent's own clock can land on a different day for this user.
- Assignee fields take `me` directly, so no lookup is needed to act as the user.
- The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on 2026-11-06.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [Resolve assignees](#clickup_resolve_assignees)
