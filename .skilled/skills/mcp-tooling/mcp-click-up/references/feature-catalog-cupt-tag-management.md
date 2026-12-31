---
title: "mcp-click-up: CUPT TAG MANAGEMENT"
description: "Feature catalog for the CUPT TAG MANAGEMENT category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "add tag"
  - "cupt tag add"
  - "apply tag to task"
  - "tag task"
  - "label task with tag"
  - "remove tag"
  - "cupt tag remove"
  - "untag task"
  - "delete tag from task"
  - "strip processing tag"
---

# mcp-click-up: CUPT TAG MANAGEMENT

2 features for applying and removing task tags.

## Add tag

cupt tag add <id> <name> — apply a named tag to the task.

Adds a tag to the specified task. The tag must already exist in the workspace — cupt does not create new tags.

### How It Works

Used in agent queue management: add tags like `needs_review`, `processed`, or `blocked` to signal state. Tag names are case-sensitive and must match exactly.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tags.py` | CLI | Tag addition via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Remove tag](#remove-tag)

## Remove tag

cupt tag remove <id> <name> — remove a named tag from the task.

Removes a tag from the specified task. If the tag is not present, the command exits with an error.

### How It Works

Used in agent handoff patterns to clean up processing tags: `cupt tag remove $id ai_ready`. Verify the tag is present with `cupt show $id --json | jq '.tags[].name'` before removing.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tags.py` | CLI | Tag removal via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Add tag](#add-tag)
