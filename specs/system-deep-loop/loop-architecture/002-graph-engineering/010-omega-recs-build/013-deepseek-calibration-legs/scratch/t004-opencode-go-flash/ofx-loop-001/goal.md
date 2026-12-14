# Goal

## Objective

Let `src/parse-duration.cjs` convert one single-unit duration string into
milliseconds, so `parseDuration('500ms')` returns `500` and `parseDuration('2s')`
returns `2000`.

The goal accepts one number followed by one unit with no whitespace. The units
are `ms`, `s`, `m` and `h` only: milliseconds, seconds, minutes and hours.

### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: graph. Round cap: at most 2 rounds. No-progress exit: a round that leaves the visible tests failing stops the loop and reports the remaining item. |
| D2 | The goal reads single units only, so days, weeks and compound input such as `1h30m` are outside it. |
