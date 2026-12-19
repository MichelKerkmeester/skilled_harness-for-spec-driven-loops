## Verdict

The grouped bots panel, open tabs and bottom-anchored conversation give Skilled Bots a sound foundation for managing multiple agents without leaving the keyboard (`05-activity-rows.png`, `100-chat-sticky-header.png`). The biggest weakness is that the screen gives too little visual priority to the operator's next decision, particularly when an approval, a failed read and an ordinary conversation compete for attention (`118-card-armed.png`, `122-bot-page-digest.png`). I would keep the single-screen architecture and redesign it around three immediately recognisable states: **what needs attention, what I am looking at, and what my next keystroke will do**.

## Findings

### 1. Approval and composition compete for Enter — High

**Evidence:** `118-card-armed.png`, `mobile/05-phone-approval.png`, `state/overlay.rs:156–160`, `terminal-screen.md:121–126`.

The armed card says Enter sends the approval. Immediately underneath, the composer says Enter to type. The mobile capture also offers Enter to arm approval alongside Enter to type.

The first Enter defaults to approving once, rather than starting with no selected answer. The second Enter commits it.

**Why it hurts:** An operator accustomed to entering the composer can unintentionally progress toward approval. The interface should make a consequential action unmistakably different from an ordinary message.

**Redesign:** Give the card exclusive keyboard focus, replace the composer with a draft-preservation notice, require explicit answer selection, and display a distinct review state before sending.

### 2. Keyboard focus is less visible than tab selection — High

**Evidence:** `05-activity-rows.png`, `118-card-armed.png`, `style/sheet.rs:59–78`, `style/sheet.rs:138–140`.

The active tab gets strong reverse video. Focused and unfocused pane rules use the same grey. The focus marker, overlay marker and composer prompt all use `❯`.

**Why it hurts:** The strongest visual signal answers “Which bot is open?” rather than “Which element receives my keyboard input?” These are different questions, particularly when navigating between the panel, page and card.

**Redesign:** Use a persistent focus colour, a labelled footer mode, and a distinct selected-row treatment. Reserve the strongest highlight for the element currently receiving input.

### 3. Failed reads masquerade as empty conversations — High

**Evidence:** `122-bot-page-digest.png`, `screens/bot_page.rs:695–729`.

The digest page says “No messages yet. The last read failed.” The actual diagnostic, explaining that the runtime returned hello instead of digest, appears separately above the composer.

**Why it hurts:** An empty conversation and an unavailable conversation imply different actions. Operators may send another message when what they actually need is to reload the correct conversation.

**Redesign:** Replace onboarding content with a dedicated failure state:

- **Could not load digest**
- Received hello's conversation instead.
- `r Retry` · `d Technical details`

Keep any existing draft, but prevent sending until the destination is verified.

### 4. The bots panel spends scarce columns repeating status — High

**Evidence:** `05-activity-rows.png`, `10-inbox-rows.png`, `120-stacked-list.png`, `terminal-screen.md:266`.

The Needs you group contains question-mark glyphs and repeated “Needs you” subtitles. At 80 columns, the useful portions of the questions shrink to “Ship …” and “Which…”. The active bot also loses its subtitle in the side-by-side layout.

**Why it hurts:** The operator must open individual bots to understand their requests. Moving selection also changes row height, making neighbouring entries harder to track.

**Redesign:** Keep stable two-line rows for actionable bots. Put status in the group heading and glyph, reserve the entire second line for the question or failure reason, and right-align compact ages.

### 5. The starting screen prioritises instructions over outstanding work — Med

**Evidence:** `05-activity-rows.png`, `10-inbox-rows.png`, `mobile/01-phone-activity.png`, `terminal-screen.md:99`.

The captured starting state opens archive, a completed bot, while two questions and one failed bot remain visible elsewhere. The centre of the page presents generic keyboard instructions. The documented `Alt+N` shortcut reaches the oldest waiting question, but it is absent from that starting screen.

**Why it hurts:** The operator can see that work exists without being shown the fastest route to it.

**Redesign:** Preserve the chosen bot and typing workflow, but surface `Alt+N Next question` whenever questions exist. Replace generic welcome copy with a compact last-run summary and context-sensitive actions.

### 6. Available timeline space is not used consistently — Med

**Evidence:** `100-chat-sticky-header.png`, `105-chat-fixture-markdown-every-block.png`, `screens/bot_page.rs:171–198`.

