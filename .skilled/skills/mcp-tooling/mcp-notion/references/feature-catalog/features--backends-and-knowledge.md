---
title: "mcp-notion: Backends and knowledge"
description: "What each feature of mcp-notion does and which files hold it."
trigger_phrases:
  - "local stdio backend (registered)"
  - "remote backend (recommended by notion)"
  - "hierarchy"
  - "property types"
  - "relational and computed model"
  - "operational doctrine"
importance_tier: "normal"
contextType: "general"
version: 0.1.7.0
---

# mcp-notion: Backends and knowledge

[All features](feature-catalog.md) · [Local stdio backend (registered)](#local-stdio-backend-registered) · [Remote backend (recommended by Notion)](#remote-backend-recommended-by-notion) · [Hierarchy](#hierarchy) · [Property types](#property-types) · [Relational and computed model](#relational-and-computed-model) · [Operational doctrine](#operational-doctrine)

---

## Local stdio backend (registered)

Use this backend for headless Notion work in Code Mode. It is the only backend Code Mode can drive, because Code Mode has no browser.

### How it works

- The backend is registered as the `notion` manual in `.utcp_config.json`.
- The manual targets `npx @notionhq/notion-mcp-server` and authenticates with `NOTION_TOKEN`.
- The launch command is `npx -y @notionhq/notion-mcp-server` and the server version is v2.5.1.
- Tool names are hyphenated, such as `create-a-page` and `retrieve-a-page`.

### Limits

- Notion is deprecating the open-source local server in favor of the remote one. This is a known risk to track, not a wrong choice.

### Source

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/backend-and-failure/backend-selection.md` | Playbook | Confirms a headless run selects the local stdio backend and never attempts OAuth. |
| `manual-testing-playbook/backend-and-failure/missing-token.md` | Playbook | Tries a call with no token set and checks that the error names the missing credential. |
| `manual-testing-playbook/backend-and-failure/invalid-token.md` | Playbook | Tries a call with a wrong token and checks for a 401 error. |

### Related

- [Remote backend (recommended by Notion)](#remote-backend-recommended-by-notion): the interactive alternative.

---

## Remote backend (recommended by Notion)

Use this backend for interactive sessions with a browser. It is not for the mode's default headless path.

### How it works

- The endpoint is `https://mcp.notion.com/mcp`, authenticated via OAuth.
- Tool names use a `notion-` prefix, such as `notion-create-pages`.
- It also offers async-task tools the local server lacks.

### Limits

- Interactive-only. The OAuth flow requires a browser, so it cannot run headless in Code Mode.

### Source

No test.

### Related

- [Local stdio backend (registered)](#local-stdio-backend-registered): the headless alternative.

---

## Hierarchy

Use this to understand how Notion organizes content. A database holds one or more data sources. A data source holds the rows. Each row is a page.

### How it works

- Queries target data sources, not databases.
- Full detail in [the database model reference](../database-model.md).

### Source

No test.

---

## Property types

Use this to look up how a Notion property type behaves. Notion has 22 property types.

### How it works

- Each type has its own schema, value, filter and sort semantics.
- Full detail in [the property types reference](../property-types.md).

### Source

No test.

---

## Relational and computed model

Use this to understand how data sources relate to each other and how they compute values.

### How it works

- Relations come in single and dual forms.
- Rollups have 14 aggregation functions.
- Formulas 2.0 has ~50 functions.
- Full detail in [the database model reference](../database-model.md).

### Source

No test.

---

## Operational doctrine

Use this to stay within the Notion rate limit and to pin the right API version for each tool.

### How it works

- The rate limit is 3 requests/second per integration.
- Honor `Retry-After` with backoff and jitter.
- Most tools run under API version `2025-09-03`.
- The Markdown round-trip runs under API version `2026-03-11`.
- Full detail in [the troubleshooting reference](../troubleshooting.md).

### Source

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/backend-and-failure/rate-limit-backoff.md` | Playbook | Tries a burst above 3 requests/second and checks that the retry honors `Retry-After` plus jitter. |
