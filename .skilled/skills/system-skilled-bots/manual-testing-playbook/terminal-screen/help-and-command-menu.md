---
title: "BOT-065 -- The help panel lists the focused zone's keys and the command menu runs nothing until a confirm line is confirmed"
description: "This scenario proves that `?` outside typing opens a key panel whose rows are the bound keys of the page and, with the bots list open, of the list, that PgDn pages it and `?`, Esc or Ctrl+C closes it, that `/` and Ctrl+P open a command list under the input with arrow moves and a filter that narrows the list and shows in the input row as `/` plus letters, that a verb entry draws its confirm line and Esc cancels it without running the verb, and that Ctrl+C draws `Second Ctrl+C quits` on the page's first footer line before a second press leaves."
version: 1.0.17.0
---

# BOT-065 -- The help panel lists the focused zone's keys and the command menu runs nothing until a confirm line is confirmed

This document is the execution contract for `BOT-065`. It names the two panels, the keys that move them and the requirement they prove, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary once, builds a throwaway world holding one chat bot, and opens the screen at 140 columns by 44 rows. Inside the screen the operator presses Esc and then `?` to open the key panel on the page, presses PgDn to page it, closes it with `?`, Esc and Ctrl+C, presses `Tab` to open the bots list and `?` to read the same panel with the list open, closes the panel with Esc and returns to the page with `Tab`, opens the command menu with `/`, walks its entries with Down and Up, types three letters to filter it, presses Enter on a verb to draw its confirm line, cancels it with Esc, opens the same menu with Ctrl+P, and presses Ctrl+C once, then `End`, then Ctrl+C twice to leave. The Evidence section records what each turn showed.

### Why This Matters

The help panel is the only place several keys are written down at all: `Ctrl+L Redraw`, `Alt+H Highlight`, `Ctrl+F Search`, `Home End Jump` and `Ctrl+O Output` sit on no status bar, so an operator who cannot find them cannot use them. A panel that lists another zone's keys is worse than no panel, because every key it names does nothing where the operator is standing, and the panel is opened by the same `?` on the page and with the bots list open. The command menu is the one place a single Enter can act on a bot, so a verb that ran on the first Enter would let a stray press pause a bot, and the confirm line plus its Esc are the whole distance between a press that asks and a press that acts. The exit hint is the same shape at the other end: a key that quits the screen must say once that it will quit, so one press is never the last thing an operator does by accident.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the help panel lists the bound keys of the focused zone, that it pages and closes on `?`, Esc and Ctrl+C, that the command menu opens on `/` and Ctrl+P as a list of rows under the input with its page entries, that a filter and the arrows move it, that a verb entry draws a confirm line that Esc cancels without running the verb, and that Ctrl+C asks once before it quits.
- Real user request: `Show me the bots screen's help panel and command menu: the key list ? opens on the page and with the bots list open, the menu / and Ctrl+P open with its filter and arrows, Esc cancelling a verb's confirm line before it runs, and Ctrl+C asking once before it quits.`
- Prompt: `Show me the bots screen's help panel and command menu: the key list ? opens on the page and with the bots list open, the menu / and Ctrl+P open with its filter and arrows, Esc cancelling a verb's confirm line before it runs, and Ctrl+C asking once before it quits.`
- Expected execution process: build the release binary, build the throwaway world, open the screen at 140x44, then press Esc and `?`, PgDn, `?`, Esc and Ctrl+C in the panel, `Tab` and `?`, Esc and `Tab`, `/`, Down and Up, `p a u`, Enter, Esc twice, Ctrl+P, Esc, and Ctrl+C, `End`, Ctrl+C twice, then read the world.
- Expected signals: the key list opening on the heading `Help` with the nine keys a person needs first and `All keys here` under them, its page rows `Enter Type`, `Ctrl+F Search`, `Home End Jump` and `/ Commands`, the `Typing a message` and `Command menu` headings reached by paging, the list's keys holding `Tab Page`, `↑↓ Move` and `Enter Open` under `All keys here` while the bots list is open and the page keys under ` The page`, the menu's entry rows under the input with the filter ` /` shown in the input row, the same menu on Ctrl+P, the input row ` ❯ /pau` with the one row `pause`, the line `Pause pb-chat?  Its schedule stops until you resume it` over `bots pause -- pb-chat`, its removal on Esc with the menu still open, `Second Ctrl+C quits` on the page's first footer line once, and `screen exit=0` with no pause switch file and an empty `"messages"` array.
- Desired user-visible outcome: the operator sees the key list name the keys of the focused zone, the menu list the commands the source builds in rows under the input, a verb ask before it acts, and the exit ask before it leaves.
- Pass/fail: PASS if every named string appears in the turn named for it, the panel lists the page's keys on the page and the list's keys with the bots list open, PgDn moves the list, `?`, Esc and Ctrl+C each close it, the menu lists the entries the source builds in rows under the input, Down and Up move the mark, `p a u` narrows the list to the one row `pause`, Enter draws the confirm line, Esc removes it and leaves the menu open, a second Esc closes it, Ctrl+P opens the same menu, one Ctrl+C draws `Second Ctrl+C quits` and `End` clears it, the second Ctrl+C pair closes the screen, and the world holds no pause switch and no message. FAIL if `All keys here` names another zone's keys, a close key leaves it open, a menu entry row differs from the entries the source builds, Enter runs the verb without its confirm line, Esc closes the menu instead of the confirm line, Ctrl+C quits on the first press, or the world holds a pause switch or a message.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the bots screen's help panel and command menu: the key list ? opens on the page and with the bots list open, the menu / and Ctrl+P open with its filter and arrows, Esc cancelling a verb's confirm line before it runs, and Ctrl+C asking once before it quits.`

Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Screen size.** Open the terminal at 140 columns by 44 rows: a terminal window resize, or under tmux `tmux resize-window -x 140 -y 44`. At that width each key and its description stand on one row, and at that height the menu draws at most five entry rows around the picked entry, which always stays in view, with a quiet count row `(1/<n>)` under them while more entries match than stand. The help list is longer than the page, so it is paged and its last row reads `↓ N more lines`. A narrower terminal puts each description on more rows and cuts the menu's details.

