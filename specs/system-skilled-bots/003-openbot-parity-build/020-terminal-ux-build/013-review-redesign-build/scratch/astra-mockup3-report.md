**Build A.** The existing page already serves as a live preview. Give it a clearer outcome summary while the panel has focus, retain the existing `a` action and keep the current dark palette and glyphs.

The important trade-off is that browsing currently opens tabs. A leaves that behaviour intact.

## 1. Mockup 3 against today's screen

The reference is `review.md:271–320`. Source paths below are relative to the TUI crate.

- **Failure summary — partial.** Timeline events already show failure reason, age, retry and ask actions. There is no persistent outcome block explaining the failure and retry state above the timeline. `src/components/timeline_event.rs:71–115`, `src/screens/bot_page.rs:100–124`.
- **Schedule and next run — present.** The page combines both into one line, using relative time instead of the mockup's separate absolute timestamps. `src/components/schedule_line.rs:29–43`.
- **Last-run steps and delivery — available elsewhere.** Run detail derives steps from the source, warnings, delivery attempts and other evidence. The page renders individual run events instead. The illustrated timestamped intermediate steps are not guaranteed by the payload. `src/state/health.rs:379–418`, `src/model.rs:657–682`, `src/screens/bot_page.rs:129–145`.
- **`a` — already implemented.** Panel focus inherits Main bindings. A failed run produces an editable question containing the available run ID, reason and class. Existing drafts are protected. `src/state/context.rs:103–104,145`, `src/keys/shell.rs:407–413`, `src/state/attention.rs:548–581`, `src/update/chat.rs:420–453`.
- **Enter — different.** Arrows already select the conversation and open its tab. Enter transfers focus, or expands the stacked page. `src/update/lists.rs:181–205`, `src/update/chat.rs:369–379`, `src/update/tabs.rs:36–54`, `src/update/mod.rs:914–917`, `src/keys/shell.rs:471–490`.

**Panel rows and header.** Background bots already have two lines. The selected bot loses its second line, and other rows repeat their group name before the useful detail. The ordinary frame starts directly with group headings, without `BOTS 4 / SELECT`. `src/screens/bot_panel.rs:117–126,201–206`, `src/components/sidebar.rs:505–525`, `tests/golden/chat.txt:3–16`.

**Widths.** Today's quarter-width calculation clamps the panel to 25–40 columns. At 120 columns it takes 30 instead of 34–40. At 90–119 it takes 25–29 instead of 30. At 60–89 it takes 25 instead of 24. Below 60 it stacks rather than switching views. `src/state/mod.rs:558`, `src/style/metrics.rs:34–41,73–79`, `design/mockups.md:36`.

## 2. Does preview need its own view?

**A** preserves conversation context, cards, composer and existing schedule rendering. The outcome costs transcript rows and browsing still adds tabs.

**B** can preserve the tab set if selection is separated from opening. It hides the conversation during browsing and needs independent selection, data loading and action targeting. Today the displayed bot and timeline both follow `chat_view.bot` (`src/state/attention.rs:187–191`, `src/state/timeline.rs:94–109`).

**C** adds responsive improvements but also changes narrow-screen navigation. I would defer that separate interaction change. Choose B if preserving tabs during browsing is mandatory.

## 3. Build order for A

1. `src/state/attention.rs` — derive a focused bot outcome from its waiting question or failed run, including known rerun activity.
2. `src/layout/chat.rs:130–135` — reserve outcome rows only during panel focus, preserving short-screen behaviour.
3. `src/screens/bot_page.rs:100–124` — render the outcome above the schedule using existing styles. Retain read-error warnings.
4. `src/components/sidebar.rs:505–525` — remove repeated group words where meaningful detail exists.
5. `src/components/footer_keys.rs` — prioritise the existing `a` hint for eligible failures. Verify focus transitions, draft preservation and narrow frames in reducer tests and goldens.

Read-only assessment. No files changed or tests run. No operator action required.

FILES READ: review.md, design/mockups.md, tests/golden/{chat,panels}.txt, src/{README.md,model.rs}, src/screens/{bot_panel,bot_page}.rs, src/components/{sidebar,schedule_line,timeline_event,footer_keys}.rs, src/keys/{shell,chat,mod}.rs, src/style/{metrics.rs,README.md}, src/layout/{frame.rs,chat.rs,README.md}, src/state/{README.md,attention.rs,chat.rs,context.rs,health.rs,help.rs,mod.rs,palette.rs,tabs.rs,timeline.rs}, src/update/{attention_tests,chat,lists,mod,tabs}.rs