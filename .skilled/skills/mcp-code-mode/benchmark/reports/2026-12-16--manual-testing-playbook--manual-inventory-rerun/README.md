# 2026-12-16--manual-testing-playbook--manual-inventory-rerun

> mcp-code-mode · manual-testing-playbook--manual-inventory-rerun · Claude Code, Opus 5.5

---

## 1. OVERVIEW

Verdict: FAIL.

Tally: 2 FAIL.

The recorder wrote this folder from `outside the repository and not kept (cm-rerun.csv)`. A field the run did not capture reads "not recorded".

---

## 2. RESULTS

| Scenario | File | Runtime | Verdict | Reason | Evidence |
|---|---|---|---|---|---|
| CM-001 | `core-tools/list-tools-enumeration.md` | not recorded | FAIL | Two configured manuals, obsidian and webflow, registered no tools, so not every configured manual appears in list_tools. | list_tools in the AI Systems Code Mode session returned 664 tools across 14 manuals (aside 4, peekaboo 26, github 26, notion 24, gitkraken 35, chrome_devtools_headless 29, chrome_devtools_live 29, figma 2, chrome_devtools_1 29, chrome_devtools_2 29, refero 10, mobbin 8, clickup_official 84, magnific 329; the counts sum to 664). Every name has a dot. The workspace .utcp_config.json names 16 manuals with none disabled. figma now registers after its env mapping fix. The shared dotenv file holds no obsidian_ or webflow_ keys, which is why those two are missing. |
| CM-018 | `third-party-via-cm/webflow-list-sites.md` | not recorded | FAIL | The webflow manual is not registered, so webflow.webflow_sites_list could not run. | call_tool_chain returned the error: webflow is not defined. The shared dotenv file holds no webflow_WEBFLOW_TOKEN, so the manual registered no tools. The server itself starts and lists 43 tools, sites_list among them, when given a placeholder WEBFLOW_TOKEN over stdio. |

---

## 3. CROSS-LINKS

| File | Contents |
|---|---|
| `results.csv` | The same verdicts, one row per scenario and runtime |
| `source.md` | Where the corpus and the raw evidence live |
