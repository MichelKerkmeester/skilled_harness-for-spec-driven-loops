---
title: "CM-018 -- Webflow list sites"
description: "This scenario validates Webflow site listing via Code Mode for `CM-018`. It focuses on confirming `webflow.webflow_sites_list` returns the sites the configured Webflow token can see."
version: 1.0.0.7
id: CM-018
category: third_party_via_cm
stage: routing
expected_workflow_mode: mcp-code-mode
expected_leaf_resources: []
---

# CM-018 -- Webflow list sites

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `CM-018`.

---

## 1. OVERVIEW

This scenario validates Webflow site listing via Code Mode for `CM-018`. It confirms `webflow.webflow_sites_list()` returns the sites visible to the configured token. Site listing is the discovery entry point for every Webflow CMS and publish workflow, because `collections_list`, `pages_list` and `sites_publish` all take a `site_id` from it.

### Why This Matters

CMS sync and site publishing are the main Webflow workflows operators run through Code Mode. If site listing fails, no downstream Webflow scenario works.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CM-018` and confirm the expected signals without contradictory evidence.

- Objective: Verify `webflow.webflow_sites_list()` returns a list of site objects, each with `id` and `displayName`.
- Real user request: `"What Webflow sites do I have access to?"`
- Prompt: `List Webflow sites for the configured token and report whether the response shape is valid.`
- Expected execution process: one `call_tool_chain` invocation. The `webflow` manual runs `webflow-mcp-server` over stdio and reads `WEBFLOW_TOKEN`, which Code Mode loads from `webflow_WEBFLOW_TOKEN` in `.env` per CM-008.
- Expected signals: the response holds a `sites` array (some server versions return the array directly). Each entry has `id` and `displayName`. A length of 0 is valid for a fresh account.
- Desired user-visible outcome: A short report listing site names and the count, with a PASS verdict.
- Pass/fail: PASS if auth succeeded and the sites list is well shaped. FAIL on an auth error, a missing manual, a response with no sites list, or entries missing `id` or `displayName`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `List Webflow sites for the configured token and report whether the response shape is valid.`

### Commands

1. `call_tool_chain({ code: "const r = await webflow.webflow_sites_list({}); const sites = Array.isArray(r) ? r : (r?.sites || []); return { is_list: Array.isArray(r) || Array.isArray(r?.sites), count: sites.length, sample_id: sites[0]?.id, sample_name: sites[0]?.displayName };" })`
2. Inspect the returned object

### Expected

- Step 1: chain returns an object with `is_list`, `count`, `sample_id` and `sample_name`
- Step 2: `is_list` is `true` and `count` >= 0
- Step 2: if `count > 0`, `sample_id` and `sample_name` are non-empty strings

### Evidence

Capture the chain response with the count, the sample id (redact it if needed) and the sample name.

### Pass / Fail

- **Pass**: A sites list came back with a valid shape, and auth succeeded.
- **Fail**: The `webflow` manual is not registered; auth error (token missing or invalid); no sites list in the response; entries lack `id` or `displayName`.

### Failure Triage

1. If `webflow` is not defined or no `webflow.*` tools are listed: the manual did not register. Check `.env` holds `webflow_WEBFLOW_TOKEN` (note the prefix per CM-008), then re-register the manual.
2. If 401 or 403: the token is invalid or revoked. Generate a new site or workspace API token in Webflow and update `webflow_WEBFLOW_TOKEN`.
3. If the response shape does not match: run `tool_info({tool_name: "webflow.webflow_sites_list"})` to confirm the current shape. Field names can change between `webflow-mcp-server` versions.
4. If the list is empty on an account that has sites: a site API token sees only its own site. Use a workspace token with `sites:read` to list every site.

### Optional Supplemental Checks

- Pick the first site and call `webflow.webflow_sites_get({ site_id })`. This proves the id works downstream.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-code-mode/SKILL.md` | Manual naming and Code Mode call rules |
| `.utcp_config.json` | The `webflow` manual entry (stdio `webflow-mcp-server`, `WEBFLOW_TOKEN`) |

---

## 5. SOURCE METADATA

- Group: THIRD-PARTY VIA CM
- Playbook ID: CM-018
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `third-party-via-cm/webflow-list-sites.md`