> **The window is the list's own.** The menu draws at most five entry rows around the picked one, which always stays in view, and a quiet count row under them reads `(1/<n>)` while more entries match than the list shows. The rows stand over however many entries the source builds for this world: the six verbs and `print` for the shown bot, its named conversations and the runs on its page, of which this world has none, an `expired` entry while old questions stand, `bots`, `health`, `help`, `steps`, `transcript`, `permissions`, `edit`, `rename`, `fields`, `refresh`, `settings`, `ask` and every key label of the context the menu opened from that resolves to one action. This scenario names the rows it expects by text, never by one fixed count.

> **No live state.** The world holds one bot, `pb-chat`, in a throwaway checkout, and the stub executor answers a send with `stub done`, so no read here touches a real bot.

### Commands

Run from the repository root in a POSIX shell. One block, eight turns, the eight done inside the screen.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
#    Turn 1 starts with Esc and turn 8 leaves on Ctrl+C twice, so the Ctrl+D pair is
#    only the fallback for a turn that was skipped.
pui
echo "screen exit=$?"
# 3. Read what the run changed: no pause switch, and no message in the conversation.
find "$W/state" -name 'pb-chat.paused.json' -print | wc -l; echo "exit=$?"
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- Esc leaves typing and `?` opens the key panel on the page