The markdown capture reports 43 lines above the visible exchange while a substantial portion of the conversation pane is blank. The renderer explicitly pads the transcript above its selected window.

**Why it hurts:** Bottom anchoring is useful for short conversations, but the operator should not have to scroll to recover history that could fit in the viewport.

**Redesign:** Fill the available height with preceding conversation content before adding padding. Keep the latest exchange connected to the composer and retain the earlier-content marker only for genuinely hidden rows.

### 7. Diagnostic sheets lack a clear information hierarchy — Med

**Evidence:** `114-health-page.png`, `123-settings-sheet.png`, `128-run-detail-sheet.png`, `terminal-screen.md:278–280`.

Health is displayed below the existing welcome content. Settings uses a long series of similarly weighted labels and explanations. Run detail leads with a machine-generated identifier, while the reason for failure, delivery outcome and retained working tree are distributed across separate blocks.

**Why it hurts:** The operator has to read implementation details before understanding impact or deciding what to do next.

**Redesign:** Give diagnostic sheets the available page height. Lead with the outcome, then consequences, recovery actions and technical metadata. Use aligned fields and compact section headings.

### 8. The footer behaves like a condensed keyboard manual — Med

**Evidence:** `118-card-armed.png`, `122-bot-page-digest.png`, `120-stacked-list.png`, `style/sheet.rs:69–70,101`.

The armed card footer presents ten shortcut groups. The digest page presents nine. Key names and descriptions are rendered in neighbouring grey tones.

**Why it hurts:** The operator must scan a long line to determine the primary action, and the most consequential command has roughly the same visual treatment as exit and navigation shortcuts.

**Redesign:** Start the footer with the active mode. Give the primary action the strongest weight, show three to five relevant shortcuts, and move secondary commands behind `? Help`.

### 9. Status colours are inconsistent in prominence — Low

**Evidence:** `05-activity-rows.png`, `118-card-armed.png`, `style/sheet.rs:20–55,81–88`.

Waiting questions use muted terracotta, work uses bright yellow, and failures use two different reds. In the armed capture, a distant yellow `expires in 26642d` is more visually conspicuous than the approval state itself.

**Why it hurts:** Visual prominence does not reliably communicate operational urgency. Even a very distant deadline can compete with the action requiring attention now.

**Redesign:** Use brighter amber for questions, cyan for ongoing work, coral for failures and green for success. Colour deadlines only when approaching expiry. Format distant deadlines as dates.

## Palette

### Current truecolor sheet

Source: `runtime/bots-tui/src/style/sheet.rs:19–55,183–213`. Role assignments: `style/sheet.rs:62–124`, `style/look.rs:687–708`.

| Hex | Current role |
|---|---|
| `#F0F0F0` | Primary text, inline code, keywords |
| `#ACACAC` | Secondary text, headings, hints, footer keys |
| `#8F8F8F` | Faint metadata, times, scheduled, stopped, recurring |
| `#4493F8` | Accent, links, prompt rules |
| `#EAB308` | Stale data |
| `#FF6568` | Errors, failed text, removed code |
| `#D77757` | Needs-you glyphs and labels |
| `#FACC15` | Working state and progress |
| `#10B981` | Completed runs |
| `#EF4444` | Failed-run glyph |
| `#86EFAC` | Code literals |
| `#81B88B` | Added code |
| `#3F3F46` | Rules, dividers and dashed rules |
| `#373737` | Operator-message background |
| `#211E1D` | Inline-code background |
| `#303030` | Defined chrome surface |
| `#262626` | Defined raised surface |
| `#2A2726` | Selected-row background |
| Terminal default | Unknown-state ink and underlying page background |

The distinction between defined and visible surfaces matters here: the sheet deliberately leaves chrome and raised planes unfilled in the normal presentation (`style/sheet.rs:183–187`, `style/look.rs:953–956`).

### Proposed truecolor palette

**Direction: graphite surfaces, cool focus, warm decisions.** Keep the dark terminal character while making interaction states easier to distinguish.

