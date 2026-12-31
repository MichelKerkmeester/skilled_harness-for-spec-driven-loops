# 2026-12-16--manual-testing-playbook--manual-inventory-final

> mcp-code-mode · manual-testing-playbook--manual-inventory-final · Claude Code, Opus 5.5

---

## 1. OVERVIEW

Verdict: PASS.

Tally: 3 PASS.

The recorder wrote this folder from `outside the repository and not kept (cm-final-verdicts.csv)`. A field the run did not capture reads "not recorded".

---

## 2. RESULTS

| Scenario | File | Runtime | Verdict | Reason | Evidence |
|---|---|---|---|---|---|
| CM-001 | `core-tools/list-tools-enumeration.md` | not recorded | PASS | 14 configured manuals, 14 registered and 664 tools listed; every list_tools name carries a dot | list_tools per manual: aside 4, peekaboo 26, github 26, notion 24, gitkraken 35, chrome_devtools_headless 29, chrome_devtools_live 29, figma 2, chrome_devtools_1 29, chrome_devtools_2 29, refero 10, mobbin 8, clickup_official 84, magnific 329; sum 664 after removing the obsidian and webflow manuals from the local config |
| CM-018 | `third-party-via-cm/refero-search-sites.md` | not recorded | PASS | refero.refero_refero_search_sites returned a records array with a pagination object | call_tool_chain with query Stripe and response_format json: object with pagination {count 10, page 1, total_count 110, total_pages 11} and records carrying id, domain and name (first record awwwards.com) |
| CM-030 | `third-party-via-cm/mobbin-list-collections.md` | not recorded | PASS | mobbin.mobbin_list_collections returned a well-shaped collections array | call_tool_chain with output_destination chat: collections is an array of 8 entries, first named All saved, each with id, name, description, mobbin_url, is_public, updated_at and counts |

---

## 3. CROSS-LINKS

| File | Contents |
|---|---|
| `results.csv` | The same verdicts, one row per scenario and runtime |
| `source.md` | Where the corpus and the raw evidence live |
