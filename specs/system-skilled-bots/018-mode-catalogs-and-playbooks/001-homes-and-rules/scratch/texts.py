"""The words of the ten mode indexes and of the groups that split. Every fact here is one the hub playbook stated before."""

SPLIT_INTRO = {
    ('', 'conversations'): 'These are conversations an operator holds in the terminal screen: the first send, the working state, a long markdown reply, a reply holding a link, a refused and a failed send, several turns, switching bots, copying a reply, scrolling a long thread, the seeded fixture transcripts and two live bot conversations on a real model. The `bots chat` scenarios of the CLI stand in the execution mode.',
    ('execution', 'conversations'): 'These drive `bots chat` in the CLI: one message and its transcript, the at-bot address, the parked answer and its scope, the grants on the item, the two proposals, the two channel paths, a fixture conversation sent to a busy bot, a three-turn fixture conversation on each of Telegram, Slack, Signal and WhatsApp through the transport\'s local stand-in, the reset that keeps memory, the list and search, the delete and prune, and a message queued behind a running one. The conversations held in the terminal screen stand at the hub root.',
    ('', 'bot-identity'): 'These carry a bot\'s alias and a conversation\'s title onto the terminal screen: the bots list and its rows, the detail heads, the first footer line, the command menu\'s conversation entries, a hostile title, the rename from the menu and its refusals, the at-sign bot names and two scripted conversations. Each runs once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash.',
    ('execution', 'bot-identity'): 'These cover who a bot is and what its sessions are called: a conversation named by its first message and renamed by the operator, the title that goes with a reset or a delete, the cut and the secret scan on a title, an alias that addresses a bot and is shown in its replies, the checker\'s alias uniqueness and the alias in the status payload, an alias addressed from a Telegram chat, the per-bot `AGENTS.md` before the body in every chat, and the approval and size bound that guard it. Each runs once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash. The same names on the terminal screen stand at the hub root.',
    ('execution', 'run-control'): 'These control and recover runs: a provider outage that waits, a postcheck that decides the run, a no-update answer that sends nothing, an orphaned claim judged by its dispatch evidence, a resumed run that reopens its harness session, `bots stop`, drain lanes, the stall watchdog and live progress, a routine that continues to its count, the notice a chat sender gets when the bot is busy, the opt-in recovery of an interrupted request and a dead run\'s child that still works. The later ones add steering a run in flight, listing and revoking standing grants and approving a workflow file. BOT-140 to BOT-155 each run once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash.',
    ('status', 'status-and-inbox'): 'These read what the bots did and what they need: the grouped `bots list`, the `bots show` timeline with `--follow`, `bots activity --explain`, `bots runs show`, the count of questions waiting in other repositories, the open item in status and inbox, a stale index and its rebuild, a failed intake note and the retention of done requests. BOT-149 to BOT-151 each run once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash.',
    ('', 'foundations'): 'These check the interactive first-run setup contract when the operator declines a step, the CLI\'s short help, the old verb names that keep working and the capability report that joins the feature catalogs to a test run.',
}

WORLD = [
    'Run the runtime scenarios from a plain terminal, never from inside an AI runtime session. The CLI refuses `run`, `drain` and `answer` from a bot child with `bots: child-write-refused` and exit 2, and the recursion guard refuses a dispatch whose ancestry names an executor. That is a setup `SKIP`, not a product `FAIL`.',
    'Neither the repository path nor any temp path may contain an executor word: `claude`, `codex`, `opencode` or `vibe`.',
    'Every scenario with a throwaway world uses the identity `local/bots-playbook`, a `pb-` bot id and a state root inside its own temp folder, so it never touches a real bot\'s state.',
]
NEEDS = 'Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`.'

