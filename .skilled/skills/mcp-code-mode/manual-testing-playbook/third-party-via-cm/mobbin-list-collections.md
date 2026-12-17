---
title: "CM-030 -- Mobbin list collections"
description: "This scenario validates Mobbin collection listing via Code Mode for `CM-030`. It focuses on confirming `mobbin.mobbin_list_collections` returns the saved collections of the signed-in Mobbin account."
version: 1.0.0.0
id: CM-030
category: third_party_via_cm
stage: routing
expected_workflow_mode: mcp-code-mode
expected_leaf_resources: []
---

# CM-030 -- Mobbin list collections

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `CM-030`.

---

## 1. OVERVIEW

This scenario validates Mobbin collection listing via Code Mode for `CM-030`. It confirms `mobbin.mobbin_list_collections()` returns the account's saved collections. The listing is the entry point for every saved-reference workflow, because `get_collection_contents` and `save_content` take a collection id from it.

### Why This Matters

Mobbin is a read-only design research source reached through `mcp-remote`. Listing collections reads account state without spending search credits or changing anything, so it proves the remote transport and the OAuth session at no risk.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CM-030` and confirm the expected signals without contradictory evidence.

- Objective: Verify `mobbin.mobbin_list_collections()` returns a `collections` array, each entry with `id`, `name`, `mobbin_url` and `counts`.
- Real user request: `"What have I saved on Mobbin?"`
- Prompt: `List my Mobbin collections and report whether the response shape is valid.`
- Expected execution process: one `call_tool_chain` invocation. The `mobbin` manual runs `mcp-remote` against `api.mobbin.com`. Skilled ships the manual with `"disabled": true`, so the operator enables it in `.utcp_config.json` first and completes the Mobbin sign-in on first launch.
- Expected signals: the response holds a `collections` array. The first entry is "All saved". Each entry has `id`, `name`, `mobbin_url` and `counts`.
- Desired user-visible outcome: A short report naming the collection count and the collection names, with a PASS verdict.
- Pass/fail: PASS if the call succeeded and the collections list is well shaped. FAIL on an auth error, a missing manual, a response with no collections list, or entries missing `id`, `name` or `counts`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `List my Mobbin collections and report whether the response shape is valid.`

### Commands

1. `call_tool_chain({ code: "const m = await mobbin.mobbin_list_collections({ task_intent: 'Verify the Mobbin manual lists saved collections through Code Mode', output_destination: 'chat' }); const c = m?.collections || []; return { is_list: Array.isArray(m?.collections), count: c.length, first_name: c[0]?.name, keys_ok: c.every(x => x.id != null && x.name && x.counts) };" })`
2. Inspect the returned object

### Expected

- Step 1: chain returns an object with `is_list`, `count`, `first_name` and `keys_ok`
- Step 2: `is_list` is `true`, `count` >= 1 and `keys_ok` is `true`
- Step 2: `first_name` is `All saved`

### Evidence

Capture the chain response with the count and the first collection name. Leave private collection URLs out of the evidence.

### Pass / Fail

- **Pass**: A collections list came back with a valid shape.
- **Fail**: The `mobbin` manual is not registered; auth error; no collections list in the response; entries lack `id`, `name` or `counts`.

### Failure Triage

1. If `mobbin` is not defined or no `mobbin.*` tools are listed: the manual is still disabled or did not register. Remove `"disabled": true` from the `mobbin` entry in `.utcp_config.json`, then re-register the manual.
2. If the call returns a Mobbin access error about the free usage limit or a paid plan: record the error text word for word and mark the run SKIP with that reason.
3. If the call returns an auth error: the `mcp-remote` OAuth session expired. Restart Code Mode and complete the Mobbin sign-in again.
4. If the response shape does not match: run `tool_info({tool_name: "mobbin.mobbin.list_collections"})` to confirm the current shape.

### Optional Supplemental Checks

- Pass the "All saved" id to `mobbin.mobbin_get_collection_contents()`. This proves the id works downstream.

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
| `.utcp_config.json` | The `mobbin` manual entry (`mcp-remote` to `api.mobbin.com`, shipped disabled) |

---

## 5. SOURCE METADATA

- Group: THIRD-PARTY VIA CM
- Playbook ID: CM-030
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `third-party-via-cm/mobbin-list-collections.md`
