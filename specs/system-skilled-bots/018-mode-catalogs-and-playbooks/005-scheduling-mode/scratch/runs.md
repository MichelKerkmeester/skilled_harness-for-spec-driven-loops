# Runs — scheduling mode doc worker (run r1)

One row per scenario run in the lane (block-lane, Linux container, no network, no AI session).
New pages BOT-290..BOT-297 and the repaired BOT-181 were each run once against the final page text.

| Id | Verdict | Proof line from the lane output |
|---|---|---|
| BOT-181 | PASS | `fire: bots: pb-timer run <run id> completed exit=0` then `drive: exit=0` (after the stand-in gained `show-environment`) |
| BOT-290 | PASS | `bots: pb-weekday fires weekdays 09:00 (0 9 * * 1-5) in UTC` + five slots, `exit=0`; refusals `exit=4`; `calls: none` |
| BOT-291 | PASS | `bots: held disabled (first-install); nothing fires until: bots enable listen:telegram` `exit=0`; bad channel `exit=4` |
| BOT-292 | PASS | `bots: held disabled (first-install); nothing fires until: bots enable intake:github` `exit=0`; bad provider `exit=4` |
| BOT-293 | PASS | `bots: intake-port-taken: port 47800 is held by local/bots-playbook intake:github; pick another with --port; nothing changed` `exit=4` |
| BOT-294 | PASS | `bots: metered-key-in-unit: the job's environment names MISTRAL_API_KEY, which bills an API budget; ...` `exit=4`; `--metered` install `exit=0` |
| BOT-295 | PASS | `bots: tool-path-invalid: daemon:signal needs its host tool on PATH or an absolute path to it: run bots setup channel signal; nothing changed` `exit=4` |
| BOT-296 | PASS | no flag: `"fullAccess": false`, marker `0`; no tty: `bots: --full-access needs a tty` `exit=2`; under tty: `"fullAccess": true`, marker `1` |
| BOT-297 | PASS | `bots: pb-weekday refused before dispatch (paused)` `exit=4`; switch file `switches/pb-weekday.paused.json`; `"hold": "first-install"` |

Existing scenarios: see the rows appended below as they are run.
| BOT-020 | PASS | `bots: pb-switch run <run id> completed` exit=0, receipt count 1, pause and disable each refused exit=4 |
| BOT-035 | PASS | empty checkout `exit=0` on both verbs, one `pb-digest` row, 12-field JSON row, both conflicts exit=4 |
| BOT-037 | PASS | records `{"met":false}` then `{"met":true}`, switch `completed` with untilMetAt stamped, routine-completed exit=4, pb-prose stays enabled |
| BOT-039 | PASS | ten failures exit=1, switch `fatigued` streak 10, routine-fatigued exit=4 with eleventh record, enable answers fatigue item, switch `enabled` streak 0, twelfth record dispatched |
| BOT-208 | SKIP | `age` and `age-keygen` not on PATH in the run lane (`command -v` exit=1 for both); block stops at `bots: host backup needs --recipient <age-public-key>` exit=2 |
| BOT-021 | SKIP | writes into the account's real launchd domain (`~/Library/LaunchAgents`); read against the code only, not run |
| BOT-036 | SKIP | writes into the account's real launchd domain and waits for its slot; read against the code only, not run |
| BOT-038 | SKIP | writes into the account's real launchd domain; read against the code only, not run |