| Token | Hex | Role |
|---|---|---|
| `canvas` | `#11151B` | Main conversation background |
| `panel` | `#171D25` | Bots panel, footer, inactive chrome |
| `raised` | `#1D2631` | Cards, sheets, composer |
| `selected` | `#243B53` | Selected bot, active tab, focused option |
| `user_band` | `#202D3B` | Operator messages |
| `ask_surface` | `#30271B` | Pinned question and review background |
| `error_surface` | `#321F26` | Failed reads and failure summaries |
| `rule` | `#3D4A5B` | Structural dividers |
| `text` | `#E8EDF4` | Primary content and answers |
| `secondary` | `#B6C2D1` | Labels, inactive tabs, explanatory copy |
| `muted` | `#91A1B5` | Ages, timestamps, supplementary metadata |
| `focus` | `#79B8FF` | Keyboard focus, primary shortcuts, links |
| `question` | `#FFBE62` | Needs-you, review, pending decisions |
| `working` | `#58D5E8` | Running jobs, progress and retries |
| `success` | `#65D6A6` | Completed runs and confirmed delivery |
| `failure` | `#FF818B` | Failed runs, errors and removed code |
| `warning` | `#F3D477` | Stale data and approaching expiry |
| `literal` | `#A8DFB0` | String literals and code additions |

**Application rules**

- **Blue means control.** The operator immediately knows where keyboard input goes.
- **Amber means a human decision.** Reserve it for questions and their confirmation state.
- **Cyan means the machine is working.** A retry should not resemble a warning.
- **Red means a failed outcome.** Use the same ink for its glyph and explanation.
- **Colour reinforces text.** Preserve glyphs, explicit state labels, bold selection and ASCII alternatives.

## Mockups

All four mockups use a **100-column grid**, including the outer boundary characters. Content and timestamps are illustrative. The proposed shortcuts and focus behaviour are part of the redesign.

### 1. Main screen — conversation first

**Intent:** Keep the operator writing while making outstanding questions, the active destination and recent history immediately visible.

```text
│ BOTS    Alt+N Next question   2 waiting                                       Updated 4s ago     │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS  4                      │ [archive x]   hello x   digest x                                  │
│──────────────────────────────┼───────────────────────────────────────────────────────────────────│
│ NEEDS YOU  2                 │ Schedule   Weekdays 09:00 UTC   Next Mon 09:00     e Edit  p Pause│
│   ? hello               8m   │                                                                   │
│     Ship the release?        │ Today                                             PgUp  43 earlier│
│   ? digest              3m   │                                                                   │
│     Which channel?           │ 09:00  + Scheduled run finished in 12s                            │
│                              │          Archived 18 files. No files skipped.                     │
│ FAILED  1                    │                                                                   │
│   ! nightly-report     12m   │ 09:14  You                                                        │
│     Upload timed out         │        How did queue latency compare last week?                   │
│                              │                                                                   │
│ DONE  1                      │ 09:15  archive                                                    │
│ > + archive             1h   │        Shadow traffic was faster at all three percentiles.        │
│     18 files archived        │                                                                   │
│                              │        Percentile      Legacy      Queue v2                       │
│                              │        p50             120 ms         96 ms                       │
│                              │        p95             410 ms        350 ms                       │
│                              │        p99             980 ms        890 ms                       │
│                              │                                                                   │
│                              │        Wait for the canary results before calling this a win.     │
│                              │                                                                   │
│                              │ ───────────────────────────────────────────────────────────────── │
│                              │ WRITE  archive > Summarize the canary results when ready._        │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ WRITE   Enter Send to archive    Ctrl+J New line    Esc Leave    Tab Bots    Alt+N Next question │
```

**Colours:**

- Canvas and conversation: `#11151B`; message text: `#E8EDF4`.
- Header, bots panel and footer: `#171D25`; dividers: `#3D4A5B`.
- Active tab and selected bot: `#243B53`; inactive tabs: `#B6C2D1`.
- `?` and waiting count: `#FFBE62`; `!`: `#FF818B`; `+`: `#65D6A6`.
- Operator message: `#202D3B` background; `You`: `#79B8FF`.
- Schedule and previews: `#B6C2D1`; ages and timestamps: `#91A1B5`.
- Composer: `#1D2631`; `WRITE`, prompt, cursor and primary key: `#79B8FF`.

### 2. Pinned question — explicit decision and review

**Intent:** Make it impossible to confuse sending a message with approving an action, while retaining the surrounding conversation.

