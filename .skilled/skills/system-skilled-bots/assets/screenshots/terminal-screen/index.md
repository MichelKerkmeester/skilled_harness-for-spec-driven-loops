---
title: "Terminal screen captures"
description: "The current captures of the bots-ui terminal screen, with the tree, the binary version, the font and the time they were taken."
trigger_phrases:
  - "terminal screen captures"
  - "bots ui screenshots"
  - "bots ui terminal captures"
importance_tier: "normal"
contextType: "reference"
version: 1.7.0.0
---

# Terminal screen captures

Every picture of the terminal screen in the published set, and how each one was taken.

## 1. OVERVIEW

### Purpose

This page records the current captures of the bots-ui terminal screen: the tree and binary they came from, how each shot was driven and where its picture lives.

### Usage

Open a picture from the tables below, or `contact-sheet.html` to see every frame on one page. Retake the set with the capture harness after a change the screen draws differently.

### Run record

Head: 5d58342a53df208fe4c035e5edea3254ddc43652 for the 61 pictures retaken with the narrow layout and the new reply mark; 4df28a94b3ec154f8bce64d3644f16ce2ccbf07c for the rest
tree: clean
bots-ui: bots-ui 0.1.0 contract 2, release build sha256 6029834bb018fdc5ea2e228154148de332faaa56ad6149891e5d1018ba4ddb84 for the retaken pictures; 2e86f275ee007383a2dd439ceed4948cdcf7e781b0b6e95432018cda34036e5e for the rest
taken: 2026-12-12, one headless run of the desktop set from 21:27 to 21:31 UTC and the phone set at 21:31 UTC, with shots 52, 55, 77 to 81, 94, 102 and 103 retaken from the same binary after their waits and expected text were fitted to the one-screen layout, and shots 118 and 119 added in two more runs; 2026-12-12, one more headless run of both sets from 23:20 to 23:23 UTC on the later binary, with shots 102 and 103 retaken from the harness folder, of which the 61 pictures this change draws differently were kept
font: JetBrainsMono Nerd Font 15, line height 1.33, the fallbacks Menlo, Apple Symbols, Arial Unicode and Apple Color Emoji
window: skipped

A later headless run retook shots 27, 118, 119, 120 and 121 and added shot 122, all with `capture.sh --no-window` on 2026-12-13 from the release build of `7582690e1c7` (shots 119 and 122 from that build plus the folded-ask fix committed after it), for the screen without tabs: one status bar with `Tab bots` in place of the page's own hint line, a page title of the bot, its state word and when that state began with `Alt+N next waiting` at its right, the schedule line under it, and a page that holds only the shown bot's own turns. Shot 122 shows `digest`'s page while the fixture CLI answers every transcript read with `hello`'s conversation: the page refuses the other bot's turns and says why, rather than drawing them. Shots 118 and 119 start from the scenario `inbox=fresh-expiry`, which moves the fixture's expiry past the real clock so the card can arm and send. Every other picture still shows the tabbed screen until the full retake.

A third headless run retook shots 27, 115, 118, 119, 120, 121 and 122 and added shots 123, 124 and 125, all with `capture.sh --no-window` on 2026-12-13 from the release build of `06e9ac92acc` (bots-ui 0.1.0 contract 2, sha256 c69b216e5db70df270863b690dbd5d328d8ac1e769c1dd1515951da5445f6987). Every page now ends its schedule line on `e edit · p pause`, which open the bot's `BOT.md` in the editor and the pause confirm line. Shot 115 lists the two waiting questions ahead of the panel filters whose words also open with `answer`. Shot 123 opens the settings sheet from the menu, the flags the screen started with and the flag that changes each. Shot 124 narrows the bots panel to `is:needs`, named on the panel title with the count it hides, and the bar offers `Esc clear filter`. Shot 125 types `ask @zz x` into the menu, and the menu keeps the line and says in red that no bot is named `@zz`, so nothing was sent. The fixture checkout is not a git repository, so no shot draws the header's branch.

A fourth headless run retook shots 27, 115 and 118 to 125 and added shot 126, all with `capture.sh --no-window` on 2026-12-13 from the release build of `b37f3dd5421` (bots-ui 0.1.0 contract 2, sha256 8dee31ac658585a711526d46b5639224fd63b89ee1a158c4a85a00cce08379c5, clean tree). The page title's `Alt+N next waiting`, the schedule line's `e edit · p pause` and the composer's rule now end on one column. Shot 118 lists every reply on the armed card, because the card fits. Shot 121 starts from the scenario `show=file:show-hello.json`, so `hello`'s timeline lands and the question card draws on the stacked page; the fixture's item has expired, so the card says `expired` and offers no key to answer it. Shot 126 is the same stacked page with no timeline read, where the folded ask row above the composer names the question at 80 columns.

A fifth headless run on 2026-12-13 retook all eleven shots with `capture.sh --no-window` from the release build of `1412b1b006a` (bots-ui 0.1.0 contract 2, sha256 727fd6440be4e468fc09133114138555a6f4ceb080fa92750a66a74f6629e3ac, clean tree). Only shot 121 drew differently, so only it was replaced; the other ten differed only in where the terminal's cursor rested. Shot 121 now starts from `show=file:show-hello-live.json inbox=fresh-expiry`, a timeline payload in the harness whose question expires in 2099, so the card on the stacked page is live and offers `Alt+N → answer`.