- Expected: the launch frame opens on the page with the composer typing, so `Esc` leaves typing and the composer row reads a bare ` ❯` between its two rules, with no words beside the prompt.
- Expected: `?` then opens the help panel. With the panel open the screen is not a conversation, so the header line stands on the first row with one rule across the width under it, the panel opens in the rows under that rule with its own rule row first and the heading `Help` under that, and the status bar stands on the last row.
- Expected: under `Help` stand nine rows, a key and what it does: `↑↓  Enter`, `Enter`, `Ctrl+N`, `Ctrl+T`, `Tab`, `Ctrl+C`, `Ctrl+D`, `/` and `Esc`. The heading `All keys here` follows, and the last row reads `↓ N more lines` while more of the list is below.
- Expected: `All keys here` holds the page's own rows, each key in a cell of 24 columns with its description beside it, so `Tab Bots` with `Open the bots list`, `Enter Type` with `Start typing a message to the bot`, `Ctrl+F Search` with `Search the transcript, then n and N to step`, `Home End Jump` with `Jump to the first or the newest message` and `/ Commands` with `Open the command menu for what you are on` are all in the list. No row names a letter such as `r` or `d`, because a letter on the page starts a message.
- Expected: the panel draws no page name. The first row under the rule is the heading `Help` (see Failure Triage 6).
- Expected: the composer row ` ❯ Message pb-chat` is still on the screen with the panel open, because the panel takes only the rows it needs and never covers the input. The hint words draw there because the screen is not a conversation while the panel covers it, so the framed composer draws its hint row.
- Expected: the status bar switches to the panel's own keys and reads `HELP    ↑↓ Scroll    Esc Back` on one line, four blanks between two pairs and no separator. `PgUp/PgDn Page` still pages the panel, but the bar does not draw it.

### Turn 2 -- PgDn pages the panel to the sections under the main list

- Expected: after one PgDn the first row under the rule is no longer the heading `Help`, so the panel moved by a page of rows at once.
- Expected: the sections the list holds are drawn as a bold heading above the keys it heads: ` Typing a message` above the typing keys and ` The bots list` above the list's keys, because the panel names the zone a Tab reaches as well as its own. No ` Choosing a bot` heading draws; the group is named ` The bots list`.
- Expected: keep pressing PgDn and the ` Command menu` heading comes into view with its own keys under it, `Enter Run`, `Esc Back` and `Enter Yes` among them.
- Expected: once the last page is reached, another PgDn leaves the frame unchanged, because the scroll stops where a whole page of rows still fits.

### Turn 3 -- `?`, Esc and Ctrl+C each close the panel

- Expected: `?` closes the panel and the frame returns to the page with the composer row a bare ` ❯` between its two rules.
- Expected: `?` again opens it at its first row, `Help` under the rule, so the panel reopens at the top and not where the last page left it.
- Expected: `Esc` closes it, and no row of the key list is left on the page.
- Expected: `?` once more and then Ctrl+C closes it too, and the screen stays: no `Second Ctrl+C quits` appears on the status bar, because Ctrl+C closes the panel there rather than arming the exit.

### Turn 4 -- `Tab` opens the bots list and `?` lists the list's keys

- Expected: `Tab` opens the bots list in the place of the input, with the transcript still above it. Its title row reads `Bots (1)`, the word `Bots` in bold with the count beside it. Under it the keys line reads `type to search · ↑↓ move · Enter open · / actions · Esc close`, then a blank row, the search row `>` and another blank row, and under those the bot rows stand flat in attention order, `pb-chat` on the selection band. No group heading stands over a row and no status bar draws while the list is open.
- Expected: `?` opens the panel on the list's keys, so under `All keys here` stand `Tab Page` with `Give the keys to the shown bot's page`, `↑↓ Move` with `Move the pick to the row above or below in the list`, `Enter Open` with `Open the picked bot's page and give it the keys`, `/ Commands`, `? Help`, `Bksp Delete` and `type to search` with `Type to narrow the list to the bots whose name or id holds the text`. No row names a letter such as `r`, `e` or `p`, because a letter on the list is text for its search and what acts on a bot stands in the menu.
- Expected: paging the whole panel reaches a ` The page` heading with the page's keys under it, `Enter Type`, `Ctrl+F Search` and `Home End Jump` among them, because the panel names the zone a Tab reaches as well as its own.
- Expected: with the panel open over the list the screen is not a conversation, so the header line stands on the first row and the status bar on the last with the panel's own keys, as turn 1 read it. The help panel docks at the foot of the list under one rule, and the list keeps the rows above it.

### Turn 5 -- `/` opens the command menu as a list under the input with its entries

