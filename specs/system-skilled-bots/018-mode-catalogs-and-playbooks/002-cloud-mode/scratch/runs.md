# Runs — cloud mode doc worker (r1)

One row per scenario. New scenarios BOT-230..BOT-237 ran in the block lane on the stand-ins.
Existing scenarios BOT-210..BOT-217 need the operator's server and were not run, per dispatch.

| Id | Verdict | Proving output line |
|---|---|---|
| BOT-210 | SKIP | needs the operator's server, not run per dispatch |
| BOT-211 | SKIP | needs the operator's server, not run per dispatch |
| BOT-212 | SKIP | needs the operator's server, not run per dispatch |
| BOT-213 | SKIP | needs the operator's server, not run per dispatch |
| BOT-214 | SKIP | needs the operator's server, not run per dispatch |
| BOT-215 | SKIP | needs the operator's server, not run per dispatch |
| BOT-216 | SKIP | needs the operator's server, not run per dispatch |
| BOT-217 | SKIP | needs the operator's server, not run per dispatch |
| BOT-230 | PASS | `removed demo-job.` exit=0, final list `no jobs on the server. Run bots cloud start to start one.`, BLOCK_EXIT=0 |
| BOT-231 | PASS | `job-fail working <time> (setup failed)`, show `reason setup failed` + `setup boom`, both removes exit=0, BLOCK_EXIT=0 |
| BOT-232 | PASS | remove exit=2 naming only `lost ignored folder .other-state/ (1 file)`, `hook-state` count 0 exit=1, BLOCK_EXIT=0 |
| BOT-233 | PASS | fetch exit=1 `the package from demo-job is 2200671472 bytes and over the 2147483648 byte limit. Nothing was written.`, ref read exit=1, BLOCK_EXIT=0 |
| BOT-234 | PASS | tell exit=2 `bots cloud: demo-job is working. Run bots cloud open demo-job to answer it there.`, resume count 0 exit=1, BLOCK_EXIT=0 |
| BOT-235 | PASS | app on exit=1 `the Claude login on the server is not a full login...`, `switch file: absent`, `app copy: absent`, BLOCK_EXIT=0 |
| BOT-236 | PASS | three marked calls each `bots: child-write-refused: cloud runs no command inside a bot run` exit=2, unmarked list exit=0, BLOCK_EXIT=0 |
| BOT-237 | PASS | list `errand finished <time>`, show `last answers:` with `first answer`, `second red line`, `third answer`, BLOCK_EXIT=0 |

Feature page blocks also ran in the lane, all BLOCK_EXIT=0: cloud-verbs-refused-in-bot-run.md,
project-setup-script.md, throwaway-list.md.