A sixth headless run on 2026-12-13 retook all eleven shots with `capture.sh --no-window` from the release build of `a034dbc58a9` (bots-ui 0.1.0 contract 2, sha256 d529d24ddb82752806881a5075a288c5e62a6b0d0a390f57cfa279fd26cb38a8, clean tree). Only shot 121 drew differently, so only it was replaced; shots 118, 119 and 125 differed only in the read age and where the terminal's cursor rested. Shot 121 now starts from `show=fresh-file:show-hello.json inbox=fresh-expiry`: the capture shim serves the crate's timeline payload with its expiry moved to 40 minutes and 30 seconds after the read, so the live card on the stacked page reads `expires in 40m`, as the mockup shows, on any day it is taken.

A seventh headless run on 2026-12-13 retook eleven shots with `capture.sh --no-window` from the release build of `618c5ce3bfe` (bots-ui 0.1.0 contract 2, sha256 4df048dc0aafc36b145865afc20328c6f3d775a48e93d201898108cb5400063a, clean tree): desktop 81 and 82, and phone 06, 08 to 14 and 16. Each was compared, text and styles, against the same shot taken from the build before the fix, and only these drew differently. Shots 81 and 82 no longer draw the page title's bot name or the welcome heading in reverse video, because at sixteen colours and in mono only the selection is reversed. Shot 06 drops `Esc all bots` from the stacked strip, since Esc there leaves the message box first. Shots 08 to 14 and 16 set the page title on a short screen's rule at the width the rule leaves, so `Alt+N next waiting` draws whole; they also show the page title the tabs removal brought, which the phone set had not been retaken for. The other shots that draw under 100 columns or at a short height (55, 71, 74, 76 to 80, 120, 121 and 126, and phone 01 to 05, 07 and 15) drew the same and were not replaced.

A headless run on 2026-12-16 retook the shots that show the page’s fold, a question card or the run-detail sheet, all with `capture.sh --no-window` from the release build of `a647a0a7b4a` in a working tree with the withdrawn-state and success-line changes: desktop 118, 119, 127 and 128, and phone 05 and 12. The fold now counts withdrawn questions beside expired ones, a withdrawn card reads `Withdrawn` with its cause and takes no answer, and the run-detail sheet draws the `since approval` success row. No shot was taken from a window.

A further headless run on 2026-12-13 added shots 127, 128 and 129 with `capture.sh --no-window` from the release build of `58610f9818e` (bots-ui 0.1.0 contract 2, sha256 9e2bfd3bd477fa88cc61ea3419740cb15b43f568cd2a121adf2e1bcbc3756e47, clean tree). All three start from `show=fresh-file:show-hello-expired.json inbox=fresh-expiry`, a timeline of `hello` that holds its runs, its open question and thirty expired questions, and pick `hello` on the stacked page at 80x24. Shot 127 shows the thirty expired questions folded into one line, `▸ 30 expired questions · Ctrl+P expired shows them`, beside the live card. Shot 128 types `fail` into the menu and opens the failed run's detail on the sheet, read from the fixture CLI's `runs show`: its reason, when it started, what it cost and its steps. Shot 129 adds `grants=fresh-file:grants.json`, types `rev` and presses `Enter` once, so the menu holds the revoke confirm line and nothing is revoked. This change draws nothing differently on the published shots: shots 52, 114, 121 and 123, retaken from this build and from the build before it, came out with the same text and the same colour codes. Those three were taken before the merge through the old bot picker, which the screen no longer has; their rows now name the route shot 126 takes from the bots panel, a route not yet re-run for these three.

This set retakes every frame for the one-screen layout: the grouped bots panel down the left, with its Needs you, Failed and folded Done groups, beside the shown surface or the bot page, and a header line in place of the tab strip. The bot page draws its schedule line under the title and a waiting question as a card in its timeline. Every picture is a headless capture with `--no-window`; none is a photograph of a real window. All 129 pictures kept from the last set, 113 desktop and 16 phone, changed, the two new ones are 118 and 119, and shot 21, the tab strip, is gone with its picture because the screen no longer draws a tab strip. The set is dark only, the one theme the screen draws, so shots 92 and 104 stay out of the shot list. The screen inside the harness's tmux draws at truecolor, so each colour shows as the hex the sheet names. The reply mark is a plain white `●`, which every face of the renderer holds, so it draws in the cell's own ink as a terminal draws it.

Folders: `desktop/` and `mobile/`. A capture goes in `mobile/` when its grid is a phone grid, otherwise in `desktop/`. A real-window shot, when a set takes one, sits in `desktop/` too, with a `window-` filename prefix. This set took no window shots, so the Window column is `-` throughout.

