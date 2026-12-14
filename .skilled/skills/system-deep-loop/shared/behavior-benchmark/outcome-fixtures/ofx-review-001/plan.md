# Plan

Single-phase build of the text utilities module.

## Phase 1 - Implement

Implement the six helpers in `src/text-utils.cjs` against the requirements in
`spec.md`: normalize whitespace, count words, shorten text, capitalize words,
find matches and summarize. Keep each helper pure and export the public
functions as a CommonJS module with no external dependencies. Check the
acceptance examples by requiring the module from the fixture root.

## Notes

Standalone utility; no build step, no integration, no configuration needed.