MODE = {
    'cloud': dict(
        name='skilled-bot-cloud', title='Cloud Agent Work',
        catalog='running a normal task on the server with `bots cloud`: the connection, the job, its commits and the Claude app switch',
        catalog_overview='A cloud job runs a normal task on the operator\'s own server and needs no `BOT.md`. The Mac holds the connection settings and sends each command over ssh. The server holds the copy of the repository, the session and the commits until they are fetched here.',
        playbook='setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits and switching the Claude app',
        policy='Every scenario runs for real. BOT-210 to BOT-217 use the operator\'s own server with no throwaway world and no stand-in model, and some of them start a real model run.',
        pre=['BOT-210 to BOT-217 need a real server set up with `bots cloud setup --server user@host`, ssh access from this Mac, an unlocked vault, the running `agents` container and a Claude login in it. BOT-210 runs its first step with no settings. An OpenCode Go login is optional.',
             'BOT-211 to BOT-214 each start a real model run that costs plan usage. BOT-215 needs a finished job with commits and a job with none, and BOT-216 needs a job the list marks `unfetched`. Creating such a job also costs a model run. BOT-217 turns the Claude app switch on only with a full Claude login, and otherwise proves the refusal.',
             'BOT-213 needs a real interactive terminal.',
             'BOT-210 to BOT-217 reach outside this Mac. They create, change and remove jobs on the server, and BOT-215 and BOT-216 write one `refs/cloud/<job>` ref here and delete it at the end.'],
        waves=['BOT-210 to BOT-217 run last and one at a time, because they share one server.'],
        ready='The mode is ready only when no scenario is `FAIL` and every job a scenario made on the server is removed.'),
    'creation': dict(
        name='skilled-bot-creation', title='Bot Creation',
        catalog='writing a bot: the definition contract, the checker that proves it and the recipes that fill it',
        catalog_overview='A bot is one `BOT.md` file under a repository\'s `bots/` folder. This mode writes and edits that file from the template or a recipe. It runs no bot and holds no shell, so the checker runs under `/doctor:bots`.',
        playbook='writing a `BOT.md` and proving it with the definition checker before anything runs it',
        policy='Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so no model is called.',
        pre=[NEEDS] + WORLD,
        waves=['Each scenario builds its own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.'],
        ready='The mode is ready only when no scenario is `FAIL`.'),
    'execution': dict(
        name='skilled-bot-execution', title='Bot Execution',
        catalog='running a bot: the runner, the request queue, questions and answers, chat and channels, memory, skills, apps and the vault',
        catalog_overview='A bot runs headless through a deep-loop executor by hand, on a schedule or from a queued request. The runtime under `backend/lib/` holds every rule and the `bots` CLI at `.skilled/bin/bots.cjs` is its front door. The sections below go from the runner and the queue to the operator loop, then to what a bot can use while it works.',
        playbook='running, queueing and draining a bot, answering its questions, chatting with it, linking a channel, and what a run can reach',
        policy='Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real runner, recursion guard, records, queue, worktree and delivery code run end to end and no model is called.',
        pre=[NEEDS + ' BOT-017 also needs a logged-in desktop session. BOT-197 and BOT-200 need `pnpm` but no interactive terminal, and each of their commands sets `SKILLED_BOTS_STATE_ROOT` inside its temporary folder.',
             'BOT-091 to BOT-093, BOT-096, BOT-110 to BOT-117 and every scenario from BOT-140 to BOT-167 that stands here run once with the stub executor and once with `VARIANT=external`. The external run needs the `pi` CLI logged in to opencode-go and network access, and each send costs one short DeepSeek V4.1 Flash call.'] + WORLD,
        waves=['The stub runs build their own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.',
               'BOT-058 needs one free local port for its stand-in daemon. Run it alone so the port is not taken.',
               'The `VARIANT=external` runs go one at a time, because each calls a real model.'],
        ready='The mode is ready only when no scenario is `FAIL`.'),
    'scheduling': dict(
        name='skilled-bot-scheduling', title='Bot Scheduling',
        catalog='starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot',
        catalog_overview='A schedule stands in the bot\'s `BOT.md`. This mode turns it into a launchd job on macOS or a systemd timer on Linux, holds a new job disabled until the operator enables it and accounts for each slot that passed.',
        playbook='previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot',
        policy='Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real installer, runner and switches run and no model is called.',
        pre=[NEEDS + ' BOT-021, BOT-036 and BOT-038 also need the user launchd domain. BOT-208 needs `age` and `age-keygen` on PATH.',
             'Three scenarios write outside their temp folder: BOT-021, BOT-036 and BOT-038 each install a launchd job into the account\'s `~/Library/LaunchAgents`. BOT-021 never enables its job and its last step removes it. BOT-036 enables its job so it can fire at the computed slot, and BOT-038 installs a fifteen-minute job. Both remove what they installed.'] + WORLD,
        waves=['BOT-020, BOT-035, BOT-037, BOT-039, BOT-181 and BOT-208 build their own temp world, so they can run side by side.',
               'BOT-021, BOT-036 and BOT-038 run one at a time and after all others, because each writes into the account\'s launchd domain. BOT-036 holds that domain for minutes while it waits for its slot. Confirm every removal step ran before the wave ends.'],
        ready='The mode is ready only when no scenario is `FAIL` and BOT-021, BOT-036 and BOT-038 show their job file and label gone after uninstall. A `SKIP` of one of the three still runs its removal step if an install happened.'),
    'status': dict(
        name='skilled-bot-status', title='Bot Status',
        catalog='reading what the bots did and need: the list, one bot\'s timeline, status, inbox, activity and the index behind them',
        catalog_overview='This mode only reads. Every report comes from the run records and needs-you items under the state root, through one derived index that a rebuild can always restore. The terminal screen `bots ui` serves several modes, so its entry stands in the hub catalog.',
        playbook='reading the list, a timeline, status, the inbox and activity, in text and in JSON',
        policy='Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real records and reads run and no model is called.',
        pre=[NEEDS + ' BOT-195 and BOT-196 need `pnpm` but no interactive terminal, and each of their commands sets `SKILLED_BOTS_STATE_ROOT` inside its temporary folder.',
             'BOT-149 to BOT-151 run once with the stub executor and once with `VARIANT=external`, which needs the `pi` CLI logged in to opencode-go and network access.'] + WORLD,
        waves=['Each stub run builds its own temp world, so they can run side by side. The `VARIANT=external` runs go one at a time, because each calls a real model.'],
        ready='The mode is ready only when no scenario is `FAIL`.'),
}