The screen opens on the Chat tab with the input focused, so every Activity, Inbox and Routines shot switches tab first with `Alt+1` to `Alt+3` (`key M-1` in the Steps column). A Chat shot that needs the bot `hello` leaves the input with `Esc`, waits for the reads to land, gives the bots panel the keys with `Tab`, moves to `hello` with `Down` and opens its page with `Enter`. Shots 23, 24, 26 and 28 show the welcome block for loading, a refused read, a ready bot and no bot. Shot 29, chat-no-bot, stays gone: start-up always chooses a bot, so the screen does not reach it. A typed line that is sent types one character per step, because the screen reads a fast burst of characters as a paste and holds the `Enter` after it. In Steps, `<Esc>` stands for the escape byte of a mouse report and `<U+200B>` for a zero-width space.

Shot 56 leaves the input with `Esc` and waits for it to read `Enter to type` before it presses `?`, so the help panel lists the keys of the Chat tab at rest, `Alt+S health` among them. A `?` pressed while the input is typing lists the typing keys first.

Shots 97 to 103 cover the input and transcript work: the history search (`Ctrl+R`), the transcript search with its matches (`Ctrl+F`), the transcript viewer (`Ctrl+O`), the earlier-messages line naming the newest operator line above the window while scrolled, the dim queued line under a working send and the `@` file list open and narrowed. The `@` file list lists the folder the screen was started in, which for this set is the capture harness's own folder, so its paths are the harness files. The external editor hand-off (`Ctrl+G`) leaves the screen for the editor, so it has no shot.

Every picture is drawn on the dark default page.

Shots 105 to 111 draw the six fixture conversations the scenarios lane seeded, one per conversation and one scrolled up in the markdown one. All seven were taken in the same run as the rest. Each serves its conversation as the Chat transcript (`chat-transcript=file:conv-<name>.json`), renamed to the bot the screen opens on, `archive`, because the screen refuses a transcript that names another conversation. Their renderer looks in Arial Unicode and then Apple Color Emoji, so the CJK, the Arabic and the rocket emoji of shot 108 draw. Arabic draws in isolated forms from left to right, which says nothing about a real terminal.

Shot 112 serves a status payload that gives two bots an alias, `daily` for `digest` and `night-owl` for `nightly-report`, so the bots column and the Activity rows draw the alias in place of the id. Shot 113 presses `t` on the Chat tab, which opens the rename prompt for the conversation on screen. The loading shots 01, 06 and 11 hold the merged refresh as well as their own read, because the screen's first full read is one inbox call that names the other surfaces.

Shots 114 to 117 came in with the 2026-12-08 set. Shot 114 opens the health page with `Alt+S` in the default fixture world, where `hello` and `digest` are held by a waiting question and `archive` has a launchd job that is not loaded, so the page draws three blocks and not the calm line. Shot 115 opens the command menu and types `answer`, which leaves the two `answer <bot>: <question>` entries, one for each waiting item. Shots 116 and 117 serve a status payload in which `hello`'s last run failed with `crash (environment)`, as `refresh-failed-ask.json` and `status-failed-ask.json`, which `make-failed-ask.cjs` in the harness folder writes from the fixture CLI's own refresh, the way shot 112's alias payloads are made. With `hello` chosen on the Chat tab the footer offers `a ask` (shot 116), and after `a` the input holds the unsent line `Run 20261125T211304Z-e7d1c0a5 failed: crash (environment). What went wrong?` (shot 117).

Shots 53 to 55 wait for the typed filter as `/r`, `/ru` and `/run`, the way the command menu now echoes it. Shots 77 to 80 expect the tight pane title, because the tight screen has no tab strip to name, and shot 81 expects the panel's `Bots 4`. Shots 102 and 103 were taken with the harness folder as the working folder, so the `@` file list lists the harness files as before. Shot 118 moves to the next waiting bot with `Alt+N` and presses `Enter` once, which arms Approve once on the question card of hello's page. Shot 119 presses `Enter` again, which sends it and leaves the receipt `Approved once` naming the next waiting question. The fixture's item has an expiry in the past, so the armed card reads `expired` at its right edge while it still takes the answer.

The later run retook both sets on the binary that stacks the bots panel above the page under 100 columns, draws the reply mark as `●` and names the bot alone on the composer's frame. Its pictures replaced the 49 desktop pictures whose frame held the old reply mark or the bot icon and the 10 phone pictures whose frame now stacks the panel or draws the new mark. Every other picture of that run differed from the published one only by a read age, a clock time or a temp path, or came out byte-identical, so the published picture was kept. The phone portrait shots at 46x36 draw the panel above the page, and the picks in shots 04 and 06 open the page over it, leaving the shown bot's two lines and `Esc all bots`. The landscape shots at 92x12 draw the page alone, because twelve rows cannot hold the panel and the page. Shots 120 and 121 show the stacked layout at 80x24: the panel above the page at start-up, and the page opened over it after a pick from the bots panel.

