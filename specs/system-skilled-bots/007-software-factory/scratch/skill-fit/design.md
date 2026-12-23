# Skill fit: design skills and the Figma path (phase 008)

Read only study on 2026-12-22. Nothing was run. "Inferred" marks what I did not see happen.
Short paths: `008` is `008-design-parity-bot`. `skills` is `.skilled/skills`. `f2c` is `skills/sk-code/sk-code-frontend/references/figma-to-code.md`.

## 1. What already fits

- Method: `f2c:141-146` holds the passes and the plan automates the measurable part of them. No program on disk does this comparison, so `parity-compare.ts` rebuilds nothing.
- "Pixel difference alone never fails" (`f2c:141`) matches `008/plan.md` Comparison: values decide and pictures are for people.
- Contrast, visible focus and overflow as report only are a settled cut of pass 5 (`f2c:146`, `decision-record.md` Q021).
- No use of the measured Style Reference is correct. Its source is a live site (`skills/sk-design/sk-design-md-generator/SKILL.md:42,54`) and the yardstick here is Figma.
- The extractor has no comparer to borrow. `validate.ts` checks a document against its own tokens (`SKILL.md:126`). `proof.ts:76,348` samples colour coverage of its own preview at a fixed 1440 px. Neither pairs a layer with an element.
- Figma path: two REST calls with a read-only token is the smallest unattended route. The three `mcp-figma` routes need an approved agent client, the console MCP server or Figma Desktop (`skills/mcp-tooling/mcp-figma/references/mcp-wiring.md:38-40`).
- Capture: own Chrome over a pipe inside the confinement is justified. `002` design notes already rejected `bdg` (daemon and shared port 9222) and a new Playwright dependency. The Aside path cannot force states (`f2c` Capture Mechanics, last bullet).
- Component use has no counterpart in these skills. It is new work and not a rebuild.

## 2. Problems, most important first

### P1. The guard can refuse the one-off repair that the phase promises

- `008/plan.md:172` says a copy can carry the `root` attribute of the real component.
- `008/spec.md:179` (REQ-007) refuses a round whose diff removes an attribute named in `root` or `parts`. `plan.md:198` says the same for the guard.
- `plan.md:273` tells the bot to replace the copy and to remove it once nothing uses it. SC-005 (`spec.md:219`) requires that replacement.
- What goes wrong: removing such a copy removes the attribute. The round is refused and the item ends without the fix (inferred from the two rules).
- Smallest change, `008` T024, append to REQ-007: "A removal in a file that a `one-off` finding names is allowed when every selector of the entry still matches exactly one element after the round."
- The existing `selector-not-unique` check (`plan.md`, The map) proves the second half. Add one planted case where the copy carries the attribute.

### P2. A text that wraps can still end as `aligned`

- Pass 1 fails on a wrapping or order difference (`f2c:141`).
- The comparison table (`008/plan.md:150-158`) has no row for either. Width of a text sized box "never fails" and height is compared only for fixed sizes.
- What goes wrong: a button label on two lines keeps its font, padding and gaps. No row fails and the page says the values match (inferred).
- Smallest change, `008` T013, one table row: "Number of lines of a paired text and order of paired layers | exact". Add one planted page for it.

### P3. A pasted literal passes and is reported as fixed

- `f2c:143` says resolved styles cannot tell a token from a literal of the same value. Pass 3b (`f2c:144`) reads the source for that.
- The plan compares resolved values only (`plan.md:150-158`). The token rule exists only as bot instruction step 2.
- `sk-code-quality` does not close this by its stated scope: comment hygiene, parse floor and checklists (`skills/sk-code/sk-code-quality/scripts/quality-gate.cjs:7-14`).
- What goes wrong: the bot writes `#1a73e8` or `16px`, the second measurement passes and the reviewer reads `fixed`.
- Smallest change, `008` T015, one sentence for the report: "Added lines that hold a literal colour or size are listed under Look at this yourself and never count."

### P4. Upper case design text will not pair

- Pairing is by visible text that occurs exactly once on both sides (`008/plan.md:118`).
- Figma's nodes answer keeps the typed characters and holds the case in a separate style value. Chrome's visible text has the CSS transform applied (both inferred from the APIs, no file on disk settles it).
- What goes wrong: every upper case label or heading stays unpaired and the page ends `incomplete`.
- Smallest change, `008` T013: "Apply the layer's text case to the design text before pairing." Confirm the field name on the T005 nodes answer.

### P5. The bot is sent to a document with steps it cannot run

- `plan.md:267` says follow `sk-code-frontend` and read `f2c` before editing.
- `f2c:88` starts with a Figma read and `f2c:94` ends with the five pass check through `bdg`. The bot has no Figma, browser or port.
- What goes wrong: rounds spent trying tools or an answer that reports passes as NOT RUN.
- Smallest change, `008` T027, after that sentence in `bot.txt`: "Use sections 2, 3, 4 and 6. Skip the Figma read and the check in section 5: the program does both."

### P6. An extra element without text is neither found nor listed

- Pass 1 fails when an element is extra (`f2c:141`).
- REQ-008 and `plan.md:178` look only for extra visible text. The `002` critic raised this and the fix covered text.
- What goes wrong: an extra divider or icon button ends `aligned` and "Not checked" does not say so.
- Smallest change, `008` T015: the "Not checked" part always prints "elements without text that the design does not have". No new comparison.

## 3. Not a problem

- Pass 4 (variable to token) is missing on purpose: variable names need an Enterprise plan (`008/spec.md`, Out of Scope).
- Unpaired design text ending as `incomplete` instead of a missing element is a reasoned departure from pass 1 (mock text differs from fixture text).
