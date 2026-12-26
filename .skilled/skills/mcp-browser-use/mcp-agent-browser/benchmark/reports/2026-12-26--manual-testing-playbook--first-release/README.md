# 2026-12-26--manual-testing-playbook--first-release

> mcp-agent-browser · manual-testing-playbook · 13 scenarios · agent-browser 0.45.1 on macOS arm64

---

## 1. OVERVIEW

Verdict: PASS with one skip.

Every page scenario passed without a window. The install, the health check and the update job passed on the same Mac later that day. The way back could not run there, because a first install has no previous version. It passed in a Linux container instead, which is why it counts as a skip here and not as a pass.

Tally: 12 PASS, 1 SKIP. This run checks behaviour and measures no speed.

---

## 2. AGGREGATE RESULTS

| Scenario | Verdict | Observed |
|---|---|---|
| AGB-001 Page reading | PASS | The snapshot listed every named element, title and text read, each step exit 0 |
| AGB-002 Page actions | PASS | Fill and click by role printed `Done`, the title read `clicked hello` |
| AGB-003 Work by eye and hand | PASS | A drawn button hit at 503 and 241, a drag from 100,100 to 300,200 recorded by the page |
| AGB-004 Waiting | PASS | Waits by selector and by text ended with exit 0 and the delayed text read `Ready` |
| AGB-005 Sessions and kept login | PASS | The cookie was still there after a close and a new start on the same profile |
| AGB-006 Tabs frames and dialogs | PASS | A second tab, a click inside a frame and a closed alert |
| AGB-007 Start without a window | PASS | `--headless=new` once and `--no-sandbox` never, also with a setting that asks for a window |
| AGB-008 Refused arguments | PASS | Every refused argument ended with exit 2 and a reason |
| AGB-009 MCP server | PASS | `initialize` answered and 36 tools listed in the `core` profile |
| AGB-010 Install | PASS | `installed: 0.45.1`, exit 0 |
| AGB-011 Health check | PASS | The digest matches the record, the running Chrome has no switch that weakens its sandbox, exit 0 |
| AGB-012 Automatic update and way back | SKIP | Steps 1 to 3 passed with `current: 0.45.1`. Step 4 ended with exit 2, `no previous version to go back to` |
| AGB-013 Limits and hand over | PASS | A cut snapshot was marked as cut, an unknown ref and a throwing eval ended with exit 1 |

---

## 3. METHODOLOGY

AGB-001 to AGB-009 and AGB-013 ran in a throwaway folder with a home folder of its own, against a local page. AGB-010 to AGB-012 ran on the real host after the operator chose "Install now". The scripts gained numbered sections between the two parts. All 64 argument cases gave the same result before and after that change.

The way back of AGB-012 and 41 more update and health cases ran in a Linux container with the final scripts. One of them met a browser timeout under load and passed when it ran alone.

---

## 4. RECORDED OUTPUT

```text
$ install.sh
2026-12-26T21:44:46Z installed: 0.45.1
exit 0
$ doctor.sh
package digest matches the record
sandbox test: the running Chrome has no switch that weakens its sandbox
exit 0
$ auto-update.sh update
2026-12-26T21:49:50Z current: 0.45.1
exit 0
$ auto-update.sh rollback
2026-12-26T21:49:51Z ERROR: no previous version to go back to
exit 2
```

---

## 5. OPEN

- Run AGB-012 again on the Mac after the first real update, when a previous version stands beside the new one.
- Speed against the other browser modes was not measured.
