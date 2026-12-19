# Mockup target frames

The four mockups of the operator-approved review artifact (https://claude.ai/artifact/Y3MR8eWPv2c1LXXMSFxyRW), rendered to plain text from `review-mockups-gen.mjs` at 100 columns. They are the build's fidelity target: layout, labels and glyphs come from these frames, and inks from the legend below. The palette is the current Claude Code dark sheet, not Astra's proposed one.

| Role in the generator | Ink | Used for |
|---|---|---|
| text, bold (`!t`, `!f`) | `#F0F0F0` bold | What holds the keys, primary key, names, `❯` |
| secondary (`s`) | `#ACACAC` | Labels, inactive tabs, footer descriptions, section headings (bold) |
| muted (`m`) | `#8F8F8F` | Ages, times, field labels, saved-draft notice |
| question (`q`) | `#D77757` | `?`, NEEDS YOU, `N need you`, card border, DECISION, REVIEW |
| working (`w`) | `#FACC15` | Running work only |
| warning (`warn`) | `#EAB308` | Near expiry, unconfirmed delivery |
| failure (`x`) | `#FF6568` | `×`, FAILED, failure reasons |
| success (`ok`) | `#10B981` | `✓`, DONE, finished steps, confirmed delivery |
| literal (`lit`) | `#86EFAC` | Paths and branch names |
| rule (`r`) | `#3F3F46` | Rules and dividers |
| band `sel` | `#2A2726` | Selected bot row, picked answer |
| band `user` | `#373737` | Operator message, mode chip (WRITE, BOTS, RUN) |
| band `q` | `#3A2A24` | REVIEW chip |
| band `ask` | `#211E1D` | Decision card surface |
| band `err` | `#221A1A` | Failure outcome block |
| reverse `ink/white` | `#1F1F1F` on `#F0F0F0` | Open tab |

### Mockup 1 Main screen: conversation first

```text
│ BOTS    Alt+N Next question   2 need you                                      Updated 4s ago     │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS  4                      │  ✓ archive ×    hello ×   digest ×                                │
│──────────────────────────────┼───────────────────────────────────────────────────────────────────│
│ NEEDS YOU  2                 │ Schedule   Weekdays 09:00 UTC   Next Mon 09:00    e Edit  p Pause │
│  ? hello                8m   │                                                                   │
│     Ship the release?        │ Today                                            PgUp  43 earlier │
│  ? digest               3m   │                                                                   │
│     Which channel?           │ 09:00  ✓ Scheduled run finished in 12s                            │
│                              │          Archived 18 files. No files skipped.                     │
│ FAILED  1                    │                                                                   │
│  × nightly-report      12m   │ 09:14  You                                                        │
│     Upload timed out         │        How did queue latency compare last week?                   │
│                              │                                                                   │
│ DONE  1                      │ 09:15  archive                                                    │
│❯ ✓ archive              1h   │        Shadow traffic was faster at all three percentiles.        │
│     18 files archived        │                                                                   │
│                              │        Percentile      Legacy      Queue v2                       │
│                              │        p50             120 ms         96 ms                       │
│                              │        p95             410 ms        350 ms                       │
│                              │        p99             980 ms        890 ms                       │
│                              │                                                                   │
│                              │        Wait for the canary results before calling this a win.     │
│                              │                                                                   │
│                              │ ───────────────────────────────────────────────────────────────── │
│                              │ WRITE  archive ❯ Summarize the canary results when ready.         │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ WRITE    Enter Send to archive    Ctrl+J New line    Esc Leave    Tab Bots    Alt+N Next question│
```

### Mockup 2 Pinned question: explicit decision and review

```text
│ BOTS    Alt+N Next question   2 need you                                      Updated 4s ago     │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS  4                      │ archive ×    ? hello ×    digest ×                                │
│──────────────────────────────┼───────────────────────────────────────────────────────────────────│
│ NEEDS YOU  2                 │ Schedule   On demand                                              │
│❯ ? hello                8m   │                                                                   │
│     Ship the release?        │ Today                                                             │
│  ? digest               3m   │                                                                   │
│     Which channel?           │ 09:12  You                                                        │
│                              │        What changed on main since yesterday?                      │
│ FAILED  1                    │                                                                   │
│  × nightly-report      12m   │ 09:13  hello                                                      │
│     Upload timed out         │        Three merges: lint fix, changelog and CI cache update.     │
│                              │                                                                   │
│ DONE  1                      │ ┌─ DECISION  1 of 2 ───────────────────────────────────────────┐  │
│  ✓ archive              1h   │ │ hello asks                                    Expires in 12m │  │
│     18 files archived        │ │ Ship the release?                                            │  │
│                              │ │                                                              │  │
│                              │ │ ❯ 1  Approve once                                            │  │
│                              │ │   2  Deny                                                    │  │
│                              │ │   3  Type an answer                                          │  │
│                              │ │                                                              │  │
│                              │ │ REVIEW   Approve once for hello. Nothing sent yet.           │  │
│                              │ │ Enter    Send approval once            Esc    Change answer  │  │
│                              │ └──────────────────────────────────────────────────────────────┘  │
│                              │ Draft saved for hello. Close the question to resume writing.      │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ REVIEW    Enter Send approval once    Esc Change answer    Tab Back to bots                      │
```

### Mockup 3 Bots panel: triage and preview (page as preview)

```text
│ BOTS    Alt+N Next question   2 need you                                      Updated 4s ago     │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS  4   /   SELECT         │ archive ×   hello ×   digest ×                                    │
│──────────────────────────────┼───────────────────────────────────────────────────────────────────│
│ NEEDS YOU  2                 │ PREVIEW   nightly-report                           Enter Open tab │
│  ? hello                8m   │                                                                   │
│     Ship the release?        │ × Upload timed out                                                │
│  ? digest               3m   │   Last run failed 12m ago. No retry in progress.                  │
│     Which channel?           │                                                                   │
│                              │ Schedule   Daily 02:00 UTC                                        │
│ FAILED  1                    │ Next run   Tomorrow 02:00 UTC                                     │
│❯ × nightly-report      12m   │                                                                   │
│     Upload timed out         │ Last run                                                          │
│                              │   02:00   ✓ Started on schedule                                   │
│ DONE  1                      │   02:01   ✓ Generated report                                      │
│  ✓ archive              1h   │   02:02   × Upload timed out after 60s                            │
│     18 files archived        │                                                                   │
│                              │ Delivery                                                          │
│                              │   Report generated. Delivery not confirmed.                       │
│                              │                                                                   │
│                              │ a   Ask nightly-report what went wrong                            │
│                              │     Opens a draft with the run ID and failure reason.             │
│                              │                                                                   │
│                              │ Enter   Open timeline and run details                             │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS    Up/Down Move    Enter Open    a Draft question    Alt+N Next question    ? Help          │
```

### Mockup 4 Run detail: diagnosis before metadata

```text
│ RUN DETAIL    hello    /    24 Nov 21:50                                       Esc Back to hello │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│                                                                                                  │
│ × FAILED    Git rejected the push                                                                │
│   The remote branch changed while this run was working.                                          │
│                                                                                                  │
│   Local changes kept     2 files changed, 14 insertions                                          │
│   Delivery sent          Telegram / ops / message 4411                                           │
│                                                                                                  │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ WHAT HAPPENED                                                                                    │
│   ✓  Started on schedule                                                                         │
│   ✓  Sent message 4411 to ops                                                                    │
│   ×  Push rejected: remote branch moved                                                          │
│   ✓  Kept the working tree for inspection                                                        │
│                                                                                                  │
│ WHERE TO LOOK                                                                                    │
│   Tree       /trees/hello-aa11bb22                                                               │
│   Branch     bots/hello-aa11bb22                                                                 │
│   Reason     executor-failed (git)                                                               │
│                                                                                                  │
│ RUN RECORD                                                                                       │
│   ID         20261124T205000Z-aa11bb22                                                           │
│   Duration   4.2 min       Cost   $0.0123       Since approval   2 of 3 runs done                │
│                                                                                                  │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ RUN    a Draft a question about this run    Up/Down Scroll    Esc Back to hello                  │
```