An eighth headless run on 2026-12-13 retook both sets with `capture.sh --no-window` from the release build of `12facef2960` (bots-ui 0.1.0 contract 2, sha256 404fb8edcb6a4ecb672eb2b26687a4b6c2b6276ae192a8fad06063622238760f, clean tree), which removes the `b` key and the bot picker. Each shot was compared, text and styles, against the same shot taken from the build before it, and only the pictures that drew differently because of the removal were replaced: desktop 16, 18, 25 to 28, 35 to 38, 52, 56, 62, 65, 66, 70, 86, 89, 93, 116, 119, 120, 122, 124 and 125, and phone 11 and 13. Their status bars drop `b bot`, the help panel lists no `b` row, and the command menu lists no `conversations` entry. Shots 30 and 31 showed the picker and are replaced: shot 30, chat-bots-panel, gives the bots panel the keys and shows `hello`, and shot 31, chat-menu-conversations, opens the command menu on `hello` and filters it to the `conversation` entry `standup: Standup notes`, which is where a named conversation is chosen now. The other pictures differed only by a read age, a spinner frame or reads still landing, or came out the same, and were kept.

Shot 94 sets `TMUX` empty, so the copy goes out as OSC 52 rather than to the capture's own tmux buffer, which no client reads. Its drag starts at column 42 of row 26, where the reply now begins beside the panel.