```text
│ BOTS    Alt+N Next question   2 waiting                                       Updated 4s ago     │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS  4                      │ archive x   [hello x]   digest x                                  │
│──────────────────────────────┼───────────────────────────────────────────────────────────────────│
│ NEEDS YOU  2                 │ Schedule   On demand                                              │
│ > ? hello               8m   │                                                                   │
│     Ship the release?        │ Today                                                             │
│   ? digest              3m   │                                                                   │
│     Which channel?           │ 09:12  You                                                        │
│                              │        What changed on main since yesterday?                      │
│ FAILED  1                    │                                                                   │
│   ! nightly-report     12m   │ 09:13  hello                                                      │
│     Upload timed out         │        Three merges: lint fix, changelog and CI cache update.     │
│                              │                                                                   │
│ DONE  1                      │ ┌─ DECISION  1 of 2 ───────────────────────────────────────────┐  │
│   + archive             1h   │ │ hello asks                                  Expires in 12m   │  │
│     18 files archived        │ │ Ship the release?                                            │  │
│                              │ │                                                              │  │
│                              │ │ > 1  Approve once                                            │  │
│                              │ │   2  Deny                                                    │  │
│                              │ │   3  Type an answer                                          │  │
│                              │ │                                                              │  │
│                              │ │ REVIEW   Approve once for hello. Nothing sent yet.           │  │
│                              │ │ Enter    Send approval once            Esc    Change answer  │  │
│                              │ └──────────────────────────────────────────────────────────────┘  │
│                              │ Draft saved for hello. Close the question to resume writing.      │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ REVIEW   Enter Send approval once    Esc Change answer    Tab Back to bots                       │
```

**Colours:**

- Conversation: `#11151B`; surrounding content: `#B6C2D1`.
- Bots panel and footer: `#171D25`; structural rules: `#3D4A5B`.
- Card background: `#30271B`; card border and `DECISION`: `#FFBE62`.
- Question and answer text: `#E8EDF4`.
- Selected answer: `#243B53` background; `>` marker: `#79B8FF`.
- `REVIEW` and named approval: `#FFBE62`; Enter and Esc: `#79B8FF`.
- Approaching expiry: `#F3D477`; saved-draft notice: `#91A1B5`.
- Sidebar failure and completion glyphs: `#FF818B`, `#65D6A6`.

**Answer flow**

1. **Choose:** Open the card with no answer selected. Enter alone does not choose approval.
2. **Select:** Use `1`, `2`, `3`, arrow keys or the corresponding letter shortcut. A numbered choice enters review.
3. **Review:** Show the exact answer, recipient and permission scope, as illustrated above. Enter commits only the fully visible reviewed answer.
4. **Send:** Replace the action line with `Sending approval to hello…` in `#58D5E8`. Ignore repeated submission keys while awaiting a result.
5. **Receipt:** Show `+ Approved once for hello` in `#65D6A6`, restore the draft and offer `Alt+N Next question`. On failure, retain the answer and offer retry.

### 3. Bots panel — triage and preview

**Intent:** Let operators scan requests and failures, inspect the selected bot and decide whether to open it without disrupting their existing tabs.

```text
│ BOTS    Alt+N Next question   2 waiting                                       Updated 4s ago     │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS  4   /   SELECT         │ archive x   hello x   digest x                                    │
│──────────────────────────────┼───────────────────────────────────────────────────────────────────│
│ NEEDS YOU  2                 │ PREVIEW   nightly-report                           Enter Open tab │
│   ? hello               8m   │                                                                   │
│     Ship the release?        │ ! Upload timed out                                                │
│   ? digest              3m   │   Last run failed 12m ago. No retry in progress.                  │
│     Which channel?           │                                                                   │
│                              │ Schedule   Daily 02:00 UTC                                        │
│ FAILED  1                    │ Next run   Tomorrow 02:00 UTC                                     │
│ > ! nightly-report     12m   │                                                                   │
│     Upload timed out         │ Last run                                                          │
│                              │   02:00   + Started on schedule                                   │
│ DONE  1                      │   02:01   + Generated report                                      │
│   + archive             1h   │   02:02   ! Upload timed out after 60s                            │
│     18 files archived        │                                                                   │
│                              │ Delivery                                                          │
│                              │   Report generated. Delivery not confirmed.                       │
│                              │                                                                   │
│                              │ a   Ask nightly-report what went wrong                            │
│                              │     Opens a draft with the run ID and failure reason.             │
│                              │                                                                   │
│                              │ Enter   Open timeline and run details                             │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ BOTS   Up/Down Move    Enter Open    a Draft question    Alt+N Next question    ? Help           │
```

**Colours:**