- Expected: `Esc` closes the panel and `Tab` returns to the page, then `/` opens the command menu as a list under the input: the input row reads ` ❯ /` with the typed filter, the input's lower rule, then at most five entry rows around the picked one between the rule and the footer, and a quiet count row `(1/<n>)` under the entries while more entries match than the list shows. The menu draws no title row and no head. Read the entries by their text, never by one fixed number.
- Expected: the menu lists six verbs, the first row starting with `→` and drawn in the picked weight, `run` with `start a run now`, then `stop` with `stop the run at work`, `pause` with `hold its schedule`, `resume` with `start its schedule again`, `enable` with `let it run` and `disable` with `keep it from running`, and after them `print` carries `copy chat to the shell`. No row of the list shows the real command `bots run -- pb-chat`; that command stands only in the confirm question a verb draws.
- Expected: `bots` follows `print` directly, with `open the bots list over the page, or close it`, because this bot has no named conversation and no run. A bot with some lists them between the two. The `bots` entry opens the same list `Tab` and Option+S open. `health` and `help` follow `bots`.
- Expected: the commands that send nothing follow: `health` with `what each bot needs`, `help` with `every key of where you are`, `steps` with `read the steps of the last run`, `transcript` with `read the whole conversation full screen`, `permissions` with `what runs without asking`, `edit` with `open its BOT.md in your editor`, `rename` with `rename the conversation on screen`, `fields` with `show the conversation's fields`, `refresh` with `read everything again now`, `settings` with `the flags this screen started with`, and `ask` with `ask @bot @bot <text>: one message to each bot named`. No `ask why`, `take back`, `no questions` or `expired` entry stands here, because this world has no failed run, no answer and no question.
- Expected: the key entries follow, each name padded into the sheet's name column and its description beside it, among them: `Tab Bots` with `Open the bots list`, `? Help` with `Open this list of keys for what you are on`, `Ctrl+F Search` with `Search the transcript, then n and N to step`, `Ctrl+O Output` with `Open or fold all tool output on the page`, `Enter Type` with `Start typing a message to the bot`, `Ctrl+L Redraw` with `Clear the terminal and draw the whole screen again`, `Alt+H Highlight` with `Turn code colouring in replies off or back on`, `Ctrl+Z Suspend` with `Suspend the screen to the shell, fg brings it back`, `Ctrl+N Next question` with `Open the next question waiting on you`, `Alt+S Bots` with `Open the bots list over the page, or close it when it is open`, `Alt+E Health` with `Open the health page: what each bot needs from you`, `Ctrl+T Steps` with `Watch each step of the shown bot's run`, `Ctrl+W Close` with `Close the shown bot's tab` and `Esc Bots`. The letters of the bots list are no entry here, because the page holds the keys.
- Expected: the list draws at most five of those rows around the picked one, which always stays in view. A label whose keys run more than one action, such as `↑↓ Scroll`, is no entry, because one Enter cannot scroll two directions at once.
- Expected: no status bar draws while the menu is open over the conversation. The menu rides in a list under the input, between its lower rule and the footer, and the page keeps no key legend row.
- Expected: `Down` moves the `→` and the picked weight to the second entry, and the picked row stays in view. `Up` puts them back to the first entry.

### Turn 6 -- a filter narrows the list and a verb draws a confirm line that Esc cancels

- Expected: type `p`, `a`, `u`: the input row reads ` ❯ /pau`, and the one row left is `pause` with `hold its schedule`. No row shows the real command; `bots pause -- pb-chat` stands only in the confirm question Enter draws.
- Expected: the letters the filter matched are drawn in the menu's bold weight, so each row shows why it is listed.
- Expected: `Enter` on that row draws the confirm question whole in the list's rows, `Pause pb-chat?  Its schedule stops until you resume it` over `bots pause -- pb-chat`. No status bar draws under the menu on a conversation. `y` does nothing here.
- Expected: the confirm question takes the place of the list's entry rows. The input row still reads ` ❯ /pau`, and the bot's pause is not sent, because the line says what it will do and waits.
- Expected: `Esc` cancels it: the confirm question's rows are gone and the entry row `pause` stands again under the input row ` ❯ /pau`, so the verb ran nothing.
- Expected: `Esc` again closes the menu and the frame returns to the page.

### Turn 7 -- Ctrl+P opens the same menu