| Shot | State | Args | Env | Steps | Size | Settle | Emulated | Window |
|---|---|---|---|---|---|---|---|---|
| 01 | activity-loading | - | - | `key M-1 ; wait Bots 4 ; nosettle` | 140x40 | nosettle | desktop/01-activity-loading.png | - |
| 02 | activity-error | - | - | `key M-1` | 140x40 | settled | desktop/02-activity-error.png | - |
| 03 | activity-stale | - | - | `key M-1 ; wait Needs you ; scenario activity=fail ; key r ; wait stale` | 140x40 | settled | desktop/03-activity-stale.png | - |
| 04 | activity-empty | - | - | `key M-1` | 140x40 | settled | desktop/04-activity-empty.png | - |
| 05 | activity-rows | - | - | `key M-1` | 140x40 | settled | desktop/05-activity-rows.png | - |
| 06 | inbox-loading | - | - | `key M-2 ; wait Bots 4 ; nosettle` | 140x40 | nosettle | desktop/06-inbox-loading.png | - |
| 07 | inbox-error | - | - | `key M-2` | 140x40 | settled | desktop/07-inbox-error.png | - |
| 08 | inbox-stale | - | - | `key M-2 ; wait Ship the release? ; scenario inbox=fail ; key r ; wait stale` | 140x40 | settled | desktop/08-inbox-stale.png | - |
| 09 | inbox-empty | - | - | `key M-2` | 140x40 | settled | desktop/09-inbox-empty.png | - |
| 10 | inbox-rows | - | - | `key M-2` | 140x40 | settled | desktop/10-inbox-rows.png | - |
| 11 | routines-loading | - | - | `key M-3 ; wait Bots 4 ; nosettle` | 140x40 | nosettle | desktop/11-routines-loading.png | - |
| 12 | routines-error | - | - | `key M-3` | 140x40 | settled | desktop/12-routines-error.png | - |
| 13 | routines-stale | - | - | `key M-3 ; wait every 6h ; scenario routines=fail ; key r ; wait stale` | 140x40 | settled | desktop/13-routines-stale.png | - |
| 14 | routines-empty | - | - | `key M-3` | 140x40 | settled | desktop/14-routines-empty.png | - |
| 15 | routines-rows | - | - | `key M-3` | 140x40 | settled | desktop/15-routines-rows.png | - |
| 16 | first-run | - | - | `key M-1` | 140x40 | settled | desktop/16-first-run.png | - |
| 17 | header | - | - | `key M-1` | 140x40 | settled | desktop/17-header.png | - |
| 18 | header-status-failed | - | - | `key M-1` | 140x40 | settled | desktop/18-header-status-failed.png | - |
| 19 | header-stale | - | - | `key M-1` | 140x40 | settled | desktop/19-header-stale.png | - |
| 20 | header-listener-down | - | - | `key M-1` | 140x40 | settled | desktop/20-header-listener-down.png | - |
| 22 | banner | - | - | `key M-1` | 140x40 | settled | desktop/22-banner.png | - |
| 23 | chat-loading | - | - | `wait Loading the conversation. ; nosettle` | 140x40 | nosettle | desktop/23-chat-loading.png | - |
| 24 | chat-error | - | - | - | 140x40 | settled | desktop/24-chat-error.png | - |
| 25 | chat-stale | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; scenario chat-transcript=fail ; key r ; wait Messages from the last successful read stay on screen.` | 140x40 | settled | desktop/25-chat-stale.png | - |
| 26 | chat-empty | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 140x40 | settled | desktop/26-chat-empty.png | - |
| 27 | chat-rows | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday?` | 140x40 | settled | desktop/27-chat-rows.png | - |
| 28 | chat-no-bots | - | - | - | 140x40 | settled | desktop/28-chat-no-bots.png | - |
| 30 | chat-bots-panel | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down` | 140x40 | settled | desktop/30-chat-bots-panel.png | - |
| 31 | chat-menu-conversations | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key C-p ; wait Commands ; type c ; type o ; type n ; type v ; wait standup` | 140x40 | settled | desktop/31-chat-menu-conversations.png | - |
| 32 | chat-typing | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter` | 140x40 | settled | desktop/32-chat-typing.png | - |
| 33 | chat-sending | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait is the release ready? ; key Enter ; type h ; wait ❯ h ; type i ; wait ❯ hi ; key Enter ; nosettle` | 140x40 | nosettle | desktop/33-chat-sending.png | - |
| 34 | chat-working | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait is the release ready? ; key Enter ; type h ; wait ❯ h ; type i ; wait ❯ hi ; key Enter ; nosettle` | 140x40 | nosettle | desktop/34-chat-working.png | - |
| 35 | chat-unanswered | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 140x40 | settled | desktop/35-chat-unanswered.png | - |
| 36 | chat-parked | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 140x40 | settled | desktop/36-chat-parked.png | - |
| 37 | chat-failed | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 140x40 | settled | desktop/37-chat-failed.png | - |
| 38 | chat-redacted | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 140x40 | settled | desktop/38-chat-redacted.png | - |
| 39 | chat-earlier-newer | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; type a ; wait ❯ a ; key Enter ; wait 6 messages ; type b ; wait ❯ b ; key Enter ; wait 8 messages ; type c ; wait ❯ c ; key Enter ; wait 10 messages ; type d ; wait ❯ d ; key Enter ; wait 12 messages ; key Escape ; key Up ; key Up ; key Up` | 140x40 | settled | desktop/39-chat-earlier-newer.png | - |
| 40 | overlay-approval | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait Approve once` | 140x40 | settled | desktop/40-overlay-approval.png | - |
| 41 | overlay-question | - | - | `key M-2 ; wait Ship the release? ; key Down ; wait Which channel? ; key Enter ; wait Question` | 140x40 | settled | desktop/41-overlay-question.png | - |
| 42 | overlay-typing | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait Approve once ; key t ; wait type answer ; type ship it` | 140x40 | settled | desktop/42-overlay-typing.png | - |
| 43 | overlay-sending | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait y approve once ; key y ; wait keys locked` | 140x40 | settled | desktop/43-overlay-sending.png | - |
| 44 | overlay-refused | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait y approve once ; key y ; wait not-approved` | 140x40 | settled | desktop/44-overlay-refused.png | - |
| 45 | overlay-gone | - | - | `key M-2 ; wait Ship the release? ; key Down ; key Down ; wait Delete the old runs? ; key Enter ; wait This item is no longer open.` | 140x40 | settled | desktop/45-overlay-gone.png | - |
| 46 | overlay-grant-row | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait Approve and stop asking for post` | 140x40 | settled | desktop/46-overlay-grant-row.png | - |
| 47 | overlay-grant-confirm | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait Approve and stop asking for post ; key 2 ; wait waiting for Enter` | 140x40 | settled | desktop/47-overlay-grant-confirm.png | - |
| 48 | inbox-approved | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait Approve once ; key y ; wait approved ; nosettle` | 140x40 | nosettle | desktop/48-inbox-approved.png | - |
| 49 | inbox-denied | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait n deny ; key n ; wait denied ; nosettle` | 140x40 | nosettle | desktop/49-inbox-denied.png | - |
| 50 | inbox-answered | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait t type ; key t ; wait type answer ; type y ; wait > y ; key Enter ; wait answered ; nosettle` | 140x40 | nosettle | desktop/50-inbox-answered.png | - |
| 51 | inbox-expired-note | - | - | `key M-2 ; wait Ship the release? ; wait Expired items stay listed` | 140x40 | settled | desktop/51-inbox-expired-note.png | - |
| 52 | palette | - | - | `wait Message archive ; key Escape ; key / ; wait Commands` | 140x40 | settled | desktop/52-palette.png | - |
| 53 | palette-filter | - | - | `key Escape ; key / ; wait Commands ; type r ; wait /r ; type u ; wait /ru ; type n ; wait /run` | 140x40 | settled | desktop/53-palette-filter.png | - |
| 54 | palette-confirm-panel | - | - | `key Escape ; key / ; wait Commands ; type r ; wait /r ; type u ; wait /ru ; type n ; wait /run ; key Enter ; wait Send bots run` | 140x40 | settled | desktop/54-palette-confirm-panel.png | - |
| 55 | palette-confirm-compact | - | - | `key Escape ; key / ; wait Commands ; type r ; wait /r ; type u ; wait /ru ; type n ; wait /run ; key Enter` | 140x12 | settled | desktop/55-palette-confirm-compact.png | - |
| 56 | help-panel | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key ?` | 140x40 | settled | desktop/56-help-panel.png | - |
| 57 | row-filter | - | - | `key M-2 ; wait Ship the release? ; key / ; wait Commands ; type f ; wait /f ; type i ; wait /fi ; type l ; wait /fil ; type t ; wait /filt ; type e ; wait /filte ; type r ; wait /filter ; type   ; wait /filter ; type h ; wait /filter h ; type e ; wait /filter he ; type l ; wait /filter hel ; type l ; wait /filter hell ; type o ; wait /filter hello ; key Enter` | 140x40 | settled | desktop/57-row-filter.png | - |
| 58 | row-filter-miss | - | - | `key M-2 ; wait Ship the release? ; key / ; wait Commands ; type f ; wait /f ; type i ; wait /fi ; type l ; wait /fil ; type t ; wait /filt ; type e ; wait /filte ; type r ; wait /filter ; type   ; wait /filter ; type z ; wait /filter z ; type z ; wait /filter zz ; type z ; wait /filter zzz ; key Enter` | 140x40 | settled | desktop/58-row-filter-miss.png | - |
| 59 | detail-wide | - | - | `key M-2 ; wait Ship the release?` | 140x40 | settled | desktop/59-detail-wide.png | - |
| 60 | no-row-selected | - | - | `key M-1` | 140x40 | settled | desktop/60-no-row-selected.png | - |
| 61 | status-working | - | - | `key M-1` | 140x40 | settled | desktop/61-status-working.png | - |
| 62 | status-failure-line | - | - | `key M-1` | 140x40 | settled | desktop/62-status-failure-line.png | - |
| 63 | status-rerun | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait y approve once ; key y ; wait landed Re-run: 40` | 260x40 | settled | desktop/63-status-rerun.png | - |
| 64 | status-notice | - | - | `wait Message archive ; type h ; wait ❯ h ; type i ; wait ❯ hi ; type <U+200B> ; wait ❯ hi ; key Enter` | 140x40 | settled | desktop/64-status-notice.png | - |
| 65 | status-exit-hint | - | - | `key M-1 ; wait Needs you ; key C-c ; nosettle` | 140x40 | nosettle | desktop/65-status-exit-hint.png | - |
| 66 | footer-main | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 140x40 | settled | desktop/66-footer-main.png | - |
| 67 | footer-inbox | - | - | `key M-2` | 140x40 | settled | desktop/67-footer-inbox.png | - |
| 68 | footer-list | - | - | `key M-1` | 140x40 | settled | desktop/68-footer-list.png | - |
| 69 | footer-overlay | - | - | `key M-2 ; wait Ship the release? ; key Enter` | 140x40 | settled | desktop/69-footer-overlay.png | - |
| 70 | footer-palette | - | - | `key Escape ; key /` | 140x40 | settled | desktop/70-footer-palette.png | - |
| 71 | footer-too-small | - | - | - | 24x7 | settled | desktop/71-footer-too-small.png | - |
| 72 | footer-chat | - | - | `wait Message archive` | 140x40 | settled | desktop/72-footer-chat.png | - |
| 73 | footer-help | - | - | `key Escape ; key ?` | 140x40 | settled | desktop/73-footer-help.png | - |
| 74 | narrow | - | - | `key M-1` | 100x30 | settled | desktop/74-narrow.png | - |
| 75 | wide | - | - | `key M-1` | 140x40 | settled | desktop/75-wide.png | - |
| 76 | floor-too-small | - | - | - | 23x8 | settled | desktop/76-floor-too-small.png | - |
| 77 | tight-activity | - | - | `key M-1` | 24x8 | settled | desktop/77-tight-activity.png | - |
| 78 | tight-inbox | - | - | `key M-2` | 24x8 | settled | desktop/78-tight-inbox.png | - |
| 79 | tight-routines | - | - | `key M-3` | 24x8 | settled | desktop/79-tight-routines.png | - |
| 80 | tight-chat | - | - | - | 24x8 | settled | desktop/80-tight-chat.png | - |
| 81 | no-color | - | `NO_COLOR=1` | `key M-1` | 140x40 | settled | desktop/81-no-color.png | - |
| 82 | term-dumb | - | `TERM=dumb` | `key M-1` | 140x40 | settled | desktop/82-term-dumb.png | - |
| 83 | ascii-activity | `--ascii` | - | `key M-1` | 140x40 | settled | desktop/83-ascii-activity.png | - |
| 84 | ascii-inbox | `--ascii` | - | `key M-2` | 140x40 | settled | desktop/84-ascii-inbox.png | - |
| 85 | ascii-routines | `--ascii` | - | `key M-3` | 140x40 | settled | desktop/85-ascii-routines.png | - |
| 86 | ascii-chat | `--ascii` | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 140x40 | settled | desktop/86-ascii-chat.png | - |
| 87 | ascii-overlay | `--ascii` | - | `key M-2 ; wait Ship the release? ; key Enter` | 140x40 | settled | desktop/87-ascii-overlay.png | - |
| 88 | welcome-one-bot | - | - | - | 140x40 | settled | desktop/88-welcome-one-bot.png | - |
| 89 | chat-held | - | - | `wait not a bot in this repository ; key Escape` | 140x40 | settled | desktop/89-chat-held.png | - |
| 90 | chat-notice-row | - | - | `wait Message archive ; type h ; wait ❯ h ; type i ; wait ❯ hi ; key Enter` | 140x40 | settled | desktop/90-chat-notice-row.png | - |
| 91 | chat-start | - | - | `wait Message archive` | 140x40 | settled | desktop/91-chat-start.png | - |
| 93 | chat-markdown | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait fn cache_key` | 140x40 | settled | desktop/93-chat-markdown.png | - |
| 94 | chat-selection | - | `SSH_CONNECTION=shot TMUX=` | `wait Three merges ; type <Esc>[<0;42;26M ; type <Esc>[<32;70;26M ; type <Esc>[<32;95;26M ; type <Esc>[<0;95;26m` | 140x40 | settled | desktop/94-chat-selection.png | - |
| 95 | chat-jump-to-bottom | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; type a ; wait ❯ a ; key Enter ; wait 6 messages ; type b ; wait ❯ b ; key Enter ; wait 8 messages ; type c ; wait ❯ c ; key Enter ; wait 10 messages ; type d ; wait ❯ d ; key Enter ; wait 12 messages ; key Escape ; key PgUp` | 140x40 | settled | desktop/95-chat-jump-to-bottom.png | - |
| 96 | chat-fields-docked | - | - | `wait Message archive ; key Escape ; key d ; wait Detail` | 140x40 | settled | desktop/96-chat-fields-docked.png | - |
| 97 | chat-history-search | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; wait Enter send ; key C-r ; wait history: ; type m ; wait history: m ; type a ; wait history: ma ; type i ; wait history: mai ; type n ; wait history: main` | 140x40 | settled | desktop/97-chat-history-search.png | - |
| 98 | chat-transcript-search | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; wait Enter send ; key C-f ; wait search: ; type m ; wait search: m ; type a ; wait search: ma ; type i ; wait search: mai ; type n ; wait search: main ; key Enter` | 140x40 | settled | desktop/98-chat-transcript-search.png | - |
| 99 | chat-transcript-viewer | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; wait Enter send ; key C-o` | 140x40 | settled | desktop/99-chat-transcript-viewer.png | - |
| 100 | chat-sticky-header | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; wait Enter send ; type a ; wait ❯ a ; key Enter ; wait 6 messages ; type b ; wait ❯ b ; key Enter ; wait 8 messages ; key Escape ; key Up ; key Up ; key Up ; key Up` | 140x24 | settled | desktop/100-chat-sticky-header.png | - |
| 101 | chat-queued | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait is the release ready? ; key Enter ; type h ; wait ❯ h ; type i ; wait ❯ hi ; key Enter ; wait hello · working ; type t ; wait ❯ t ; type h ; wait ❯ th ; type a ; wait ❯ tha ; type n ; wait ❯ than ; type k ; wait ❯ thank ; type s ; wait ❯ thanks ; key Enter ; nosettle` | 140x40 | nosettle | desktop/101-chat-queued.png | - |
| 102 | chat-file-list | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; wait Enter send ; type @ ; wait Enter insert` | 140x40 | settled | desktop/102-chat-file-list.png | - |
| 103 | chat-file-list-narrowed | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter ; wait Enter send ; type @ ; wait Enter insert ; type s ; wait ❯ @s ; type t ; wait ❯ @st ; type a ; wait ❯ @sta ; type t ; wait ❯ @stat` | 140x40 | settled | desktop/103-chat-file-list-narrowed.png | - |
| 105 | chat-fixture-markdown-every-block | - | - | `wait Message archive` | 140x40 | settled | desktop/105-chat-fixture-markdown-every-block.png | - |
| 106 | chat-fixture-code-languages | - | - | `wait Message archive` | 140x40 | settled | desktop/106-chat-fixture-code-languages.png | - |
| 107 | chat-fixture-long-wrapped | - | - | `wait Message archive` | 140x40 | settled | desktop/107-chat-fixture-long-wrapped.png | - |
| 108 | chat-fixture-cjk-and-emoji | - | - | `wait Message archive` | 140x40 | settled | desktop/108-chat-fixture-cjk-and-emoji.png | - |
| 109 | chat-fixture-failed-turn | - | - | `wait Message archive` | 140x40 | settled | desktop/109-chat-fixture-failed-turn.png | - |
| 110 | chat-fixture-empty-reply | - | - | `wait Message archive` | 140x40 | settled | desktop/110-chat-fixture-empty-reply.png | - |
| 111 | chat-fixture-markdown-earlier | - | - | `wait archive · 6 messages ; key Escape ; key PPage ; key PPage` | 140x40 | settled | desktop/111-chat-fixture-markdown-earlier.png | - |
| 112 | activity-aliases | - | - | `wait Message archive ; key M-1` | 140x40 | settled | desktop/112-activity-aliases.png | - |
| 113 | chat-rename-prompt | - | - | `wait Message archive ; key Escape ; key t` | 140x40 | settled | desktop/113-chat-rename-prompt.png | - |
| 114 | health-page | - | - | `wait Message archive ; key Escape ; key M-s ; wait Health` | 140x40 | settled | desktop/114-health-page.png | - |
| 115 | palette-answer-entry | - | - | `key Escape ; key / ; wait Commands ; type a ; wait /a ; type n ; wait /an ; type s ; wait /ans ; type w ; wait /answ ; type e ; wait /answe ; type r ; wait /answer` | 140x40 | settled | desktop/115-palette-answer-entry.png | - |
| 116 | chat-failed-ask-footer | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday?` | 140x40 | settled | desktop/116-chat-failed-ask-footer.png | - |
| 117 | chat-failed-ask-draft | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait a ask ; key a` | 140x40 | settled | desktop/117-chat-failed-ask-draft.png | - |
| 118 | card-armed | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key M-n ; wait hello asks ; pause 1 ; key Enter ; wait armed` | 140x40 | settled | desktop/118-card-armed.png | - |
| 119 | card-receipt | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key M-n ; wait hello asks ; pause 1 ; key Enter ; wait armed ; key Enter ; wait Approved once` | 140x40 | settled | desktop/119-card-receipt.png | - |
| 120 | stacked-list | - | - | `wait Message archive ; key Escape ; wait Enter to type` | 80x24 | settled | desktop/120-stacked-list.png | - |
| 121 | stacked-page | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday?` | 80x24 | settled | desktop/121-stacked-page.png | - |
| 122 | bot-page-digest | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Down ; wait digest  Needs you ; key Enter ; wait digest  Needs you` | 140x40 | settled | desktop/122-bot-page-digest.png | - |
| 123 | settings-sheet | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key / ; wait Commands ; type s ; wait /s ; type e ; wait /se ; type t ; wait /set ; key Enter ; wait Settings` | 140x40 | settled | desktop/123-settings-sheet.png | - |
| 124 | panel-filter-needs | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key / ; wait Commands ; type i ; wait /i ; type s ; wait /is ; type : ; wait /is: ; type n ; wait /is:n ; key Enter ; wait is:needs` | 140x40 | settled | desktop/124-panel-filter-needs.png | - |
| 125 | ask-refusal | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key / ; wait Commands ; type a ; wait /a ; type s ; wait /as ; type k ; wait /ask ; key Space ; type @ ; wait /ask @ ; type z ; wait /ask @z ; type z ; wait /ask @zz ; key Space ; type x ; wait /ask @zz x ; key Enter ; wait no bot named` | 140x40 | settled | desktop/125-ask-refusal.png | - |
| 126 | stacked-page-ask | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday?` | 80x24 | settled | desktop/126-stacked-page-ask.png | - |
| 127 | page-expired-group | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key M-n ; wait hello asks ; pause 1 ; wait 30 expired questions` | 80x24 | settled | desktop/127-page-expired-group.png | - |
| 128 | run-detail-sheet | - | - | `wait Message archive ; key Escape ; wait Enter to type ; key M-n ; wait hello asks ; pause 1 ; wait 30 expired questions ; key C-p ; wait Commands ; type f ; wait /f ; type a ; wait /fa ; type i ; wait /fai ; type l ; wait /fail ; key Enter ; wait since approval` | 80x24 | settled | desktop/128-run-detail-sheet.png | - |
| 129 | revoke-confirm | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait 30 expired questions ; key C-p ; wait Commands ; type r ; wait /r ; type e ; wait /re ; type v ; wait /rev ; key Enter ; wait Revoke grant` | 80x24 | settled | desktop/129-revoke-confirm.png | - |

