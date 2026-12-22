# H7 challenge notes
Scripts (made-up data, run once each under nice): attack.mjs (redaction and shapes against proto), cost.mjs (small sizes), multiline.mjs (repo matcher, values with line breaks), stuck.mjs (repo stuck judge on Codex JSON).
Confirmed by run: multi-line stored value missed by the repo's own unwrap-then-match step in plain text; oversized result line leaves its tool step `running`; non-string output throws outside the reader's try; quadratic cost in `\r+$`, `\s*\n\s*` and the JWT shape; invisible characters U+FE0F, U+034F, U+115F, U+3164, U+180B, U+E0100 and U+00A0 defeat the match.
Confirmed by reading: `end` cannot be written at runner.ts:2957 (exit decided from 3021, record written 3508); redactFile renames a new file over the old one (1192-1193); Codex cost and spend window (run-cost.ts:259,336; runner.ts:3505,3551); sandbox mapPath maps only the lineage folder (sandbox.ts:251-259).
Inference only: a Pi resume replays the parked run's records; confined Pi cannot write its session file.
Not run: any agent CLI, cargo, the app. Codex behaviour when -o cannot be written: UNKNOWN.