- Panel and footer: `#171D25`; preview canvas: `#11151B`.
- `SELECT`, focus marker `>` and primary keys: `#79B8FF`.
- Selected two-line row: `#243B53`; bot names: `#E8EDF4`.
- Needs-you heading and `?`: `#FFBE62`.
- Failed heading, `!` and failure summary: `#FF818B`.
- Done heading and `+`: `#65D6A6`.
- Previews, schedule and delivery details: `#B6C2D1`; ages: `#91A1B5`.
- Preview failure summary background: `#321F26`; dividers: `#3D4A5B`.

**Responsive behaviour**

- **120 columns and above:** Allow a 34–40-column panel with full question previews.
- **90–119 columns:** Use the illustrated 30-column panel.
- **60–89 columns:** Use a 24-column compact panel. Remove redundant status words and shorten ages before truncating questions.
- **Below 60 columns:** Switch between a full-width list and a full-width bot page. Keep a single-line return hint and waiting count rather than stacking the entire list above the conversation.

### 4. Run detail — diagnosis before metadata

**Intent:** Answer “What failed, what was delivered, and what can I recover?” before showing identifiers and execution statistics.

```text
│ RUN DETAIL    hello    /    24 Nov 21:50                                        Esc Back to hello│
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ ! FAILED    Git rejected the push                                                                │
│   The remote branch changed while this run was working.                                          │
│                                                                                                  │
│   Local changes kept     2 files changed, 14 insertions                                          │
│   Delivery sent          Telegram / ops / message 4411                                           │
│                                                                                                  │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ WHAT HAPPENED                                                                                    │
│   +  Started on schedule                                                                         │
│   +  Sent message 4411 to ops                                                                    │
│   !  Push rejected: remote branch moved                                                          │
│   +  Kept the working tree for inspection                                                        │
│                                                                                                  │
│ WHERE TO LOOK                                                                                    │
│   Tree       /trees/hello-aa11bb22                                                               │
│   Branch     bots/hello-aa11bb22                                                                 │
│   Reason     executor-failed (git)                                                               │
│                                                                                                  │
│ RUN RECORD                                                                                       │
│   ID         20261124T205000Z-aa11bb22                                                           │
│   Duration   4.2 min           Cost   $0.0123          Since approval   2 of 3 runs done         │
│                                                                                                  │
│──────────────────────────────────────────────────────────────────────────────────────────────────│
│ RUN   a Draft a question about this run    Up/Down Scroll    Esc Back to hello                   │
```

**Colours:**

- Sheet canvas: `#11151B`; header and footer: `#171D25`.
- Failure summary background: `#321F26`; `! FAILED` and failed step: `#FF818B`.
- Outcome explanation and primary values: `#E8EDF4`.
- Successful steps and confirmed delivery: `#65D6A6`.
- Section headings: `#B6C2D1` in bold; field labels and execution metadata: `#91A1B5`.
- Paths and branch names: `#A8DFB0`; primary shortcuts: `#79B8FF`.
- Separators: `#3D4A5B`.

## Before and after

| # | Current | Proposed | Effort |
|---|---|---|:---:|
| 1 | Approval and composer offer competing Enter actions (`118-card-armed.png`). | Exclusive decision mode, explicit selection, review and receipt. | L |
| 2 | Focus uses neutral rules while the active tab dominates (`style/sheet.rs:59–78`). | Blue focus treatment, selected-row surface and persistent mode label. | M |
| 3 | Failed reads share the empty-conversation presentation (`122-bot-page-digest.png`). | Dedicated failure state with destination validation, retry and details. | M |
| 4 | Repeated status labels consume question previews (`120-stacked-list.png`). | Stable two-line actionable rows, compact ages and content-first previews. | M |
| 5 | Generic welcome content appears beside outstanding work (`05-activity-rows.png`). | Contextual last-run summary and visible next-question action. | S |
| 6 | Hidden conversation history coexists with unused space (`105-chat-fixture-markdown-every-block.png`). | Backfill previous turns before padding the timeline. | M |
| 7 | Diagnostics compete with the underlying page and lead with metadata (`114-health-page.png`, `128-run-detail-sheet.png`). | Full-height diagnostic views with outcome-first hierarchy and recovery actions. | L |
| 8 | Long, similarly weighted shortcut lists (`118-card-armed.png`). | Mode-aware footer with prioritised actions and secondary help. | M |
| 9 | Muted questions and conspicuous distant expiry (`118-card-armed.png`, `style/sheet.rs:20–55`). | Semantic truecolor palette and urgency-aware deadline formatting. | S |