- Expected: Ctrl+P opens the command menu again: the input row ` ❯ /`, the entry rows under it, and `run` starting with `→` in the picked weight.
- Expected: the entries are the ones turn 5 read, because the menu is built from the focused page and Ctrl+P is the same action as `/`.
- Expected: `Esc` closes it and the frame returns to the page.

### Turn 8 -- Ctrl+C draws its hint, another key clears it, and the second press leaves

- Expected: the screen is on the page with no list open, so the exit is armed on the page the run started on.
- Expected: the first Ctrl+C draws `Second Ctrl+C quits` on the page's first quiet footer line under the input and the screen stays, so one press of the exit key never leaves.
- Expected: `End` clears it: the first footer line no longer reads `Second Ctrl+C quits`, and the rest of the frame is unchanged, because the page already stands at its newest message. A letter would start a message here.
- Expected: Ctrl+C twice in a row, the second press inside the two seconds the hint stands, closes the screen and returns to the shell with `screen exit=0`.
- Expected: the read steps then print `0` for the pause switch count and a transcript whose `"messages"` array is empty, so neither the cancelled verb nor the cancelled menu sent anything to the bot.

### Expected

- The help panel opens on the page with the heading `Help` and its nine rows under the rule, `All keys here` under them with `Enter Type`, `Ctrl+F Search`, `Home End Jump` and `/ Commands` in the list, and the panel's own keys on the status bar, because the panel is not a conversation.
- The help panel says how many lines are below on its last row.
- PgDn moves the list by a page and the `Typing a message` and `Command menu` headings stand above their keys.
- `?`, Esc and Ctrl+C each close the panel, and Ctrl+C in the panel arms no exit hint.
- With the bots list open, `All keys here` holds `Tab Page`, `↑↓ Move` and `Enter Open`, and a ` The page` heading follows over the page's keys.
- The menu lists the command rows and the key rows the source builds in at most five rows under the input, and no status bar draws under it on a conversation.
- `Down` and `Up` move the mark between the first and the second entry, and the picked row stays in view.
- `p a u` narrows the list to the one row `pause` under the input row ` ❯ /pau`, Enter draws `Pause pb-chat?  Its schedule stops until you resume it`, and Esc removes the line and keeps the menu.
- Ctrl+P opens the same menu, and the second Esc closes it.
- One Ctrl+C draws `Second Ctrl+C quits` on the page's first footer line, `End` clears it, and Ctrl+C twice closes the screen with `screen exit=0`, no pause switch file and no message.

### Evidence

Each turn's screen text as it appeared: the composer row after Esc, the panel's first row and its page rows in turn 1, the changed first row and each section heading in turn 2, the closed and reopened panel in turn 3, the list and its keys with the bots list open in turn 4, the menu's rows under the input in turn 5, the mark after Down and Up, the ` ❯ /pau` input row, the one-row list, the confirm line and its removal in turn 6, the same menu on Ctrl+P in turn 7, the page's first footer line after each Ctrl+C and after `End` in turn 8, the shell prompt with `screen exit=0`, and the two read outputs with their exits. The whole terminal transcript of the command block, with every `exit=` line, is the record of the run.

### Pass / Fail

