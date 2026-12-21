---
title: "Terminal screen captures"
description: "The current captures of the bots-ui one screen, with the tree, the binary version, the font and the time they were taken."
trigger_phrases:
  - "terminal screen captures"
  - "bots ui screenshots"
  - "bots ui terminal captures"
importance_tier: "normal"
contextType: "reference"
version: 1.8.6.0
---

# Terminal screen captures

Every picture of the one-screen bots-ui terminal in the published set, and how each one was taken.

## 1. OVERVIEW

### Purpose

This page records the current captures of the bots-ui terminal screen: the tree and binary they came from, how each shot was driven and where its picture lives. Every picture shows the one screen as built: the grouped bots panel, the open-bot tabs above the playground page, the bot page timeline with its schedule line and pinned question card, and the dark sheet only.

### Usage

Open a picture from the tables below, or `contact-sheet.html` to see every frame on one page. Retake the set with the capture harness in `specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/capture/` after a change the screen draws differently.

### Run record

Head: fda0db47c390ec43d99c7fa6f4b8ede725196db8
tree: clean
bots-ui: bots-ui 0.1.0 contract 2
taken: 2026-12-20, one headless desktop run and one headless phone run with `capture.sh --no-window` from the release build of the integration head
font: JetBrains Mono Medium 15 with JetBrainsMono Nerd Font bold and icons, line height 1.33, run with --nerd-font
window: skipped

Every picture in this set was retaken headless with `capture.sh --no-window` from the fixture world only; none is a photograph of a real window and the Window column is `-` throughout. The set is dark only, the one theme the screen draws. The capture harness lives in `scratch/capture/` with its `shots-desktop.tsv` and `shots-phone.tsv` lists, its `capture-desktop.log` and `capture-phone.log` runs, and `harness.log` records the `--no-window` invocation for every shot. The screen inside tmux draws at truecolor, so each colour shows as the hex the sheet names.

Folders: `desktop/` and `mobile/`. A capture goes in `mobile/` when its grid is a phone grid, otherwise in `desktop/`. The desktop set holds 131 pictures and the phone set 16, and the component gallery adds 36 rendered component pictures. The screen opens on the shown bot's page with the composer ready; a shot that needs a waiting question presses `Alt+N` until its card shows (digest's question comes first, so hello's card takes two presses), a shot that needs another bot uses the bots panel or `Alt+J`/`Alt+K`, and the open-bot tabs, card states, palette, help, health, settings, run detail, expired-question fold and revoke confirm each have their shot. The fixture CLI's status payload opens on `archive`; the one-bot scenarios open on `hello` for the parked, failed, redacted and unanswered transcript pictures. A typed line is sent one character per step and waits a beat before `Enter` where the screen reads a fast burst as a paste.

---

## 2. THE PICTURES

### Terminal screen, desktop

