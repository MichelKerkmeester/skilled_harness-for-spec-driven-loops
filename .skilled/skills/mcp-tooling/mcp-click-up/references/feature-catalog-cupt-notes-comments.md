---
title: "mcp-click-up: CUPT NOTES & COMMENTS"
description: "Feature catalog for the CUPT NOTES & COMMENTS category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "add comment"
  - "cupt note"
  - "append task comment"
  - "post comment to task"
  - "agent handoff message"
  - "list comments"
  - "cupt notes"
  - "show task comments"
  - "chronological comment history"
  - "read task notes"
---

# mcp-click-up: CUPT NOTES & COMMENTS

2 features for adding and reading task comments.

## Add comment

cupt note <id> "<text>" — append a comment to the task.

Adds a new comment to the specified task with the provided text. The comment author is the authenticated cupt user.

### How It Works

Used for agent handoff messages, progress notes, and audit trails. Text is passed as a positional argument and must be quoted when it contains spaces.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/notes.py` | CLI | Comment creation via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [List comments](#list-comments)

## List comments

cupt notes <id> — all comments chronologically with author and timestamp.

Returns all comments on a task in chronological order. Each entry shows: author name, ISO timestamp, and comment text.

### How It Works

Use before acting on a task to understand its history and any human instructions left in comments. Output is human-readable. No `--json` flag — parse the structured output if needed.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/notes.py` | CLI | Comment listing via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Add comment](#add-comment)