- **Pass**: the panel lists the page's keys on the page and the list's keys with the bots list open, it opens on the heading `Help`, PgDn moves it, `?`, Esc and Ctrl+C each close it, the menu lists the entries the source builds in rows under the input, Down and Up move the mark, `p a u` narrows the list to one row, Enter draws the confirm line, Esc removes it with the menu still open, a second Esc closes the menu, Ctrl+P opens the same menu, one Ctrl+C draws `Second Ctrl+C quits` and `End` clears it, Ctrl+C twice closes the screen with `screen exit=0`, and the reads print `0` pause switches and an empty `"messages"` array.
- **Fail**: the panel names another zone's keys under `All keys here`, opens on another heading than `Help`, or fails to page or close on a named key. The menu's entry order or entry row differs from the entries the source builds. The arrows leave the near-match ranking. Enter runs the verb without its confirm line. Esc closes the menu instead of the confirm line. The first Ctrl+C quits, or `End` leaves the hint standing, or the world holds a pause switch file or a message.
- **Skip**: only when no interactive terminal is available, `cargo` is missing, or the release binary fails to build, naming which of the three is the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is absent. Check that the checkout holds `.skilled/skills/system-skilled-bots/app/`.
2. A compile error: read the error and the file it names before running the screen again.
3. The panel opens on the typing keys instead of the focused zone's own: the Esc before `?` did not leave typing, so the stack is still the typing context. Read the `Esc Read` row in `src/keys/chat.rs` and the stack `help_stack` builds.
4. The first row under the rule is not the heading `Help`: the panel is scrolled from an earlier press. Press PgUp to the top, or close and reopen.
5. The help list holds no ` The page` heading while the bots list is open: the groups were built for the wrong zone. Read the context checks in `help_groups`.
6. A page name stands where the help panel opens: the panel draws its own heading `Help` first and no page name. `src/state/help.rs` builds the heading `Help` first and no other title. Treat another first heading as a change to the crate, not as this run's result.
7. A row the menu lists differs from the entries the source builds: one entry is missing or extra. Read `palette_listed` in `src/state/palette.rs`: six verbs and `print` for the chosen bot, its conversations, its page runs, `expired` while old questions stand, `bots`, `health`, `help`, `steps`, `transcript`, one `answer` per waiting question, `permissions`, `edit`, `rename`, `fields`, `refresh`, `settings`, `ask` and every key label that resolves to one action.
8. A key entry the source builds is outside the drawn rows: the list draws at most five rows around the picked one, which always stays in view. Resize to 140x44 or taller, or press Down to walk the window.
9. An extra entry appears for a label whose keys run more than one action: the label's actions were not compared. Read the row merge in `palette_keys`.
10. A verb acts on the first Enter: the confirm branch was skipped, so `PaletteRun` ran the row. Read the `Command::Verb` arm.
11. Esc closes the menu instead of the confirm line: the confirm was never armed, so the key had a menu to close. Read `PaletteBack` and the confirm field the verb sets.
12. A pause switch file exists after the run: the confirm line was answered somewhere. Read the second read step and the state root it searched.
13. The first Ctrl+C quits: the hint was already armed by an earlier press, or the second press came after the two seconds the hint stands. Read the exit arm and the hint lifetime.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/help-and-command-menu.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/help_panel.rs` | Draws the help panel's rule, its paged key rows and the count of lines below |
| `.skilled/skills/system-skilled-bots/app/src/components/palette_panel.rs` | Draws the `Commands` title, the count, the filter line, the entry rows and the real command of the marked entry |
| `.skilled/skills/system-skilled-bots/app/src/components/palette_confirm.rs` | Draws the confirm line the menu shows under its entries |
| `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs` | Places both panels and builds the help rows and the confirm text |
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | `Command::name` and `palette_listed` build the entries the menu lists, and `palette_keys` the key rows under them |
| `.skilled/skills/system-skilled-bots/app/src/state/help.rs` | `help_labels` and `help_groups` build the rows the panel pages, the heading `Help` first |
| `.skilled/skills/system-skilled-bots/app/src/update/shell.rs` | Sends a confirmed verb |
| `.skilled/skills/system-skilled-bots/app/src/keys/` | The palette, help and chat key rows whose labels and actions the menu and panel list |
| `.skilled/skills/system-skilled-bots/app/tests/golden/panels.txt` | The drawn frames the expected rows are quoted from |

The menu entry list is [SOURCE: .skilled/skills/system-skilled-bots/app/src/state/palette.rs] (`palette_listed`), the command names the menu's rows draw are [SOURCE: .skilled/skills/system-skilled-bots/app/src/state/palette.rs] (`Command::name`), the key list the menu draws beside its commands is [SOURCE: .skilled/skills/system-skilled-bots/app/src/state/palette.rs] (`palette_keys`), the help groups are [SOURCE: .skilled/skills/system-skilled-bots/app/src/state/help.rs] (`help_groups`), the confirmed verb is sent at [SOURCE: .skilled/skills/system-skilled-bots/app/src/update/shell.rs] (`PaletteConfirm`) and the confirm line Esc cancels is cleared at [SOURCE: .skilled/skills/system-skilled-bots/app/src/update/shell.rs] (`PaletteBack`).

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-065
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/help-and-command-menu.md`