| Shot | State | Args | Env | Steps | Size | Settle | Emulated | Window |
|---|---|---|---|---|---|---|---|---|
| 01 | activity-loading | - | - | `wait bots ; nosettle` | 140x40 | nosettle | desktop/01-activity-loading.png | - |
| 02 | activity-error | - | - | `wait bots` | 140x40 | settled | desktop/02-activity-error.png | - |
| 03 | activity-stale | - | - | `wait stale` | 140x40 | settled | desktop/03-activity-stale.png | - |
| 04 | activity-empty | - | - | `wait No bot in this repository yet.` | 140x40 | settled | desktop/04-activity-empty.png | - |
| 05 | activity-rows | - | - | `wait NEEDS YOU  2` | 140x40 | settled | desktop/05-activity-rows.png | - |
| 06 | inbox-loading | - | - | `wait bots ; nosettle` | 140x40 | nosettle | desktop/06-inbox-loading.png | - |
| 07 | inbox-error | - | - | `wait bots` | 140x40 | settled | desktop/07-inbox-error.png | - |
| 08 | inbox-stale | - | - | `wait stale` | 140x40 | settled | desktop/08-inbox-stale.png | - |
| 09 | inbox-empty | - | - | `wait Message archive` | 140x40 | settled | desktop/09-inbox-empty.png | - |
| 10 | inbox-rows | - | - | `wait Message archive` | 140x40 | settled | desktop/10-inbox-rows.png | - |
| 100 | chat-sticky-header | - | - | `wait what changed on main since yesterday?` | 140x24 | settled | desktop/100-chat-sticky-header.png | - |
| 101 | chat-queued | - | - | `wait Message archive ; pause 1 ; type h ; wait ❯ h ; type i ; wait ❯ hi ; key Enter ; nosettle` | 140x40 | nosettle | desktop/101-chat-queued.png | - |
| 102 | chat-file-list | - | - | `wait Message hello ; key Escape ; wait Enter type ; key Enter ; wait ❯ ; pause 1 ; type @ ; wait Enter insert` | 140x40 | settled | desktop/102-chat-file-list.png | - |
| 103 | chat-file-list-narrowed | - | - | `wait Message hello ; key Escape ; wait Enter type ; key Enter ; wait ❯ ; pause 1 ; type @ ; wait Enter insert ; type s ; wait @s ; type t ; wait @st ; type a ; wait @sta ; type t ; wait @stat` | 140x40 | settled | desktop/103-chat-file-list-narrowed.png | - |
| 105 | chat-fixture-markdown-every-block | - | - | `wait Message archive` | 140x40 | settled | desktop/105-chat-fixture-markdown-every-block.png | - |
| 106 | chat-fixture-code-languages | - | - | `wait Message archive` | 140x40 | settled | desktop/106-chat-fixture-code-languages.png | - |
| 107 | chat-fixture-long-wrapped | - | - | `wait Message archive` | 140x40 | settled | desktop/107-chat-fixture-long-wrapped.png | - |
| 108 | chat-fixture-cjk-and-emoji | - | - | `wait Message archive` | 140x40 | settled | desktop/108-chat-fixture-cjk-and-emoji.png | - |
| 109 | chat-fixture-failed-turn | - | - | `wait Message archive` | 140x40 | settled | desktop/109-chat-fixture-failed-turn.png | - |
| 11 | routines-loading | - | - | `wait bots ; nosettle` | 140x40 | nosettle | desktop/11-routines-loading.png | - |
| 110 | chat-fixture-empty-reply | - | - | `wait Message archive` | 140x40 | settled | desktop/110-chat-fixture-empty-reply.png | - |
| 111 | chat-fixture-markdown-earlier | - | - | `wait Message archive ; key Escape ; key PPage ; key PPage ; wait Retro theme of the sprint` | 140x40 | settled | desktop/111-chat-fixture-markdown-earlier.png | - |
| 112 | activity-aliases | - | - | `wait Message archive ; pause 1 ; wait night-owl` | 140x40 | settled | desktop/112-activity-aliases.png | - |
| 113 | chat-rename-prompt | - | - | `wait Message archive ; key Escape ; key t ; wait title:` | 140x40 | settled | desktop/113-chat-rename-prompt.png | - |
| 114 | health-page | - | - | `wait Message archive ; key Escape ; key M-s ; wait Health` | 140x40 | settled | desktop/114-health-page.png | - |
| 115 | palette-answer-entry | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type a ; wait /a ; type n ; wait /an ; type s ; wait /ans ; type w ; wait /answ ; type e ; wait /answe ; type r ; wait /answer` | 140x40 | settled | desktop/115-palette-answer-entry.png | - |
| 116 | chat-failed-ask-footer | - | - | `wait Message archive ; wait Which channel? ; key Escape ; key M-k ; wait nightly-report × ; key M-k ; wait ? hello × ; pause 2 ; wait a ask` | 140x40 | settled | desktop/116-chat-failed-ask-footer.png | - |
| 117 | chat-failed-ask-draft | - | - | `wait Message archive ; wait Which channel? ; key Escape ; key M-k ; wait nightly-report × ; key M-k ; wait ? hello × ; pause 2 ; wait a ask ; key a ; wait What went wrong?` | 140x40 | settled | desktop/117-chat-failed-ask-draft.png | - |
| 118 | card-armed | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW` | 140x40 | settled | desktop/118-card-armed.png | - |
| 119 | card-receipt | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW ; key Enter ; wait Approved once for` | 140x40 | settled | desktop/119-card-receipt.png | - |
| 12 | routines-error | - | - | `wait bots` | 140x40 | settled | desktop/12-routines-error.png | - |
| 120 | stacked-list | - | - | `wait Message archive` | 80x24 | settled | desktop/120-stacked-list.png | - |
| 121 | stacked-page | - | - | `wait Message archive` | 80x24 | settled | desktop/121-stacked-page.png | - |
| 122 | bot-page-digest | - | - | `wait Message archive ; key Escape ; pause 1 ; key M-j ; wait ? digest ×` | 140x40 | settled | desktop/122-bot-page-digest.png | - |
| 123 | settings-sheet | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type s ; wait /s ; type e ; wait /se ; type t ; wait /set ; key Enter ; wait Settings` | 140x40 | settled | desktop/123-settings-sheet.png | - |
| 124 | panel-filter-needs | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type i ; wait /i ; type s ; wait /is ; type : ; wait /is: ; type n ; wait /is:n ; key Enter ; pause 1 ; wait NEEDS YOU  2` | 140x40 | settled | desktop/124-panel-filter-needs.png | - |
| 125 | ask-refusal | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type a ; wait /a ; type s ; wait /as ; type k ; wait /ask ; key Space ; type @ ; wait /ask @ ; type z ; wait /ask @z ; type z ; wait /ask @zz ; key Space ; type x ; wait /ask @zz x ; key Enter ; wait no bot named` | 140x40 | settled | desktop/125-ask-refusal.png | - |
| 126 | stacked-page-ask | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks` | 80x24 | settled | desktop/126-stacked-page-ask.png | - |
| 127 | page-expired-group | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; wait 30 expired questions` | 80x32 | settled | desktop/127-page-expired-group.png | - |
| 128 | run-detail-sheet | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; wait 30 expired questions ; pause 1 ; key C-p ; wait Commands ; type f ; wait /f ; type a ; wait /fa ; type i ; wait /fai ; type l ; wait /fail ; key Enter ; wait WHAT HAPPENED` | 80x32 | settled | desktop/128-run-detail-sheet.png | - |
| 129 | revoke-confirm | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type r ; wait /r ; type e ; wait /re ; type v ; wait /rev ; key Enter ; wait Revoke grant` | 80x24 | settled | desktop/129-revoke-confirm.png | - |
| 13 | routines-stale | - | - | `wait stale` | 140x40 | settled | desktop/13-routines-stale.png | - |
| 14 | routines-empty | - | - | `wait No bot in this repository yet.` | 140x40 | settled | desktop/14-routines-empty.png | - |
| 15 | routines-rows | - | - | `wait NEEDS YOU  2` | 140x40 | settled | desktop/15-routines-rows.png | - |
| 16 | first-run | - | - | `wait No bot in this repository yet.` | 140x40 | settled | desktop/16-first-run.png | - |
| 17 | header | - | - | `wait Message archive` | 140x40 | settled | desktop/17-header.png | - |
| 18 | header-status-failed | - | - | `wait status failed` | 140x40 | settled | desktop/18-header-status-failed.png | - |
| 19 | header-stale | - | - | `wait stale` | 140x40 | settled | desktop/19-header-stale.png | - |
| 20 | header-listener-down | - | - | `wait listener down` | 140x40 | settled | desktop/20-header-listener-down.png | - |
| 22 | banner | - | - | `wait 4 bots ready` | 140x40 | settled | desktop/22-banner.png | - |
| 23 | chat-loading | - | - | `wait Loading the conversation. ; nosettle` | 140x40 | nosettle | desktop/23-chat-loading.png | - |
| 24 | chat-error | - | - | `wait Could not load archive` | 140x40 | settled | desktop/24-chat-error.png | - |
| 25 | chat-stale | - | - | `wait Could not load archive` | 140x40 | settled | desktop/25-chat-stale.png | - |
| 26 | chat-empty | - | - | `wait Message archive` | 140x40 | settled | desktop/26-chat-empty.png | - |
| 27 | chat-rows | - | - | `wait what changed on main since yesterday?` | 140x40 | settled | desktop/27-chat-rows.png | - |
| 28 | chat-no-bots | - | - | `wait No bot in this repository yet.` | 140x40 | settled | desktop/28-chat-no-bots.png | - |
| 30 | chat-bots-panel | - | - | `wait Message archive ; key Escape ; wait Enter type ; key Tab ; wait Up/Down Move` | 140x40 | settled | desktop/30-chat-bots-panel.png | - |
| 31 | chat-menu-conversations | - | - | `wait Message hello ; key Escape ; wait Enter type ; key C-p ; wait Commands ; type c ; wait /c ; type o ; wait /co ; type n ; wait /con ; type v ; wait standup` | 140x40 | settled | desktop/31-chat-menu-conversations.png | - |
| 32 | chat-typing | - | - | `wait Message archive ; type h ; wait ❯ h` | 140x40 | settled | desktop/32-chat-typing.png | - |
| 33 | chat-sending | - | - | `wait Message archive ; pause 1 ; type h ; wait ❯ h ; type i ; wait ❯ hi ; key Enter ; nosettle` | 140x40 | nosettle | desktop/33-chat-sending.png | - |
| 34 | chat-working | - | - | `wait Message archive ; pause 1 ; type h ; wait ❯ h ; type i ; wait ❯ hi ; key Enter ; nosettle` | 140x40 | nosettle | desktop/34-chat-working.png | - |
| 35 | chat-unanswered | - | - | `wait is the release ready?` | 140x40 | settled | desktop/35-chat-unanswered.png | - |
| 36 | chat-parked | - | - | `wait Ship the release?` | 140x40 | settled | desktop/36-chat-parked.png | - |
| 37 | chat-failed | - | - | `wait failed: executor exited 1` | 140x40 | settled | desktop/37-chat-failed.png | - |
| 38 | chat-redacted | - | - | `wait [redacted` | 140x40 | settled | desktop/38-chat-redacted.png | - |
| 39 | chat-earlier-newer | - | - | `wait Message archive ; key Escape ; key PPage ; key PPage ; wait Retro theme of the sprint` | 140x40 | settled | desktop/39-chat-earlier-newer.png | - |
| 40 | overlay-approval | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks` | 140x40 | settled | desktop/40-overlay-approval.png | - |
| 41 | overlay-question | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks` | 140x40 | settled | desktop/41-overlay-question.png | - |
| 42 | overlay-typing | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key t ; wait Review answer ; type yes ; wait > yes ; pause 1 ; key Enter ; wait Change answer ; pause 1 ; key Enter ; wait Sent your answer` | 140x40 | settled | desktop/42-overlay-typing.png | - |
| 43 | overlay-sending | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW ; key Enter ; wait Sending` | 140x40 | settled | desktop/43-overlay-sending.png | - |
| 44 | overlay-refused | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW ; key Enter ; wait not-approved` | 140x40 | settled | desktop/44-overlay-refused.png | - |
| 45 | overlay-gone | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; wait 30 expired questions` | 80x32 | settled | desktop/45-overlay-gone.png | - |
| 46 | overlay-grant-row | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; wait Approve and stop asking for post` | 140x40 | settled | desktop/46-overlay-grant-row.png | - |
| 47 | overlay-grant-confirm | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; wait Approve and stop asking for post ; pause 1 ; key 2 ; wait REVIEW ; pause 1 ; key Enter ; wait Enter confirms` | 140x40 | settled | desktop/47-overlay-grant-confirm.png | - |
| 48 | inbox-approved | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW ; key Enter ; wait Approved once for` | 140x40 | settled | desktop/48-inbox-approved.png | - |
| 49 | inbox-denied | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key n ; wait REVIEW ; key Enter ; wait Denied` | 140x40 | settled | desktop/49-inbox-denied.png | - |
| 50 | inbox-answered | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key t ; wait Review answer ; type yes ; wait > yes ; pause 1 ; key Enter ; wait Change answer ; pause 1 ; key Enter ; wait Sent your answer` | 140x40 | settled | desktop/50-inbox-answered.png | - |
| 51 | inbox-expired-note | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; wait 30 expired questions` | 80x32 | settled | desktop/51-inbox-expired-note.png | - |
| 52 | palette | - | - | `wait Message archive ; key Escape ; key / ; wait Commands` | 140x40 | settled | desktop/52-palette.png | - |
| 53 | palette-filter | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type r ; wait /r ; type u ; wait /ru ; type n ; wait /run ; key Enter ; wait Send bots run` | 140x40 | settled | desktop/53-palette-filter.png | - |
| 54 | palette-confirm-panel | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type r ; wait /r ; type u ; wait /ru ; type n ; wait /run ; key Enter ; wait Send bots run` | 140x40 | settled | desktop/54-palette-confirm-panel.png | - |
| 55 | palette-confirm-compact | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type r ; wait /r ; type u ; wait /ru ; type n ; wait /run ; key Enter ; wait Send bots run` | 140x12 | settled | desktop/55-palette-confirm-compact.png | - |
| 56 | help-panel | - | - | `wait Message archive ; key Escape ; wait Enter type ; key ? ; wait Alt+N next waiting` | 140x40 | settled | desktop/56-help-panel.png | - |
| 57 | row-filter | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type i ; wait /i ; type s ; wait /is ; type : ; wait /is: ; type n ; wait /is:n ; key Enter ; pause 1 ; wait NEEDS YOU  2` | 140x40 | settled | desktop/57-row-filter.png | - |
| 58 | row-filter-miss | - | - | `wait Message archive ; key Escape ; key / ; wait Commands ; type filter ; wait /filter ; type   ; type zzz ; wait Nothing matches` | 140x40 | settled | desktop/58-row-filter-miss.png | - |
| 59 | detail-wide | - | - | `wait Message archive ; key Escape ; key d ; wait Detail` | 140x40 | settled | desktop/59-detail-wide.png | - |
| 60 | no-row-selected | - | - | `wait No bot in this repository yet.` | 140x40 | settled | desktop/60-no-row-selected.png | - |
| 61 | status-working | - | - | `wait NEEDS YOU  2` | 140x40 | settled | desktop/61-status-working.png | - |
| 62 | status-failure-line | - | - | `wait status failed` | 140x40 | settled | desktop/62-status-failure-line.png | - |
| 63 | status-rerun | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW ; key Enter ; wait Approved once for` | 260x40 | settled | desktop/63-status-rerun.png | - |
| 64 | status-notice | - | - | `wait Message archive ; type h ; wait ❯ h ; type i ; wait ❯ hi ; type <U+200B> ; wait ❯ hi ; pause 1 ; key Enter ; wait Removed` | 140x40 | settled | desktop/64-status-notice.png | - |
| 65 | status-exit-hint | - | - | `wait Message archive ; key Escape ; key C-c ; wait Second Ctrl+C quits ; nosettle` | 140x40 | nosettle | desktop/65-status-exit-hint.png | - |
| 66 | footer-main | - | - | `wait Message archive ; key Escape ; wait Enter type ; key Tab ; wait Up/Down Move` | 140x40 | settled | desktop/66-footer-main.png | - |
| 67 | footer-inbox | - | - | `wait Message archive ; key Escape ; wait Enter type ; key Tab ; wait Up/Down Move` | 140x40 | settled | desktop/67-footer-inbox.png | - |
| 68 | footer-list | - | - | `wait Message archive ; key Escape ; wait Enter type ; key Tab ; wait Enter Open` | 140x40 | settled | desktop/68-footer-list.png | - |
| 69 | footer-overlay | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks` | 140x40 | settled | desktop/69-footer-overlay.png | - |
| 70 | footer-palette | - | - | `wait Message archive ; key Escape ; key / ; wait Commands` | 140x40 | settled | desktop/70-footer-palette.png | - |
| 71 | footer-too-small | - | - | - | 24x7 | settled | desktop/71-footer-too-small.png | - |
| 72 | footer-chat | - | - | `wait Message archive` | 140x40 | settled | desktop/72-footer-chat.png | - |
| 73 | footer-help | - | - | `wait Message archive ; key Escape ; wait Enter type ; key ? ; wait Alt+N next waiting` | 140x40 | settled | desktop/73-footer-help.png | - |
| 74 | narrow | - | - | `wait Message archive` | 100x30 | settled | desktop/74-narrow.png | - |
| 75 | wide | - | - | `wait NEEDS YOU  2` | 140x40 | settled | desktop/75-wide.png | - |
| 76 | floor-too-small | - | - | - | 23x8 | settled | desktop/76-floor-too-small.png | - |
| 77 | tight-activity | - | - | `wait Message archive` | 24x8 | settled | desktop/77-tight-activity.png | - |
| 78 | tight-inbox | - | - | `wait Message archive` | 24x8 | settled | desktop/78-tight-inbox.png | - |
| 79 | tight-routines | - | - | `wait Message archive` | 24x8 | settled | desktop/79-tight-routines.png | - |
| 80 | tight-chat | - | - | `wait Message archive` | 24x8 | settled | desktop/80-tight-chat.png | - |
| 81 | no-color | - | `NO_COLOR=1` | `wait Message archive` | 140x40 | settled | desktop/81-no-color.png | - |
| 82 | term-dumb | - | `TERM=dumb` | `wait Message archive` | 140x40 | settled | desktop/82-term-dumb.png | - |
| 83 | ascii-activity | `--ascii` | - | `wait Message archive` | 140x40 | settled | desktop/83-ascii-activity.png | - |
| 84 | ascii-inbox | `--ascii` | - | `wait Message archive` | 140x40 | settled | desktop/84-ascii-inbox.png | - |
| 85 | ascii-routines | `--ascii` | - | `wait Message archive` | 140x40 | settled | desktop/85-ascii-routines.png | - |
| 86 | ascii-chat | `--ascii` | - | `wait Message archive` | 140x40 | settled | desktop/86-ascii-chat.png | - |
| 87 | ascii-overlay | `--ascii` | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks` | 140x40 | settled | desktop/87-ascii-overlay.png | - |
| 88 | welcome-one-bot | - | - | `wait 1 bot ready` | 140x40 | settled | desktop/88-welcome-one-bot.png | - |
| 89 | chat-held | - | - | `wait not a bot in this repository` | 140x40 | settled | desktop/89-chat-held.png | - |
| 90 | chat-notice-row | - | - | `wait Message hello ; pause 1 ; type h ; wait ❯ h ; type i ; wait ❯ hi ; pause 1 ; key Enter ; wait Enter sends it again` | 140x40 | settled | desktop/90-chat-notice-row.png | - |
| 91 | chat-start | - | - | `wait Message archive` | 140x40 | settled | desktop/91-chat-start.png | - |
| 93 | chat-markdown | - | - | `wait fn cache_key` | 140x40 | settled | desktop/93-chat-markdown.png | - |
| 94 | chat-selection | - | - | `wait what changed on main since yesterday?` | 140x40 | settled | desktop/94-chat-selection.png | - |
| 95 | chat-jump-to-bottom | - | - | `wait Message archive ; key Escape ; wait Enter type ; pause 1 ; key PgUp ; wait Jump to bottom` | 140x40 | settled | desktop/95-chat-jump-to-bottom.png | - |
| 96 | chat-fields-docked | - | - | `wait Message archive ; key Escape ; key d ; wait Detail` | 140x40 | settled | desktop/96-chat-fields-docked.png | - |
| 97 | chat-history-search | - | - | `wait Message hello ; key Escape ; wait Enter type ; key Enter ; wait ❯ ; pause 1 ; key C-r ; wait history: ; type m ; wait history: m ; type a ; wait history: ma ; type i ; wait history: mai ; type n ; wait history: main` | 140x40 | settled | desktop/97-chat-history-search.png | - |
| 98 | chat-transcript-search | - | - | `wait Message hello ; key Escape ; wait Enter type ; pause 1 ; key C-f ; wait search: ; type m ; wait search: m ; type a ; wait search: ma ; type i ; wait search: mai ; type n ; wait search: main` | 140x40 | settled | desktop/98-chat-transcript-search.png | - |
| 99 | chat-transcript-viewer | - | - | `wait Message hello ; key Escape ; wait Enter type ; pause 1 ; key C-o ; wait Esc/Ctrl+O close` | 140x40 | settled | desktop/99-chat-transcript-viewer.png | - |
| 130 | mockup-1-main-screen | - | `TZ=UTC` | `wait Message archive ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key Escape ; pause 0.5 ; key C-Left ; pause 0.5 ; key C-Left ; wait Archived 18 files ; key Enter ; pause 0.5 ; type Summarize the canary results when ready.` | 100x28 | settled | desktop/130-mockup-1-main-screen.png | - |
| 131 | mockup-2-pinned-question | - | `TZ=UTC` | `wait Message archive ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key Escape ; pause 0.5 ; key Enter ; pause 0.5 ; type Ship it once the canary is green. ; pause 0.5 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW` | 100x28 | settled | desktop/131-mockup-2-pinned-question.png | - |
| 132 | mockup-3-bots-panel | - | `TZ=UTC` | `wait Message archive ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key Escape ; pause 0.5 ; key C-Left ; pause 0.5 ; key C-Left ; wait Archived 18 files ; key Tab ; wait Up/Down Move ; key Up ; pause 1 ; wait Last run failed` | 100x26 | settled | desktop/132-mockup-3-bots-panel.png | - |
| 133 | mockup-4-run-detail | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; wait 30 expired questions ; pause 1 ; key C-p ; wait Commands ; type f ; wait /f ; type a ; wait /fa ; type i ; wait /fai ; type l ; wait /fail ; key Enter ; wait WHAT HAPPENED` | 100x27 | settled | desktop/133-mockup-4-run-detail.png | - |
| 134 | readme-bot-page | - | `TZ=UTC` | `wait Message archive ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key Escape ; pause 0.5 ; key C-Left ; pause 0.5 ; key C-Left ; wait All 18 checksums matched ; pause 1` | 100x24 | settled | desktop/134-readme-bot-page.png | - |
| 135 | readme-pinned-question | - | `TZ=UTC` | `wait Message archive ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1 ; key y ; wait REVIEW` | 100x24 | settled | desktop/135-readme-pinned-question.png | - |

