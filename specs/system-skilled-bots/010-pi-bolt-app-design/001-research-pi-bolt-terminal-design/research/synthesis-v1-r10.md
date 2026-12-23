# Pi and Pi-Bolt terminal design for the bots app: interim synthesis

This is the interim synthesis after run 10. Eight runs completed (1 to 4 and 7 to 10). Runs 5 and 6 failed before any research. The question on clicks and the port table are still open, so the run is extended after this text. The final synthesis replaces it.

## 1. What Pi and Pi-Bolt do

- A visible thought is Markdown, in italics and its own colour, updated in place while it arrives. A click on it folds it to the line `Thinking...`. [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/assistant-message.ts#L201-L233] (runs 1 and 4)
- A tool call is one box with a background colour for running, done and failed. A click or `ctrl+o` opens it. [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/tool-execution.ts#L168-L173] (runs 2 and 3)
- A running command shows its last five lines and the elapsed time, redrawn every second. [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/core/tools/renderers/bash.ts#L18] (run 3)
- The view follows the end until the reader scrolls up, and redraws every 16 to 100 ms by the measured cost of a frame. [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/tui/src/tui.ts#L1446-L1451] (run 4)
- A click exists only when press and release hit the same cell. A list chooses on press and confirms on click. [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/tui/src/components/select-list.ts#L110-L146] (run 7)
- Pi-Bolt looks almost the same as Pi. Its changes are mostly speed work, more colour themes and the removal of escape codes from foreign text. (runs 1 to 4 and 8)

## 2. What our side does today

- The recorder keeps a thought only when it is complete, and command output only at its end. The transport is live already, the readers drop the parts. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts:391] (run 9)
- Correction to run 9: the partial events of Pi are what `pi --mode json` prints. That they stand in its session file is not shown by the source it cites.
- Correction to run 7: the mouse is on by default. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs:326] (run 8)

## 3. Live thoughts and secrets

- A thought can be shown live when text is held back as long as it may still become a secret. The first test version was not strict enough: run 10 found on paper that a secret broken over lines leaks, and the lead confirmed it by a test. The final synthesis holds the corrected rule. (run 10)

## Eliminated Alternatives

| Alternative | Why it was dropped | Run |
|---|---|---|
| Show live text without cleaning | Up to 48 letters of an invented secret came through | 10 |
| Rewrite the whole growing text in the steps file each time | The file limit of 8 MB fills after a few hundred rewrites | 10 |
| Draw calls that one tool makes inside another | Neither program draws them, only a small record exists | 3 |

## Divergence Map

No divergent pivots were made. Runs followed the fixed order of the strategy, section 12. Remaining frontier: order 9 (clicks) and order 10 (port table).

## Supported Claims

All 82 findings carry the trust tier `weak` in the registry, because each stands on one run. The claims of sections 1 to 3 with a source line were opened again by the lead.

## Non-Claims

- The stop reason proves only that the cap of ten runs was reached. It does not prove that the topic is exhausted.
- No runtime was started, so nothing here shows what Claude Code, Codex, OpenCode or Vibe really print while they think.

## 12. Open Questions

- What may one click on Yes, No or a reply do?
- Which parts are worth translating to Rust, at what size and with which notice?

## References

The iteration files in `iterations/` hold the full list of sources.

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10, of which 8 completed and 2 failed (runs 5 and 6)
- Questions answered: 3 / 5
- Remaining questions: 2
- Last 3 iteration summaries: run 8 screen differences and question examples (0.95), run 9 what the recorder drops (0.95), run 10 live thoughts and secrets (0.93)
- Convergence threshold: 0.05, telemetry only under this stop policy
- Divergence summary: no divergent pivots recorded
