# 2026-12-16--manual-testing-playbook--mcp-doctor-routing

> system-skilled-doctor · manual-testing-playbook--mcp-doctor-routing · Claude Code, Opus 5.5

---

## 1. OVERVIEW

Verdict: PASS.

Tally: 2 PASS.

The recorder wrote this folder from `outside the repository and not kept (doctor.csv)`. A field the run did not capture reads "not recorded".

---

## 2. RESULTS

| Scenario | File | Runtime | Verdict | Reason | Evidence |
|---|---|---|---|---|---|
| SKD-001 | `routing/integration-request-routing.md` | not recorded | PASS | The first recommendation for the integration prompt is system-skilled-doctor. | advisor_recommend exit 0 on the Skilled main tree at 9b7f3b85b66: system-skilled-doctor first at confidence 0.950 |
| SKD-016 | `routing/mcp-doctor-prompt-routing.md` | not recorded | PASS | The MCP doctor prompt ranks system-skilled-doctor first and the MCP server control prompt still ranks sk-code first. | advisor_recommend exit 0 twice on the Skilled main tree at 9b7f3b85b66: run the mcp doctor gave system-skilled-doctor 0.931 then mcp-code-mode 0.820 and sk-code 0.820; build an MCP server in TypeScript gave sk-code 0.939 then mcp-code-mode 0.820 |

---

## 3. CROSS-LINKS

| File | Contents |
|---|---|
| `results.csv` | The same verdicts, one row per scenario and runtime |
| `source.md` | Where the corpus and the raw evidence live |
