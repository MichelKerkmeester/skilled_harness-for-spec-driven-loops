---
title: "CM-018 -- Refero search sites"
description: "This scenario validates Refero site search via Code Mode for `CM-018`. It focuses on confirming `refero.refero_refero_search_sites` returns a paginated list of site records for a query."
version: 1.0.0.8
id: CM-018
category: third_party_via_cm
stage: routing
expected_workflow_mode: mcp-code-mode
expected_leaf_resources: []
---

# CM-018 -- Refero search sites

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `CM-018`.

---

## 1. OVERVIEW

This scenario validates Refero site search via Code Mode for `CM-018`. It confirms `refero.refero_refero_search_sites()` returns site records for a query. Site search is the discovery entry point for Refero design research, because `refero_search_screens` and `refero_search_flows` can narrow to a site found here.

### Why This Matters

Refero is a read-only design reference source reached through `mcp-remote`. The call never changes remote state, so it proves the remote transport, the OAuth session and the manual namespace together at no risk.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CM-018` and confirm the expected signals without contradictory evidence.

- Objective: Verify `refero.refero_refero_search_sites()` returns a `records` array of site objects, each with `id`, `domain` and `name`, plus a `pagination` object.
- Real user request: `"Which sites does Refero have for Stripe?"`
- Prompt: `Search Refero sites for "Stripe" and report whether the response shape is valid.`
- Expected execution process: one `call_tool_chain` invocation. The `refero` manual runs `mcp-remote` against `https://api.refero.design/mcp`. Skilled ships the manual with `"disabled": true`, so the operator enables it in `.utcp_config.json` first and completes the Refero sign-in on first launch.
- Expected signals: the response holds a `records` array and a `pagination` object with `total_count`. Each record has `id`, `domain` and `name`.
- Desired user-visible outcome: A short report naming the record count and the first site, with a PASS verdict.
- Pass/fail: PASS if the call succeeded and the records list is well shaped. FAIL on an auth error, a missing manual, a response with no records list, or records missing `id`, `domain` or `name`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Search Refero sites for "Stripe" and report whether the response shape is valid.`

### Commands

1. `call_tool_chain({ code: "const r = await refero.refero_refero_search_sites({ query: 'Stripe', response_format: 'json' }); const recs = r?.records || []; return { is_list: Array.isArray(r?.records), count: recs.length, total: r?.pagination?.total_count, sample_domain: recs[0]?.domain, sample_name: recs[0]?.name, has_ids: recs.every(x => x.id != null) };" })`
2. Inspect the returned object

### Expected

- Step 1: chain returns an object with `is_list`, `count`, `total`, `sample_domain`, `sample_name` and `has_ids`
- Step 2: `is_list` is `true`, `count` > 0 and `has_ids` is `true`
- Step 2: `sample_domain` and `sample_name` are non-empty strings

### Evidence

Capture the chain response with the count, the total and the first site's domain and name.

### Pass / Fail

- **Pass**: A records list came back with a valid shape.
- **Fail**: The `refero` manual is not registered; auth error; no records list in the response; records lack `id`, `domain` or `name`.

### Failure Triage

1. If `refero` is not defined or no `refero.*` tools are listed: the manual is still disabled or did not register. Remove `"disabled": true` from the `refero` entry in `.utcp_config.json`, then re-register the manual.
2. If the call returns an auth error: the `mcp-remote` OAuth session expired. Restart Code Mode and complete the Refero sign-in again.
3. If the response is a markdown string: `response_format` was left at its `md` default. Pass `response_format: 'json'`.
4. If the response shape does not match: run `tool_info({tool_name: "refero.refero.refero_search_sites"})` to confirm the current shape.

### Optional Supplemental Checks

- Pass the first record's domain to `refero.refero_refero_search_screens({ query })`. This proves the site result works downstream.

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
| `.utcp_config.json` | The `refero` manual entry (`mcp-remote` to `api.refero.design`, shipped disabled) |

---

## 5. SOURCE METADATA

- Group: THIRD-PARTY VIA CM
- Playbook ID: CM-018
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `third-party-via-cm/refero-search-sites.md`