### Terminal screen, phone grids

| Shot | State | Args | Env | Steps | Size | Settle | Mobile |
|---|---|---|---|---|---|---|---|
| 01 | phone-activity | - | - | `wait Message archive` | 46x36 | settled | mobile/01-phone-activity.png |
| 02 | phone-inbox | - | - | `wait Message archive` | 46x36 | settled | mobile/02-phone-inbox.png |
| 03 | phone-routines | - | - | `wait No bot in this repository yet.` | 46x36 | settled | mobile/03-phone-routines.png |
| 04 | phone-chat | - | - | `wait what changed on main since yesterday?` | 46x36 | settled | mobile/04-phone-chat.png |
| 05 | phone-approval | - | - | `wait Message archive ; pause 1 ; key M-n ; wait digest asks ; pause 1 ; key M-n ; wait hello asks ; pause 1` | 46x36 | settled | mobile/05-phone-approval.png |
| 06 | phone-typing | - | - | `wait Message archive ; type h ; wait ❯ h` | 46x36 | settled | mobile/06-phone-typing.png |
| 07 | phone-empty | - | - | `wait No bot in this repository yet.` | 46x36 | settled | mobile/07-phone-empty.png |
| 08 | wide-activity | - | - | `wait Message archive` | 92x12 | settled | mobile/08-wide-activity.png |
| 09 | wide-inbox | - | - | `wait Message archive` | 92x12 | settled | mobile/09-wide-inbox.png |
| 10 | wide-routines | - | - | `wait No bot in this repository yet.` | 92x12 | settled | mobile/10-wide-routines.png |
| 11 | wide-chat | - | - | `wait cache bump.` | 92x12 | settled | mobile/11-wide-chat.png |
| 12 | wide-approval | - | - | `wait Message archive ; pause 1 ; key M-n ; wait 1 of 2 ; pause 1 ; key M-n ; wait 2 of 2 ; pause 1` | 92x12 | settled | mobile/12-wide-approval.png |
| 13 | wide-typing | - | - | `wait Message archive ; type h ; wait ❯ h` | 92x12 | settled | mobile/13-wide-typing.png |
| 14 | wide-empty | - | - | `wait No bot in this repository yet.` | 92x12 | settled | mobile/14-wide-empty.png |
| 15 | phone-start | - | - | `wait Message archive` | 46x36 | settled | mobile/15-phone-start.png |
| 16 | wide-start | - | - | `wait Message archive` | 92x12 | settled | mobile/16-wide-start.png |