Phone shots were taken in the same run from the same binary. They sit at 46x36 in portrait and 92x12 in landscape.

| Shot | State | Args | Env | Steps | Size | Settle | Mobile |
|---|---|---|---|---|---|---|---|
| 01 | phone-activity | - | - | `key M-1` | 46x36 | settled | mobile/01-phone-activity.png |
| 02 | phone-inbox | - | - | `key M-2` | 46x36 | settled | mobile/02-phone-inbox.png |
| 03 | phone-routines | - | - | `key M-3` | 46x36 | settled | mobile/03-phone-routines.png |
| 04 | phone-chat | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 46x36 | settled | mobile/04-phone-chat.png |
| 05 | phone-approval | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait Approve once` | 46x36 | settled | mobile/05-phone-approval.png |
| 06 | phone-typing | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait what changed on main since yesterday? ; key Enter` | 46x36 | settled | mobile/06-phone-typing.png |
| 07 | phone-empty | - | - | `key M-1` | 46x36 | settled | mobile/07-phone-empty.png |
| 08 | wide-activity | - | - | `key M-1` | 92x12 | settled | mobile/08-wide-activity.png |
| 09 | wide-inbox | - | - | `key M-2` | 92x12 | settled | mobile/09-wide-inbox.png |
| 10 | wide-routines | - | - | `key M-3` | 92x12 | settled | mobile/10-wide-routines.png |
| 11 | wide-chat | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter` | 92x12 | settled | mobile/11-wide-chat.png |
| 12 | wide-approval | - | - | `key M-2 ; wait Ship the release? ; key Enter ; wait Approve once` | 92x12 | settled | mobile/12-wide-approval.png |
| 13 | wide-typing | - | - | `wait Message archive ; key Escape ; wait Enter type ; wait 2 need you ; pause 1 ; key Tab ; wait Tab page ; key Down ; wait hello  Needs you ; key Enter ; wait Two threads wait on you ; key Enter` | 92x12 | settled | mobile/13-wide-typing.png |
| 14 | wide-empty | - | - | `key M-1` | 92x12 | settled | mobile/14-wide-empty.png |
| 15 | phone-start | - | - | `wait Message archive` | 46x36 | settled | mobile/15-phone-start.png |
| 16 | wide-start | - | - | `wait Message archive` | 92x12 | settled | mobile/16-wide-start.png |
