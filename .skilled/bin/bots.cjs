#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Bots CLI
// ───────────────────────────────────────────────────────────────────
//
// Front door for file-defined bots.
//
// A thin CLI over the bots runtime: it parses one verb and one id, refuses a
// misspelled option loudly, and hands the work to the runtime modules, which
// hold every rule. Run outcomes map to distinct exit codes, so a caller can
// tell a run that was refused before dispatch from one that broke and from
// one that parked a question for the operator.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const RUNTIME = path.resolve(__dirname, '..', 'skills', 'system-skilled-bots', 'backend');
const DEFAULT_SKILLED_TREE = path.resolve(__dirname, '..', '..');
// Loaded at the first call, because help and setup also answer in a tree with an incomplete runtime.
const botsFolder = (checkoutRoot) => require(path.join(RUNTIME, 'lib', 'bots-folder.cjs')).botsFolder(checkoutRoot);

// The channel names come from the one list the runtime's channel module exports. These refusals run
// before the runtime loads, so the list is read from that module's source text instead of imported,
// once per process. The usage text names the channels too, so every verb reads the list at load and
// fails if it stops matching the module. A test pins the read against the list.
const CHANNEL_LIST_PATTERN = /export const CHANNEL_NAMES = \[([^\]]*)\] as const;/;
let channelNameLists = null;
function channelLists() {
  if (channelNameLists !== null) return channelNameLists;
  const source = require('node:fs').readFileSync(path.join(RUNTIME, 'lib', 'channel.ts'), 'utf8');
  const match = CHANNEL_LIST_PATTERN.exec(source);
  if (match === null) throw new Error('the runtime channel module names no channel list');
  const names = [...match[1].matchAll(/'([a-z0-9-]+)'/g)].map((found) => found[1]);
  const network = names.filter((name) => name !== 'terminal');
  // The transports a channel verb can name are the network ones, and listen runs the terminal too.
  channelNameLists = Object.freeze({ network: Object.freeze(network), listen: Object.freeze([...network, 'terminal']) });
  return channelNameLists;
}

/** Join channel names with commas and a final "or", so a help sentence derives from the registry. */
function helpNameList(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/** Wrap one help sentence to the 100-column usage width under an indent, as continuation lines. */
function helpLines(text, indent = '                 ', width = 100) {
  const lines = [];
  let line = indent;
  for (const word of text.split(' ')) {
    if (line.length + (line === indent ? 0 : 1) + word.length > width) {
      lines.push(line);
      line = `${indent}${word}`;
    } else {
      line = line === indent ? `${line}${word}` : `${line} ${word}`;
    }
  }
  lines.push(line);
  return lines;
}

/** Whether this tree ships the software factory folder, so every factory mention hangs on one question. */
function factoryIncluded() {
  return require('node:fs').existsSync(path.join(RUNTIME, 'factory'));
}

const FACTORY_INCLUDED = factoryIncluded();

// Stage one of bots setup, which needs no installed package, so the verb can start on a checkout
// whose node_modules folders are missing.
const SETUP_BOOTSTRAP = path.resolve(__dirname, '..', 'skills', 'system-skilled-bots', 'backend', 'scripts', 'setup-bootstrap.cjs');

const USAGE = [
  'usage: bots <verb> [id] [--repo <path>] [--skilled-tree <path>]',
  '       a bare -- ends the options, so free text that starts with a dash can follow it',
  '       bots with no verb opens the screen on a terminal and prints bots list otherwise',
  '',
  'verbs:',
  '  run <id> [--schedule-index <n>] [--as <name>] [--json] [--acceptance [--yes]]',
  '                 run one bot now, in the shared checkout or, for a worktree',
  '                 bot, in its own worktree; only the installed schedule passes',
  '                 --schedule-index, so the run records the slot it fired for; --json prints',
  '                 the outcome as one document; --acceptance runs the bot\'s own',
  '                 acceptance.json once, after naming what the run costs, and',
  '                 --yes is the confirmation only an operator can give',
  '  disable <id>   stop every run of a bot until enabled, and its installed schedule',
  '  enable <id>    lift a disable; for an installed schedule, recheck it and let it fire',
  '  pause <id>     hold a bot\'s runs after the lease until resumed',
  '  resume <id>    lift a pause (not the resume of a parked run)',
  '  list [--json] [--state <group>]',
  '                 every bot of this repository once, in its most urgent group: needs_you,',
  '                 failed, working, scheduled, done or idle, with its schedule, next fire',
  '                 and open questions; --state keeps one group, read-only',
  '  show <bot> [--json] [--answered]',
  '                 one bot\'s timeline, oldest first: its schedule, messages, runs and',
  '                 open questions, the newest 200 runs at most; --answered adds the',
  '                 answered questions with their answers, read-only',
  '  show <bot> --follow [--run <run-id>] [--after <seq>] [--jsonl]',
  '                 print a run\'s steps as they are written, the run in flight else the newest',
  '                 one, until its end; --jsonl prints the lines of its steps file, --after only',
  '                 those with a higher seq; read-only, refused inside a bot run',
  '  inbox [--json] [--all]',
  '  inbox --json [--all] --with <status,activity,routines,list,show,chat>',
  '                 [--bot <bot>] [--conversation <name>]',
  '                 list open and expired needs-you items, each with the kind of',
  '                 action it approves, the rung that made the bot ask and the',
  '                 scope granted; --all adds the answered ones, --json prints one document;',
  '                 --with adds other reads to it from the same process, where show and chat',
  '                 need the bot that --bot names',
  '  enqueue <id> --source <name> (--event-id <id> | --key <key>)',
  '                 [--prompt <text>] [--origin <text>] [--fired-slot <slot>] [--priority <level>] [--json]',
  '                 queue one run request; an event sent twice is a duplicate',
  '  enqueue --git-commit <sha> [--json]',
  '                 queue one request per bot with a git-hook trigger, when',
  '                 bots/config.json sets gitHookTrigger (the post-commit hook); --json prints',
  '                 one document with a row per request',
  '  enqueue --git-rewrite <amend|rebase> [--json]',
  '                 read git\'s old and new commit pairs on stdin and supersede each',
  '                 waiting request of an old commit with one for its new commit',
  '                 (the post-rewrite hook); --json prints one document',
  '  drain [--scheduled]',
  '                 claim every queued request once, run it, and route the outcome;',
  '                 --scheduled backs off after a setup fault (the drain job uses it)',
  '  schedule install <id> [--full-access] [--metered] [--port <n>] [--team <id>] [--tunnel named|own]',
  '                 install a cron bot\'s schedule, held disabled until bots enable;',
  '                 the id drain installs this repository\'s queue-drain job',
  '                 the id listen:<channel> a kept-alive listener for that channel',
  '                 the id gateway the kept-alive credential gateway,',
  '                 and the id intake:<provider> a kept-alive webhook listener',
  '                 that binds --port, from 1024 to 65535, else the port its last install',
  '                 recorded, else 47800; a port another installed intake holds is refused',
  '                 the id tunnel:intake a kept-alive cloudflared job that runs the named',
  '                 skilled-bots-intake tunnel to 127.0.0.1 on --port, else its recorded',
  '                 port, else the port an installed intake holds, else 47800; --tunnel own',
  '                 installs nothing and prints that address, for a TLS reverse proxy',
  '                 --team names the ClickUp team intake:clickup polls on a bot\'s poll start, kept on reinstall',
  '                 --full-access lets a definition\'s danger-full-access sandbox run',
  '                 and needs a tty',
  '                 --metered lets the job start with ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN,',
  '                 AZURE_OPENAI_API_KEY, CODEX_API_KEY, MISTRAL_API_KEY or OPENAI_API_KEY in its',
  '                 environment, which bills an API budget; without it such an install is refused',
  '                 metered-key-in-unit, and one whose scheduler environment cannot be read',
  '                 is refused scheduler-env-unreadable',
  '  schedule uninstall <id>',
  '                 remove a schedule and sweep this repository\'s orphaned ones',
  '  schedule preview <id> [--json]',
  '                 print a cron bot\'s next five fire times in the local zone; writes nothing;',
  '                 --json prints them as one document',
  '  host status [--json]',
  '                 print this host\'s name and whether it is active or standby; --json',
  '                 prints both keys as one document',
  '  host role active|standby',
  '                 set whether this host fires schedules and drains; a standby host',
  '                 refuses an unattended fire or drain with host-not-active or host-file-invalid, while a',
  '                 manual bots run still runs; becoming active asks for a typed yes',
  '                 that the old host is off',
  '  host redeploy [--dry-run] [--json]',
  '                 reinstall every installed bot whose approval or skill pins no longer',
  '                 match the checkout, re-approving and re-pinning it; --dry-run lists',
  '                 each bot and why and writes nothing; --json prints one document',
  '  host backup <file> --recipient <age-public-key> [--json]',
  '                 pack this state root and encrypt it to <file> for an age public',
  '                 key; --public-key is the same flag; refuses while this host is',
  '                 active, a lease is held or a listener runs',
  '  host backup <file>|- --give-role-back --recipient <age-public-key> [--json]',
  '                 back up a running host under bots host serve: hold its jobs, lower the',
  '                 role, wait at most 10 minutes for a busy run, pack and give the role back;',
  '                 a host that was on standby stays so; - sends the encrypted bytes to stdout',
  '                 and each message to stderr; exits 7 when the host stayed busy',
  '  host restore <file> --private-key <key-file> [--json]',
  '                 unpack a backup into an empty state root, leave this host on',
  '                 standby and print what to set again; --identity is the same flag',
  '  host serve [--check] [--json]',
  '                 run the installed jobs on a Linux host without systemd until it is',
  '                 stopped; --check answers whether that process runs and what failed',
  '  host trees [--json]',
  '                 list each kept copy outside the primary checkout with its size',
  '                 and the reason it stays. It writes nothing and removes nothing.',
  '                 With --json it prints one document',
  '  bridge register <service-url>',
  '                 pair this machine with the shared state service, reading the one-time',
  '                 pairing token from stdin and storing the machine token in the vault',
  '  bridge run [--once]',
  '                 long-poll the shared state service, claim one ready run at a time, run',
  '                 it with this machine\'s executors and report its record back',
  '  answer <item-id> <text> [--answers <json>] [--as <name>] [--scope once|deny|always|bypass] [--expires <hours>] [--target <type>:<value>] [--hold <seconds>] [--shown <digest>] [--json]',
  '  answer <item-id> --take-back [--as <name>] [--json]',
  '                 answer a needs-you item and queue the run that continues it, or',
  '                 confirm or reject a memory or skill proposal, or dismiss a failure',
  '                 notice; --as records who answered',
  '                 and needs a tty unless it is you; --scope records what the',
  '                 answer grants, once or deny, whatever the text says; with no',
  '                 --scope the word deny records deny, a bare no is refused as',
  '                 unclear and any other text records once; only approve or yes',
  '                 approves an action, and a question that asks for an answer takes',
  '                 any words, no among them, and approves nothing;',
  '                 --scope always approves the item once and lets its bot do',
  '                 exactly the action it showed without asking for --expires hours,',
  '                 1 to 24, which it needs; it is refused for pay, credentials,',
  '                 merge and deploy, which ask every time; --target names the one',
  '                 place it holds for instead, which send, share and post need:',
  '                 recipient:<email or @handle>, channel:#<name> or domain:<host>;',
  '                 --scope bypass approves the item once and lets its bot act',
  '                 without asking for --expires 1, one hour, or 20 answers on every',
  '                 option-free question except pay, send, merge, deploy and',
  '                 credentials;',
  '                 always and bypass come from the terminal only;',
  '                 conversation is refused grant-scope-unsupported;',
  '                 --hold starts the next run 0 to 60 seconds later, --shown is the',
  '                 digest of the skill draft or test you read, another is refused;',
  '                 --take-back takes the answer back, with a permission it gave,',
  '                 until its run has started, and always prints one document;',
  '                 --json prints what the answer recorded as one document',
  '  grants list [--all | --history] [--json]',
  '                 list each live standing grant with its bot, kind, expiry and target,',
  '                 a bypass under the kind bypass; --all adds the ended ones and why;',
  '                 --history prints every grant issue, replace, use and revoke instead',
  '  grants revoke <grant-id> [--json]',
  '                 end one standing grant now, so its bot asks again, and open a',
  '                 question it answered whose run has not started; both grant',
  '                 verbs are refused inside a bot run',
  '  skill propose <run-id> [--name <skill-name>]',
  '                 write a draft SKILL.md and a proposal.json from one finished run',
  '                 into the state root and raise one review item to answer with',
  '                 confirm or reject; --name defaults to the run\'s bot id, and a',
  '                 confirm installs the draft as .skilled/bot-skills/<name>/SKILL.md',
  '  fixture propose <run-id>',
  '                 write a regression fixture candidate from one finished run and',
  '                 raise one review item to confirm or reject',
  '  fixture check <bot-id> [--repeats <n>] [--json]',
  '                 run each promoted fixture through the stub acceptance run and',
  '                 report any baseline pass that is now lost',
  '  chat <id> [--message <text> | --transcript [--json] | --list [--json]] [--conversation <name>]',
  '                 talk to a bot: each message is one run, and its reply is the next',
  '                 line of the conversation file. With neither option it opens a loop',
  '                 that /exit or /quit leaves. --message - reads the text from stdin,',
  '                 and a message that starts with @<bot-id> or @<alias> goes to that bot',
  '  chat <id> --rename <title> [--conversation <name>]',
  '                 give one conversation the title its list shows; without one a',
  '                 conversation is called by its first message. A reset, a delete or',
  '                 a prune drops the title with the conversation',
  '  chat <id> --search <text> [--conversation <name>] [--json]',
  '                 print every stored message of the bot\'s conversations that holds',
  '                 the text, literal and ignoring case, newest first. With --conversation',
  '                 the search covers that one conversation only',
  '  chat <id> (--reset | --delete) [--conversation <name>]',
  '                 remove one conversation\'s file; memory is never touched',
  '  chat <id> --prune --older-than <days>',
  '                 remove every conversation of the bot whose newest message is older',
  '                 than the given whole number of days. A running listener and bots status',
  '                 --rebuild also remove every conversation past channels.conversationDays',
  '                 in bots/config.json (default 30, 0 keeps all), shell chats included.',
  '                 --reset, --delete and --prune are refused inside a bot run',
  '  remember <fact> [--bot <id>] [--type <type>] [--as <name>]',
  '                 add one fact to the shared memory file, or with --bot to that',
  '                 bot\'s own; --type is user, general, feedback or reference',
  '  remember --list [--bot <id>] [--json]',
  '                 list the facts with their ids; --json prints one document',
  '  remember --forget <entry-id> [--bot <id>]',
  '                 remove the fact whose id --list printed',
  '  channel link <channel> [--secret <name>] [--as <name>]',
  '                 print a one-time code that a chat sends back to link itself to',
  '                 you, or with --as to a roster member, which needs a tty unless',
  ...helpLines(`it is you; the channel is ${helpNameList(channelLists().network)} and --secret names the vault secret it reads, the channel name by default`),
  '  channel unlink <channel>',
  '                 switch a channel off and remove its linked chats',
  '  channel roster add <name> [--role owner|member]',
  '  channel roster remove <name>',
  '  channel roster list',
  '                 the only way to write operators.json, who may answer from a chat;',
  '                 --role defaults to member and an owner add replaces the owner',
  '  channel list [--json]',
  '                 each configured channel with its linked chats, queued sends and listener,',
  '                 then one held line per chat holding a prompt and one notApprover line',
  '                 per actor a chat refused; --json prints one document',
  '  channel dead [--json]',
  '                 every send that may not have arrived: unknown or failed and not yet',
  '                 dismissed, with its key, channel, chat, age and the parts that landed',
  '  channel resend <key>',
  '                 after a typed yes, queue a dead letter again under a new key and close',
  '                 the old one; the whole message goes again, so a part that landed repeats',
  '  channel dismiss <key> | --older-than <age>',
  '                 close a dead letter without sending it again; --older-than 7d closes',
  '                 every one that last moved that long ago, after a typed yes',
  '  channel send <channel> <conversation> <text>',
  '                 queue one test message to a linked chat and send it now',
  '  channel drain',
  '                 send every due queued message once; exits 1 when one failed or may',
  '                 have landed, and never resends a message that may have landed',
  '  channel listen <channel>',
  ...helpLines(`run one transport until stopped: ${helpNameList(channelLists().listen)}`),
  '  setup channel <channel> [--check [--json]] [--remove] [--secret <name>] [--as <name>]',
  '                 [--tunnel quick|named|own] [--hostname <host>]',
  '                 take a channel from nothing to a linked chat: store its secrets, start its jobs',
  '                 and link this terminal\'s operator, asking a typed yes before any install;',
  '                 --check reports each step and changes nothing, --remove undoes what setup did;',
  '                 channel setup <channel> is the old name and keeps working',
  '  setup [--check [--json]] [--remove]',
  '                 set this repository up for bots in one guided run: the runtime',
  '                 dependencies, the state root, bots/config.json, a first bot from',
  '                 a recipe and the drain job, then the screen and channel offers,',
  '                 each host change after a typed yes; --check reports each step',
  '                 and changes nothing, --remove undoes what setup did',
  ...(FACTORY_INCLUDED ? [
    '  setup factory [<bot-id>] [--check [--json]]',
    '                 fit the software factory to this repository: its settings, bots, secrets,',
    '                 clone, approvals and the job that keeps it running, each after a typed yes;',
    '                 a stopped run goes on where it stopped, and a bot id adds one more bot;',
    '                 --check reports each step and changes nothing',
  ] : []),
  '  intake listen <provider> [--port <n>] [--secret <name>] [--team <id>]',
  '                 run one webhook listener on 127.0.0.1 until stopped, for clickup, github',
  '                 or linear; --port defaults to 47800 and --secret names the vault secret',
  '                 that signs each event, <provider>-webhook by default',
  '                 --team, for clickup only, polls that team on the slots of each bot\'s poll start',
  '  intake preview clickup --team <id>',
  '                 print the kept and skipped decisions of the next ClickUp poll pass for that',
  '                 team, with the same fetch and the same rules a pass uses, and write nothing:',
  '                 no inbox request, no cursor and no catch-up report',
  '  gateway serve',
  '                 run the credential gateway on 127.0.0.1 until stopped: it holds the',
  '                 anthropic-api-key and openai-api-key vault secrets, and a bot with',
  '                 gateway: true reaches its model only through it, with a run token',
  '  secret set <name> [--store keychain|file]',
  '                 store one secret in the vault, read from a prompt with echo off,',
  '                 or one piped line, and never from an argument; --store picks',
  '                 the keychain or a 0600 file, the keychain by default when the host has one',
  '  secret list    print each stored name, its store and when it was set, never a value',
  '  secret forget <name>',
  '                 remove a secret from the vault and from both stores',
  '  git-credential get|store|erase --run-id <run-id>',
  '                 the git credential helper a push runs: get prints the run\'s GitHub App token',
  '                 only for https://github.com and the one repository it was minted for, and',
  '                 nothing otherwise. store and erase keep nothing. The state root and identity',
  '                 come only from SKILLED_BOTS_STATE_ROOT and SKILLED_BOTS_IDENTITY. Refused inside a bot run',
  '  status [--json] [--ready [--bot <id>]] [--rebuild] [--all] [--unregister <owner/name>]',
  '                 show every installed bot, its last run and delivery, and open',
  '                 needs-you items, from the status index; --rebuild rebuilds the',
  '                 index from run records, --unregister hides an identity\'s rows',
  '                 and deletes nothing, --all shows hidden identities too',
  '  activity [--json] [--explain <bot>]',
  '                 what every bot is doing, grouped: needs you, working, scheduled,',
  '                 done, stopped, failed and recurring, and --json prints one document;',
  '                 --explain prints one bot\'s rows with why each is where it is',
  '  stop <bot> [--json]',
  '                 end the bot\'s run in flight: its child\'s process group is ended and',
  '                 the record says stopped-by-operator; exits 4 when nothing runs; --json',
  '                 prints each run it ended as one document',
  '  steer <bot> --message <text> [--run-id <id>] [--follow-up] [--conversation <name>] [--json]',
  '                 add a message to the bot\'s run in flight: it lands in the named',
  '                 conversation and reaches the run when the run can take it. A message',
  '                 the run never took is queued for its next run',
  '  routines [--json]',
  '                 every bot with a routine block: its start, what it does, its',
  '                 outcome, the switch it reads as and its failure streak',
  '  watch check <rule file>',
  '                 read one JSON number and advance one watch rule; a quiet check',
  '                 prints [SILENT], and a firing check prints its rule id and number',
  '  tickets folder <bot> <folder> [--list <list-id>]',
  '                 save the notes folder and the ClickUp list id of a bot in its state file',
  '  tickets check <bot>',
  '                 mark new or changed notes pending; a quiet check prints [SILENT]',
  '  tickets read <bot>',
  '                 print the pending notes as untrusted blocks with secrets redacted, read-only',
  '  tickets collect <bot> <file>',
  '                 judge a proposal list against the pending notes and move them to seen',
  '  tickets list <bot>',
  '                 print every proposal as a Markdown list, read-only',
  '  tickets resolve <bot> <proposal-id> (--created <task-id> | --not-created)',
  '                 settle one uncertain ClickUp call after the operator checked it',
  '  runs [--json]',
  '                 every run record newest first: when it was dispatched, the',
  '                 repository, bot, run, exit, duration and cost, read-only',
  '  runs show <run-id> [--json] [--all]',
  '                 what one run did: its exit, delivery, kept worktree and answer, read-only;',
  '                 a run of this repository unless --all, and refused inside a bot run',
  '  workflow check [--json]',
  '                 check the workflow files under bots/ with the definition checker,',
  '                 read-only, and print only their lines; --json prints one document',
  '  workflow approve <workflow-id> [--json]',
  '                 approve one workflow file by its sha256 under the state root, so the',
  '                 drain follows its chain until the file changes; refused inside a bot run',
  '  cloud setup [--server <user@host>] [--key <file>] [--check]',
  '                 store the server connection, then check the settings, the',
  '                 connection, the vault, the container and both logins.',
  '                 --check changes nothing and only reports each step',
  '  cloud start [--name <job>] [--file <path>]',
  '                 start one job on the server. The task comes from stdin',
  '                 or the file, and only the current commit goes along',
  '  cloud list [--json]',
  '                 one row per job on the server with its state and start time',
  '  cloud show <job>',
  '                 one job with its state, commits, uncommitted files and log',
  '  cloud tell <job> [--file <path>]',
  '                 send a follow-up message from stdin or the file to a job',
  '                 that is not working. A working job refuses and names open',
  '  cloud open <job>',
  '                 put the job session on this terminal. Needs a terminal',
  '  cloud stop <job>',
  '                 stop the job session on the server',
  '  cloud fetch <job>',
  '                 bring the job commits to refs/cloud/<job> on this Mac and',
  '                 name each fetched file that can act here before it lands',
  '  cloud remove <job> [--yes]',
  '                 remove the job copy on the server. Work this Mac does not',
  '                 have yet is named first and needs a typed yes or --yes',
  '  cloud app on|off|status',
  '                 switch the Claude app server on the server copy named app',
  '  ui [--ascii] [--bell] [--bell-failed] [--no-mouse] [--no-motion] [--theme <system|dark|mono>]',
  '     [--nerd-font] [--terminal <ghostty|wezterm|kitty|terminal|here>]',
  '                 open the terminal screen; the binary is built from .skilled/skills/system-skilled-bots/app',
  '                 with cargo build --release --locked, NO_COLOR draws it without colour',
  '  ui --version  print the version of the screen binary, without opening it',
  '                 BOTS_UI_BINARY names the screen binary when it lies outside the checkout',
  '  ui --download   download the prebuilt screen for macOS or Linux after a typed yes, install it only when its',
  '                 SHA-256 matches the release manifest and its contract matches this CLI\'s',
  '                 and --ascii draws plain ASCII glyphs',
  '                 --bell rings the terminal bell when more items wait',
  '                 --bell-failed also rings it once for each failed run',
  '                 the mouse is captured, so the wheel scrolls and a click acts as its key;',
  '                 --no-mouse leaves the mouse to the terminal (--mouse is still accepted)',
  '                 --no-motion draws no animation, as BOTS_NO_MOTION=1 does',
  '                 --theme opens in that theme, system by default; NO_COLOR still wins',
  '                 the screen draws in the current terminal, whatever it is, and --terminal here does the same;',
  '                 --nerd-font is kept for a Nerd Font; no screen draws its icons today',
  '                 --terminal ghostty, wezterm, kitty or terminal opens a new window of that terminal on macOS',
  '                 in JetBrainsMono Nerd Font with its icons; over SSH, in tmux or screen, without a TTY',
  '                 and off macOS it draws in the current terminal instead',
  '',
  'exit codes: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 chat message saved and waiting for a free bot, 7 host too busy for a backup, 70 internal error',
  'under --json a usage error prints one {"ok":false,"refusal":"usage"} object on stdout and no prose',
  '',
  'approvals: a bot asks before an action in this order, and the first answer wins:',
  '  1. a kind of action: pay, credentials, delete, send, share or post',
  '  2. a rule, 3. auto-review, 4. extra vigilant',
  'rungs 2 to 4 are not implemented, because no store supplies them.',
].join('\n');

// The help an operator sees first: the verbs of a working day, with the rest one command away. A
// usage refusal prints this too, so a typo is answered with the short list and not the full one.
const SHORT_USAGE = [
  'usage: bots [<verb>] [id] [--repo <path>] [--skilled-tree <path>]',
  '       bots with no verb opens the screen on a terminal and prints bots list otherwise',
  '',
  'verbs:',
  '  list [--json] [--state <group>]      every bot once, in its most urgent group',
  '  show <bot> [--json] [--answered]     one bot\'s timeline: schedule, messages, runs, questions',
  '  show <bot> --follow                  the steps of its run, printed as they happen',
  '  run <bot>                            run one bot now',
  '  stop <bot>                           end the bot\'s run in flight',
  '  steer <bot> --message <text>         add a message to its run in flight',
  '  chat <bot> [--message <text>]        talk to a bot; each message is one run',
  '  answer <item-id> <text> [--scope once|deny|always|bypass]',
  '                                       answer a question a bot is waiting on',
  '  schedule install|uninstall|preview <bot>',
  '                                       a cron bot\'s schedule, or a drain, listener or intake job',
  '  enable|disable|pause|resume <bot>    the switches: stop or hold a bot\'s runs, and lift them',
  ...(FACTORY_INCLUDED
    ? [
      '  setup [channel <channel>|factory [<bot-id>]] [--check]',
      '                                       set this repository, one channel or the software factory up',
    ]
    : [
      '  setup [channel <channel>] [--check]',
      '                                       set this repository or one channel up',
    ]),
  '  ui                                   open the terminal screen',
  '',
  'bots help all lists every verb with its options, and the exit codes.',
  'status, activity, routines and inbox are now bots list; runs show and activity --explain are',
  'now bots show; channel setup is now setup channel. The old names keep working.',
].join('\n');

/**
 * The old names of the reads and of channel setup, each with the name that replaced it.
 *
 * An old name keeps working with its own output, so a script, an installed job and a screen built
 * for the old reads go on as before. When a person types one, one line on stderr names the new
 * verb. Under --json, or inside a scheduled fire, nothing is said: stdout and job logs stay clean.
 * The forms installed jobs and the git hook run, run --schedule-index, drain --scheduled, channel
 * listen, intake listen, enqueue --git-commit and enqueue --git-rewrite, are current names and are never listed here.
 */
const VERB_ALIASES = Object.freeze([
  { words: ['channel', 'setup'], now: 'setup channel' },
  { words: ['runs', 'show'], now: 'show <bot>' },
  { words: ['activity'], option: 'explain', now: 'show <bot>' },
  { words: ['activity'], now: 'list' },
  { words: ['status'], now: 'list' },
  { words: ['routines'], now: 'list' },
  { words: ['inbox'], now: 'list' },
]);

const COMMON_OPTIONS = ['repo', 'skilled-tree'];
// Options that are switches and take no value.
const FLAG_OPTIONS = new Set(['scheduled', 'rebuild', 'json', 'all', 'ready', 'full-access', 'ascii', 'bell', 'bell-failed', 'mouse', 'no-mouse', 'no-motion', 'download', 'version', 'follow', 'jsonl', 'list', 'transcript', 'check', 'remove', 'reset', 'delete', 'prune', 'nerd-font', 'answered', 'metered', 'history', 'acceptance', 'yes', 'dry-run', 'once', 'take-back', 'follow-up', 'give-role-back', 'not-created']);
const SCHEDULE_ACTIONS = ['install', 'uninstall', 'preview'];
// The form of a run id on the command line, the safe segment the runtime's state-root module accepts.
const RUN_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// How often a follow looks at the steps file.
const FOLLOW_TICK_MS = 250;
// How old an unrefreshed lease may be before a follow asks whether its pid is still the runner's.
// The runner refreshes it every 15 seconds and never blocks for this long.
const FOLLOW_LEASE_AGE_MS = 10 * 60_000;
// The themes the terminal screen's --theme takes, mirroring ThemeName::parse in the crate.
const UI_THEMES = ['system', 'dark', 'mono'];
// The theme the screen no longer draws. An old launch line that still names it draws dark with
// one notice, as the crate's own REMOVED_THEME does, rather than failing to start.
const REMOVED_THEME = 'light';
const REMOVED_THEME_NOTICE = 'the light theme was removed; drawing dark';
// The values --terminal takes, mirroring TERMINAL_CHOICES in the runtime's ui-window module. The list
// is repeated here because these refusals run before the runtime loads.
const UI_TERMINALS = ['ghostty', 'wezterm', 'kitty', 'terminal', 'here'];
const SKILL_ACTIONS = ['propose'];
// The name grammar a skill folder must match, mirroring SKILL_NAME_PATTERN in the runtime's skills
// module. The pattern is repeated here because these refusals run before the runtime loads.
const SKILL_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const FIXTURE_ACTIONS = ['propose', 'check'];
// The verb table stays the set the route drift check reads; fixture is an operator-only verb whose
// parse entry sits beside the table instead of inside it.
const FIXTURE_SPEC = { ids: 2, options: ['repeats', 'json'] };
// The bridge is an operator-only verb like fixture, so its parse entry sits beside the table too.
const BRIDGE_SPEC = { ids: 3, options: ['json', 'once'] };
const BRIDGE_ACTIONS = ['register', 'run'];
// The cloud verb is operator-only like fixture and bridge, so its parse entry sits beside the table
// too. The verb table stays the set the route drift check reads, and its sub verbs check their own
// options inside the parser.
const CLOUD_SPEC = { ids: 2, options: ['server', 'key', 'check', 'name', 'file', 'json', 'yes'] };
const CLOUD_ACTIONS = ['setup', 'start', 'list', 'show', 'tell', 'open', 'stop', 'fetch', 'remove', 'app'];
const CLOUD_APP_ACTIONS = ['on', 'off', 'status'];
const ENQUEUE_OPTIONS = ['source', 'event-id', 'key', 'prompt', 'origin', 'fired-slot', 'git-commit', 'git-rewrite', 'priority'];
// The rewrite kinds git passes its post-rewrite hook.
const GIT_REWRITE_KINDS = ['amend', 'rebase'];
// One line of the pairs git writes to post-rewrite: the old SHA, the new SHA and, after a rebase, extra data.
const REWRITE_PAIR_PATTERN = /^([0-9a-f]{40}|[0-9a-f]{64}) ([0-9a-f]{40}|[0-9a-f]{64})(?: .*)?$/;
const STATUS_OPTIONS = ['rebuild', 'json', 'all', 'unregister', 'ready', 'bot'];
// The reads --with may name, in the order the screen draws them.
const WITH_NAMES = ['status', 'activity', 'routines', 'list', 'show', 'chat'];
// The parts of --with that read one bot, which --bot names.
const WITH_BOT_NAMES = ['show', 'chat'];
// The groups bots list places a bot in, most urgent first, mirroring BOARD_GROUPS in the runtime's
// board module. The list is repeated here because the --state refusal runs before the runtime loads.
const BOARD_GROUPS = ['needs_you', 'failed', 'working', 'scheduled', 'done', 'idle'];
const REMEMBER_OPTIONS = ['bot', 'type', 'as', 'list', 'json', 'forget'];
// The providers bots intake listen can serve, mirroring INTAKE_PROVIDERS in the runtime's event
// adapters module. The list is repeated here because these refusals run before the runtime loads.
const INTAKE_PROVIDERS = ['clickup', 'github', 'linear'];
// The port the intake binds when the operator names none, mirroring DEFAULT_INTAKE_PORT in the
// runtime's event intake module. The number is repeated here for the same reason.
const DEFAULT_INTAKE_PORT = 47800;
// The lowest port an installed intake may bind, mirroring INTAKE_PORT_MIN in the runtime's
// installer, repeated because this refusal runs before the runtime loads.
const INTAKE_PORT_MIN = 1024;
// The line each empty read prints under its empty line, so an empty list says what would fill it.
// The routines and inbox lines copy the screen's own empty-pane copy.
const EMPTY_TEACHING = Object.freeze({
  routines: 'A routine is the four-part block in a BOT.md: what it does, when it starts, whether it acts or tells, and when it is done.',
  inbox: 'A bot that needs an answer appears here.',
  status: 'A bot appears here once it has run or its schedule is installed.',
  runs: 'A run appears here once a bot has run.',
  channels: 'A channel appears here once a chat is linked with bots channel link <channel>.',
  grants: 'A grant appears here once you answer a question with --scope always or bypass and --expires <hours>.',
  roster: 'A name appears here once you add it with bots channel roster add <name> --role owner.',
});
const ROSTER_ROLES = ['owner', 'member'];
// The name grammar a stored secret must match, mirroring SECRET_NAME_PATTERN in the runtime's
// secrets module. The pattern is repeated here because these refusals run before the runtime loads.
const SECRET_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const SECRET_NAME_MAX = 64;
// The stores a set may name, mirroring SecretBackend in the runtime's secrets module.
const SECRET_STORES = ['keychain', 'file'];
// The longest value a set accepts, counted in code points. The longest piped line it reads before
// refusing. Both mirror the bounds the runtime's secrets module refuses at.
const SECRET_VALUE_MAX_CODE_POINTS = 16_384;
const SECRET_PIPE_MAX_BYTES = 65_536;
// The set refusals that mean the request itself was written wrong, as opposed to a store that broke.
const SECRET_USAGE_REASONS = new Set(['secret-name-invalid', 'secret-empty', 'secret-too-long', 'secret-keychain-unavailable']);
// How many positional arguments each verb takes, and the options it accepts beyond the common ones.
const VERB_SPECS = {
  run: { ids: 1, options: ['schedule-index', 'as', 'json', 'acceptance', 'yes'] },
  disable: { ids: 1, options: [] },
  enable: { ids: 1, options: [] },
  pause: { ids: 1, options: [] },
  resume: { ids: 1, options: [] },
  inbox: { ids: 0, options: ['json', 'all', 'with', 'bot', 'conversation'] },
  enqueue: { ids: 1, options: [...ENQUEUE_OPTIONS, 'json'] },
  drain: { ids: 0, options: ['scheduled'] },
  answer: { ids: 2, options: ['as', 'scope', 'expires', 'target', 'hold', 'shown', 'take-back', 'json', 'answers'] },
  grants: { ids: 2, options: ['json', 'history', 'all'] },
  chat: { ids: 1, options: ['message', 'transcript', 'list', 'conversation', 'json', 'reset', 'delete', 'prune', 'older-than', 'search', 'rename'] },
  remember: { ids: 1, options: REMEMBER_OPTIONS },
  channel: { ids: 0, options: ['role', 'secret', 'as', 'json', 'check', 'remove', 'tunnel', 'hostname', 'older-than'] },
  intake: { ids: 2, options: ['port', 'secret', 'team'] },
  gateway: { ids: 1, options: [] },
  secret: { ids: 0, options: ['store'] },
  'git-credential': { ids: 1, options: ['run-id'] },
  skill: { ids: 2, options: ['name'] },
  schedule: { ids: 2, options: ['full-access', 'metered', 'port', 'team', 'tunnel', 'json'] },
  host: { ids: 2, options: ['dry-run', 'json', 'check', 'recipient', 'public-key', 'private-key', 'identity', 'give-role-back'] },
  status: { ids: 0, options: STATUS_OPTIONS },
  activity: { ids: 0, options: ['json', 'explain'] },
  stop: { ids: 1, options: ['json'] },
  steer: { ids: 1, options: ['message', 'run-id', 'follow-up', 'conversation', 'json'] },
  routines: { ids: 0, options: ['json'] },
  watch: { ids: 2, options: [] },
  tickets: { ids: 3, options: ['list', 'created', 'not-created'] },
  runs: { ids: 2, options: ['json', 'all'] },
  workflow: { ids: 1, options: ['json'] },
  ui: { ids: 0, options: ['ascii', 'bell', 'bell-failed', 'mouse', 'no-mouse', 'no-motion', 'theme', 'download', 'version', 'nerd-font', 'terminal'] },
  setup: { ids: 0, options: ['check', 'remove', 'json'] },
  list: { ids: 0, options: ['json', 'state'] },
  show: { ids: 1, options: ['json', 'answered', 'follow', 'run', 'after', 'jsonl'] },
};
// Verbs whose id is a bot, so identity and the state root come from that bot's installed job first.
const ON_ONE_BOT = new Set(['run', 'enable', 'disable', 'pause', 'resume', 'stop', 'steer']);
const KNOWN_OPTIONS = new Set([...COMMON_OPTIONS, ...ENQUEUE_OPTIONS, ...STATUS_OPTIONS, 'schedule-index', 'as', 'scope', 'expires', 'target', 'hold', 'shown', 'answers', 'bot', 'type', 'forget', 'role', 'secret', 'port', 'team', 'store', 'name', 'message', 'conversation', 'search', 'rename', 'older-than', 'tunnel', 'hostname', 'with', 'theme', 'terminal', 'explain', 'state', 'run-id', 'repeats', 'run', 'after', 'recipient', 'public-key', 'private-key', 'identity', 'server', 'file', 'created', 'not-created', ...FLAG_OPTIONS]);
// The marker a bot schedule's job file sets, the renderer's SCHEDULED_FIRE_ENV. A schedule index
// moves the schedule's slot accounting, so only the installed job may pass one.
const SCHEDULED_FIRE_ENV = 'SKILLED_BOTS_SCHEDULED_FIRE';
const PINNED_IDENTITY_ENV = 'SKILLED_BOTS_IDENTITY';
const PINNED_STATE_ROOT_ENV = 'SKILLED_BOTS_STATE_ROOT';
// The names an actor may take, mirroring ACTOR_PATTERN in the runtime's actor module. The pattern
// is repeated here because these refusals run before the runtime loads.
const ACTOR_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
// The entry types a memory line may name, mirroring MEMORY_TYPES in the runtime's memory module.
// The list is repeated here because these refusals run before the runtime loads.
const MEMORY_TYPES = ['user', 'general', 'feedback', 'reference'];
// The operator pinned into a job at install time, the runtime's PINNED_OPERATOR_ENV.
const PINNED_OPERATOR_ENV = 'SKILLED_BOTS_OPERATOR';
// A scope that would grant every answer in a conversation, which this command cannot record.
const UNSUPPORTED_SCOPES = new Set(['conversation']);
// The scopes an answer may take. always records once and writes a standing grant beside it.
const ANSWER_SCOPES = new Set(['once', 'deny', 'always', 'bypass']);
// The actions of the grants verb.
const GRANT_ACTIONS = ['list', 'revoke'];
// The actions git passes a credential helper, mirroring CREDENTIAL_ACTIONS in the runtime's
// git-credential module. Repeated here because the usage refusal runs before the runtime loads.
const GIT_CREDENTIAL_ACTIONS = ['get', 'store', 'erase'];
// Every verb whose every form writes, which a bot child may not run. A verb with a read form gets
// its own check beside the remember and secret ones, and a new verb joins this list unless it is a
// pure read.
const CHILD_REFUSED_VERBS = new Set(['answer', 'enable', 'skill', 'fixture', 'run', 'disable', 'pause', 'resume', 'stop', 'steer', 'enqueue', 'drain', 'schedule', 'intake', 'gateway', 'host', 'bridge', 'cloud', 'watch']);
// Free text a person types: a prompt such as "- fix the lint warnings" may start with a dash, and
// a chat message and a conversation title such as "-draft notes" are free text too. A value that is
// itself one of this CLI's flags still means the value was left out.
const FREE_TEXT_OPTIONS = new Set(['prompt', 'origin', 'key', 'message', 'search', 'rename']);
// How long bots stop waits for a run to close before it says the run is still ending. A run reads
// its stop request once a second and gives its child's group a few seconds' grace before SIGKILL.
const STOP_WAIT_MS = 20_000;
// A terminal wraps a pasted block in these two sequences once bracketed paste is on, so the chat
// loop can tell a paste from a person pressing Enter on each line.
const PASTE_START = '\x1b[200~';
const PASTE_END = '\x1b[201~';
// The exit of an error nothing caught, the sysexits software-error code, kept apart from 1 so a
// script can tell a crash from a run that failed.
const INTERNAL_ERROR_EXIT = 70;
// What a usage refusal under --json puts where the message echoed a typed value.
const TYPED_VALUE = '<value>';
// The arguments of a call that asked for --json, so a usage refusal prints one object and can tell
// what was typed; null for a call that prints prose. main sets it once, before anything can refuse.
let usageArgv = null;
// The words the full help uses, built on first need: every verb, action, option name and value it
// lists, such as a channel name. A usage object echoes only these.
let helpWords = null;

// ─────────────────────────────────────────────────────────────────────────────
// 3. ARGUMENT PARSING & CALLER CHECKS
// ─────────────────────────────────────────────────────────────────────────────

function missingValue(name, value) {
  if (value === undefined) return true;
  if (!value.startsWith('-')) return false;
  if (!FREE_TEXT_OPTIONS.has(name)) return true;
  return value === '--' || value === '-h' || value === '--help' || (value.startsWith('--') && KNOWN_OPTIONS.has(value.slice(2)));
}

/**
 * Whether the call asked for --json, read from the raw arguments so a call the parser refuses
 * still gets the machine form. A bare -- ends the options, so free text after it never counts.
 *
 * @param {string[]} argv - The arguments after the script name
 * @returns {boolean} True when --json stands among the options
 */
function jsonRequested(argv) {
  const end = argv.indexOf('--');
  return (end === -1 ? argv : argv.slice(0, end)).includes('--json');
}

function isHelpWord(word) {
  if (helpWords === null) {
    helpWords = new Set(`${USAGE}\n${SHORT_USAGE}`.split(/[^A-Za-z0-9_-]+/).map((found) => found.replace(/^-+/, '')).filter(Boolean));
  }
  return helpWords.has(word.replace(/^-+/, ''));
}

/**
 * The detail a usage refusal carries under --json.
 *
 * Every value the message echoes from what was typed, an unknown option, a stray argument or an
 * option's value, reads <value> unless it is a word the full help itself uses. A token pasted where
 * an option, an id or a value belongs would otherwise land in a log as data. The prose form keeps
 * the full echo, because it goes to the person who typed it.
 *
 * @param {string|undefined} message - The usage message the prose form prints
 * @param {string[]} argv - The arguments of the call
 * @returns {string|null} The detail, or null when there is no message
 */
function usageDetail(message, argv) {
  if (!message) return null;
  let detail = message;
  // An option written --name=value echoes as one token, so its name and its value are judged apart.
  const typed = new Set(argv.flatMap((token) => token.split(/[=,]/)).map((part) => part.trim()));
  for (const part of typed) {
    if (part.length < 2 || isHelpWord(part)) continue;
    const escaped = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    detail = detail.replace(new RegExp(`(?<![A-Za-z0-9_-])${escaped}(?![A-Za-z0-9_-])`, 'g'), TYPED_VALUE);
  }
  return detail;
}

function usageExit(message, stream = process.stderr, stdout = process.stdout) {
  // A script that asked for a document reads stdout, so a mistyped call answers there as one object.
  if (usageArgv !== null) {
    stdout.write(`${JSON.stringify({ version: 1, ok: false, refusal: 'usage', detail: usageDetail(message, usageArgv) })}\n`);
    return 2;
  }
  if (message) stream.write(`bots: ${message}\n`);
  stream.write(`${SHORT_USAGE}\n`);
  return 2;
}

/**
 * The lines of the full help that describe one verb: every entry whose first word is the verb,
 * with its continuation lines, in the order the full help prints them.
 *
 * @param {string} verb - A verb of the verb table
 * @returns {string[]} The verb's lines, empty for a word the full help never lists
 */
function verbHelp(verb) {
  const lines = USAGE.split('\n');
  const kept = [];
  let keeping = false;
  for (const line of lines.slice(lines.indexOf('verbs:') + 1)) {
    if (line === '') break;
    // An entry starts two spaces in, and its continuation lines sit deeper.
    const entry = /^ {2}(\S+)/.exec(line);
    if (entry !== null) keeping = entry[1] === verb;
    if (keeping) kept.push(line);
  }
  return kept;
}

/**
 * The one line an old verb name prints on stderr, or null when it prints nothing.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} env - The environment, read for the scheduled-fire marker
 * @returns {string|null} The notice, or null for a current name, a --json call, a scheduled fire or a bot run
 */
function aliasNotice(argv, env) {
  // A scheduled fire and a bot's own child are machine callers, and their stderr is a log.
  const scheduled = env[SCHEDULED_FIRE_ENV];
  if ((typeof scheduled === 'string' && scheduled !== '') || isBotChild(env)) return null;
  const parsed = parseArgs(argv);
  if (parsed.error || parsed.help) return null;
  // --with is the screen's combined read and needs --json, so it is a machine call as well.
  if (parsed.options.json === true || parsed.options.with !== undefined) return null;
  const words = barWords(argv);
  const alias = VERB_ALIASES.find((entry) => entry.words.every((word, index) => words[index] === word)
    && (entry.option === undefined || parsed.options[entry.option] !== undefined));
  if (alias === undefined) return null;
  const old = alias.option === undefined ? alias.words.join(' ') : `${alias.words.join(' ')} --${alias.option}`;
  return `bots: '${old}' is now 'bots ${alias.now}'; the old name keeps working`;
}

/**
 * What bare bots does: the screen when a person sits at a terminal, the list when it is piped.
 *
 * @param {{ stdinTty: boolean, stdoutTty: boolean }} io - Whether stdin and stdout are terminals
 * @returns {'ui'|'list'} The verb bare bots runs
 */
function bareVerb(io) {
  return io.stdinTty && io.stdoutTty ? 'ui' : 'list';
}

// The OS user's name, or null when the lookup fails, so a name that cannot be read never matches.
function osUser() {
  try {
    return require('node:os').userInfo().username;
  } catch {
    return null;
  }
}

// Whether this process is a bot's own child, which the dispatcher marks with a run id and a
// dispatched session marks with the child flag. A child runs as the same OS user as the operator,
// so the marker is the only thing that tells them apart. It is a bar against the ordinary case and
// not an authentication: a child that clears the marker is not stopped by it.
function isBotChild(env) {
  const runId = env.SKILLED_BOT_RUN_ID;
  if (typeof runId === 'string' && runId !== '') return true;
  return env.AI_SESSION_CHILD === '1';
}

// The refusals that keep a script from claiming another person's name. They run here, before the
// runtime loads, so no caller reaches the answer or the run with a borrowed name.
function checkActorOptions(parsed) {
  const { options } = parsed;
  const isAnswer = parsed.verb === 'answer';
  const given = options.as !== undefined;
  const actor = given ? options.as.trim() : '';
  if (given && actor === '') return { message: 'option --as needs a value' };
  if (given && !ACTOR_PATTERN.test(actor)) return { message: '--as takes a name' };
  if (isAnswer && options.scope !== undefined) {
    // The refusal stays a parse refusal at exit 2, and its detail says why a conversation-wide allow cannot be recorded.
    if (UNSUPPORTED_SCOPES.has(options.scope)) return { message: 'grant-scope-unsupported: a conversation scope is not supported, answer with --scope once, deny, always or bypass' };
    if (!ANSWER_SCOPES.has(options.scope)) return { message: '--scope takes once, deny, always or bypass' };
  }
  // Only a standing grant or a bypass has a length, so an expiry beside any other scope means the scope was left out.
  if (isAnswer && options.expires !== undefined && options.scope !== 'always' && options.scope !== 'bypass') return { message: '--expires needs --scope always or bypass' };
  // Only a standing grant has a target, for the same reason.
  if (isAnswer && options.target !== undefined && options.scope !== 'always') return { message: '--target needs --scope always' };
  const me = osUser();
  const tty = process.stdin.isTTY === true;
  if (given && !(me !== null && actor === me.trim()) && !tty) return { message: '--as needs a tty' };
  if (isAnswer && !given) {
    const pinned = process.env[PINNED_OPERATOR_ENV];
    const name = pinned === undefined ? '' : pinned.trim();
    const mine = me !== null && name === me.trim();
    if (ACTOR_PATTERN.test(name) && process.env[SCHEDULED_FIRE_ENV] !== '1' && !mine && !tty) {
      return { message: '--as needs a tty' };
    }
  }
  return null;
}

// The refusals a remember request gets before any file is read. They run here, before the runtime
// loads, so a malformed request never reaches a memory file.
function checkRemember(parsed) {
  const { options } = parsed;
  const fact = parsed.args[0];
  const list = options.list === true;
  const forget = options.forget !== undefined;
  if (list && forget) return 'remember takes --list or --forget, not both';
  if (list && fact !== undefined) return 'remember --list takes no fact';
  if (list && options.type !== undefined) return 'remember --list takes no --type';
  if (list && options.as !== undefined) return 'remember --list takes no --as';
  if (forget && fact !== undefined) return 'remember --forget takes no fact';
  if (!list && !forget && (fact === undefined || fact.trim() === '')) return 'remember needs a fact';
  if (options.json === true && !list) return '--json needs --list';
  if (options.type !== undefined && !MEMORY_TYPES.includes(options.type)) return '--type takes user, general, feedback or reference';
  if (forget && !/^[0-9a-f]{8}$/.test(options.forget)) return '--forget takes an entry id';
  return null;
}

// The refusals a refresh request gets before any file is read. They run here, before the runtime
// loads, so a malformed request never reaches a read.
function checkWith(parsed) {
  const { options } = parsed;
  if (options.json !== true) return '--with needs --json';
  const names = options.with.split(',');
  if (names.some((name) => name === '')) return '--with needs at least one name';
  const unknown = names.find((name) => !WITH_NAMES.includes(name));
  if (unknown !== undefined) return `--with names status, activity, routines, list, show or chat: ${unknown}`;
  const seen = new Set();
  for (const name of names) {
    if (seen.has(name)) return `--with names each part once: ${name}`;
    seen.add(name);
  }
  const ofBot = WITH_BOT_NAMES.find((name) => seen.has(name));
  if (ofBot !== undefined && (options.bot === undefined || options.bot === '')) return `--with ${ofBot} needs --bot`;
  if (ofBot === undefined && options.bot !== undefined) return '--bot needs --with show or chat';
  if (options.conversation !== undefined && !seen.has('chat')) return '--conversation needs --with chat';
  return null;
}

function checkEnqueue(options, ids) {
  if (options['git-commit'] !== undefined) {
    const extra = ENQUEUE_OPTIONS.find((name) => name !== 'git-commit' && options[name] !== undefined);
    if (extra) return `--git-commit takes no --${extra}`;
    if (ids.length > 0) return 'enqueue --git-commit takes no bot id';
    return null;
  }
  if (options['git-rewrite'] !== undefined) {
    const extra = ENQUEUE_OPTIONS.find((name) => name !== 'git-rewrite' && options[name] !== undefined);
    if (extra) return `--git-rewrite takes no --${extra}`;
    if (ids.length > 0) return 'enqueue --git-rewrite takes no bot id';
    if (!GIT_REWRITE_KINDS.includes(options['git-rewrite'])) return `--git-rewrite takes ${GIT_REWRITE_KINDS.join(' or ')}`;
    return null;
  }
  if (ids.length === 0) return 'enqueue needs a bot id';
  if (ids.length > 1) return `unexpected argument: ${ids[1]}`;
  if (options.source === undefined) return 'enqueue needs --source';
  // Only their own producers write these three sources, so an operator's request cannot pose as a
  // workflow step, a resume or a commit.
  if (options.source === 'chain') return 'enqueue --source chain is written only by the drain';
  if (options.source === 'answer') return 'enqueue --source answer is written only by bots answer';
  if (options.source === 'git-commit') return 'enqueue --source git-commit is written only by bots enqueue --git-commit';
  if (options['event-id'] === undefined && options.key === undefined) return 'enqueue needs --event-id or --key';
  // The key would win silently, so the event id the operator named would not be the dedupe id.
  if (options['event-id'] !== undefined && options.key !== undefined) return 'enqueue takes --event-id or --key, not both';
  if (options.priority !== undefined && !['high', 'normal', 'low'].includes(options.priority)) return '--priority takes high, normal or low';
  return null;
}

// The refusals a chat request gets before any file is read. They run here, before the runtime
// loads, so a malformed chat request never reaches a conversation file.
function checkChat(ids, options) {
  if (ids.length === 0) return 'chat needs a bot id';
  if (ids.length > 1) return `unexpected argument: ${ids[1]}`;
  // A search or a remove is a call of its own, so a mistyped call never both sends and removes.
  const own = ['reset', 'delete', 'prune', 'search', 'rename'].filter((name) => options[name] !== undefined);
  const sends = ['message', 'transcript', 'list'].filter((name) => options[name] !== undefined);
  if (own.length > 1 || (own.length === 1 && sends.length > 0)) {
    return `chat takes one of ${[...own, ...sends].map((name) => `--${name}`).join(', ')}, not several`;
  }
  // A prune removes files, so a day count that is missing or not a whole number of days 1 or more
  // stops the call before anything is read.
  if (options['older-than'] !== undefined && options.prune !== true) return '--older-than needs --prune';
  if (options.prune === true) {
    if (options['older-than'] === undefined) return 'chat --prune needs --older-than <days>';
    if (!/^[1-9][0-9]{0,5}$/.test(options['older-than'])) return '--older-than takes a whole number of days, 1 or more';
    if (options.conversation !== undefined) return 'chat --prune takes no --conversation';
  }
  if (options.rename !== undefined && options.rename.trim() === '') return 'chat --rename needs a title';
  if (options.search !== undefined) {
    if (options.search.trim() === '') return 'chat --search needs some text';
  }
  // A list names no conversation and sends nothing, so the options that would do either are refused
  // rather than quietly ignored.
  if (options.list === true) {
    if (options.message !== undefined || options.transcript === true) return 'chat --list takes no --message or --transcript';
    if (options.conversation !== undefined) return 'chat --list takes no --conversation';
  }
  if (options.message !== undefined && options.transcript === true) return 'chat takes --message or --transcript, not both';
  if (options.json === true && options.transcript !== true && options.list !== true && options.search === undefined) return '--json needs --transcript, --list or --search';
  if (options.message !== undefined && options.message !== '-' && options.message.trim() === '') return 'chat needs a message';
  return null;
}

// --message - reads the draft from stdin, so a pasted token never sits in a process table. One
// trailing line feed is the end of the line and not part of the message.
function readStdinText() {
  const text = require('node:fs').readFileSync(0, 'utf8');
  return text.replace(/\r?\n$/, '');
}

// The shape of a channel queue key, the same one the queue module accepts.
const QUEUE_KEY_PATTERN = /^[a-z]+-[A-Za-z0-9._-]+$/;

// The channel group takes a subverb and its operands, so its argv is checked here rather than by
// the id count every other verb uses.
function parseChannel(verb, ids, options) {
  const [sub, ...rest] = ids;
  // The plain check reports roster warnings without a subverb, so it is parsed before the group rules.
  if (!sub && options.check === true) {
    const given = ['role', 'secret', 'as', 'json', 'remove', 'tunnel', 'hostname', 'older-than'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel --check takes no --${given}` };
    return { verb, id: undefined, args: ['check'], options };
  }
  if (!sub) return { error: 'channel needs link, unlink, roster, list, send, drain, listen, dead, resend, dismiss or setup' };
  // setup reads --json itself, so the refusal every other sub gets must not take it first.
  if (options.json !== undefined && sub !== 'list' && sub !== 'dead' && sub !== 'setup') return { error: `channel ${sub} takes no --json` };
  // These options describe setup's own steps, so no other sub reads them as its own.
  const setupOnly = ['check', 'remove', 'tunnel', 'hostname'].find((name) => options[name] !== undefined);
  if (setupOnly !== undefined && sub !== 'setup') return { error: `channel ${sub} takes no --${setupOnly}` };
  if (options['older-than'] !== undefined && sub !== 'dismiss') return { error: `channel ${sub} takes no --older-than` };
  // A name the vault refuses would only fail at the store, after the operator typed the value.
  if (options.secret !== undefined && (!SECRET_NAME_PATTERN.test(options.secret) || options.secret.length > SECRET_NAME_MAX)) {
    return { error: '--secret takes a secret name' };
  }
  if (sub === 'link' || sub === 'unlink') {
    if (rest.length === 0) return { error: `channel ${sub} needs a channel: ${channelLists().network.join(', ')}` };
    if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
    if (!channelLists().network.includes(rest[0])) return { error: `channel ${sub} takes ${channelLists().network.join(', ')}` };
    if (options.role !== undefined) return { error: `channel ${sub} takes no --role` };
    if (sub === 'unlink' && options.secret !== undefined) return { error: 'channel unlink takes no --secret' };
    if (sub === 'unlink' && options.as !== undefined) return { error: 'channel unlink takes no --as' };
    return { verb, id: undefined, args: [sub, rest[0]], options };
  }
  if (sub === 'roster') {
    const [action, ...names] = rest;
    if (!action) return { error: 'channel roster needs add, remove or list' };
    if (!['add', 'remove', 'list'].includes(action)) return { error: `unknown channel roster verb: ${action}` };
    if (options.secret !== undefined) return { error: 'channel roster takes no --secret' };
    if (options.as !== undefined) return { error: 'channel roster takes no --as' };
    if (action !== 'add' && options.role !== undefined) return { error: `channel roster ${action} takes no --role` };
    if (action === 'list') {
      if (names.length > 0) return { error: `unexpected argument: ${names[0]}` };
      return { verb, id: undefined, args: ['roster', 'list'], options };
    }
    if (names.length === 0) return { error: `channel roster ${action} needs a name` };
    if (names.length > 1) return { error: `unexpected argument: ${names[1]}` };
    const name = names[0].trim();
    if (!ACTOR_PATTERN.test(name)) return { error: 'channel roster takes a name' };
    if (options.role !== undefined && !ROSTER_ROLES.includes(options.role)) return { error: '--role takes owner or member' };
    return { verb, id: undefined, args: ['roster', action, name], options };
  }
  if (sub === 'list') {
    if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
    const given = ['role', 'secret', 'as'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel list takes no --${given}` };
    return { verb, id: undefined, args: ['list'], options };
  }
  if (sub === 'dead') {
    if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
    const given = ['role', 'secret', 'as'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel dead takes no --${given}` };
    return { verb, id: undefined, args: ['dead'], options };
  }
  if (sub === 'dismiss' && options['older-than'] !== undefined) {
    if (rest.length > 0) return { error: 'channel dismiss takes a key or --older-than, not both' };
    const given = ['role', 'secret', 'as'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel dismiss takes no --${given}` };
    if (!/^[0-9]+[mhd]$/.test(String(options['older-than']))) return { error: '--older-than takes a whole number and m, h or d, for example 7d' };
    return { verb, id: undefined, args: [sub], options };
  }
  if (sub === 'resend' || sub === 'dismiss') {
    if (rest.length === 0) return { error: `channel ${sub} needs the key bots channel dead printed` };
    if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
    const given = ['role', 'secret', 'as'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel ${sub} takes no --${given}` };
    // A key names its own queue file, so one that is not a key shape could reach outside the queue folder.
    if (!QUEUE_KEY_PATTERN.test(rest[0])) return { error: `channel ${sub} takes a queue key: ${rest[0]}` };
    return { verb, id: undefined, args: [sub, rest[0]], options };
  }
  if (sub === 'send') {
    const given = ['role', 'secret', 'as'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel send takes no --${given}` };
    if (rest.length < 3 || rest[1].trim() === '') return { error: 'channel send needs a channel, a conversation and the text' };
    if (rest.length > 3) return { error: `unexpected argument: ${rest[3]}` };
    if (!channelLists().network.includes(rest[0])) return { error: `channel send takes ${channelLists().network.join(', ')}` };
    if (rest[2].trim() === '') return { error: 'channel send needs the text' };
    return { verb, id: undefined, args: ['send', rest[0], rest[1].trim(), rest[2]], options };
  }
  if (sub === 'drain') {
    if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
    const given = ['role', 'secret', 'as'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel drain takes no --${given}` };
    return { verb, id: undefined, args: ['drain'], options };
  }
  if (sub === 'listen') {
    if (rest.length === 0) return { error: `channel listen needs a channel: ${channelLists().listen.join(', ')}` };
    if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
    if (!channelLists().listen.includes(rest[0])) return { error: `channel listen takes ${channelLists().listen.join(', ')}` };
    const given = ['role', 'secret', 'as'].find((name) => options[name] !== undefined);
    if (given) return { error: `channel listen takes no --${given}` };
    return { verb, id: undefined, args: ['listen', rest[0]], options };
  }
  if (sub === 'setup') {
    if (rest.length === 0) return { error: `setup channel needs a channel: ${channelLists().network.join(', ')}` };
    if (!channelLists().network.includes(rest[0])) return { error: `setup channel takes ${channelLists().network.join(', ')}` };
    if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
    if (options.role !== undefined) return { error: 'setup channel takes no --role' };
    if (options.check === true && options.remove === true) return { error: 'setup channel takes --check or --remove, not both' };
    if (options.json === true && options.check !== true) return { error: 'setup channel takes --json only with --check' };
    if (options.remove === true) {
      const given = ['secret', 'tunnel', 'hostname', 'as'].find((name) => options[name] !== undefined);
      if (given !== undefined) return { error: `setup channel --remove takes no --${given}` };
    }
    if (options.tunnel !== undefined && !['quick', 'named', 'own'].includes(options.tunnel)) return { error: '--tunnel takes quick, named or own' };
    // A tunnel and its hostname describe WhatsApp's own connection, so only that channel takes them.
    const own = ['tunnel', 'hostname'].find((name) => options[name] !== undefined);
    if (own !== undefined && rest[0] !== 'whatsapp') return { error: `setup channel ${rest[0]} takes no --${own}` };
    return { verb, id: undefined, args: ['setup', rest[0]], options };
  }
  return { error: `unknown channel verb: ${sub}` };
}

// The secret group takes a subverb and its operands, so its argv is checked here rather than by the
// id count every other verb uses. The name grammar is checked later, beside the store, so a name
// that fails it is refused with the reason the store itself would give.
function parseSecret(verb, ids, options) {
  const [sub, ...rest] = ids;
  if (!sub) return { error: 'secret needs set, list or forget' };
  if (!['set', 'list', 'forget'].includes(sub)) return { error: `unknown secret verb: ${sub}` };
  if (sub === 'list') {
    if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
    if (options.store !== undefined) return { error: 'secret list takes no --store' };
    return { verb, id: undefined, args: ['list'], options };
  }
  if (sub === 'forget' && options.store !== undefined) return { error: 'secret forget takes no --store' };
  if (rest.length === 0) return { error: `secret ${sub} needs a name` };
  if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
  if (sub === 'set' && options.store !== undefined && !SECRET_STORES.includes(options.store)) {
    return { error: '--store takes keychain or file' };
  }
  return { verb, id: undefined, args: [sub, rest[0]], options };
}

// The host group takes one subverb: status, role active|standby, redeploy, backup,
// restore, serve or trees. The role and redeploy forms write outside the checkout, so they get
// their own parse checks here before any runtime module loads. Backup and restore
// name a file and a key, and a missing one is a usage refusal here.
function parseHost(verb, ids, options) {
  const [sub, ...rest] = ids;
  if (!sub) return { error: 'host needs status, role, redeploy, backup, restore, serve or trees' };
  if (!['status', 'role', 'redeploy', 'backup', 'restore', 'serve', 'trees'].includes(sub)) return { error: `unknown host verb: ${sub}` };
  const keyOptions = ['recipient', 'public-key', 'private-key', 'identity'].filter((name) => options[name] !== undefined);
  if (options.check === true && sub !== 'serve') return { error: `host ${sub} takes no --check` };
  if (options['give-role-back'] === true && sub !== 'backup') return { error: `host ${sub} takes no --give-role-back` };
  if (sub === 'status') {
    if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
    if (options['dry-run'] === true) return { error: 'host status takes no --dry-run' };
    if (keyOptions.length > 0) return { error: `host status takes no --${keyOptions[0]}` };
    return { verb, id: undefined, args: ['status'], options };
  }
  if (sub === 'serve') {
    if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
    if (options['dry-run'] === true) return { error: 'host serve takes no --dry-run' };
    if (keyOptions.length > 0) return { error: `host serve takes no --${keyOptions[0]}` };
    return { verb, id: undefined, args: ['serve'], options };
  }
  if (sub === 'trees') {
    if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
    if (options['dry-run'] === true) return { error: 'host trees takes no --dry-run' };
    if (keyOptions.length > 0) return { error: `host trees takes no --${keyOptions[0]}` };
    return { verb, id: undefined, args: ['trees'], options };
  }
  if (sub === 'role') {
    if (rest.length === 0) return { error: 'host role needs active or standby' };
    if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
    if (!['active', 'standby'].includes(rest[0])) return { error: 'host role takes active or standby' };
    if (options.json === true) return { error: 'host role takes no --json' };
    if (options['dry-run'] === true) return { error: 'host role takes no --dry-run' };
    if (keyOptions.length > 0) return { error: `host role takes no --${keyOptions[0]}` };
    return { verb, id: undefined, args: ['role', rest[0]], options };
  }
  if (sub === 'backup' || sub === 'restore') {
    // A blank value names no key. Treating it as absent keeps the refusal a usage exit that names the missing argument.
    for (const name of ['recipient', 'public-key', 'private-key', 'identity']) {
      if (typeof options[name] === 'string' && options[name].trim() === '') delete options[name];
    }
    if (rest.length === 0) return { error: `host ${sub} needs a file` };
    if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
    if (options['dry-run'] === true) return { error: `host ${sub} takes no --dry-run` };
    if (sub === 'backup') {
      if (options.recipient !== undefined && options['public-key'] !== undefined) return { error: 'host backup takes --recipient or --public-key, not both' };
      if (options.recipient === undefined && options['public-key'] === undefined) return { error: 'host backup needs --recipient <age-public-key>' };
      const foreign = ['private-key', 'identity'].find((name) => options[name] !== undefined);
      if (foreign !== undefined) return { error: `host backup takes no --${foreign}` };
      if (rest[0] === '-' && options['give-role-back'] !== true) return { error: 'host backup writes to standard output only with --give-role-back' };
    } else {
      if (options['private-key'] !== undefined && options.identity !== undefined) return { error: 'host restore takes --private-key or --identity, not both' };
      if (options['private-key'] === undefined && options.identity === undefined) return { error: 'host restore needs --private-key <key-file>' };
      const foreign = ['recipient', 'public-key'].find((name) => options[name] !== undefined);
      if (foreign !== undefined) return { error: `host restore takes no --${foreign}` };
    }
    return { verb, id: undefined, args: [sub, rest[0]], options };
  }
  if (keyOptions.length > 0) return { error: `host redeploy takes no --${keyOptions[0]}` };
  if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
  return { verb, id: undefined, args: ['redeploy'], options };
}

// The options of show that only a follow reads, and the ones a follow cannot take.
function checkFollow(options) {
  if (options.follow !== true) {
    const alone = ['run', 'after', 'jsonl'].find((name) => options[name] !== undefined);
    return alone === undefined ? null : `--${alone} needs --follow`;
  }
  const foreign = ['json', 'answered'].find((name) => options[name] !== undefined);
  if (foreign !== undefined) return `--follow takes no --${foreign}`;
  if (options.run !== undefined && (!RUN_ID_PATTERN.test(options.run) || options.run.includes('..'))) return '--run takes a run id';
  if (options.after !== undefined && !/^(?:0|[1-9]\d*)$/.test(options.after)) return '--after takes a whole number';
  return null;
}

/**
 * Parse the arguments into one verb, its ids and its options, refusing an unknown or misplaced option.
 *
 * @param {string[]} argv - The arguments after the script name
 * @returns {Object} `{ help: true }`, `{ error }` naming the first problem, or `{ verb, id, args, options }`
 */
function parseArgs(argv) {
  const options = {};
  const positional = [];
  let optionsDone = false;
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!optionsDone && token === '--') {
      optionsDone = true;
      continue;
    }
    if (!optionsDone && (token === '--help' || token === '-h')) {
      // Help for a verb that does not exist would hide the typo, so the verb is checked first.
      const named = positional[0];
      if (named !== undefined && !VERB_SPECS[named] && named !== 'fixture' && named !== 'bridge' && named !== 'cloud') return { error: `unknown verb: ${named}` };
      return { help: true };
    }
    // A lone dash names standard output for a backup and is a typo everywhere else.
    const isStdoutName = token === '-' && positional[0] === 'host' && positional[1] === 'backup';
    if (!optionsDone && token.startsWith('-') && !isStdoutName) {
      const name = token.startsWith('--') ? token.slice(2) : '';
      if (!KNOWN_OPTIONS.has(name)) return { error: `unknown option: ${token}` };
      // --list is a flag for chat, but tickets folder takes it as the ClickUp list id value.
      if (FLAG_OPTIONS.has(name) && !(name === 'list' && positional[0] === 'tickets')) {
        options[name] = true;
        continue;
      }
      const value = argv[i + 1];
      if (missingValue(name, value)) return { error: `option ${token} needs a value` };
      options[name] = value;
      i += 1;
      continue;
    }
    positional.push(token);
  }
  const [verb, ...ids] = positional;
  if (!verb) {
    // Bare bots names no verb on purpose, and main picks the screen or the list for it. An option
    // beyond the common two still needs a verb to belong to.
    const extra = Object.keys(options).find((name) => !COMMON_OPTIONS.includes(name));
    if (extra !== undefined) return { error: 'no verb given' };
    return { bare: true, verb: undefined, id: undefined, args: [], options };
  }
  // setup channel is channel setup under its new name, so it takes channel setup's options.
  const channelSetup = verb === 'setup' && ids[0] === 'channel';
  const spec = channelSetup ? VERB_SPECS.channel : VERB_SPECS[verb] ?? (verb === 'fixture' ? FIXTURE_SPEC : verb === 'bridge' ? BRIDGE_SPEC : verb === 'cloud' ? CLOUD_SPEC : undefined);
  if (!spec) return { error: `unknown verb: ${verb}` };
  const misplaced = Object.keys(options).find((name) => !COMMON_OPTIONS.includes(name) && !spec.options.includes(name));
  if (misplaced) return { error: `${channelSetup ? 'setup channel' : verb} takes no --${misplaced}` };
  if (channelSetup) return parseChannel('channel', ['setup', ...ids.slice(1)], options);
  if (options.theme !== undefined && options.theme !== REMOVED_THEME && !UI_THEMES.includes(options.theme)) {
    return { error: `--theme takes ${UI_THEMES.join(', ')}` };
  }
  if (options.terminal !== undefined && !UI_TERMINALS.includes(options.terminal)) {
    return { error: `--terminal takes ${UI_TERMINALS.join(', ')}` };
  }
  if (verb === 'enqueue') {
    const problem = checkEnqueue(options, ids);
    if (problem) return { error: problem };
    return { verb, id: ids[0], args: ids.slice(1), options };
  }
  if (verb === 'chat') {
    const problem = checkChat(ids, options);
    if (problem) return { error: problem };
    return { verb, id: ids[0], args: [], options };
  }
  if (verb === 'schedule') {
    if (ids.length === 0 || !SCHEDULE_ACTIONS.includes(ids[0])) return { error: `schedule needs ${SCHEDULE_ACTIONS.join(' or ')}` };
    if (!ids[1]) return { error: `schedule ${ids[0]} needs a bot id, or drain` };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    if (ids[0] === 'preview' && options['full-access'] === true) return { error: 'schedule preview takes no --full-access' };
    if (ids[0] !== 'install' && options.metered === true) return { error: `schedule ${ids[0]} takes no --metered` };
    if (ids[0] !== 'preview' && options.json === true) return { error: `schedule ${ids[0]} takes no --json` };
    if (options.port !== undefined && (ids[0] !== 'install' || !(ids[1].startsWith('intake:') || ids[1] === 'tunnel:intake'))) return { error: 'intake-port-invalid: --port is taken only by schedule install intake:<provider> or tunnel:intake' };
    if (options.port !== undefined && (!/^[1-9]\d{3,4}$/.test(options.port) || Number(options.port) < INTAKE_PORT_MIN || Number(options.port) > 65535)) return { error: 'intake-port-invalid: --port takes a whole number from 1024 to 65535' };
    if (options.team !== undefined && (ids[0] !== 'install' || ids[1] !== 'intake:clickup')) return { error: 'intake-poll-team-invalid: --team is taken only by schedule install intake:clickup' };
    if (options.team !== undefined && !/^[0-9]{1,20}$/.test(options.team)) return { error: 'intake-poll-team-invalid: --team takes a ClickUp team id of 1 to 20 digits' };
    if (options.tunnel !== undefined && (ids[0] !== 'install' || ids[1] !== 'tunnel:intake')) return { error: 'tunnel-kind-invalid: --tunnel is taken only by schedule install tunnel:intake' };
    if (options.tunnel !== undefined && !['named', 'own'].includes(options.tunnel)) return { error: 'tunnel-kind-invalid: --tunnel takes named or own for tunnel:intake' };
    return { verb, id: ids[1], args: [ids[0]], options };
  }
  if (verb === 'watch') {
    if (ids[0] !== 'check') return { error: 'watch needs check' };
    if (!ids[1]) return { error: 'watch check needs a rule file' };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    return { verb, id: ids[1], args: ['check'], options };
  }
  if (verb === 'tickets') {
    const TICKET_ACTIONS = ['folder', 'check', 'read', 'collect', 'list', 'resolve'];
    if (ids.length === 0 || !TICKET_ACTIONS.includes(ids[0])) return { error: `tickets needs ${TICKET_ACTIONS.join(' or ')}` };
    const action = ids[0];
    if (!ids[1]) return { error: `tickets ${action} needs a bot id` };
    const misplaced = ['list', 'created', 'not-created'].find((name) => options[name] !== undefined
      && !(action === 'folder' && name === 'list')
      && !(action === 'resolve' && (name === 'created' || name === 'not-created')));
    if (misplaced !== undefined) return { error: `tickets ${action} takes no --${misplaced}` };
    if (action === 'folder' || action === 'collect' || action === 'resolve') {
      if (!ids[2]) return { error: `tickets ${action} needs ${action === 'folder' ? 'a folder path' : action === 'collect' ? 'a proposal file' : 'a proposal id'}` };
      if (ids.length > 3) return { error: `unexpected argument: ${ids[3]}` };
      if (action === 'resolve') {
        if (options.created === undefined && options['not-created'] !== true) return { error: 'tickets resolve needs --created <task-id> or --not-created' };
        if (options.created !== undefined && options['not-created'] === true) return { error: 'tickets resolve takes --created or --not-created, not both' };
      }
      return { verb, id: ids[1], args: [action, ids[2]], options };
    }
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    return { verb, id: ids[1], args: [action], options };
  }
  if (verb === 'skill') {
    if (ids.length === 0) return { error: `skill needs ${SKILL_ACTIONS.join(' or ')}` };
    if (!SKILL_ACTIONS.includes(ids[0])) return { error: `unknown action: ${ids[0]}` };
    if (!ids[1]) return { error: `skill ${ids[0]} needs a run id` };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    if (options.name !== undefined && !SKILL_NAME_PATTERN.test(options.name)) return { error: '--name takes a skill name' };
    return { verb, id: ids[1], args: [ids[0]], options };
  }
  if (verb === 'fixture') {
    if (ids.length === 0) return { error: `fixture needs ${FIXTURE_ACTIONS.join(' or ')}` };
    if (!FIXTURE_ACTIONS.includes(ids[0])) return { error: `unknown action: ${ids[0]}` };
    if (ids[0] === 'propose') {
      if (!ids[1]) return { error: 'fixture propose needs a run id' };
      if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
      if (options.repeats !== undefined) return { error: 'fixture propose takes no --repeats' };
      return { verb, id: ids[1], args: [ids[0]], options };
    }
    if (!ids[1]) return { error: 'fixture check needs a bot id' };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    if (options.repeats !== undefined && !/^(?:[1-9]|10)$/.test(options.repeats)) {
      return { error: '--repeats takes a whole number from 1 to 10' };
    }
    return { verb, id: ids[1], args: [ids[0]], options };
  }
  if (options['schedule-index'] !== undefined && !/^(?:0|[1-9]\d*)$/.test(options['schedule-index'])) {
    return { error: '--schedule-index takes a whole number' };
  }
  if (verb === 'grants') {
    if (ids.length === 0 || !GRANT_ACTIONS.includes(ids[0])) return { error: `grants needs ${GRANT_ACTIONS.join(' or ')}` };
    if (ids[0] === 'list') {
      if (ids.length > 1) return { error: `unexpected argument: ${ids[1]}` };
      if (options.all === true && options.history === true) return { error: '--history takes no --all' };
      return { verb, id: undefined, args: ['list'], options };
    }
    if (options.all === true) return { error: 'grants revoke takes no --all' };
    if (options.history === true) return { error: 'grants revoke takes no --history' };
    if (!ids[1]) return { error: 'grants revoke needs a grant id' };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    return { verb, id: ids[1], args: ['revoke'], options };
  }
  if (verb === 'answer') {
    if (ids.length === 0) return { error: 'answer needs an item id and the answer text' };
    if (options['take-back'] === true) {
      if (ids.length > 1) return { error: 'answer --take-back takes no text' };
      const extra = ['scope', 'expires', 'target', 'hold', 'shown', 'answers'].find((name) => options[name] !== undefined);
      if (extra !== undefined) return { error: `answer --take-back takes no --${extra}` };
      return { verb, id: ids[0], args: [], options };
    }
    if (options.answers !== undefined) {
      if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
      if (ids.length === 2 && ids[1].trim() !== '') return { error: 'answer takes a text or --answers, not both' };
      return { verb, id: ids[0], args: [], options };
    }
    if (ids.length === 1 || ids[1].trim() === '') return { error: 'answer needs the answer text' };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    return { verb, id: ids[0], args: [ids[1]], options };
  }
  if (verb === 'intake') {
    if (ids[0] === 'preview') {
      if (ids[1] !== 'clickup') return { error: 'intake preview takes clickup' };
      if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
      if (options.port !== undefined) return { error: '--port is taken only by intake listen' };
      if (options.secret !== undefined) return { error: '--secret is taken only by intake listen' };
      if (options.team === undefined) return { error: 'intake-poll-team-invalid: intake preview clickup needs --team <id>' };
      if (!/^[0-9]{1,20}$/.test(options.team)) return { error: 'intake-poll-team-invalid: --team takes a ClickUp team id of 1 to 20 digits' };
      return { verb, id: undefined, args: ['preview', 'clickup'], options };
    }
    if (ids[0] !== 'listen') return { error: 'intake needs listen or preview' };
    if (!ids[1]) return { error: `intake listen needs a provider: ${INTAKE_PROVIDERS.join(', ')}` };
    if (!INTAKE_PROVIDERS.includes(ids[1])) return { error: `intake listen takes ${INTAKE_PROVIDERS.join(', ')}` };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    if (options.port !== undefined && (!/^[1-9]\d{0,4}$/.test(options.port) || Number(options.port) > 65535)) {
      return { error: '--port takes a port from 1 to 65535' };
    }
    if (options.secret !== undefined && (!SECRET_NAME_PATTERN.test(options.secret) || options.secret.length > SECRET_NAME_MAX)) {
      return { error: '--secret takes a secret name' };
    }
    if (options.team !== undefined && ids[1] !== 'clickup') return { error: 'intake-poll-team-invalid: --team is taken only by intake listen clickup' };
    if (options.team !== undefined && !/^[0-9]{1,20}$/.test(options.team)) return { error: 'intake-poll-team-invalid: --team takes a ClickUp team id of 1 to 20 digits' };
    return { verb, id: undefined, args: ['listen', ids[1]], options };
  }
  if (verb === 'gateway') {
    if (ids[0] !== 'serve') return { error: 'gateway needs serve' };
    if (ids.length > 1) return { error: `unexpected argument: ${ids[1]}` };
    return { verb, id: undefined, args: ['serve'], options };
  }
  if (verb === 'bridge') {
    if (!ids[0] || !BRIDGE_ACTIONS.includes(ids[0])) return { error: `bridge needs ${BRIDGE_ACTIONS.join(' or ')}` };
    if (ids[0] === 'register') {
      if (!ids[1]) return { error: 'bridge register needs a service URL' };
      if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
      if (options.once === true) return { error: 'bridge register takes no --once' };
      return { verb, id: ids[1], args: ['register'], options };
    }
    if (ids.length > 1) return { error: `unexpected argument: ${ids[1]}` };
    return { verb, id: undefined, args: ['run'], options };
  }
  if (verb === 'cloud') {
    if (ids.length === 0 || !CLOUD_ACTIONS.includes(ids[0])) return { error: `cloud needs ${CLOUD_ACTIONS.join(', ')}` };
    const sub = ids[0];
    const rest = ids.slice(1);
    const allowedFor = {
      setup: ['server', 'key', 'check'],
      start: ['name', 'file'],
      list: ['json'],
      show: [],
      tell: ['file'],
      open: [],
      stop: [],
      fetch: [],
      remove: ['yes'],
      app: [],
    }[sub];
    const misplacedSub = Object.keys(options).find((name) => !COMMON_OPTIONS.includes(name) && !allowedFor.includes(name));
    if (misplacedSub !== undefined) return { error: `cloud ${sub} takes no --${misplacedSub}` };
    if (sub === 'app') {
      if (rest.length !== 1 || !CLOUD_APP_ACTIONS.includes(rest[0])) return { error: `cloud app takes ${CLOUD_APP_ACTIONS.join(', ')}` };
      return { verb, id: rest[0], args: [sub], options };
    }
    if (sub === 'setup' || sub === 'start' || sub === 'list') {
      if (rest.length > 0) return { error: `unexpected argument: ${rest[0]}` };
      return { verb, id: undefined, args: [sub], options };
    }
    if (!rest[0]) return { error: `cloud ${sub} needs a job name` };
    if (rest.length > 1) return { error: `unexpected argument: ${rest[1]}` };
    return { verb, id: rest[0], args: [sub], options };
  }
  if (verb === 'setup') {
    const isFactory = ids[0] === 'factory';
    const extra = ids[isFactory ? 2 : 0];
    if (extra !== undefined) return { error: `unexpected argument: ${extra}` };
    if (isFactory && !FACTORY_INCLUDED) return { error: 'factory-not-included' };
    if (isFactory && options.remove === true) return { error: 'setup factory takes no --remove; bots schedule uninstall factory removes its job' };
    if (options.check === true && options.remove === true) return { error: 'setup takes --check or --remove, not both' };
    if (options.json === true && options.check !== true) return { error: 'setup takes --json only with --check' };
    return isFactory ? { verb, id: ids[1], args: ['factory'], options } : { verb, id: undefined, args: [], options };
  }
  if (verb === 'channel') return parseChannel(verb, ids, options);
  if (verb === 'secret') return parseSecret(verb, ids, options);
  if (verb === 'host') return parseHost(verb, ids, options);
  if (verb === 'git-credential') {
    if (!GIT_CREDENTIAL_ACTIONS.includes(ids[0])) return { error: `git-credential takes ${GIT_CREDENTIAL_ACTIONS.join(', ')}` };
    if (ids.length > 1) return { error: `unexpected argument: ${ids[1]}` };
    if (options['run-id'] === undefined) return { error: 'git-credential needs --run-id' };
    return { verb, id: undefined, args: [ids[0]], options };
  }
  if (verb === 'workflow') {
    if (ids[0] === 'approve') {
      if (ids[1] === undefined) return { error: 'workflow approve needs a workflow id' };
      if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
      return { verb, id: undefined, args: ['approve', ids[1]], options };
    }
    if (ids[0] !== 'check') return { error: 'workflow needs check or approve' };
    if (ids.length > 1) return { error: `unexpected argument: ${ids[1]}` };
    return { verb, id: undefined, args: ['check'], options };
  }
  if (verb === 'runs') {
    if (ids.length === 0) return { verb, id: undefined, args: [], options };
    if (ids[0] !== 'show') return { error: `unexpected argument: ${ids[0]}` };
    if (!ids[1]) return { error: 'runs show needs a run id' };
    if (ids.length > 2) return { error: `unexpected argument: ${ids[2]}` };
    return { verb, id: ids[1], args: ['show'], options };
  }
  if (verb === 'remember') {
    if (ids.length > 1) return { error: `unexpected argument: ${ids[1]}` };
    return { verb, id: undefined, args: ids.slice(0, 1), options };
  }
  if (verb === 'show') {
    const problem = checkFollow(options);
    if (problem) return { error: problem };
  }
  if (verb === 'list' && options.state !== undefined && !BOARD_GROUPS.includes(options.state)) {
    return { error: `--state takes ${BOARD_GROUPS.join(', ')}` };
  }
  if (spec.ids === 1 && !ids[0]) return { error: `${verb} needs a bot id` };
  if (spec.ids === 0 && ids.length > 0) return { error: `${verb} takes no id` };
  if (ids.length > spec.ids) return { error: `unexpected argument: ${ids[spec.ids]}` };
  return { verb, id: ids[0], args: [], options };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. RUNTIME LOADING
// ─────────────────────────────────────────────────────────────────────────────

function checkoutRootFrom(repoOption) {
  const start = path.resolve(repoOption || process.cwd());
  const top = spawnSync('git', ['-C', start, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  return top.status === 0 ? top.stdout.trim() : start;
}

// The flag wins, then the repository's configured key, then the default. A config this cannot read
// falls back to the default here, because the verb that needs a good config refuses a bad one itself.
function skilledTreeFor(rt, parsed, checkoutRoot) {
  const flag = typeof parsed.options['skilled-tree'] === 'string' ? parsed.options['skilled-tree'] : undefined;
  const config = rt.repoConfig.readRepoConfig(checkoutRoot);
  const configured = config.ok && typeof config.value.skilledTree === 'string' ? path.resolve(checkoutRoot, config.value.skilledTree) : undefined;
  return rt.installer.resolveSkilledTree({ flag, configured, fallback: DEFAULT_SKILLED_TREE }).path;
}

function runtimeModule(name) {
  return import(pathToFileURL(path.join(RUNTIME, 'lib', `${name}.ts`)).href);
}

// A global loader, not a namespaced import: the runtime requires the deep-loop
// CommonJS scripts, which a namespaced loader cannot resolve. It registers once per process,
// because every registration stacks another hook on each later import.
let loaderRegistered = false;
function registerLoader() {
  if (loaderRegistered) return;
  // SEC: tsx keeps compiled code in the temp folder, which a sandboxed bot may write, and loads it again (CWE-379).
  process.env.TSX_DISABLE_CACHE = '1';
  let tsxApi;
  try {
    tsxApi = require.resolve('tsx/esm/api', { paths: [RUNTIME] });
  } catch {
    throw new Error(`packages-missing: the npm packages are missing in ${RUNTIME}. Run bots setup to install them.`);
  }
  const { register } = require(tsxApi);
  // Without a named tsconfig, tsx reads the one of the current folder, whose paths can map a package to that folder's code.
  register({ tsconfig: path.join(RUNTIME, 'tsconfig.json') });
  loaderRegistered = true;
}

async function loadRuntimeOnce() {
  registerLoader();
  const load = runtimeModule;
  const [runner, switches, needsYou, queue, drain, answer, installer, memory, actor, dispatch, repoConfig, stateRoot, identity, secrets, skillProposal, fixtureCandidate, conversation] = await Promise.all([
    load('runner'),
    load('switches'),
    load('needs-you'),
    load('request-queue'),
    load('request-drain'),
    load('answer'),
    load('installer'),
    load('memory'),
    load('actor'),
    load('dispatch'),
    load('repo-config'),
    load('state-root'),
    load('identity'),
    load('secrets'),
    load('skill-proposal'),
    load('fixture-candidate'),
    load('conversation'),
  ]);
  return { runner, switches, needsYou, queue, drain, answer, installer, memory, actor, dispatch, repoConfig, stateRoot, identity, secrets, skillProposal, fixtureCandidate, conversation };
}

// One process registers the TypeScript loader once, however many verbs it runs.
let runtimeLoad = null;
function loadRuntime() {
  if (runtimeLoad === null) runtimeLoad = loadRuntimeOnce();
  return runtimeLoad;
}

// The verbs that only read a state root. Each names the extra module it needs beyond the context,
// the repository config and the installer, so a read never loads the runner or its
// delivery. A card's facts need the stored secrets, so the machine form of the inbox loads dispatch.
const LIGHT_VERBS = new Map([
  ['status', []],
  ['activity', []],
  ['runs', []],
  ['routines', []],
  ['inbox', [['needsYou', 'needs-you']]],
  ['list', [['needsYou', 'needs-you']]],
  ['show', [['needsYou', 'needs-you'], ['conversation', 'conversation']]],
]);

// The same shape loadRuntime answers, filled from the modules a read verb uses. `runner` is the
// context module, which holds the exit codes, the refusal causes and the context resolver.
async function loadLight(names) {
  registerLoader();
  const [runner, repoConfig, installer] = await Promise.all([runtimeModule('run-context'), runtimeModule('repo-config'), runtimeModule('installer')]);
  const extra = await Promise.all(names.map(([, module]) => runtimeModule(module)));
  const rt = { runner, repoConfig, installer };
  names.forEach(([key], index) => {
    rt[key] = extra[index];
  });
  return rt;
}

// The payload contract the screen binary must speak. It is read from the runtime
// module rather than repeated here, so the verb and the binary cannot drift apart
// on a number this file would have to remember.
async function readPayloadContract() {
  registerLoader();
  const contract = await runtimeModule('contract');
  return contract.PAYLOAD_CONTRACT;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. QUEUE, ANSWER & SKILL VERBS
// ─────────────────────────────────────────────────────────────────────────────

// Refusals that mean the request itself was written wrong, as opposed to a repository that cannot enqueue.
const REQUEST_SHAPE_REASONS = new Set([
  'event-id-missing',
  'source-invalid',
  'workflow-id-invalid',
  'request-field-invalid',
  'request-kind-invalid',
]);

function describeRefusal(result) {
  const detail = result.detail ? `: ${result.detail}` : '';
  if (result.reason === 'identity-unknown') {
    return `bots: identity-unknown: this repository has no identity; set "identity": "owner/name" in bots/config.json, or add an origin remote`;
  }
  if (result.reason === 'run-folder-refused' && result.detail === 'skilled-tree-is-worktree') {
    return 'bots: run-folder-refused: the Skilled tree is a linked worktree; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json';
  }
  return `bots: ${result.reason}${detail}`;
}

// One printed document of the app. Half a surrogate pair in any text becomes U+FFFD, because the app's strict
// JSON reader refuses the whole document over one, and with it the rows of every other bot.
function payloadText(payload) {
  const whole = (_key, value) => (typeof value === 'string' ? value.replace(/\p{Surrogate}/gu, '\ufffd') : value);
  return JSON.stringify(payload, whole, 2);
}

// Under --json a refusal is one object on stderr and no prose line, so a script reads the reason the
// prose line names. The class comes from the runner's refusal taxonomy, and a reason it does not hold has none.
function refusalObject(rt, result) {
  const causes = rt.runner.REFUSAL_CAUSES;
  const cause = Object.prototype.hasOwnProperty.call(causes, result.reason) ? causes[result.reason] : null;
  return { version: 1, reason: result.reason, class: cause === null ? null : cause.class, detail: result.detail ?? null };
}

function writeRefusal(stream, rt, result, json, prose = describeRefusal(result)) {
  stream.write(`${json ? JSON.stringify(refusalObject(rt, result)) : prose}\n`);
}

// The prose form of the stderr a read wrote in the machine form: each refusal object becomes the line
// a plain call of that read prints, and every other line passes unchanged.
function proseRefusals(text) {
  return text.replace(/^\{.*\}$/gm, (line) => {
    let object;
    try {
      object = JSON.parse(line);
    } catch {
      return line;
    }
    if (object === null || typeof object.reason !== 'string' || !('class' in object)) return line;
    return describeRefusal({ reason: object.reason, detail: object.detail ?? undefined });
  });
}

function printEnqueued(prefix, result) {
  const { status, requestId } = result.value;
  process.stdout.write(`bots: ${prefix}${status === 'duplicate' ? 'duplicate' : 'enqueued'} ${requestId}\n`);
}

// One row of the enqueue document: the request a bot got, or the refusal it got instead.
function enqueueRow(rt, botId, result) {
  if (result.ok) return { botId, ok: true, status: result.value.status === 'duplicate' ? 'duplicate' : 'enqueued', requestId: result.value.requestId };
  const { reason, class: refusalClass, detail } = refusalObject(rt, result);
  return { botId, ok: false, reason, class: refusalClass, detail };
}

// The pairs git writes to post-rewrite, one per line. A line that is not a pair is a refusal, so a
// caller that pipes the wrong text learns it rather than superseding nothing in silence.
function readRewritePairs() {
  const pairs = [];
  for (const line of require('node:fs').readFileSync(0, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const match = REWRITE_PAIR_PATTERN.exec(line.trim());
    if (match === null) return { ok: false, reason: 'rewrite-pairs-invalid', detail: 'each stdin line must be <old sha> <new sha>' };
    pairs.push({ oldSha: match[1], newSha: match[2] });
  }
  return { ok: true, value: pairs };
}

function rewriteVerb(rt, json, checkoutRoot, resolveEnv) {
  const pairs = readRewritePairs();
  const result = pairs.ok ? rt.queue.supersedeRewritten(checkoutRoot, pairs.value, resolveEnv) : pairs;
  if (!result.ok) {
    writeRefusal(process.stderr, rt, result, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const refused = result.value.some(({ replacement }) => !replacement.ok);
  if (json) {
    const superseded = result.value.map(({ botId, oldSha, newSha, requestId, replacement }) => ({
      botId,
      oldSha,
      newSha,
      requestId,
      replacement: enqueueRow(rt, botId, replacement),
    }));
    process.stdout.write(`${JSON.stringify({ version: 1, superseded })}\n`);
    return refused ? rt.runner.EXIT_CODES.refused : 0;
  }
  for (const { botId, requestId, replacement } of result.value) {
    if (replacement.ok) {
      process.stdout.write(`bots: ${botId} superseded ${requestId} by ${replacement.value.requestId}\n`);
    } else {
      process.stderr.write(`${describeRefusal(replacement)} (${botId})\n`);
    }
  }
  return refused ? rt.runner.EXIT_CODES.refused : 0;
}

function enqueueVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const { options } = parsed;
  const json = options.json === true;
  if (options['git-rewrite'] !== undefined) return rewriteVerb(rt, json, checkoutRoot, resolveEnv);
  if (options['git-commit'] !== undefined) {
    const result = rt.queue.enqueueCommit(checkoutRoot, options['git-commit'], resolveEnv);
    if (!result.ok) {
      writeRefusal(process.stderr, rt, result, json);
      return rt.runner.EXIT_CODES.refused;
    }
    const refused = result.value.some(({ result: one }) => !one.ok);
    if (json) {
      const requests = result.value.map(({ botId, result: one }) => enqueueRow(rt, botId, one));
      process.stdout.write(`${JSON.stringify({ version: 1, requests })}\n`);
      return refused ? rt.runner.EXIT_CODES.refused : 0;
    }
    for (const { botId, result: one } of result.value) {
      if (one.ok) {
        printEnqueued(`${botId} `, one);
      } else {
        process.stderr.write(`${describeRefusal(one)} (${botId})\n`);
      }
    }
    return refused ? rt.runner.EXIT_CODES.refused : 0;
  }
  const result = rt.queue.enqueueFromCheckout(checkoutRoot, {
    kind: 'run',
    workflowId: parsed.id,
    source: options.source,
    eventId: options['event-id'] ?? null,
    key: options.key ?? null,
    prompt: options.prompt ?? '',
    origin: options.origin ?? null,
    firedSlot: options['fired-slot'] ?? null,
    ...(options.priority !== undefined ? { priority: options.priority } : {}),
  }, resolveEnv);
  if (!result.ok) {
    writeRefusal(process.stderr, rt, result, json);
    return REQUEST_SHAPE_REASONS.has(result.reason) ? 2 : rt.runner.EXIT_CODES.refused;
  }
  if (json) {
    process.stdout.write(`${JSON.stringify({ version: 1, requests: [enqueueRow(rt, parsed.id, result)] })}\n`);
    return 0;
  }
  printEnqueued('', result);
  return 0;
}

async function drainVerb(rt, checkoutRoot, skilledTree, scheduled, resolveEnv) {
  let result;
  if (scheduled) {
    // The scheduled pass builds the job's environment itself.
    const outcome = await rt.installer.scheduledDrain({ checkoutRoot, skilledTree, env: process.env });
    if (outcome.kind === 'backing-off') {
      process.stderr.write(`bots: drain backing off until ${outcome.until} after: ${outcome.reason}\n`);
      return 0;
    }
    if (outcome.kind === 'refused' && outcome.backoffUntil !== null) {
      process.stderr.write(`bots: drain backs off until ${outcome.backoffUntil}\n`);
    }
    result = outcome.kind === 'drained'
      ? { ok: true, value: outcome.report }
      : { ok: false, reason: outcome.reason, ...(outcome.detail !== null ? { detail: outcome.detail } : {}) };
  } else {
    // An empty pass would load the runner and the job environment only to report nothing.
    const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
    if (context.ok) {
      // The release rides on the context this pass resolved anyway, before the empty queue returns early.
      const delivery = await runtimeModule('delivery');
      delivery.releaseHeldNotices({ stateRoot: context.value.stateRoot, identity: context.value.identity, checkoutRoot, env: resolveEnv });
    }
    const stateRootModule = context.ok ? await runtimeModule('state-root') : null;
    const host = context.ok && stateRootModule !== null ? stateRootModule.readHostResult(context.value.stateRoot) : null;
    if (host !== null && !host.ok) {
      result = { ok: false, reason: host.reason, ...(host.detail !== undefined ? { detail: host.detail } : {}) };
    } else if (host !== null && host.value.role === 'standby') {
      result = { ok: false, reason: 'host-not-active', detail: "this host's role is standby; set it active with bots host role active to drain queued requests" };
    } else {
      if (context.ok) {
        const folders = rt.queue.queueFolders(context.value.stateRoot, context.value.identity);
        if (rt.queue.listClaimed(folders).length === 0 && rt.queue.listInbox(folders).length === 0) return 0;
      }
      result = await (rt.drain ?? await runtimeModule('request-drain')).drainQueue({ checkoutRoot, skilledTree, env: process.env, resolveEnv });
    }
  }
  if (!result.ok) {
    process.stderr.write(`${describeRefusal(result)}\n`);
    return result.reason === 'drain-stopped' ? rt.runner.EXIT_CODES.runFailure : rt.runner.EXIT_CODES.refused;
  }
  const { lines, claimedAtStart, remaining } = result.value;
  for (const name of claimedAtStart) {
    process.stderr.write(`bots: ${name} was already claimed when this pass began; it is not redispatched\n`);
  }
  if (lines.length > 0) {
    // A light load leaves the drain module out, so the line formatter is resolved only when a line prints.
    const drain = rt.drain ?? await runtimeModule('request-drain');
    for (const line of lines) process.stdout.write(`${drain.formatDrainLine(line)}\n`);
  }
  if (remaining > 0) {
    process.stderr.write(`bots: ${remaining} request(s) remain in the watched folder for the next pass\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  return 0;
}

// Taking an answer back prints one document in every form, because the word in it is all there is to say.
function takeBackVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const taken = rt.answer.takeBackAnswer({
    checkoutRoot,
    itemId: parsed.id,
    env: process.env,
    resolveEnv,
    surface: 'terminal',
    actor: parsed.options.as === undefined ? undefined : parsed.options.as.trim(),
    scheduled: process.env[SCHEDULED_FIRE_ENV] === '1',
  });
  if (!taken.ok) {
    writeRefusal(process.stderr, rt, taken, parsed.options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  process.stdout.write(`${JSON.stringify({ version: 1, id: taken.value.itemId, result: taken.value.result })}\n`);
  return 0;
}

// An option that is not a whole number reaches the runtime as one that is none, so the runtime names its own refusal.
function wholeNumber(value) {
  return /^[0-9]+$/.test(value) ? Number(value) : Number.NaN;
}

async function answerVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  if (parsed.options['take-back'] === true) return takeBackVerb(rt, parsed, checkoutRoot, resolveEnv);
  // A target that does not read is a mistyped call, so it is a usage refusal before anything is read or written.
  if (parsed.options.target !== undefined) {
    const target = rt.stateRoot.parseGrantTarget(parsed.options.target);
    if (!target.ok) return usageExit(`--target: ${target.reason}: ${target.detail}`);
  }
  // The batch form carries its answers as one JSON list and no positional text.
  let batchAnswers;
  if (parsed.options.answers !== undefined) {
    try {
      batchAnswers = JSON.parse(parsed.options.answers);
    } catch {
      return usageExit('--answers takes a JSON list of answers');
    }
  }
  const result = rt.answer.answerItem({
    checkoutRoot,
    skilledTree,
    itemId: parsed.id,
    ...(parsed.args[0] === undefined ? {} : { text: parsed.args[0] }),
    ...(batchAnswers === undefined ? {} : { answers: batchAnswers }),
    env: process.env,
    resolveEnv,
    surface: 'terminal',
    actor: parsed.options.as === undefined ? undefined : parsed.options.as.trim(),
    scheduled: process.env[SCHEDULED_FIRE_ENV] === '1',
    scope: parsed.options.scope,
    ...(parsed.options.target === undefined ? {} : { target: parsed.options.target }),
    ...(parsed.options.expires === undefined ? {} : { expires: wholeNumber(parsed.options.expires) }),
    ...(parsed.options.hold === undefined ? {} : { hold: wholeNumber(parsed.options.hold) }),
    ...(parsed.options.shown === undefined ? {} : { shown: parsed.options.shown }),
  });
  if (!result.ok) {
    writeRefusal(process.stderr, rt, result, parsed.options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const { status, requestId, itemId } = result.value;
  const grant = result.value.grant;
  // A confirmed ticket proposal posts to ClickUp here, in the operator process, after the yes and
  // never in a bot run. The answer itself has already landed, so a failed post is reported next to it.
  let ticketOutcome = null;
  if (result.value.ticketConfirm !== undefined) {
    const confirmContext = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
    if (!confirmContext.ok) {
      writeRefusal(process.stderr, rt, confirmContext, parsed.options.json === true);
      return rt.runner.EXIT_CODES.refused;
    }
    const tickets = await runtimeModule('ticket-proposals');
    ticketOutcome = await tickets.confirmTicketProposal({
      stateRoot: confirmContext.value.stateRoot,
      identity: confirmContext.value.identity,
      botId: result.value.ticketConfirm.botId,
      proposalId: result.value.ticketConfirm.proposalId,
      env: process.env,
      fetch: globalThis.fetch,
    });
  }
  if (parsed.options.json === true) {
    // The grant row has the shape grants list --json prints, and the skill names where it landed.
    const skill = result.value.installedSkill;
    process.stdout.write(`${JSON.stringify({
      version: 1,
      itemId,
      status,
      requestId: status === 'reviewed' ? null : requestId,
      kind: result.value.kind ?? null,
      // A grant names the one action or the one place it covers. A bypass covers neither.
      grant: grant === undefined ? null : { grantId: grant.grantId, botId: grant.botId, kind: grant.kind, grantedBy: grant.grantedBy, grantedAt: grant.grantedAt, expiresAt: grant.expiresAt, covers: grant.covers ?? null, action: grant.action ?? null, ...(grant.target === undefined ? {} : { target: grant.target }) },
      installedSkill: skill === undefined ? null : { name: skill.name, status: skill.status, path: skill.path },
      ticket: ticketOutcome === null ? null : ticketOutcome.ok
        ? { status: ticketOutcome.value.status, taskId: ticketOutcome.value.taskId }
        : { reason: ticketOutcome.reason, detail: ticketOutcome.detail ?? null },
    })}\n`);
    return ticketOutcome !== null && !ticketOutcome.ok ? rt.runner.EXIT_CODES.refused : 0;
  }
  // A bypass names the kinds it leaves asking, a grant for a place names where it reaches, and one for an action
  // says under its line which action that is.
  if (grant !== undefined && grant.kind === 'bypass') process.stdout.write(`bots: bypass ${grant.grantId} lets ${grant.botId} act without asking, except pay, send, merge, deploy and credentials, until ${grant.expiresAt}\n`);
  else if (grant !== undefined) process.stdout.write(`bots: grant ${grant.grantId} lets ${grant.botId} ${grant.kind}${grant.target === undefined ? '' : ` to ${rt.stateRoot.formatGrantTarget(grant.target)}`} without asking until ${grant.expiresAt}\n`);
  if (grant?.action !== undefined) process.stdout.write(`bots: it covers this one action and no other: ${rt.conversation.cleanMessageText(grant.action)}\n`);
  // A review item settles in place and queues no resume, so it reports the kind that settled it.
  if (status === 'reviewed') {
    process.stdout.write(`bots: item ${itemId} answered; ${result.value.kind ?? 'decision'} review recorded\n`);
    // A confirmed skill proposal lands as a skill, so the line names the file the loader now reads.
    const skill = result.value.installedSkill;
    if (skill !== undefined) process.stdout.write(`bots: skill ${skill.name} ${skill.status} at ${skill.path}\n`);
    if (ticketOutcome !== null) {
      if (ticketOutcome.ok) {
        process.stdout.write(ticketOutcome.value.status === 'created'
          ? `bots: ticket ${result.value.ticketConfirm.proposalId} created as ClickUp task ${ticketOutcome.value.taskId}\n`
          : `bots: ticket ${result.value.ticketConfirm.proposalId} already open as ClickUp task ${ticketOutcome.value.taskId}; no task was posted\n`);
      } else {
        process.stderr.write(`bots: tickets: ${ticketOutcome.reason}${ticketOutcome.detail === undefined ? '' : `: ${ticketOutcome.detail}`}\n`);
        return rt.runner.EXIT_CODES.refused;
      }
    }
    return 0;
  }
  const sent = status === 'duplicate' ? 'duplicate: already queued' : 'enqueued';
  process.stdout.write(`bots: item ${itemId} answered; resume request ${requestId} ${sent}\n`);
  return 0;
}

// A grant lives under the state root the jobs read, so the list and the revoke resolve it as the answer does.
async function grantsVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  // Under --json a refusal is the one error object on stderr, as every --json read writes it.
  const json = parsed.options.json === true;
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  const permission = await runtimeModule('standing-permission');
  if (parsed.args[0] === 'revoke') {
    // The history line names who revoked the grant, the same name an answer would record.
    const actor = rt.actor.resolveActor({ as: null, env: process.env, scheduled: false });
    const revoked = permission.takeBackPermission(stateRoot, identity, parsed.id, { by: actor.ok ? actor.value : null });
    if (!revoked.ok) {
      writeRefusal(process.stderr, rt, revoked, json);
      return rt.runner.EXIT_CODES.refused;
    }
    const { grantId, reopenedItemId, reopenedItemIds } = revoked.value;
    if (json) {
      process.stdout.write(`${JSON.stringify({ version: 1, grantId, reopenedItemId, reopenedItemIds })}\n`);
      return 0;
    }
    process.stdout.write(`bots: grant ${grantId} revoked; its bot asks again\n`);
    for (const itemId of reopenedItemIds) process.stdout.write(`bots: item ${itemId} is open again\n`);
    return 0;
  }
  if (parsed.options.history === true) return grantsHistory(rt, stateRoot, identity, json);
  const all = parsed.options.all === true;
  const listed = permission.listPermissions({ stateRoot, identity, checkoutRoot, env: process.env, all });
  if (!listed.ok) {
    writeRefusal(process.stderr, rt, listed, json);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const grants = listed.value;
  if (json) {
    process.stdout.write(`${payloadText({ version: 1, grants })}\n`);
    return 0;
  }
  if (grants.length === 0) {
    process.stdout.write(all ? 'bots: no grants\n' : 'bots: no live grants\n');
    process.stdout.write(`${EMPTY_TEACHING.grants}\n`);
    return 0;
  }
  for (const grant of grants) {
    // A bot can hold several permissions of one kind, so each row says what it is for.
    const action = grant.action === null ? '' : `\tfor ${rt.conversation.cleanMessageText(grant.action)}`;
    const target = grant.target === undefined ? '' : `\tto ${rt.stateRoot.formatGrantTarget(grant.target)}`;
    const ended = grant.endedBecause === null ? '' : `\tended ${grant.endedBecause}`;
    process.stdout.write(`${grant.grantId}\t${grant.botId}\t${grant.kind}\tuntil ${grant.expiresAt}\tby ${grant.grantedBy}${target}${action}${ended}\n`);
  }
  return 0;
}

// The history is append-only and outlives every revoke, so it is read in the order it was written.
function grantsHistory(rt, stateRoot, identity, json) {
  const read = rt.stateRoot.readGrantHistory(stateRoot, identity);
  if (!read.ok) {
    writeRefusal(process.stderr, rt, read, json);
    return rt.runner.EXIT_CODES.runFailure;
  }
  if (json) {
    process.stdout.write(`${JSON.stringify({ version: 1, history: read.value }, null, 2)}\n`);
    return 0;
  }
  if (read.value.length === 0) {
    process.stdout.write('bots: no grant history\n');
    return 0;
  }
  for (const line of read.value) {
    const target = line.target === null ? '-' : rt.stateRoot.formatGrantTarget(line.target);
    const until = line.expiresAt === null ? '' : `\tuntil ${line.expiresAt}`;
    process.stdout.write(`${line.at}\t${line.event}\t${line.grantId}\t${target}\tby ${line.by ?? 'unknown'}${until}\n`);
  }
  return 0;
}

// A proposal is written under the state root the drain job reads, so the review item lands in the
// inbox the scheduled jobs see. Nothing is created before the run record reads, so a refusal writes nothing.
function skillVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    process.stderr.write(`${describeRefusal(context)}\n`);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity, config } = context.value;
  const result = rt.skillProposal.writeProposal({
    stateRoot,
    identity,
    checkoutRoot,
    skilledTree,
    runId: parsed.id,
    name: parsed.options.name ?? null,
    expiryDays: config.needsYou.expiryDays,
    env: process.env,
  });
  if (!result.ok) {
    process.stderr.write(`${describeRefusal(result)}\n`);
    return rt.runner.EXIT_CODES.refused;
  }
  process.stdout.write(`bots: proposal for skill ${result.value.name} written at proposals/${parsed.id}\n`);
  return 0;
}

// Run one fixture sample through the on-request acceptance path: the bot's stub judges the run and
// the stored fixture prompt is carried as the run request. A thrown or refused run is a failed
// sample, so one broken fixture can never stop the check.
async function runFixtureSample(rt, input, fixture) {
  const acceptance = await runtimeModule('acceptance');
  const stub = acceptance.readAcceptance(path.join(input.checkoutRoot, botsFolder(input.checkoutRoot), input.botId));
  let outcome;
  try {
    outcome = await rt.runner.runBot({
      checkoutRoot: input.checkoutRoot,
      skilledTree: input.skilledTree,
      botId: input.botId,
      env: process.env,
      resolveEnv: input.resolveEnv,
      request: { kind: 'manual', ...(fixture.prompt === null ? {} : { prompt: fixture.prompt }) },
      onApprovalOverDrift: (files) => process.stderr.write(`bots: ${input.botId} approved over drift: ${files.join(', ')} changed since the last approval\n`),
    });
  } catch {
    return { passed: false, runId: null };
  }
  const verdict = stub.ok
    ? acceptance.judgeAcceptance(stub.value, {
        kind: outcome.kind,
        answer: outcome.kind === 'completed' ? outcome.answer : null,
      })
    : { ok: outcome.kind === 'completed' };
  if (!verdict.ok && (outcome.kind === 'refused' || outcome.kind === 'failed')) {
    process.stderr.write(`${describeOutcome(input.botId, outcome)}\n`);
  }
  return { passed: verdict.ok, runId: outcome.runId ?? null };
}

// A fixture lives under the state root the drain job reads, so the propose item lands in the
// inbox and the check reads the same store. Nothing is written before every refusal check passes.
async function fixtureVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  const json = parsed.options.json === true;
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity, config } = context.value;
  if (parsed.args[0] === 'propose') {
    const result = rt.fixtureCandidate.writeCandidate({
      stateRoot,
      identity,
      checkoutRoot,
      runId: parsed.id,
      expiryDays: config.needsYou.expiryDays,
      env: process.env,
    });
    if (!result.ok) {
      writeRefusal(process.stderr, rt, result, json);
      return rt.runner.EXIT_CODES.refused;
    }
    if (json) {
      process.stdout.write(`${JSON.stringify({ version: 1, itemId: result.value.itemId, botId: result.value.botId, sourceRunId: result.value.sourceRunId, state: result.value.state })}\n`);
      return 0;
    }
    process.stdout.write(`bots: fixture candidate from run ${result.value.sourceRunId} written\n`);
    return 0;
  }
  const repeats = parsed.options.repeats === undefined ? rt.fixtureCandidate.FIXTURE_REPEATS_DEFAULT : Number(parsed.options.repeats);
  const result = await rt.fixtureCandidate.checkFixtures({
    stateRoot,
    identity,
    checkoutRoot,
    botId: parsed.id,
    repeats,
    runFixture: (fixture) => runFixtureSample(rt, { checkoutRoot, skilledTree, resolveEnv, botId: parsed.id }, fixture),
  });
  if (!result.ok) {
    writeRefusal(process.stderr, rt, result, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const checked = result.value;
  if (json) {
    process.stdout.write(`${JSON.stringify({
      version: 1,
      botId: checked.botId,
      repeats: checked.repeats,
      verdict: checked.verdict,
      b: checked.b,
      c: checked.c,
      interval: checked.interval,
      currentDefinitionDigest: checked.currentDefinitionDigest,
      baselineUpdated: checked.baselineUpdated,
      resultsPath: checked.resultsPath,
      baselinePath: checked.baselinePath,
      fixtures: checked.fixtures.map((fixture) => ({
        fixtureId: fixture.fixtureId,
        status: fixture.status,
        definitionDigest: fixture.definitionDigest,
        passed: fixture.passed,
        total: fixture.total,
        b: fixture.b,
        c: fixture.c,
      })),
    })}\n`);
  } else {
    for (const line of rt.fixtureCandidate.formatFixtureReport(checked)) process.stdout.write(`${line}\n`);
  }
  return checked.verdict === 'lost-pass' ? rt.runner.EXIT_CODES.runFailure : 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. CHAT VERBS
// ─────────────────────────────────────────────────────────────────────────────

// Stdout carries only the conversation, so a piped session holds the messages and nothing else. A message that
// holds line feeds prints each later line on a line of its own, indented four spaces.
function printMessageLine(stream, head, text) {
  const [first, ...rest] = text.split('\n');
  stream.write(`${head}${first}\n`);
  for (const line of rest) stream.write(`    ${line}\n`);
}

// One message is one run. The message is appended first and then exactly that request is drained, so the
// reply printed here answers this message and never another conversation's.
async function chatVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv, io = { stdout: process.stdout, stderr: process.stderr }) {
  if (parsed.options.conversation !== undefined && !(await runtimeModule('state-root')).isSafeSegment(parsed.options.conversation)) return usageExit('--conversation takes a safe name', io.stderr, io.stdout);
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(io.stderr, rt, context, parsed.options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  // The positional bot is checked before the loop starts or a message is read, and printed with its control characters dropped.
  // It may be an alias, which stands for its bot's id everywhere after this, the default conversation included.
  const resolved = rt.conversation.resolveBotAddress(checkoutRoot, parsed.id);
  if (!resolved.ok) {
    writeRefusal(io.stderr, rt, { reason: resolved.reason, detail: rt.conversation.cleanMessageText(parsed.id) }, parsed.options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const botId = resolved.value;
  const conversationId = parsed.options.conversation ?? botId;
  // The list names no conversation, so it runs before one is resolved and reads the folder itself.
  if (parsed.options.list === true) return listVerb(rt, context.value, checkoutRoot, botId, parsed.options.json === true);
  if (parsed.options.search !== undefined) return searchVerb(rt, context.value, checkoutRoot, botId, parsed.options.search, parsed.options.json === true, parsed.options.conversation);
  if (parsed.options.prune === true) return pruneVerb(rt, context.value, botId, Number(parsed.options['older-than']));
  const { stateRoot, identity } = context.value;
  const file = rt.conversation.conversationFile(stateRoot, identity, conversationId);
  if (!file.ok) return usageExit('--conversation takes a safe name', io.stderr, io.stdout);
  const chat = { rt, checkoutRoot, skilledTree, resolveEnv, stateRoot, identity, conversationId, defaultBot: botId, path: file.value };
  if (parsed.options.transcript === true) return transcriptVerb(chat, parsed.options.json === true, io);
  if (parsed.options.reset === true || parsed.options.delete === true) return removeVerb(chat);
  if (parsed.options.rename !== undefined) return renameVerb(chat, parsed.options.rename);
  if (parsed.options.message !== undefined) {
    const text = parsed.options.message === '-' ? readStdinText() : parsed.options.message;
    return sendMessage(chat, text, false);
  }
  return chatLoop(chat);
}

// The transcript prints what is stored, verbatim, so an injection attempt reads back exactly as it was
// typed and never as something this verb made of it. A missing file prints the empty shape and creates
// nothing, because a read is never a write.
function transcriptVerb(chat, json, io) {
  const read = chat.rt.conversation.readConversation(chat.path);
  if (read.skippedLines > 0) {
    const torn = read.torn ? ', the last one torn' : '';
    io.stderr.write(`bots: ${read.skippedLines} line(s) of ${chat.path} did not parse and were skipped${torn}\n`);
  }
  if (json) {
    io.stdout.write(`${payloadText({ version: 1, conversationId: chat.conversationId, messages: read.messages })}\n`);
    return 0;
  }
  const unanswered = chat.rt.conversation.unansweredIds(read.messages);
  for (const message of read.messages) {
    const at = message.at.replace(/\.\d+Z$/, 'Z');
    const head = message.role === 'human' ? `${at} ${message.by} → ${message.botId}: ` : `${at} ${message.botId} › `;
    const text = message.role === 'human' && unanswered.has(message.id) ? `${message.text} (no reply yet)` : message.text;
    printMessageLine(io.stdout, head, text);
  }
  return 0;
}

// The values a listed title is checked against. A vault that cannot be read withholds every title
// rather than refusing the read, so the list still answers and never shows a title it could not check.
function titleSecretsFor(rt, checkoutRoot, contextValue) {
  const secrets = rt.conversation.titleSecrets(process.env, checkoutRoot, contextValue.stateRoot, contextValue.identity);
  if (secrets.withheld !== null) process.stderr.write(`bots: titles withheld: the secret vault could not be read (${secrets.withheld})\n`);
  return secrets;
}

// The list is a read: it names the conversations that hold one of the bot's messages and creates
// nothing, so a missing folder prints an empty list rather than making one. The time is printed to
// the second, the way the transcript prints it.
function listVerb(rt, contextValue, checkoutRoot, botId, json) {
  // A title comes from what was typed, so it is scanned against every stored value and never shows one.
  const secrets = titleSecretsFor(rt, checkoutRoot, contextValue);
  const conversations = rt.conversation.listConversations(contextValue.stateRoot, contextValue.identity, botId, secrets.known);
  if (json) {
    const alias = rt.conversation.botAliases(checkoutRoot).get(botId) ?? null;
    process.stdout.write(`${payloadText({ version: 1, botId, alias, conversations })}\n`);
    return 0;
  }
  // The channel column is read from the id's shape and the ids its messages carry, so a name a person typed is never
  // shown as a channel, and the JSON document keeps the shape the screen reads.
  for (const conversation of conversations) {
    const at = conversation.lastMessageAt.replace(/\.\d+Z$/, 'Z');
    const file = rt.conversation.conversationFile(contextValue.stateRoot, contextValue.identity, conversation.conversationId);
    const messages = file.ok ? rt.conversation.readConversation(file.value).messages : [];
    // The title is the last column, because it is the one that may hold spaces.
    const title = conversation.title !== null ? `  ${conversation.title}` : '';
    process.stdout.write(`${conversation.conversationId}  ${rt.conversation.conversationChannel(conversation.conversationId, messages)}  ${at}${title}\n`);
  }
  return 0;
}

// The search is a read over the stored text of every conversation that holds one of the bot's
// messages: literal, ignoring case, newest first. A conversation name narrows it to that one
// conversation. A long message prints its first 160 characters on one line, so a hit is one
// line however the message was typed.
function searchVerb(rt, contextValue, checkoutRoot, botId, text, json, conversationId) {
  const secrets = titleSecretsFor(rt, checkoutRoot, contextValue);
  const hits = rt.conversation.searchConversations(contextValue.stateRoot, contextValue.identity, botId, text, secrets.known, conversationId);
  if (json) {
    process.stdout.write(`${JSON.stringify({ version: 1, botId, query: text, hits }, null, 2)}\n`);
    return 0;
  }
  for (const hit of hits) {
    const at = hit.message.at.replace(/\.\d+Z$/, 'Z');
    const flat = hit.message.text.replace(/\s+/g, ' ').trim();
    const excerpt = flat.length > 160 ? `${flat.slice(0, 159)}…` : flat;
    const title = hit.title !== null ? ` [${hit.title}]` : '';
    process.stdout.write(`${hit.conversationId}${title}  ${at}  ${hit.message.role}  ${excerpt}\n`);
  }
  return 0;
}

// A reset and a delete remove one conversation's file, so its text is gone rather than hidden, and
// the bot's memory is a file of its own that neither touches. A conversation that holds nothing
// is said and still exits 0, because it is already in the state the call asked for.
function removeVerb(chat) {
  const removed = chat.rt.conversation.removeConversation(chat.stateRoot, chat.identity, chat.conversationId);
  if (!removed.ok) {
    process.stderr.write(`${describeRefusal(removed)}\n`);
    return chat.rt.runner.EXIT_CODES.refused;
  }
  if (removed.value) process.stdout.write(`removed ${chat.conversationId}\n`);
  else process.stderr.write(`bots: no conversation ${chat.conversationId}, nothing removed\n`);
  return 0;
}

// A rename writes the small title file beside the conversation and never the conversation itself, so the
// record of what was said stays as it was. A title that holds a stored value is refused naming the key.
function renameVerb(chat, title) {
  const known = chat.rt.dispatch.collectAllKnownSecrets(process.env, chat.checkoutRoot, chat.stateRoot, chat.identity);
  if (!known.ok) {
    process.stderr.write(`${describeRefusal(known)}\n`);
    return chat.rt.runner.EXIT_CODES.refused;
  }
  const actor = chat.rt.actor.resolveActor({ env: process.env, scheduled: false });
  const by = actor.ok && actor.value !== null ? actor.value : 'unknown';
  const renamed = chat.rt.conversation.renameConversation({ stateRoot: chat.stateRoot, identity: chat.identity, conversationId: chat.conversationId, title, by, known: known.value });
  if (!renamed.ok) {
    if (renamed.reason === 'title-empty') return usageExit('chat --rename needs a title');
    process.stderr.write(`${describeRefusal(renamed)}\n`);
    return chat.rt.runner.EXIT_CODES.refused;
  }
  process.stdout.write(`renamed ${chat.conversationId}: ${renamed.value}\n`);
  return 0;
}

// The operator's own prune, one line per conversation removed. The listener tick and the status rebuild also prune past channels.conversationDays.
function pruneVerb(rt, contextValue, botId, days) {
  const pruned = rt.conversation.pruneConversations(contextValue.stateRoot, contextValue.identity, botId, days);
  if (!pruned.ok) {
    process.stderr.write(`${describeRefusal(pruned)}\n`);
    return rt.runner.EXIT_CODES.refused;
  }
  for (const conversationId of pruned.value) process.stdout.write(`removed ${conversationId}\n`);
  return 0;
}

// The line a chat at a terminal opens with: the bot, the conversation, its title and how many
// messages it holds. The title is checked against every stored value, as the list checks it, and
// left out when the vault cannot be read.
function chatOpeningLine(chat, shown, messages, env) {
  const secrets = chat.rt.conversation.titleSecrets(env, chat.checkoutRoot, chat.stateRoot, chat.identity);
  const title = chat.rt.conversation.conversationTitle(chat.stateRoot, chat.identity, chat.conversationId, messages, secrets.known).title;
  const named = title !== null ? ` "${title}"` : '';
  return `bots: chat ${shown} · conversation ${chat.conversationId}${named} · ${messages.length} messages · /help lists the commands\n`;
}

// The loop keeps one conversation open at a terminal: readline holds the history and completes the
// commands and the bot addresses, and every line is classified before it is dispatched, so a command
// never reaches a run. Its exit is 0 however its runs ended, because each run's outcome is already a
// message in the file.
async function chatLoop(chat) {
  const readline = require('node:readline');
  const tty = process.stdin.isTTY === true;
  // An alias addresses its bot as the id does, so both complete.
  const aliases = chat.rt.conversation.botAliases(chat.checkoutRoot);
  const bots = [...chat.rt.conversation.listBots(chat.checkoutRoot), ...aliases.values()].sort();
  const shown = aliases.get(chat.defaultBot) ?? chat.defaultBot;
  const commands = ['/exit', '/quit', '/help'];
  // The completer sees the whole line, so a command completes only while the line is still that
  // command and an address completes only until the first space.
  const completer = (line) => {
    const lead = line.replace(/^\s+/, '');
    if (lead.startsWith('/')) return [commands.filter((c) => c.startsWith(lead)), lead];
    if (lead.startsWith('@') && !/\s/.test(lead)) return [bots.map((b) => `@${b} `).filter((c) => c.startsWith(lead)), lead];
    return [[], line];
  };
  // The opening line and the prompt are drawn only for a person at a terminal, so a piped session
  // holds the messages and nothing else.
  if (tty) {
    const messages = chat.rt.conversation.readConversation(chat.path).messages;
    process.stderr.write(chatOpeningLine(chat, shown, messages, process.env));
  }
  const rl = readline.createInterface({ input: process.stdin, output: tty ? process.stdout : undefined, terminal: tty, historySize: 1000, completer, prompt: `[${shown}] > ` });
  // Bracketed paste is on only at a terminal, so a pasted block arrives as one draft instead of one
  // line per Enter, and it is turned off in a finally so a failed run never leaves it on.
  if (tty) process.stdout.write('\x1b[?2004h');
  // Ctrl+C at an empty prompt leaves with exit 0, and inside a draft it clears the line instead, so a
  // half-typed message is never lost to a stray interrupt.
  rl.on('SIGINT', () => {
    if (rl.line === '') {
      rl.close();
    } else {
      rl.write(null, { ctrl: true, name: 'u' });
      rl.prompt();
    }
  });
  let keyPasting = false;
  let markerPasting = false;
  let draft = [];
  // The tag is taken when readline emits the line, because the loop body runs later than that, and by
  // then a short paste has already ended and the flag is back to false.
  const pasteTags = [];
  // readline swallows the two sequences at a terminal and emits each pasted line on its own, so the
  // keys are the only place the loop can see where a paste starts and where it ends.
  if (tty) {
    process.stdin.on('keypress', (_text, key) => {
      if (key && key.name === 'paste-start') keyPasting = true;
      else if (key && key.name === 'paste-end') keyPasting = false;
    });
    rl.on('line', () => { pasteTags.push(keyPasting); });
  }
  if (tty) rl.prompt();
  try {
    for await (const raw of rl) {
      // A paste is one draft: the bytes between the two sequences keep their line feeds, and the
      // Enter after them sends the whole block as one message, so a pasted stack trace starts one
      // run and not one run per line. The handling follows a reference under another licence by
      // design only and copies no code.
      const keyPasted = tty ? pasteTags.shift() === true : false;
      let line = raw;
      if (line.includes(PASTE_START)) { markerPasting = true; line = line.split(PASTE_START).join(''); }
      if (line.includes(PASTE_END)) { markerPasting = false; line = line.split(PASTE_END).join(''); }
      if (keyPasted || markerPasting) { draft.push(line); continue; }
      const text = [...draft, line].join('\n').replace(/\n+$/, '');
      draft = [];
      const command = chatCommand(text);
      if (command === 'exit') break;
      if (command === 'help') {
        const help = [
          '/exit or /quit leaves, and so do Ctrl+D and Ctrl+C at an empty prompt',
          '/help prints this list',
          'a line that starts with @<bot-id> or @<alias> sends that one message to that bot',
          'a line that starts with / is a command, so send such a message with --message',
        ];
        for (const line of help) process.stderr.write(`bots: ${line}\n`);
      } else if (command === 'unknown') {
        process.stderr.write(`bots: unknown command: ${chat.rt.conversation.cleanMessageText(text.trim().split(/\s/)[0])}\n`);
      } else if (command === 'send') {
        // A run takes the terminal out of raw mode, so Ctrl+C reaches the whole foreground group as it
        // does for bots run, and the mode comes back in a finally so a failed run never leaves it off.
        if (tty) process.stdin.setRawMode(false);
        try {
          await sendMessage(chat, text, true);
        } finally {
          if (tty) process.stdin.setRawMode(true);
        }
      }
      if (tty) rl.prompt();
    }
  } finally {
    if (tty) process.stdout.write('\x1b[?2004l');
  }
  rl.close();
  return 0;
}

// A line is classified before it is dispatched, so a command never reaches a run and a message that has
// to start with a slash is sent with --message instead.
function chatCommand(text) {
  const trimmed = text.trim();
  if (trimmed === '') return 'skip';
  if (!trimmed.startsWith('/')) return 'send';
  const word = trimmed.split(/\s/)[0].toLowerCase();
  if (word === '/exit' || word === '/quit') return 'exit';
  if (word === '/help') return 'help';
  return 'unknown';
}

// The words a person reads when their chat message waits rather than runs, by the cause it waits on.
function deferredNotice(botId, cause) {
  if (cause === 'provider-unavailable') return `${botId}'s model provider is not answering; your message waits and runs when it is back`;
  if (cause === 'awaiting-resume-hold') return `${botId} is finishing an answered question first; your message waits and runs after it`;
  return `${botId} is busy with another run; your message waits and runs when it is free`;
}

// The append is the commit point, so every refusal runs before it and a refused message leaves no line and
// starts no run. From the append on, a failure still leaves the human message in the file, which the
// transcript reports as unanswered rather than dispatching it a second time.
// The step a run's last event word stands for. Each word is the type a log format writes, never
// text the run produced, because that text has not been scanned for secrets yet. A word the map
// lacks, and a plain-text log with no event at all, read as working.
const SEND_STEPS = new Map([
  ['system', 'starting'],
  ['assistant', 'writing'],
  ['text', 'writing'],
  ['user', 'using a tool'],
  ['tool', 'using a tool'],
  ['tool_use', 'using a tool'],
  ['tool_result', 'using a tool'],
  ['result', 'finishing'],
  ['final', 'finishing'],
]);

// How often the send looks at its run, and how far apart two step lines may be at the least.
const SEND_WATCH_MS = 200;
const SEND_STEP_GAP_MS = 1000;

function sendStep(word) {
  return (word !== null && SEND_STEPS.get(word)) || 'working';
}

// Watches the run this send started while the drain runs it. The run is found by its lease, which
// names this process as its owner, so a stop and a step line reach this send's run and never
// another run of the bot. A SIGTERM asks that run to stop and lets the drain finish recording it,
// so the send leaves only once the run is over, with no child left behind. A step line is written
// when the run's last event maps to a new step, at most once a second.
// A stop for one chat --message send can come while the CLI still loads, before the line is saved.
// The default SIGTERM would end the CLI there with the line neither saved nor refused, so main
// catches it from the start and the send ends with nothing sent, or hands it to the send's watch.
const earlyChatStop = { asked: false };
function onEarlyChatStop() {
  earlyChatStop.asked = true;
}

function watchSend(control, chat, botId, shownBot, by) {
  let stopAsked = earlyChatStop.asked;
  let stoppedRunId = null;
  let step = 'working';
  let writtenAt = Date.now();
  const tick = () => {
    const run = control.liveRunFiles(chat.stateRoot, chat.identity, botId).find((entry) => entry.ownerPid === process.pid);
    if (run === undefined) return;
    if (stopAsked) {
      if (stoppedRunId !== null) return;
      const asked = control.requestStop({ stateRoot: chat.stateRoot, identity: chat.identity, botId, by, runId: run.runId });
      if (asked.ok) stoppedRunId = run.runId;
      return;
    }
    const progress = control.readRunProgress(run.runFolder);
    const next = sendStep(progress === null ? null : progress.lastEvent);
    if (next === step || Date.now() - writtenAt < SEND_STEP_GAP_MS) return;
    step = next;
    writtenAt = Date.now();
    process.stderr.write(`· ${shownBot} · ${next}…\n`);
  };
  const onTerm = () => {
    stopAsked = true;
    tick();
  };
  process.on('SIGTERM', onTerm);
  process.removeListener('SIGTERM', onEarlyChatStop);
  const timer = setInterval(tick, SEND_WATCH_MS);
  return {
    end() {
      clearInterval(timer);
      process.removeListener('SIGTERM', onTerm);
    },
    stoppedRunId: () => stoppedRunId,
  };
}

async function sendMessage(chat, rawText, inLoop) {
  const known = chat.rt.dispatch.collectAllKnownSecrets(process.env, chat.checkoutRoot, chat.stateRoot, chat.identity);
  if (!known.ok) {
    process.stderr.write(`${describeRefusal(known)}\n`);
    return chat.rt.runner.EXIT_CODES.refused;
  }
  const actor = chat.rt.actor.resolveActor({ env: process.env, scheduled: false });
  const by = actor.ok && actor.value !== null ? actor.value : 'unknown';
  const prepared = chat.rt.conversation.prepareHumanMessage({
    checkoutRoot: chat.checkoutRoot,
    stateRoot: chat.stateRoot,
    identity: chat.identity,
    conversationId: chat.conversationId,
    defaultBot: chat.defaultBot,
    text: rawText,
    by,
    known: known.value,
    stamp: chat.rt.runner.newRunId(),
  });
  if (!prepared.ok) {
    if (prepared.reason === 'message-empty') {
      if (inLoop) return 0;
      return usageExit('chat needs a message');
    }
    if (prepared.reason === 'address-without-message') {
      const line = `chat needs a message after ${prepared.detail}`;
      if (inLoop) {
        process.stderr.write(`bots: ${line}\n`);
        return chat.rt.runner.EXIT_CODES.usage;
      }
      return usageExit(line);
    }
    if (prepared.reason === 'bot-unknown') {
      process.stderr.write(`bots: bot-unknown: ${prepared.detail}\n`);
      return chat.rt.runner.EXIT_CODES.refused;
    }
    process.stderr.write(`${describeRefusal(prepared)}\n`);
    return chat.rt.runner.EXIT_CODES.refused;
  }
  const { path: conversationPath, message, block, botId } = prepared.value;
  // The runtime loads with the event loop held, so a stop sent meanwhile is handled only on the
  // loop's next turn; one turn here lets it land before the line is saved.
  await new Promise((resolve) => setImmediate(resolve));
  if (earlyChatStop.asked) {
    process.stderr.write('bots: chat-stopped-before-sent: the stop came before the line was saved; nothing was sent\n');
    return chat.rt.runner.EXIT_CODES.refused;
  }
  const appended = chat.rt.conversation.appendMessage(conversationPath, message);
  if (!appended.ok) {
    process.stderr.write(`${describeRefusal(appended)}\n`);
    return chat.rt.runner.EXIT_CODES.runFailure;
  }
  const queued = chat.rt.queue.enqueueFromCheckout(chat.checkoutRoot, {
    kind: 'run',
    workflowId: botId,
    source: chat.rt.conversation.CHAT_SOURCE,
    eventId: message.id,
    prompt: block,
    origin: `conversation ${chat.conversationId}`,
    conversationId: chat.conversationId,
  }, chat.resolveEnv);
  if (!queued.ok) {
    process.stderr.write(`${describeRefusal(queued)}\n`);
    return chat.rt.runner.EXIT_CODES.runFailure;
  }
  const requestId = queued.value.requestId;
  // The send is in, so the screen opens a chat with this conversation's bot next time. A record
  // that fails to write is said and never fails the send.
  const remembered = chat.rt.conversation.recordLastChat(chat.stateRoot, chat.identity, chat.defaultBot);
  if (!remembered.ok) process.stderr.write(`bots: the last chat was not recorded: ${remembered.detail ?? remembered.reason}\n`);
  if (queued.value.status === 'duplicate') {
    process.stderr.write(`bots: ${requestId} duplicate\n`);
    return chat.rt.runner.EXIT_CODES.runFailure;
  }
  // A person reads the bot by its alias when it has one, while every record keeps the id.
  const shownBot = chat.rt.conversation.botDisplayName(chat.checkoutRoot, botId);
  process.stderr.write(`· ${shownBot} · working…\n`);
  const control = await runtimeModule('run-control');
  const watch = watchSend(control, chat, botId, shownBot, by);
  let drained;
  try {
    drained = await chat.rt.drain.drainQueue({
      checkoutRoot: chat.checkoutRoot,
      skilledTree: chat.skilledTree,
      env: process.env,
      resolveEnv: chat.resolveEnv,
      requestIds: [requestId],
    });
  } finally {
    watch.end();
  }
  // A stopped run is over by now, so its line says how it ended, and no reply is printed for it.
  const stoppedRunId = watch.stoppedRunId();
  if (stoppedRunId !== null) {
    process.stderr.write(`${control.stopOutcomeLine(chat.stateRoot, chat.identity, botId, stoppedRunId)}\n`);
    return chat.rt.runner.EXIT_CODES.runFailure;
  }
  if (!drained.ok) {
    process.stderr.write(`${describeRefusal(drained)}\n`);
    return chat.rt.runner.EXIT_CODES.runFailure;
  }
  const line = drained.value.lines.find((entry) => entry.requestId === requestId);
  if (line === undefined) {
    process.stderr.write(`bots: ${requestId} was not drained, the next drain runs it\n`);
    return chat.rt.runner.EXIT_CODES.waiting;
  }
  if (line.outcome === 'lost-claim') {
    process.stderr.write(`bots: ${requestId} was claimed by another drain, which runs it\n`);
    return chat.rt.runner.EXIT_CODES.waiting;
  }
  // A deferred message was not run now and was not lost: it waits in the queue and the drain runs it later.
  if (line.outcome === 'deferred') {
    process.stderr.write(`bots: ${deferredNotice(shownBot, line.reason)}\n`);
    return chat.rt.runner.EXIT_CODES.waiting;
  }
  if (line.reply !== null) printMessageLine(process.stdout, `${chat.rt.conversation.botDisplayName(chat.checkoutRoot, line.reply.botId)} › `, line.reply.text);
  if (line.outcome === 'ran' && line.run !== null) {
    if (line.run.kind === 'completed') return chat.rt.runner.EXIT_CODES.completed;
    if (line.run.kind === 'awaiting-decision') {
      process.stderr.write(`bots: answer it with: bots answer ${line.run.itemId} <text>\n`);
      return chat.rt.runner.EXIT_CODES.awaitingDecision;
    }
  }
  // A quarantined send shows the status row only a bare exit code, so it names its cause as well.
  if (line.outcome === 'quarantined') process.stderr.write(`bots: ${requestId} quarantined: ${line.reason ?? 'unknown'}\n`);
  return chat.rt.runner.EXIT_CODES.runFailure;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. MEMORY VERB
// ─────────────────────────────────────────────────────────────────────────────

// The memory verb writes where a confirmed proposal writes, so it resolves the state root under the
// drain job's environment. A shared fact needs no identity, because the shared file sits beside the
// identity folders and a checkout with no identity can still keep shared memory.
async function rememberVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const { options } = parsed;
  const bot = options.bot;
  if (bot !== undefined && !rt.stateRoot.isSafeSegment(bot)) {
    process.stderr.write(`bots: bot-id-invalid: ${bot}\n`);
    return 2;
  }
  const list = options.list === true;
  const forget = options.forget !== undefined;
  // The length check runs before any file is read, so an oversized fact costs no read.
  const fact = list || forget ? null : rt.memory.collapseText(parsed.args[0]);
  if (fact !== null && fact.length > rt.memory.MEMORY_LIMITS.text) {
    process.stderr.write(`bots: memory-entry-too-long: ${fact.length}\n`);
    return 2;
  }
  const config = rt.repoConfig.readRepoConfig(checkoutRoot);
  if (!config.ok) {
    writeRefusal(process.stderr, rt, config, options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const stateRoot = rt.stateRoot.userStateRoot(config.value, resolveEnv);
  let path;
  // The vault belongs to the identity, so a checkout with no identity has none and shared memory
  // still works. A --bot run resolves the identity anyway, and reusing that answer keeps one lookup.
  let vaultIdentity = null;
  if (bot === undefined) {
    path = rt.memory.sharedMemoryFile(stateRoot);
  } else {
    const identity = rt.identity.resolveIdentity({ checkoutRoot, config: config.value, env: resolveEnv });
    if (!identity.ok) {
      writeRefusal(process.stderr, rt, identity, options.json === true);
      return rt.runner.EXIT_CODES.refused;
    }
    vaultIdentity = identity.value.identity;
    const file = rt.memory.botMemoryFile(stateRoot, identity.value.identity, bot);
    if (!file.ok) {
      process.stderr.write(`bots: bot-id-invalid: ${bot}\n`);
      return 2;
    }
    path = file.value;
  }
  const limits = rt.memory.MEMORY_LIMITS;
  try {
    if (list) {
      const read = rt.memory.readMemoryFile(path);
      if (options.json === true) {
        const entries = read.entries.map(({ index, id, type, date, actor, source, text, runId }) => ({ index, id, type, date, actor, source, text, ...(runId !== undefined ? { runId } : {}) }));
        const document = {
          version: 1,
          botId: bot ?? null,
          path,
          entries,
          entryCount: read.entries.length,
          byteCount: read.byteCount,
          skippedLines: read.skippedLines,
        };
        process.stdout.write(`${JSON.stringify(document)}\n`);
        return 0;
      }
      if (!require('node:fs').existsSync(path)) {
        process.stdout.write(`bots: no memory in ${path}\n`);
        return 0;
      }
      const skipped = read.skippedLines === 0 ? '' : read.skippedLines === 1 ? ', 1 line skipped' : `, ${read.skippedLines} lines skipped`;
      process.stdout.write(`bots: ${path} (${read.entries.length} of ${limits.entries} entries, ${read.byteCount} of ${limits.bytes} bytes${skipped})\n`);
      for (const entry of read.entries) {
        process.stdout.write(`\t${[entry.id, entry.type, entry.date, entry.actor, entry.source, entry.text].join('\t')}\n`);
      }
      return 0;
    }
    if (forget) {
      const id = options.forget;
      const result = rt.memory.forgetMemoryEntry(path, id);
      if (!result.ok) {
        if (result.reason === 'memory-entry-unknown') {
          process.stderr.write(`bots: memory-entry-unknown: ${id}\n`);
          return 2;
        }
        process.stderr.write(`${describeRefusal(result)}\n`);
        return rt.runner.EXIT_CODES.refused;
      }
      const { entryCount, byteCount } = result.value;
      process.stdout.write(`bots: entry ${id} forgotten from ${path} (${entryCount} of ${limits.entries} entries, ${byteCount} of ${limits.bytes} bytes)\n`);
      return 0;
    }
    const actor = rt.actor.resolveActor({
      as: options.as === undefined ? null : options.as.trim(),
      env: process.env,
      scheduled: false,
    });
    if (!actor.ok) {
      process.stderr.write(`${describeRefusal(actor)}\n`);
      return 2;
    }
    // A fact is checked against every value the vault holds, not only the environment's, because a
    // stored key would otherwise reach a prompt through the memory file. A vault that cannot be read
    // refuses the write, since a check that dropped it would pass the very value it exists to stop.
    if (vaultIdentity === null) {
      const vault = rt.identity.resolveIdentity({ checkoutRoot, config: config.value, env: resolveEnv });
      vaultIdentity = vault.ok ? vault.value.identity : null;
    }
    const allKnown = rt.dispatch.collectAllKnownSecrets(process.env, checkoutRoot, stateRoot, vaultIdentity);
    if (!allKnown.ok) {
      process.stderr.write(`bots: secret-store-unreadable: ${allKnown.detail}\n`);
      return rt.runner.EXIT_CODES.refused;
    }
    const match = rt.dispatch.findSecretLiteral(fact, allKnown.value);
    if (match !== null) {
      process.stderr.write(`bots: memory-secret: ${match.name}\n`);
      return rt.runner.EXIT_CODES.refused;
    }
    const result = rt.memory.appendMemoryEntry(path, {
      type: options.type ?? 'general',
      date: new Date().toISOString().slice(0, 10),
      actor: actor.value ?? 'unknown',
      source: 'bots remember',
      text: fact,
    }, { botId: bot ?? null });
    if (!result.ok) {
      process.stderr.write(`${describeRefusal(result)}\n`);
      return rt.runner.EXIT_CODES.refused;
    }
    const { index, entryCount, byteCount } = result.value;
    process.stdout.write(`bots: entry ${index} in ${path} (${entryCount} of ${limits.entries} entries, ${byteCount} of ${limits.bytes} bytes)\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`bots: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. CHANNEL VERBS
// ─────────────────────────────────────────────────────────────────────────────

// The marker the real CLI passes as its transport table. It stays empty, because channelVerb builds
// the send table from the channel config and LISTEN_TRANSPORTS, so a caller that hands its own table
// gets exactly that table and only the real CLI reaches the providers.
const CHANNEL_TRANSPORTS = Object.freeze({});

// The transports bots channel listen can run, keyed by channel name: the runtime module and the
// factory it exports. Each later transport adds one row. A row marked announces prints its own ready
// line once it has bound its port, so listen prints none for it. A row marked private prints its ready
// line without the probed name, because that name is the account's phone number or mailbox address
// and the job writes this line to its log. A row marked messagesIo is handed the Messages database
// and the osascript sender here, explicitly, because its transport has no default for either.
const LISTEN_TRANSPORTS = Object.freeze({
  telegram: Object.freeze({ module: 'channel-telegram', create: 'createTelegramTransport' }),
  slack: Object.freeze({ module: 'channel-slack', create: 'createSlackTransport' }),
  signal: Object.freeze({ module: 'channel-signal', create: 'createSignalTransport', private: true }),
  whatsapp: Object.freeze({ module: 'channel-whatsapp', create: 'createWhatsAppTransport', announces: true }),
  ntfy: Object.freeze({ module: 'channel-ntfy', create: 'createNtfyTransport' }),
  discord: Object.freeze({ module: 'channel-discord', create: 'createDiscordTransport' }),
  teams: Object.freeze({ module: 'channel-teams', create: 'createTeamsTransport', announces: true }),
  webpush: Object.freeze({ module: 'channel-webpush', create: 'createWebPushTransport' }),
  imessage: Object.freeze({ module: 'channel-imessage', create: 'createIMessageTransport', private: true, messagesIo: true }),
  sms: Object.freeze({ module: 'channel-sms', create: 'createSmsTransport', announces: true }),
  email: Object.freeze({ module: 'channel-email', create: 'createEmailTransport', private: true }),
  matrix: Object.freeze({ module: 'channel-matrix', create: 'createMatrixTransport' }),
  terminal: Object.freeze({ module: 'channel-terminal', create: 'createTerminalTransport' }),
});

// The channel verbs write the roster, the channel config and the link record under the drain job's
// environment, the same place the answer path reads the roster from, so the two never disagree.
async function channelVerb(rt, parsed, checkoutRoot, resolveEnv, transports, io) {
  const context = rt.queue.queueContext(checkoutRoot, resolveEnv);
  if (!context.ok) {
    writeRefusal(io.stderr, rt, context, parsed.options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const { identity, stateRoot } = context.value;
  // Setup builds its own module table, terminal and host, so it dispatches here, before the other
  // channel verbs load the modules only they read.
  if (parsed.args[0] === 'setup') return setupVerb(parsed, { rt, checkoutRoot, stateRoot, identity }, io);
  const [channel, link, queue, approval] = await Promise.all([runtimeModule('channel'), runtimeModule('channel-link'), runtimeModule('channel-queue'), runtimeModule('channel-approval')]);
  const [sub, first, second] = parsed.args;
  const refused = rt.runner.EXIT_CODES.refused;
  let result;
  if (sub === 'check') {
    const rosterRead = link.readRosterResult(stateRoot, identity);
    if (!rosterRead.ok) {
      if (rosterRead.reason === 'roster-missing') {
        io.stderr.write('bots: no roster\n');
        io.stderr.write(`${EMPTY_TEACHING.roster}\n`);
        return 0;
      }
      io.stderr.write(`bots: ${rosterRead.reason}: ${rosterRead.detail}\n`);
      return refused;
    }
    const fs = require('node:fs');
    const botsDir = path.join(checkoutRoot, botsFolder(checkoutRoot));
    let botIds = [];
    try {
      botIds = fs.readdirSync(botsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(botsDir, entry.name, 'BOT.md')))
        .map((entry) => entry.name);
    } catch {
      botIds = [];
    }
    for (const warning of link.rosterWarnings(rosterRead.value, botIds)) io.stderr.write(`bots: ${warning}\n`);
    return 0;
  }
  if (sub === 'list') {
    const config = channel.readChannelConfig(stateRoot, identity);
    if (!config.ok) {
      writeRefusal(io.stderr, rt, config, parsed.options.json === true);
      return refused;
    }
    const links = link.readLinks(stateRoot, identity);
    if (!links.ok) {
      writeRefusal(io.stderr, rt, links, parsed.options.json === true);
      return refused;
    }
    // A list is a report the doctor runs, so it reads the approval index without the lock or the expiry purge.
    const index = approval.peekApprovalIndex(stateRoot, identity);
    if (!index.ok) {
      writeRefusal(io.stderr, rt, index, parsed.options.json === true);
      return refused;
    }
    const prompts = Object.values(index.value.index.prompts);
    const entries = queue.listQueueEntries(stateRoot, identity);
    const rows = Object.keys(config.value.channels).sort().map((name) => {
      const entry = config.value.channels[name];
      const linkedChats = Object.values(links.value.links).filter((record) => record.channel === name).length;
      const queueDepth = entries.filter((queued) => queued.channel === name && (queued.state === 'queued' || queued.state === 'sending')).length;
      const held = prompts.filter((prompt) => prompt.holders.some((holder) => holder.channel === name)).length;
      // The lease says whether a listener runs; the health file beside it says whether its polls work.
      const health = channel.readListenerState(stateRoot, identity, name);
      const running = health.state === 'up' || health.state === 'degraded';
      return {
        name, enabled: entry.enabled, secret: entry.secret, linkedChats, queueDepth, held, listener: health.state, listenerSince: running ? health.since : null,
        listenerReason: health.state === 'halted' ? health.reason : null, listenerResumesAt: running ? health.resumesAt : null,
      };
    });
    // Only an actor with a refusal on record is listed, sorted by name so two reads print the same order.
    const notApprover = index.value.index.notApprover;
    const refusedActors = Object.keys(notApprover).sort().filter((actor) => notApprover[actor].failures > 0);
    // A WhatsApp chat takes free text only inside its window, so each linked chat shows whether a send to it would go out now.
    const now = new Date();
    const windows = Object.values(links.value.links)
      .filter((record) => record.channel === 'whatsapp')
      .map((record) => ({ chatId: record.chatId, window: channel.whatsappWindow(stateRoot, identity, record.chatId.replace(/^\+/, ''), now) }))
      .sort((left, right) => (left.chatId < right.chatId ? -1 : left.chatId > right.chatId ? 1 : 0))
      .map(({ chatId, window }) => ({
        channel: 'whatsapp',
        chatId,
        state: window.state,
        until: window.state === 'open' ? window.until : null,
        since: window.state === 'closed' ? window.since : null,
      }));
    // A send that may not have arrived is counted per channel, and only a channel that has one is named, so a list with none reads as it always did.
    const deadByChannel = new Map();
    for (const dead of queue.listDeadLetters(stateRoot, identity, now)) deadByChannel.set(dead.channel, (deadByChannel.get(dead.channel) ?? 0) + 1);
    const dead = [...deadByChannel.entries()].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)).map(([name, count]) => ({ channel: name, count }));
    // A Slack workspace that refused message metadata posts without it and can settle no unknown send, so it is named, with the file whose removal turns lookups back on.
    const noMetadata = (await runtimeModule('channel-slack')).readSlackNoMetadata(stateRoot, identity)
      .map((flag) => ({ secret: flag.secret, since: flag.since, error: flag.error, file: flag.file }));
    if (parsed.options.json === true) {
      const document = { version: 1, channels: rows, notApprover: refusedActors.map((actor) => ({ actor, failures: notApprover[actor].failures, lastAttemptAt: notApprover[actor].lastAt })), windows };
      if (dead.length > 0) document.dead = dead;
      if (noMetadata.length > 0) document.slackNoMetadata = noMetadata;
      io.stdout.write(`${JSON.stringify(document)}\n`);
      return 0;
    }
    if (rows.length === 0) {
      io.stderr.write('bots: no channel configured\n');
      io.stderr.write(`${EMPTY_TEACHING.channels}\n`);
    }
    for (const row of rows) {
      io.stdout.write(`${row.name} ${row.enabled ? 'enabled' : 'disabled'} secret ${row.secret} linked ${row.linkedChats} queued ${row.queueDepth}\n`);
      const listened = row.listenerSince !== null ? `${row.listener} since ${row.listenerSince}` : row.listener;
      const why = row.listenerReason !== null ? ` (${row.listenerReason})` : row.listenerResumesAt !== null ? ` (resumes at ${row.listenerResumesAt})` : '';
      io.stdout.write(`listener ${row.name} ${listened}${why}\n`);
      // A reply path that is linked but cannot answer is reported, because its chats are sent notices and never prompts until it is fixed.
      if (approval.REPLY_PATH_CHANNELS.includes(row.name)) {
        const path = approval.replyPathState(stateRoot, identity, row.name);
        if (path.linked && !path.ready) io.stdout.write(`answers ${row.name} off: ${path.reason}; link again with bots channel link ${row.name}\n`);
      }
    }
    const heldByChat = new Map();
    // A prompt several chats hold counts once in each of them.
    for (const prompt of prompts) {
      for (const holder of prompt.holders) {
        const chatKey = `${holder.channel}\u0000${holder.conversation}`;
        heldByChat.set(chatKey, (heldByChat.get(chatKey) ?? 0) + 1);
      }
    }
    for (const [chatKey, count] of [...heldByChat.entries()].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))) {
      const [heldChannel, conversation] = chatKey.split('\u0000');
      io.stdout.write(`held ${heldChannel} ${conversation} ${count}\n`);
    }
    for (const entry of windows) {
      const detail = entry.state === 'open' ? ` until ${entry.until}` : entry.state === 'closed' ? ` since ${entry.since}` : '';
      io.stdout.write(`window ${entry.channel} ${entry.chatId} ${entry.state}${detail}\n`);
    }
    for (const actor of refusedActors) {
      io.stdout.write(`notApprover ${actor} ${notApprover[actor].failures}\n`);
    }
    for (const row of dead) io.stdout.write(`dead ${row.channel} ${row.count}\n`);
    for (const flag of noMetadata) {
      io.stdout.write(`slack-no-metadata ${flag.secret} since ${flag.since ?? 'unknown'}: unknown Slack sends cannot be looked up; once the Slack app accepts message metadata, delete ${flag.file}\n`);
    }
    return 0;
  }
  if (sub === 'dead') return deadVerb(queue, { stateRoot, identity }, parsed, io);
  if (sub === 'resend' || sub === 'dismiss') return closeDeadVerb(rt, queue, { stateRoot, identity, sub, key: first, olderThan: parsed.options['older-than'] }, io);
  if (sub === 'drain') {
    const table = transports === CHANNEL_TRANSPORTS ? await sendTransports(channel, stateRoot, identity, checkoutRoot, resolveEnv, io) : { ok: true, value: transports };
    if (!table.ok) {
      io.stderr.write(`${describeRefusal(table)}\n`);
      return refused;
    }
    const report = await queue.drainQueue({ stateRoot, identity, transports: table.value, hooks: drainHooks(approval, stateRoot, identity) });
    for (const line of report.lines) {
      const note = line.note === null ? '' : ` (${line.note})`;
      io.stdout.write(`bots: channel ${line.channel}: ${line.key} ${line.state}${note}\n`);
    }
    for (const entry of report.unknown) io.stderr.write(`${queue.m21Line(entry)}\n`);
    if (report.refusal !== null) {
      io.stderr.write(`bots: ${report.refusal.reason}: ${report.refusal.detail}\n`);
      return refused;
    }
    // An entry that merely stays queued changes no exit code.
    return report.failed > 0 || report.unknown.length > 0 ? 1 : 0;
  }
  if (sub === 'send') {
    const [name, conversation, text] = parsed.args.slice(1);
    // A send-only channel can hold no link, so the unlinked refusal below would name a command that is refused too.
    if (channel.CAPABILITY_MATRIX[name]?.receiveText !== true) {
      // A page channel links each device by its own id while a target names the group, and ntfy links its reply topic, so no link names the conversation a send would take.
      const why = name === 'ntfy'
        ? 'links its reply topic, not the topic a send names'
        : channel.CAPABILITY_MATRIX[name]?.buttons === true ? 'links devices, not the group a send names' : 'takes no link';
      io.stderr.write(`bots: channel-send-only: ${name} ${why}, so bots channel send cannot reach it; a bot's delivery target does\n`);
      return refused;
    }
    const links = link.readLinks(stateRoot, identity);
    if (!links.ok) {
      io.stderr.write(`${describeRefusal(links)}\n`);
      return refused;
    }
    if (links.value.links[link.linkKey(name, conversation)] === undefined) {
      io.stderr.write(`bots: channel-unlinked: ${name}:${conversation}; link it with bots channel link ${name}\n`);
      return refused;
    }
    const known = rt.dispatch.collectAllKnownSecrets(io.env, checkoutRoot, stateRoot, identity);
    if (!known.ok) {
      io.stderr.write(`${describeRefusal(known)}\n`);
      return refused;
    }
    const hit = rt.dispatch.findSecretLiteral(text, known.value);
    if (hit !== null) {
      io.stderr.write(`bots: channel-send-secret: the text holds a literal of ${hit.kind} ${hit.name}\n`);
      return refused;
    }
    const now = new Date();
    const key = queue.sendKey(name, conversation, text, now);
    const queued = queue.enqueueChannel({ stateRoot, identity, key, channel: name, conversationId: conversation, text, now });
    if (!queued.ok) {
      io.stderr.write(`${describeRefusal(queued)}\n`);
      return refused;
    }
    const table = transports === CHANNEL_TRANSPORTS ? await sendTransports(channel, stateRoot, identity, checkoutRoot, resolveEnv, io) : { ok: true, value: transports };
    if (!table.ok) {
      io.stderr.write(`${describeRefusal(table)}\n`);
      return refused;
    }
    const report = await queue.drainQueue({ stateRoot, identity, transports: table.value, only: key, now, hooks: drainHooks(approval, stateRoot, identity) });
    for (const entry of report.unknown) io.stderr.write(`${queue.m21Line(entry)}\n`);
    if (report.refusal !== null) {
      io.stderr.write(`bots: ${report.refusal.reason}: ${report.refusal.detail}\n`);
      return refused;
    }
    const final = queue.readQueueEntry(stateRoot, identity, key);
    const state = final.ok ? final.value.state : 'unknown';
    io.stdout.write(`bots: channel ${name}: ${key} ${state}\n`);
    // A second send inside one minute is the same key, so it enqueues nothing and sends nothing again.
    return state === 'delivered' ? 0 : 1;
  }
  if (sub === 'listen') {
    return listenVerb(rt, { stateRoot, identity, checkoutRoot, resolveEnv, name: first, channel, queue, approval }, io);
  }
  if (sub === 'link') {
    // A send-only channel never carries a code back, so a link on it would wait forever. A channel
    // that draws buttons on a page or a reply topic of its own links through that, so it links too.
    if (channel.CAPABILITY_MATRIX[first]?.receiveText !== true && channel.CAPABILITY_MATRIX[first]?.buttons !== true) {
      io.stderr.write(`bots: channel-send-only: ${first} takes no link, because nothing comes back on it\n`);
      return refused;
    }
    const actor = rt.actor.resolveActor({
      as: parsed.options.as === undefined ? null : parsed.options.as.trim(),
      env: io.env,
      scheduled: false,
    });
    if (!actor.ok) {
      io.stderr.write(`${describeRefusal(actor)}\n`);
      return 2;
    }
    // ntfy carries no code back: the host links its reply topic to the actor it resolved, and prints what the server must allow.
    if (first === 'ntfy') {
      const ntfy = await runtimeModule('channel-ntfy');
      const linked = ntfy.linkNtfyReplyTopic({ stateRoot, identity, actor: actor.value, secret: parsed.options.secret ?? null });
      if (!linked.ok) {
        io.stderr.write(`${describeRefusal(linked)}\n`);
        return refused;
      }
      io.stdout.write(`bots: ntfy answers linked to ${linked.value.actor} through reply topic ${linked.value.replyTopic}\n`);
      io.stdout.write(`bots: on the ntfy server, let anyone publish to it and no one read it: ntfy access everyone ${linked.value.replyTopic} write-only\n`);
      io.stdout.write(`bots: and let the user whose token is in secret ${linked.value.secretName} read it: ntfy access <that user> ${linked.value.replyTopic} read-only\n`);
      return 0;
    }
    // The page takes a web push code only from the link it rides in, so the origin is checked before a code
    // is minted: a refused run then leaves any link printed earlier still pending.
    let webpushOrigin = null;
    let webpush = null;
    if (first === 'webpush') {
      const config = channel.readChannelConfig(stateRoot, identity);
      const secretName = parsed.options.secret?.trim() || (config.ok ? config.value.channels.webpush?.secret : undefined) || 'webpush';
      webpush = await runtimeModule('channel-webpush');
      const origin = webpush.readWebPushOrigin(stateRoot, identity, secretName);
      if (!origin.ok) {
        io.stderr.write(`bots: ${origin.reason}: set the page origin with bots secret set ${secretName}${webpush.WEBPUSH_ORIGIN_SUFFIX}, then link again\n`);
        return refused;
      }
      webpushOrigin = origin.value;
    }
    result = link.startLink({ stateRoot, identity, channel: first, actor: actor.value, secret: parsed.options.secret ?? null });
    if (result.ok && webpushOrigin !== null) {
      io.stdout.write(`bots: webpush link, valid for 5 minutes: ${webpush.webpushLinkUrl(webpushOrigin, result.value.code)}\n`);
    } else if (result.ok) io.stdout.write(`${channel.REPLIES.M09({ channel: first, code: result.value.code })}\n`);
  } else if (sub === 'unlink') {
    result = link.unlinkChannel(stateRoot, identity, first);
  } else if (first === 'list') {
    const roster = link.readRoster(stateRoot, identity);
    if (roster === null) {
      io.stderr.write('bots: no roster\n');
      io.stderr.write(`${EMPTY_TEACHING.roster}\n`);
      return 0;
    }
    io.stdout.write(`owner ${roster.owner}\n`);
    for (const member of roster.members) io.stdout.write(`member ${member}\n`);
    return 0;
  } else if (first === 'add') {
    result = link.rosterAdd(stateRoot, identity, second, parsed.options.role ?? 'member');
  } else {
    result = link.rosterRemove(stateRoot, identity, second);
    if (result.ok && !result.value.removed) io.stderr.write(`bots: ${second} is not on the roster\n`);
  }
  if (!result.ok) {
    io.stderr.write(`${describeRefusal(result)}\n`);
    return rt.runner.EXIT_CODES.refused;
  }
  return 0;
}

// The drain writes a prompt's approval index entry before it goes sending and drops the failing chat's hold when the send fails, because the queue module may not import the approval module.
// A failed send drops only its own chat, so another chat that holds the prompt keeps its buttons.
// Before each pass it queues the rewrite of every prompt answered on the host and reaches each escalation that is due, with the pass's own instant, so the same pass sends both.
function drainHooks(approval, stateRoot, identity) {
  return {
    beforeSend: (entry) => {
      const written = approval.writePromptEntry({ stateRoot, identity, itemId: entry.itemId, channel: entry.channel, conversation: entry.conversationId });
      return written.ok ? { ok: true, value: { choices: written.value.choices } } : written;
    },
    afterFailed: (entry) => { approval.removePromptEntry(stateRoot, identity, entry.itemId, { channel: entry.channel, conversation: entry.conversationId }); },
    beforePass: (now) => {
      // A rewrite that throws must not stop an escalation that is due, so the escalation runs either way.
      try {
        approval.queueAnsweredPromptEdits({ stateRoot, identity, now });
      } finally {
        approval.escalatePrompts({ stateRoot, identity, now });
      }
    },
  };
}

// The send table the real CLI drains through: one transport per configured channel that has a
// listen row, built with that channel's own secret name, so drain and send reach the provider.
// The real Messages database and osascript sender, named only here, unless the caller injected fakes. Both
// real calls throw under a test runner, so a test that forgets its fakes fails before it reaches Messages.
function messagesIo(row, mod, io) {
  if (row.messagesIo !== true) return {};
  return {
    databasePath: io.imessageDatabase ?? mod.realIMessageDatabasePath(),
    sender: io.imessageSender ?? mod.realOsascriptSender(),
    ...whenGiven('platform', io.imessagePlatform),
  };
}

async function sendTransports(channel, stateRoot, identity, checkoutRoot, resolveEnv, io) {
  const config = channel.readChannelConfig(stateRoot, identity);
  if (!config.ok) return config;
  const table = {};
  for (const name of Object.keys(config.value.channels).sort()) {
    const row = LISTEN_TRANSPORTS[name];
    if (row === undefined || name === 'terminal') continue;
    const entry = config.value.channels[name];
    const mod = await runtimeModule(row.module);
    let ioFields;
    try {
      ioFields = messagesIo(row, mod, io);
    } catch (error) {
      // A refused Messages path or sender leaves only this channel without a transport, so its entries stay
      // queued and every other channel still drains.
      io.stderr.write(`bots: channel ${name} skipped: ${error instanceof Error ? error.message : String(error)}\n`);
      continue;
    }
    table[name] = mod[row.create]({
      stateRoot,
      identity,
      checkoutRoot,
      secretName: entry.secret,
      env: io.env,
      resolveEnv,
      log: (line) => io.stderr.write(`${line}\n`),
      ...ioFields,
    });
  }
  return { ok: true, value: table };
}

// A context key whose io value is undefined is left out, so the transport's own default applies.
function whenGiven(key, value) {
  return value === undefined ? {} : { [key]: value };
}

// The open needs-you items of one identity, newest first, each with the text every other chat gets
// and what it may be answered with. A record that does not read still prints the question, because a
// prompt a person cannot see is a prompt nobody answers. Its change counts as unread, so no yes is
// offered beside it. The listener asks for this list at each line and each tick, so the caller keeps
// the measured changes: one reads a whole tree, and the answer itself measures again.
function openPrompts(needsYou, runRecord, delivery, runChanges, stateRoot, identity, env, checkoutRoot, measured) {
  return needsYou.listNeedsYouItems(stateRoot, identity, new Date(), checkoutRoot).items
    .filter((listing) => listing.state === 'open')
    .reverse()
    .map(({ item }) => {
      const read = runRecord.readRunRecord(stateRoot, identity, item.runId);
      let notice = `Needs-you item ${item.id}: ${item.question}`;
      if (read.ok) {
        const message = delivery.deliveryMessage(read.value.record, item, stateRoot, env);
        notice = `${message.title}\n${message.body}`;
      }
      const change = () => {
        if (!read.ok) return { state: 'failed', files: [] };
        if (!measured.has(item.id)) measured.set(item.id, runChanges.runChange(stateRoot, read.value.record, { env }));
        return measured.get(item.id);
      };
      const { text, choices, words } = delivery.chatMessage({ item, channel: 'terminal', notice, change });
      // A batch prompt is marked with its stored questions, so the terminal never takes one typed line for the whole set.
      const batch = Array.isArray(item.questions) && item.questions.length > 0 ? { batch: item.questions.length > 1, questions: item.questions } : {};
      return { itemId: item.id, botId: item.botId, options: item.options, choices, words, expiresAt: item.expiresAt, text, ...batch };
    });
}

// The clause that tells the operator which secret to replace, as the same probe failure does under
// channel setup.
function listenRejectionFix(name, secretName) {
  return name === 'slack'
    ? `check secrets ${secretName} (xapp-) and ${secretName}-bot (xoxb-)`
    : `set a new one with bots secret set ${secretName}`;
}

// The one line and the exit of a listener the provider's rejected credential stopped. The stop is
// deliberate, so it exits 0 and a kept-alive job can tell it from a crash. A notice that could not
// be written leaves the operator nothing to see, so that alone exits 1.
function rejectionExit(name, secretName, rejection, io) {
  const fix = listenRejectionFix(name, secretName);
  if (rejection.itemId === null) {
    io.stderr.write(`bots: ${name} rejected the credential: ${fix}; no needs-you item was written: ${rejection.detail}\n`);
    return 1;
  }
  io.stderr.write(`bots: ${name} rejected the credential: ${fix}; needs-you item ${rejection.itemId}\n`);
  return 0;
}

// How many dead letters the text list prints, oldest first. --json carries every one.
const DEAD_LIST_CAP = 50;

// An age the bulk dismiss takes: a whole number and one unit, m, h or d.
function parseAge(text) {
  const match = /^([0-9]+)([mhd])$/.exec(text);
  if (match === null) return null;
  const unit = { m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  return Number(match[1]) * unit;
}

// A dead letter's age in the largest two units, so a line stays short.
function deadAge(seconds) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h${Math.floor((seconds % 3600) / 60)}m`;
  return `${Math.floor(seconds / 86_400)}d${Math.floor((seconds % 86_400) / 3600)}h`;
}

// The chat a dead letter went to, with its thread when it went to one.
function deadChat(dead) {
  return dead.chatThreadId === null ? dead.conversationId : `${dead.conversationId}#${dead.chatThreadId}`;
}

// Every send that may not have arrived, one line each, oldest first. It reads and writes nothing,
// so a doctor or a bot run may call it.
function deadVerb(queue, ctx, parsed, io) {
  const letters = queue.listDeadLetters(ctx.stateRoot, ctx.identity, new Date());
  if (parsed.options.json === true) {
    io.stdout.write(`${JSON.stringify({ version: 1, deadLetters: letters })}\n`);
    return 0;
  }
  if (letters.length === 0) {
    io.stderr.write('bots: no dead letters: every queued send landed, is still on its way, or was closed\n');
    return 0;
  }
  // The oldest come first and the list stops at a cap, so a pile never buries the line that says how to close it.
  for (const dead of letters.slice(0, DEAD_LIST_CAP)) {
    const why = dead.error === null ? '' : ` (${dead.error.message})`;
    const doubt = dead.mayHaveLanded === true ? ' may have landed' : '';
    io.stdout.write(`${dead.key} ${dead.channel} ${deadChat(dead)} ${dead.state} age ${deadAge(dead.ageSeconds)} landed ${dead.landedParts.length}/${dead.partCount}${doubt}${why}\n`);
  }
  if (letters.length > DEAD_LIST_CAP) io.stdout.write(`and ${letters.length - DEAD_LIST_CAP} newer dead letters; --json lists them all\n`);
  io.stderr.write('bots: resend one with bots channel resend <key>, close it with bots channel dismiss <key>, or close a pile with bots channel dismiss --older-than <age>\n');
  return 0;
}

// Resend or dismiss one dead letter. A resend shows what already landed and asks a typed yes,
// because the whole message goes again; nothing in the runtime ever resends on its own.
function closeDeadVerb(rt, queue, ctx, io) {
  const refused = rt.runner.EXIT_CODES.refused;
  const { stateRoot, identity, sub, key } = ctx;
  if (sub === 'dismiss' && ctx.olderThan !== undefined) {
    const olderThanMs = parseAge(ctx.olderThan);
    const now = new Date();
    const pile = queue.listDeadLetters(stateRoot, identity, now).filter((dead) => dead.ageSeconds * 1000 >= olderThanMs);
    if (pile.length === 0) {
      io.stderr.write(`bots: no dead letter is older than ${ctx.olderThan}\n`);
      return 0;
    }
    const oldest = pile[0];
    io.stdout.write(`bots: ${pile.length} dead letter(s) older than ${ctx.olderThan}, the oldest ${oldest.key} on ${oldest.channel}, ${deadAge(oldest.ageSeconds)} old\n`);
    io.stdout.write('bots: dismissing closes them without sending anything again\n');
    io.stderr.write(`Type yes to dismiss ${pile.length}: `);
    const answer = (io.readLine ?? readTerminalLine)().replace(/\r+$/, '').trim();
    if (answer !== 'yes') {
      io.stderr.write('bots: nothing dismissed\n');
      return refused;
    }
    // Only the entries the prompt counted are closed, so the typed yes never covers one it did not name.
    const report = queue.dismissDeadLettersOlderThan({ stateRoot, identity, olderThanMs, now, keys: pile.map((dead) => dead.key) });
    io.stdout.write(`bots: dismissed ${report.dismissed.length}\n`);
    for (const busy of report.busy) io.stderr.write(`bots: ${busy} is held by a drain or a reconcile and stays open\n`);
    return report.busy.length > 0 ? 1 : 0;
  }
  if (sub === 'dismiss') {
    const closed = queue.dismissDeadLetter({ stateRoot, identity, key });
    if (!closed.ok) {
      io.stderr.write(`${describeRefusal(closed)}\n`);
      return refused;
    }
    io.stdout.write(`bots: channel ${closed.value.channel}: ${key} dismissed\n`);
    return 0;
  }
  const read = queue.readQueueEntry(stateRoot, identity, key);
  if (!read.ok) {
    io.stderr.write(`${describeRefusal(read)}\n`);
    return refused;
  }
  if (!queue.isDeadLetter(read.value)) {
    const why = read.value.dismissedAt !== undefined ? 'dismissed' : read.value.state;
    io.stderr.write(`bots: queue-not-dead-letter: ${key} is ${why}\n`);
    return refused;
  }
  const dead = queue.listDeadLetters(stateRoot, identity, new Date()).find((letter) => letter.key === key);
  const entry = read.value;
  io.stdout.write(`bots: ${key} to ${entry.channel} ${dead === undefined ? entry.conversationId : deadChat(dead)} is ${entry.state}${entry.error === null ? '' : `: ${entry.error.message}`}\n`);
  const landed = dead === undefined ? [] : dead.landedParts;
  io.stdout.write(landed.length === 0 ? `bots: no part of ${entry.parts.length} is on record as landed\n` : `bots: parts ${landed.join(', ')} of ${entry.parts.length} landed\n`);
  const uncertain = entry.parts.findIndex((part) => part.state === 'unknown');
  // The entry's own flag says a try may have landed, whatever its stored error says, so the prompt names it before any yes.
  const doubted = entry.mayHaveLanded === true;
  if (doubted) {
    const part = uncertain !== -1 ? uncertain : entry.parts.findIndex((candidate) => candidate.state !== 'delivered');
    io.stdout.write(`bots: an earlier try of part ${part + 1} may have landed, so a resend may post it a second time\n`);
  } else if (uncertain !== -1) {
    io.stdout.write(`bots: part ${uncertain + 1} may have landed too\n`);
  }
  io.stdout.write('bots: a resend posts the whole message again under a new key, so a part that landed arrives twice\n');
  io.stderr.write('Type yes to resend it: ');
  const answer = (io.readLine ?? readTerminalLine)().replace(/\r+$/, '').trim();
  if (answer !== 'yes') {
    io.stderr.write('bots: nothing resent\n');
    return refused;
  }
  const resent = queue.resendDeadLetter({ stateRoot, identity, key, confirmedMayHaveLanded: doubted });
  if (!resent.ok) {
    io.stderr.write(`${describeRefusal(resent)}\n`);
    return refused;
  }
  io.stdout.write(`bots: channel ${entry.channel}: ${key} resent as ${resent.value.entry.idempotencyKey}; it goes out on the next drain\n`);
  return 0;
}

// One transport runs until it is stopped, so a chat reaches a bot with no public URL and no daemon.
// The lease is taken before the transport is built and released on every exit path, because two
// Telegram pollers draw HTTP 409 and two Slack sockets double every event. Each inbound turn starts
// one drain pass, so a reply leaves the queue without a second process.
async function listenVerb(rt, ctx, io) {
  const { stateRoot, identity, checkoutRoot, resolveEnv, name, channel, queue, approval } = ctx;
  const row = LISTEN_TRANSPORTS[name];
  const refused = rt.runner.EXIT_CODES.refused;

  // The config holds the secret name and never a value, so a channel with no entry reads its own name.
  let secretName = null;
  if (name !== 'terminal') {
    const config = channel.readChannelConfig(stateRoot, identity);
    if (!config.ok) {
      io.stderr.write(`${describeRefusal(config)}\n`);
      return refused;
    }
    secretName = config.value.channels[name]?.secret ?? name;
  }

  const lease = channel.acquireListenLease(stateRoot, identity, name);
  if (!lease.ok) {
    io.stderr.write(`bots: channel-listening: ${lease.detail}\n`);
    return refused;
  }

  // Each entry is a cleanup call rather than a target and event pair, because a signal target is an
  // EventTarget with removeEventListener while a process target has removeListener.
  const listeners = [];
  const removeListeners = () => {
    for (const remove of listeners) remove();
    listeners.length = 0;
  };
  let timer = null;

  try {
    const mod = await runtimeModule(row.module);
    // Loaded before the probe: a wait between the ready record and the stop handler could lose a stop.
    const delivery = await runtimeModule('delivery');
    let context;
    if (name === 'terminal') {
      const [needsYou, runRecord, runChanges] = await Promise.all([
        runtimeModule('needs-you'),
        runtimeModule('run-record'),
        runtimeModule('run-changes'),
      ]);
      const measured = new Map();
      context = {
        stateRoot,
        identity,
        checkoutRoot,
        // A confirm installs a skill proposal into the tree bots skill propose read, the one this verb resolved.
        skilledTree: io.skilledTree,
        env: io.env,
        resolveEnv,
        osUser: osUser() ?? undefined,
        input: io.stdin ?? process.stdin,
        output: io.stdout,
        listOpen: () => openPrompts(needsYou, runRecord, delivery, runChanges, stateRoot, identity, io.env, checkoutRoot, measured),
        knownSecrets: () => rt.dispatch.collectAllKnownSecrets(io.env, checkoutRoot, stateRoot, identity),
        // The same request drain the chat verb runs, so a terminal message is one run.
        drainRequest: async (requestId) => {
          const drained = await (rt.drain ?? await runtimeModule('request-drain')).drainQueue({
            checkoutRoot,
            skilledTree: io.skilledTree,
            env: io.env,
            resolveEnv,
            requestIds: [requestId],
          });
          if (!drained.ok) {
            io.stderr.write(`${describeRefusal(drained)}\n`);
            return null;
          }
          const line = drained.value.lines.find((entry) => entry.requestId === requestId);
          return line !== undefined && line.reply !== null ? { botId: line.reply.botId, text: line.reply.text } : null;
        },
        stamp: () => rt.runner.newRunId(),
      };
    } else {
      context = {
        stateRoot,
        identity,
        checkoutRoot,
        skilledTree: io.skilledTree,
        secretName,
        env: io.env,
        resolveEnv,
        ...whenGiven('fetch', io.fetch),
        ...whenGiven('socket', io.socket),
        ...whenGiven('sleep', io.sleep),
        ...whenGiven('daemonUrl', io.daemonUrl),
        ...whenGiven('listenPort', io.listenPort),
        log: (line) => io.stderr.write(`${line}\n`),
        ...messagesIo(row, mod, io),
      };
    }
    const transport = mod[row.create](context);

    // The probe reads the secret before it makes any network call, so a missing one is refused here.
    if (name !== 'terminal') {
      const probe = await transport.probe();
      if (probe.ok) {
        // A passing probe is the first proof the listener can run, so status reads it up before the loop starts.
        channel.createListenerHealthWriter({ stateRoot, identity, channel: name, log: (line) => io.stderr.write(`${line}\n`) }).ok();
        if (row.announces !== true) io.stderr.write(row.private === true ? `bots: ${name} ready\n` : `bots: ${name} ready as ${probe.name}\n`);
      } else if (probe.kind === 'secret') {
        const detail = probe.detail === undefined ? '' : `: ${probe.detail}`;
        io.stderr.write(`bots: ${probe.reason}${detail}\n`);
        return refused;
      } else if (probe.kind === 'rejected') {
        // A rejected credential is a deliberate stop, the same as one the running loop meets: one
        // notice the operator answers, reused while it is open so a kept-alive restart adds none.
        // The health file records the rejection too, so status reads credential-rejected after this exit rather than down.
        channel.createListenerHealthWriter({ stateRoot, identity, channel: name, log: (line) => io.stderr.write(`${line}\n`) }).rejected();
        const needsYou = await runtimeModule('needs-you');
        const raised = needsYou.raiseListenerRejection({ stateRoot, identity, channel: name, fix: listenRejectionFix(name, secretName), detail: probe.detail });
        return rejectionExit(name, secretName, raised.ok ? { itemId: raised.value.itemId, detail: probe.detail } : { itemId: null, detail: raised.detail === undefined ? raised.reason : `${raised.reason}: ${raised.detail}` }, io);
      } else if (probe.kind === 'unreachable') {
        io.stderr.write(`bots: channel-daemon-unreachable: ${probe.detail}; start it with bots enable daemon:signal\n`);
        return refused;
      } else if (probe.kind === 'refused') {
        // A gate the host does not pass, such as iMessage off a Mac or before the operator's terms review, is a refusal and not a crash.
        // Keep its reason in the health record so status and the doctor still see why the listener is stopped.
        const reason = probe.detail === undefined ? probe.reason : `${probe.reason}: ${probe.detail}`;
        channel.createListenerHealthWriter({ stateRoot, identity, channel: name, log: (line) => io.stderr.write(`${line}\n`) }).halted(reason);
        io.stderr.write(`bots: ${probe.reason}: ${probe.detail}\n`);
        return refused;
      } else {
        io.stderr.write(`bots: ${name} probe failed: ${probe.detail}\n`);
        return 1;
      }
    }

    // One pass chains onto the last, so two passes never overlap. Only this channel's lines print,
    // because the pass reads every queue entry and another channel's entries stay queued here.
    let draining = Promise.resolve();
    const drainOwn = () => {
      draining = draining.then(async () => {
        delivery.releaseHeldNotices({ stateRoot, identity, checkoutRoot, env: io.env });
        const report = await queue.drainQueue({
          stateRoot,
          identity,
          transports: { [name]: transport },
          hooks: drainHooks(approval, stateRoot, identity),
        });
        for (const line of report.lines) {
          if (line.channel !== name) continue;
          const note = line.note === null ? '' : ` (${line.note})`;
          io.stdout.write(`bots: channel ${line.channel}: ${line.key} ${line.state}${note}\n`);
        }
        for (const entry of report.unknown) {
          if (entry.channel !== name) continue;
          io.stderr.write(`${queue.m21Line(entry)}\n`);
        }
        if (report.refusal !== null) io.stderr.write(`bots: ${report.refusal.reason}: ${report.refusal.detail}\n`);
      }).catch((error) => {
        io.stderr.write(`bots: channel ${name} drain failed: ${error instanceof Error ? error.message : String(error)}\n`);
      });
      return draining;
    };

    // Each tick also sweeps this channel's final queue entries and old seen records, so its state
    // stays bounded. The sweep chains after the drain, so it never deletes under a pass in flight.
    // The identity's job logs and old conversations are bounded here too, at most every few minutes,
    // because the listener is the one process that runs all day and its own log is the one that grows.
    const retention = queue.createRetentionSweeper();
    // An unknown send is put to the provider every few minutes, on a transport that can look a send up,
    // and only a definite answer moves it. Nothing is posted here. The lookups run on their own chain,
    // each under its entry's claim and inside a time budget, so a slow provider never holds the drain
    // that sends a chat's replies.
    const reconciler = queue.createReconciler();
    let reconciling = Promise.resolve();
    const tick = () => {
      drainOwn();
      draining = draining.then(() => {
        queue.sweepChannelState({ stateRoot, identity, channel: name });
        retention.run({ stateRoot, identity, checkoutRoot });
      }).catch((error) => {
        io.stderr.write(`bots: channel ${name} sweep failed: ${error instanceof Error ? error.message : String(error)}\n`);
      });
      reconciling = reconciling.then(async () => {
        const settled = await reconciler.run({ stateRoot, identity, channel: name, transport, hooks: drainHooks(approval, stateRoot, identity) });
        for (const line of settled ?? []) {
          if (line.state !== 'unknown') io.stdout.write(`bots: channel ${name}: ${line.key} ${line.state} (${line.note})\n`);
        }
      }).catch((error) => {
        io.stderr.write(`bots: channel ${name} reconcile failed: ${error instanceof Error ? error.message : String(error)}\n`);
      });
      return draining;
    };
    if (name !== 'terminal') {
      timer = setInterval(tick, io.tickMs ?? 60_000);
      timer.unref();
    }

    let stopAsked = false;
    const stop = () => {
      if (stopAsked) return;
      stopAsked = true;
      void transport.stop();
    };
    if (io.signal !== undefined) {
      io.signal.addEventListener('abort', stop, { once: true });
      listeners.push(() => io.signal.removeEventListener('abort', stop));
      if (io.signal.aborted) stop();
    } else {
      // Kept on until the listener ends, not once: Node removes a once listener before it runs, so
      // a bot run the listener drains would read the signal as nobody's and end itself. Held here,
      // the first signal stops the listener and the run in flight finishes. A second one is a forced
      // quit, as a second Ctrl-C is anywhere: both listeners come off and the signal is raised again,
      // so a run in flight hears it as its own and the process ends by the signal.
      const onSignal = (signal) => {
        if (!stopAsked) {
          stop();
          return;
        }
        removeListeners();
        process.kill(process.pid, signal);
      };
      process.on('SIGINT', onSignal);
      process.on('SIGTERM', onSignal);
      listeners.push(() => process.removeListener('SIGINT', onSignal), () => process.removeListener('SIGTERM', onSignal));
    }

    const sink = { push: () => { if (name !== 'terminal') void drainOwn(); } };
    await transport.start(sink);
    if (timer !== null) clearInterval(timer);
    await draining;
    await reconciling;
    const rejection = typeof transport.rejection === 'function' ? transport.rejection() : null;
    if (rejection !== null) return rejectionExit(name, secretName, rejection, io);
    // A transport that stopped itself because the provider closed it for good, such as a Discord Gateway
    // closed for a setting of the bot's app, stops deliberately, so it exits 0 with one line the job's log keeps.
    const halt = typeof transport.halted === 'function' ? transport.halted() : null;
    if (halt !== null) io.stderr.write(`bots: ${name} stopped: ${halt}\n`);
    return 0;
  } catch (error) {
    io.stderr.write(`bots: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  } finally {
    if (timer !== null) clearInterval(timer);
    channel.releaseListenLease(stateRoot, identity, name, lease.value);
    removeListeners();
  }
}

/**
 * The refusal a bot child gets for bots setup and bots setup channel, whatever form either takes.
 *
 * Every form is refused, --check included, because the check reads the state a bot run must not
 * shape its answer on. The words are read leniently, an option skipped without asking whether it
 * takes a value, so the bar holds whatever the parser would make of the same argv. A known option
 * that does take a value skips its value too, so the value is never read as one of the words. An
 * unknown option is skipped alone, because guessing that it takes a value could hide the words
 * after it. A `--` ends the options the way the parser ends them, so every token after it is read
 * as a word and a value still pending is not skipped.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} env - The environment to read the bot child markers from
 * @returns {string|null} The refusal line, or null when this is not a setup request
 */
function setupBarRefusal(argv, env) {
  if (!isBotChild(env)) return null;
  const words = barWords(argv);
  if (words[0] !== 'setup' && (words[0] !== 'channel' || words[1] !== 'setup')) return null;
  return 'bots: child-write-refused: setup runs no write inside a bot run';
}

/**
 * The words of an argv read leniently, the way the setup bar reads them, so a bar holds whatever
 * the parser would make of the same argv.
 *
 * An option is skipped without asking whether it takes a value, and a known option that does take
 * one skips its value too, so the value is never read as one of the words. An unknown option is
 * skipped alone, because guessing that it takes a value could hide the words after it. A `--` ends
 * the options the way the parser ends them, so every token after it is read as a word and a value
 * still pending is not skipped.
 *
 * @param {string[]} argv - The arguments after the script name
 * @returns {string[]} The positional words, in order
 */
function barWords(argv) {
  const words = [];
  let skipValue = false;
  let optionsDone = false;
  for (const token of argv) {
    if (!optionsDone && token === '--') {
      optionsDone = true;
      skipValue = false;
      continue;
    }
    if (skipValue) {
      skipValue = false;
      continue;
    }
    if (!optionsDone && token.startsWith('-')) {
      const name = token.slice(2);
      skipValue = token.startsWith('--') && KNOWN_OPTIONS.has(name) && !FLAG_OPTIONS.has(name);
      continue;
    }
    words.push(token);
  }
  return words;
}

/**
 * The refusal a bot child gets for bots intake listen, whatever form it takes.
 *
 * Every form is refused before its own argument checks, because a bot child that started a
 * listener could queue runs for every event bot.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} env - The environment to read the bot child markers from
 * @returns {string|null} The refusal line, or null when this is not an intake request
 */
function intakeBarRefusal(argv, env) {
  if (!isBotChild(env)) return null;
  if (barWords(argv)[0] !== 'intake') return null;
  return 'bots: child-write-refused: intake runs no write inside a bot run';
}

/**
 * The refusal a bot child gets for bots gateway, whatever form it takes.
 *
 * Every form is refused before its own argument checks, because the gateway loads the real
 * provider keys, which no bot run may hold.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} env - The environment to read the bot child markers from
 * @returns {string|null} The refusal line, or null when this is not a gateway request
 */
function gatewayBarRefusal(argv, env) {
  if (!isBotChild(env)) return null;
  if (barWords(argv)[0] !== 'gateway') return null;
  return 'bots: child-write-refused: gateway runs no write inside a bot run';
}

/**
 * The refusal a bot child gets for the grants verb, whatever form it takes.
 *
 * Every form is refused, the list included and with or without an action or an id, because a bot
 * that could read or revoke the grants could learn or change what it may do without asking.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} env - The environment to read the bot child markers from
 * @returns {string|null} The refusal line, or null when this is not a grants request
 */
function grantsBarRefusal(argv, env) {
  if (!isBotChild(env)) return null;
  if (barWords(argv)[0] !== 'grants') return null;
  return 'bots: child-write-refused: grants is refused inside a bot run';
}

/**
 * The refusal a bot child gets for the cloud verb, whatever form it takes.
 *
 * Every form is refused before the parser, setup included, because a bot
 * run must neither start server work nor read the server state its
 * operator left behind.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} env - The environment to read the bot child markers from
 * @returns {string|null} The refusal line, or null when this is not a cloud request
 */
function cloudBarRefusal(argv, env) {
  if (!isBotChild(env)) return null;
  if (barWords(argv)[0] !== 'cloud') return null;
  return 'bots: child-write-refused: cloud runs no command inside a bot run';
}

/**
 * The refusal a bot child gets for bots workflow approve, whatever form it takes.
 *
 * Every form is refused, with or without an id, because an approval a bot run wrote would let the
 * drain follow a chain the operator never read. The check is a read and stays open.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} env - The environment to read the bot child markers from
 * @returns {string|null} The refusal line, or null when this is not an approve request
 */
function workflowBarRefusal(argv, env) {
  if (!isBotChild(env)) return null;
  const words = barWords(argv);
  if (words[0] !== 'workflow' || words[1] !== 'approve') return null;
  return 'bots: child-write-refused: workflow runs no write inside a bot run';
}

/**
 * Ask one typed yes before any command that changes this host and read the answer from the terminal.
 *
 * Every brew install, every launchd job and the first roster owner reaches this machine only
 * through this one confirm, so only a typed `yes` lets a host change run. The commands are printed
 * first, so the question is about the exact commands a yes would run, and there is no --yes flag
 * that could answer it in advance.
 *
 * @param {string[]} commands - The exact commands a yes would run
 * @param {Object} io - The streams to print on and the reader that answers
 * @returns {boolean} True only when the answer is exactly `yes`
 */
function confirmChange(commands, io) {
  for (const command of commands) io.stdout.write(`  ${command}\n`);
  io.stderr.write('Type yes to run them: ');
  const answer = io.readLine().replace(/\r+$/, '').trim();
  return answer === 'yes';
}

// One byte typed at the terminal, or null at the end of the input.
// Reading process.stdin.isTTY opens a tty stream, which turns fd 0 non-blocking, so a read before
// the operator types throws EAGAIN; the read then waits 50 ms and tries again.
function readTerminalByte() {
  const fs = require('node:fs');
  const one = Buffer.alloc(1);
  for (;;) {
    try {
      return fs.readSync(0, one, 0, 1, null) === 0 ? null : one[0];
    } catch (error) {
      if (!error || error.code !== 'EAGAIN') throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
}

// One typed line, read a byte at a time so the read stops at the answer instead of swallowing the
// bytes of whatever the operator types next. Echo stays on, because this line is an answer the
// operator should see and never a stored value.
function readTerminalLine() {
  const bytes = [];
  for (let byte = readTerminalByte(); byte !== null && byte !== 0x0a; byte = readTerminalByte()) {
    bytes.push(byte);
  }
  return Buffer.from(bytes).toString('utf8');
}

/**
 * The terminal a channel setup step prints to and asks through.
 *
 * A caller that hands its own reader answers the yes from a string, so a test drives setup with no
 * keyboard, and the real CLI reads the terminal. A prompt that refuses writes its reason and
 * answers null, so the step waits for the operator instead of failing the run.
 *
 * @param {Object} io - The env, streams, reader and secret prompt of this run
 * @returns {Object} The SetupIo the runtime's setup verbs take
 */
function setupTerminal(io) {
  return {
    out: (line) => io.stdout.write(`${line}\n`),
    confirm: (commands) =>
      confirmChange(commands, {
        stdout: io.stdout,
        stderr: io.stderr,
        readLine: io.readLine ?? readTerminalLine,
      }),
    promptSecret: async (name) => {
      const read = readSecretFromPrompt(name);
      if (read.refusal !== undefined) {
        io.stderr.write(`${read.refusal}\n`);
        return null;
      }
      return read.value;
    },
    runInteractive: (argv) => spawnSync(argv[0], argv.slice(1), { stdio: 'inherit', env: io.env }).status,
  };
}

/**
 * The host a channel setup step probes and runs commands on.
 *
 * Each seam a step touches is built here, so the real CLI reads this machine's clock, package
 * manager and network, and a test hands fakes in through io instead of touching any of them.
 *
 * @param {Object} io - The env, sleep and fetch of this run, plus the seams a test fakes
 * @returns {Object} The SetupHost the runtime's setup verbs take
 */
function setupHostFor(io) {
  return {
    env: io.env,
    run: (argv) => {
      const run = spawnSync(argv[0], argv.slice(1), { encoding: 'utf8', env: io.env });
      return { status: run.status, stdout: run.stdout, stderr: run.stderr };
    },
    now: () => new Date(),
    sleep: io.sleep ?? ((ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      })),
    randomHex: (bytes) => require('node:crypto').randomBytes(bytes).toString('hex'),
    fetch: io.fetch ?? globalThis.fetch,
  };
}

/**
 * Take one channel from nothing to a linked chat.
 *
 * A --check run reads only local state, so it answers with no tty, no network and no provider call.
 * Without a tty and without --check nobody can answer the yes a host change needs, so the run
 * prints every command that would run and stops. Nothing is written on that path, the setup record
 * included.
 *
 * @param {Object} parsed - The parsed verb, with the channel second in args
 * @param {Object} context - The runtime, the checkout, the state root and the identity
 * @param {Object} io - The env, streams and seams this run uses
 * @returns {Promise<number>} The exit code
 */
async function setupVerb(parsed, context, io) {
  const { rt, checkoutRoot, stateRoot, identity } = context;
  const channel = parsed.args[1];
  const [setup, steps] = await Promise.all([runtimeModule('channel-setup'), runtimeModule('setup-steps')]);
  // --as names the operator the first roster owner is attributed to. A name this machine cannot
  // take is a usage mistake the run stops on. With no --as a refused actor is null, so the roster
  // step fails with the line that names what is missing instead of writing an owner nobody answers to.
  const resolved = rt.actor.resolveActor({
    as: parsed.options.as === undefined ? null : parsed.options.as.trim(),
    env: io.env,
    scheduled: false,
  });
  if (!resolved.ok && parsed.options.as !== undefined) {
    io.stderr.write(`${describeRefusal(resolved)}\n`);
    return 2;
  }
  const options = {
    stateRoot,
    identity,
    checkoutRoot,
    channel,
    actor: resolved.ok ? resolved.value : null,
    secret: parsed.options.secret ?? null,
    hostname: parsed.options.hostname ?? null,
    io: setupTerminal(io),
    host: setupHostFor(io),
    jobs: setup.installerJobs({ checkoutRoot, skilledTree: io.skilledTree, stateRoot, identity, env: io.env }),
  };
  if (parsed.options.tunnel !== undefined) options.tunnel = parsed.options.tunnel;
  const refused = rt.runner.EXIT_CODES.refused;

  // A check reads only this machine's own state, so it asks nothing, starts nothing and makes no
  // provider call. It is also the one form a script can run, so it needs no tty.
  if (parsed.options.check === true) {
    const checked = await setup.checkChannel(options);
    if (!checked.ok) {
      writeRefusal(io.stderr, rt, checked, parsed.options.json === true);
      return refused;
    }
    if (parsed.options.json === true) {
      io.stdout.write(`${JSON.stringify(checked.value.document)}\n`);
      return checked.value.exit;
    }
    for (const row of checked.value.rows) {
      const detail = row.detail === null ? '' : `: ${row.detail}`;
      io.stdout.write(`${row.id} ${row.state}${detail}\n`);
    }
    return checked.value.exit;
  }

  // Without a tty nobody can answer the yes a brew install or a launchd job needs, so the run shows
  // the commands that would need one and stops before the first write. Nothing reaches the state
  // root on this path, so a piped or scheduled run can never half set a channel up.
  const tty = typeof io.tty === 'boolean' ? io.tty : process.stdin.isTTY === true;
  if (!tty) {
    if (parsed.options.remove === true) {
      io.stderr.write('bots: setup-needs-tty: nothing changed\n');
      return steps.SETUP_EXIT.needsTty;
    }
    const plan = await setup.planChannel(options);
    if (!plan.ok) {
      writeRefusal(io.stderr, rt, plan, parsed.options.json === true);
      return refused;
    }
    for (const command of plan.value) io.stdout.write(`  ${command}\n`);
    io.stderr.write('bots: setup-needs-tty: nothing changed\n');
    return steps.SETUP_EXIT.needsTty;
  }

  const removing = parsed.options.remove === true;
  const outcome = removing ? await setup.removeChannel(options) : await setup.setupChannel(options);
  const detail = outcome.kind !== 'done' && outcome.detail !== null ? `: ${outcome.detail}` : '';
  if (outcome.kind === 'done') {
    io.stdout.write(`bots: ${channel} ${removing ? 'removed' : 'setup done'}\n`);
  } else if (outcome.kind === 'failed') {
    io.stderr.write(`bots: setup-step-failed: ${outcome.step}${detail}\n`);
  } else {
    io.stderr.write(`bots: setup-waiting: ${outcome.step}${detail}\n`);
  }
  return steps.outcomeExit(outcome);
}

/**
 * The body of every channel verb. It takes the transport table and writes only to the streams it is
 * given, so this file passes the real table and a test passes a fake one without spawning the CLI.
 *
 * @param {string[]} argv - The arguments after the script name, the channel verb first
 * @param {Object} transports - The send table, CHANNEL_TRANSPORTS for the real CLI
 * @param {Object} [io] - Optional env, stdout and stderr to use in place of the process ones
 * @returns {Promise<number>} The exit code
 */
async function runChannelVerb(argv, transports, io = {}) {
  const env = io.env ?? process.env;
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  // A parsed setup must never run inside a bot run, so the bar answers before the parser does.
  const setupBar = setupBarRefusal(argv, env);
  if (setupBar !== null) { stderr.write(`${setupBar}\n`); return 2; }
  const parsed = parseArgs(argv);
  if (parsed.help) { stdout.write(`${USAGE}\n`); return 0; }
  const problem = parsed.error ?? (parsed.verb === 'channel' ? null : 'runChannelVerb takes the channel verb');
  if (problem) { stderr.write(`bots: ${problem}\n`); stderr.write(`${SHORT_USAGE}\n`); return 2; }
  // A bot child that linked a chat or wrote the roster could answer its own questions, so the
  // channel group writes nothing inside a bot run. Listing the roster is a read and stays open.
  const read = (parsed.args[0] === 'roster' && parsed.args[1] === 'list') || parsed.args[0] === 'check' || parsed.args[0] === 'list' || parsed.args[0] === 'dead';
  if (!read && isBotChild(env)) { stderr.write('bots: child-write-refused: channel runs no write inside a bot run\n'); return 2; }
  const actorProblem = checkActorOptions(parsed);
  if (actorProblem) { stderr.write(`bots: ${actorProblem.message}\n`); stderr.write(`${SHORT_USAGE}\n`); return 2; }
  // A listener on a chat channel reads the queue, the secret check and the actor, so it loads those
  // three and never the runner. The terminal channel answers in place and drains a request, so it
  // takes the full load.
  const lightListen = parsed.args[0] === 'listen' && parsed.args[1] !== 'terminal';
  const rt = lightListen
    ? await loadLight([['queue', 'request-queue'], ['dispatch', 'dispatch'], ['actor', 'actor']])
    : await loadRuntime();
  const checkoutRoot = checkoutRootFrom(parsed.options.repo);
  const resolveEnv = rt.installer.jobEnv({ checkoutRoot, botId: rt.installer.DRAIN_ID, env });
  try {
    return await channelVerb(rt, parsed, checkoutRoot, resolveEnv, transports, {
      env,
      stdout,
      stderr,
      skilledTree: skilledTreeFor(rt, parsed, checkoutRoot),
      fetch: io.fetch,
      socket: io.socket,
      stdin: io.stdin,
      tty: io.tty,
      readLine: io.readLine,
      sleep: io.sleep,
      tickMs: io.tickMs,
      signal: io.signal,
      daemonUrl: io.daemonUrl,
      listenPort: io.listenPort,
      imessageSender: io.imessageSender,
      imessageDatabase: io.imessageDatabase,
      imessagePlatform: io.imessagePlatform,
    });
  } catch (error) {
    stderr.write(`bots: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

/**
 * The body of bots setup factory: fit the software factory to this repository, or add one bot to it.
 *
 * The steps are the runtime's own. The approvals among them ask through the terminal of this run,
 * so a missing terminal is refused here, before the first step.
 *
 * @param {Object} parsed - The parsed verb, with the extra bot in id
 * @param {Object} context - The runtime, the checkout, the state root, the identity and whether there is a terminal
 * @param {Object} fields - The remaining options of the steps, the env among them
 * @param {Object} streams - The stdout and stderr to print on
 * @returns {Promise<number>} The exit code
 */
async function setupFactory(parsed, context, fields, { stdout, stderr }) {
  const { rt, steps, checkoutRoot, stateRoot, identity, tty } = context;
  const factory = await import(pathToFileURL(path.join(RUNTIME, 'factory', 'setup.ts')).href);
  const run = {
    stateRoot,
    identity,
    scope: factory.FACTORY_SCOPE,
    steps: factory.factorySetupSteps({ checkoutRoot, botId: parsed.id, ...fields }),
  };
  const isCheck = parsed.options.check === true;
  if (isCheck || !tty) {
    const json = parsed.options.json === true;
    const checked = await steps.checkSteps(run);
    if (!checked.ok) { writeRefusal(stderr, rt, checked, json); return rt.runner.EXIT_CODES.refused; }
    const rows = checked.value;
    if (!isCheck) {
      for (const row of rows) for (const command of row.commands) stdout.write(`  ${command}\n`);
      stderr.write('bots: setup-needs-tty: nothing changed\n');
      return steps.SETUP_EXIT.needsTty;
    }
    if (json) {
      const next = `bots setup factory${parsed.id === undefined ? '' : ` ${parsed.id}`}`;
      stdout.write(`${JSON.stringify(steps.checkDocument(run.scope, rows, next))}\n`);
    } else {
      for (const row of rows) stdout.write(`${row.id} ${row.state}${row.detail === null ? '' : `: ${row.detail}`}\n`);
    }
    return steps.checkExit(rows);
  }

  const outcome = await steps.runSteps({ ...run, now: () => new Date() });
  if (outcome.kind === 'done') {
    stdout.write('bots: factory setup done\n');
  } else {
    const word = outcome.kind === 'failed' ? 'setup-step-failed' : 'setup-waiting';
    stderr.write(`bots: ${word}: ${outcome.step}${outcome.detail === null ? '' : `: ${outcome.detail}`}\n`);
  }
  return factory.factorySetupExit(outcome);
}

/**
 * The body of bots setup: take one repository from nothing to a first bot, in two stages.
 *
 * Stage one needs no installed package, so it runs before the runtime loads and installs the two
 * runtimes' dependencies after a typed yes. Stage two loads the runtime and walks the first-run
 * steps on the engine the channel setup uses. A --check run reads only local state, so it needs no
 * tty. Without a tty nobody can answer a yes, so the run prints every command a yes would run and
 * stops before the first write. It writes only to the streams it is given, so a test drives it in
 * process with fake seams. Setup factory shares the first stage and then walks its own steps.
 *
 * @param {string[]} argv - The arguments after the script name, the setup verb first
 * @param {Object} [io] - Optional env, streams, tty and reader, plus the host, jobs, jobsFor, runInteractive, checker, channel, scheduler-environment and bootstrap seams a test fakes
 * @returns {Promise<number>} The exit code
 */
async function runSetupVerb(argv, io = {}) {
  const env = io.env ?? process.env;
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  // A parsed setup must never run inside a bot run, so the bar answers before the parser does.
  const setupBar = setupBarRefusal(argv, env);
  if (setupBar !== null) { stderr.write(`${setupBar}\n`); return 2; }
  const parsed = parseArgs(argv);
  if (parsed.help) { stdout.write(`${USAGE}\n`); return 0; }
  const problem = parsed.error ?? (parsed.verb === 'setup' ? null : 'runSetupVerb takes the setup verb');
  if (problem) { stderr.write(`bots: ${problem}\n`); stderr.write(`${SHORT_USAGE}\n`); return 2; }
  const checkoutRoot = checkoutRootFrom(parsed.options.repo);
  // The tree a flag or the config names decides the crate a build uses and the tree the drain job
  // runs from, the same tree bots ui starts the screen from. It is read again at each use, because
  // the config step may write the skilledTree key during this run.
  const treeNow = () => path.resolve(parsed.options['skilled-tree'] || configuredSkilledTree(checkoutRoot) || DEFAULT_SKILLED_TREE);
  const tty = typeof io.tty === 'boolean' ? io.tty : process.stdin.isTTY === true;
  const json = parsed.options.json === true;
  const readLine = io.readLine ?? readTerminalLine;
  const mode = parsed.options.check === true ? 'check' : parsed.options.remove === true ? 'remove' : 'setup';
  try {
    // Stage one checks the runtime this CLI loads, so it reads this file's own tree and never the
    // tree a flag names.
    const bootstrap = require(SETUP_BOOTSTRAP);
    const first = await bootstrap.stageOne({
      mode,
      json,
      tty,
      skilledTree: DEFAULT_SKILLED_TREE,
      checkoutRoot,
      env,
      io: { stdout, stderr, confirm: (commands) => confirmChange(commands, { stdout, stderr, readLine }) },
      seams: io.bootstrap ?? {},
    });
    if (!first.proceed) return first.exit;

    const rt = await loadRuntime();
    const [firstRun, steps, channelSetup] = await Promise.all([runtimeModule('first-run-setup'), runtimeModule('setup-steps'), runtimeModule('channel-setup')]);
    const refused = rt.runner.EXIT_CODES.refused;
    const resolved = firstRun.firstRunIdentity({ checkoutRoot, env });
    if (!resolved.ok) { writeRefusal(stderr, rt, resolved, json); return refused; }
    const config = rt.repoConfig.readRepoConfig(checkoutRoot);
    if (!config.ok) { writeRefusal(stderr, rt, config, json); return refused; }
    const stateRoot = rt.stateRoot.userStateRoot(config.value, env);
    const { identity, write } = resolved.value;
    // With no --as a refused actor is null, so a channel step names what is missing instead of
    // writing an owner nobody answers to.
    const actor = rt.actor.resolveActor({ as: null, env, scheduled: false });
    const terminal = setupTerminal({ env, stdout, stderr, readLine });
    // A question is answered on the line after it, with echo on, on the stream the yes prompt uses.
    const ask = async (question) => {
      stderr.write(question);
      return readLine().replace(/\r+$/, '');
    };
    if (parsed.args[0] === 'factory') {
      // The approvals pin files of this tree and the job runs from it, so a linked worktree stands back for its main checkout.
      const flagged = parsed.options['skilled-tree'] || configuredSkilledTree(checkoutRoot);
      const skilledTree = path.resolve(flagged || firstRun.configTreeFor(DEFAULT_SKILLED_TREE) || DEFAULT_SKILLED_TREE);
      const context = { rt, steps, checkoutRoot, stateRoot, identity, tty };
      const fields = { env, skilledTree, actor: actor.ok ? actor.value : null, io: { ...terminal, ask } };
      return await setupFactory(parsed, context, fields, { stdout, stderr });
    }
    // The job seam is built per call for the same reason, so a drain install reads the tree the
    // config now names.
    const jobsFor = io.jobsFor ?? ((tree) => channelSetup.installerJobs({ checkoutRoot, skilledTree: tree, stateRoot, identity, env }));
    const jobsNow = () => jobsFor(treeNow());
    const options = {
      stateRoot,
      identity,
      writeIdentity: write,
      checkoutRoot,
      get skilledTree() {
        return treeNow();
      },
      configTree: firstRun.configTreeFor(checkoutRoot),
      actor: actor.ok ? actor.value : null,
      io: {
        ...terminal,
        ...(io.runInteractive === undefined ? {} : { runInteractive: io.runInteractive }),
        ask,
      },
      host: io.host ?? setupHostFor({ env, sleep: io.sleep, fetch: io.fetch }),
      jobs: io.jobs ?? {
        installed: (id) => jobsNow().installed(id),
        present: (id) => jobsNow().present?.(id) === true,
        install: (id, extra) => jobsNow().install(id, extra),
        enable: (id) => jobsNow().enable(id),
        uninstall: (id) => jobsNow().uninstall(id),
      },
      checker: io.checker ?? rt.installer.defaultSeams().checker,
    };
    if (io.channels !== undefined) options.channels = io.channels;
    // A test hands the scheduler environment in, so the probe never reads the host scheduler's.
    if (io.schedulerEnv !== undefined) options.schedulerEnv = io.schedulerEnv;
    if (io.hostCheck !== undefined) options.hostCheck = io.hostCheck;

    // A check reads only local state, so it asks nothing, starts nothing and needs no tty.
    if (mode === 'check') {
      const checked = await firstRun.checkFirstRun(options);
      if (!checked.ok) { writeRefusal(stderr, rt, checked, json); return refused; }
      if (json) {
        stdout.write(`${JSON.stringify(checked.value.document)}\n`);
        return checked.value.exit;
      }
      for (const row of checked.value.rows) {
        const detail = row.detail === null ? '' : `: ${row.detail}`;
        stdout.write(`${row.id} ${row.state}${detail}\n`);
      }
      return checked.value.exit;
    }

    // Without a tty the run shows the commands a yes would run and stops before the first write, so
    // a piped or scheduled run can never half set a repository up.
    if (!tty) {
      if (mode === 'remove') {
        stderr.write('bots: setup-needs-tty: nothing changed\n');
        return steps.SETUP_EXIT.needsTty;
      }
      const plan = await firstRun.planFirstRun(options);
      if (!plan.ok) { writeRefusal(stderr, rt, plan, json); return refused; }
      for (const command of plan.value) stdout.write(`  ${command}\n`);
      stderr.write('bots: setup-needs-tty: nothing changed\n');
      return steps.SETUP_EXIT.needsTty;
    }

    const outcome = mode === 'remove' ? await firstRun.removeFirstRun(options) : await firstRun.setupFirstRun(options);
    const detail = outcome.kind !== 'done' && outcome.detail !== null ? `: ${outcome.detail}` : '';
    if (outcome.kind === 'done') {
      if (mode === 'remove') stdout.write('bots: setup removed\n');
    } else if (outcome.kind === 'failed') {
      stderr.write(`bots: setup-step-failed: ${outcome.step}${detail}\n`);
    } else {
      stderr.write(`bots: setup-waiting: ${outcome.step}${detail}\n`);
    }
    return steps.outcomeExit(outcome);
  } catch (error) {
    stderr.write(`bots: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

/**
 * The body of bots cloud. It loads only the cloud module, because the verb
 * needs neither the runner nor the bot state the other verbs resolve.
 *
 * @param {Object} parsed - The parsed cloud call
 * @param {Object} [io] - Optional env, streams, input and confirm to use in place of the process ones
 * @returns {Promise<number>} The exit code
 */
async function runCloudVerb(parsed, io = {}) {
  registerLoader();
  const cloud = await runtimeModule('cloud');
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  return cloud.runCloud(
    { action: parsed.args[0], target: parsed.id, options: parsed.options },
    {
      out: (line) => stdout.write(`${line}\n`),
      err: (line) => stderr.write(`${line}\n`),
      stdinTty: io.stdinTty ?? (process.stdin.isTTY === true),
      stdoutTty: io.stdoutTty ?? (process.stdout.isTTY === true),
    },
    {
      env: io.env ?? process.env,
      ...(io.input !== undefined ? { input: io.input } : {}),
      ...(io.confirm !== undefined ? { confirm: io.confirm } : {}),
      ...(io.transport !== undefined ? { transport: io.transport } : {}),
      ...(io.homeDir !== undefined ? { homeDir: io.homeDir } : {}),
      ...(io.checkoutRoot !== undefined ? { checkoutRoot: io.checkoutRoot } : {}),
      ...(parsed.options.repo !== undefined ? { startFolder: parsed.options.repo } : {}),
    },
  );
}

/**
 * The body of bots intake listen. It binds one provider's webhook listener on the loopback address
 * and writes only to the streams it is given, so a test drives it in process with no terminal.
 *
 * @param {string[]} argv - The arguments after the script name, the intake verb first
 * @param {Object} [io] - Optional env, stdout, stderr, signal and port to use in place of the process ones
 * @param {Object} [io.env] - The environment identity and the state root resolve under
 * @param {Object} [io.stdout] - The stream the preview's decision lines go to
 * @param {Object} [io.stderr] - The stream the listener's lines and the refusals go to
 * @param {AbortSignal} [io.signal] - Stops the listener in place of SIGINT and SIGTERM
 * @param {number} [io.port] - A port only tests pass, 0 lets the system pick
 * @param {Function} [io.fetch] - The fetch the poll sends every request through, so a test serves recorded answers
 * @param {Function} [io.setTimer] - Arms the poll's slot timer in place of setTimeout, so a test fires a slot by hand
 * @returns {Promise<number>} The exit code
 */
async function runIntakeVerb(argv, io = {}) {
  const env = io.env ?? process.env;
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  // A bot child must never start a listener, so the bar answers before the parser does.
  const bar = intakeBarRefusal(argv, env);
  if (bar !== null) { stderr.write(`${bar}\n`); return 2; }
  const parsed = parseArgs(argv);
  const problem = parsed.error ?? (parsed.verb === 'intake' ? null : 'runIntakeVerb takes the intake verb');
  if (problem) { stderr.write(`bots: ${problem}\n`); stderr.write(`${SHORT_USAGE}\n`); return 2; }
  const provider = parsed.args[1];
  const rt = await loadLight([]);
  const checkoutRoot = checkoutRootFrom(parsed.options.repo);
  // Identity and the state root resolve under the intake job's own environment, so the requests it
  // queues are the ones the drain job reads.
  const resolveEnv = rt.installer.jobEnv({ checkoutRoot, botId: `intake:${provider}`, env });
  if (parsed.args[0] === 'preview') {
    // The preview reads the vault token exactly as a pass does, so the bar above refuses it inside a bot run too.
    const poll = await runtimeModule('event-poll-clickup');
    const preview = await poll.previewClickUp({
      checkoutRoot,
      teamId: parsed.options.team,
      env: resolveEnv,
      secretStore: { env },
      fetch: io.fetch ?? ((url, init) => globalThis.fetch(url, init)),
    });
    if (!preview.ok) { stderr.write(`${describeRefusal(preview)}\n`); return rt.runner.EXIT_CODES.refused; }
    for (const line of preview.value.lines) stdout.write(`${line}\n`);
    return 0;
  }
  const intake = await runtimeModule('event-intake');
  const started = await intake.startIntake({
    provider,
    checkoutRoot,
    port: io.port ?? (parsed.options.port === undefined ? DEFAULT_INTAKE_PORT : Number(parsed.options.port)),
    secretName: parsed.options.secret ?? intake.defaultSecretName(provider),
    env: resolveEnv,
    // The keychain program is looked up in the shell's environment, as the secret verbs look it up.
    secretStore: { env },
    log: (line) => stderr.write(`${line}\n`),
  });
  if (!started.ok) { stderr.write(`${describeRefusal(started)}\n`); return rt.runner.EXIT_CODES.refused; }
  stderr.write(`bots: intake ${provider} listening on ${started.value.host}:${started.value.port}\n`);
  // The poll runs inside this same intake process and only when the install named a team, so a bot never polls and
  // the token never leaves the vault for a file, argv or log line.
  let poller = null;
  if (provider === 'clickup' && parsed.options.team !== undefined) {
    const poll = await runtimeModule('event-poll-clickup');
    poller = poll.startPollSchedule({
      checkoutRoot,
      teamId: parsed.options.team,
      env: resolveEnv,
      secretStore: { env },
      fetch: io.fetch ?? ((url, init) => globalThis.fetch(url, init)),
      ...(io.setTimer !== undefined ? { setTimer: io.setTimer, clearTimer: () => {} } : {}),
      log: (line) => stderr.write(`${line}\n`),
    });
    stderr.write(`bots: intake clickup polls team ${parsed.options.team} on each bot's poll start\n`);
  }
  // The listener runs until the operator stops it: a test passes a signal, and the real CLI waits
  // on the two signals a terminal sends. Whichever listeners were added come off once it stops.
  const removers = [];
  await new Promise((resolve) => {
    const stop = () => resolve();
    if (io.signal !== undefined) {
      io.signal.addEventListener('abort', stop, { once: true });
      removers.push(() => io.signal.removeEventListener('abort', stop));
      if (io.signal.aborted) stop();
      return;
    }
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    removers.push(() => process.removeListener('SIGINT', stop), () => process.removeListener('SIGTERM', stop));
  });
  for (const remove of removers) remove();
  if (poller !== null) poller.stop();
  await started.value.close();
  return 0;
}

/**
 * Run the serve process, or answer its health check, for a host without systemd.
 * It loads only its own modules, so it starts in a plain container whose
 * installed dependencies hold no runner-only native code, and it needs no
 * checkout identity because the jobs belong to the account.
 */
async function runServeVerb(parsed) {
  if (isBotChild(process.env)) {
    process.stderr.write('bots: child-write-refused\n');
    return 2;
  }
  registerLoader();
  const serve = await runtimeModule('serve');
  const serveSeamsModule = await runtimeModule('serve-seams');
  const configHome = serveSeamsModule.serveConfigHome({ env: process.env });
  if (parsed.options.check === true) {
    const checked = serve.checkServe({ configHome });
    if (parsed.options.json === true) {
      process.stdout.write(`${JSON.stringify({ version: 1, ok: checked.ok, pid: checked.pid, zone: checked.zone, failures: checked.failures })}\n`);
    } else if (checked.ok) {
      process.stdout.write(`${checked.detail}\n`);
    } else {
      process.stderr.write(`bots: host serve --check: ${checked.detail}\n`);
    }
    return checked.ok ? 0 : 1;
  }
  // The same state root a backup in this checkout resolves, because its mark is looked for there.
  const [stateRootModule, repoConfig] = await Promise.all([runtimeModule('state-root'), runtimeModule('repo-config')]);
  const config = repoConfig.readRepoConfig(checkoutRootFrom(parsed.options.repo));
  const stateRoot = stateRootModule.userStateRoot(config.ok ? config.value : { stateRoot: null }, process.env);
  return serve.runServe({ configHome, stateRoot, env: process.env });
}

/**
 * Run the credential gateway until it is stopped, as the kept-alive gateway job does.
 *
 * The identity and the state root resolve under the gateway job's own environment, so the gateway
 * reads the run tokens and keeps the spend ledger the drain's runs write. The real keys come from
 * the vault by name, and the line it prints names which providers hold one, never a value.
 *
 * @param {string[]} argv - The arguments after the script name
 * @param {Object} [io] - Test seams: env, stderr, the port to bind and a signal that stops it
 * @returns {Promise<number>} The exit code
 */
async function runGatewayVerb(argv, io = {}) {
  const env = io.env ?? process.env;
  const stderr = io.stderr ?? process.stderr;
  // A bot child must never start the gateway, so the bar answers before the parser does.
  const bar = gatewayBarRefusal(argv, env);
  if (bar !== null) { stderr.write(`${bar}\n`); return 2; }
  const parsed = parseArgs(argv);
  const problem = parsed.error ?? (parsed.verb === 'gateway' ? null : 'runGatewayVerb takes the gateway verb');
  if (problem) { stderr.write(`bots: ${problem}\n`); stderr.write(`${SHORT_USAGE}\n`); return 2; }
  const rt = await loadLight([]);
  const checkoutRoot = checkoutRootFrom(parsed.options.repo);
  const resolveEnv = rt.installer.jobEnv({ checkoutRoot, botId: 'gateway', env });
  const [queue, secrets, gateway] = await Promise.all([runtimeModule('request-queue'), runtimeModule('secrets'), runtimeModule('gateway')]);
  const context = queue.queueContext(checkoutRoot, resolveEnv);
  if (!context.ok) { stderr.write(`${describeRefusal(context)}\n`); return rt.runner.EXIT_CODES.refused; }
  const { stateRoot, identity } = context.value;
  // The keychain program is looked up in the shell's environment, as the secret verbs look it up.
  const keys = gateway.loadGatewayKeys((name) => secrets.resolveSecret(stateRoot, identity, name, { env }));
  const started = await gateway.startGateway({ stateRoot, identity, keys, ...(io.port !== undefined ? { port: io.port } : {}) });
  if (!started.ok) { stderr.write(`${describeRefusal(started)}\n`); return rt.runner.EXIT_CODES.refused; }
  const held = Object.keys(keys).sort();
  stderr.write(`bots: gateway listening on ${started.value.host}:${started.value.port}; keys held for ${held.length > 0 ? held.join(', ') : 'no provider'}\n`);
  const removers = [];
  await new Promise((resolve) => {
    const stop = () => resolve();
    if (io.signal !== undefined) {
      io.signal.addEventListener('abort', stop, { once: true });
      removers.push(() => io.signal.removeEventListener('abort', stop));
      if (io.signal.aborted) stop();
      return;
    }
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    removers.push(() => process.removeListener('SIGINT', stop), () => process.removeListener('SIGTERM', stop));
  });
  for (const remove of removers) remove();
  await started.value.close();
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. SECRET VERBS
// ─────────────────────────────────────────────────────────────────────────────

// The secret verbs read and write the vault under the drain job's environment, the same state root
// the run path resolves, so a value set here is the value a run is given. No line any verb prints
// holds a value: a name, a store and a timestamp are all a listing shows.
function secretVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const [sub, name] = parsed.args;
  if (sub !== 'list' && (!SECRET_NAME_PATTERN.test(name) || name.length > SECRET_NAME_MAX)) {
    process.stderr.write(`bots: secret-name-invalid: ${name} (expected lowercase letters, digits and hyphens, starting with a letter or digit, at most 64 characters)\n`);
    return 2;
  }
  const config = rt.repoConfig.readRepoConfig(checkoutRoot);
  if (!config.ok) {
    process.stderr.write(`${describeRefusal(config)}\n`);
    return rt.runner.EXIT_CODES.refused;
  }
  const stateRoot = rt.stateRoot.userStateRoot(config.value, resolveEnv);
  const identity = rt.identity.resolveIdentity({ checkoutRoot, config: config.value, env: resolveEnv });
  if (!identity.ok) {
    process.stderr.write(`${describeRefusal(identity)}\n`);
    return rt.runner.EXIT_CODES.refused;
  }
  const id = identity.value.identity;
  // The keychain program is looked up in the shell's environment, because the operator's PATH is
  // where the program lives and the job's PATH is the bare one launchd hands a fire.
  const storeOptions = { env: process.env };
  if (sub === 'list') {
    const r = rt.secrets.listSecrets(stateRoot, id);
    if (!r.ok) {
      process.stderr.write(`bots: ${r.reason}: ${r.detail}\n`);
      return 4;
    }
    if (r.value.length === 0) {
      process.stdout.write('bots: no secrets stored\n');
      return 0;
    }
    for (const entry of r.value) {
      process.stdout.write(`${entry.name} ${entry.backend} ${entry.createdAt} ${entry.updatedAt}\n`);
    }
    return 0;
  }
  // The list is a read, so only set and forget make the state folders.
  rt.stateRoot.ensureIdentityState(stateRoot, id);
  if (sub === 'set') {
    // The host is checked before the value is read, so a store that cannot exist costs no prompt.
    if (parsed.options.store === 'keychain' && rt.secrets.hostKeychainProgram(storeOptions) === null) {
      process.stderr.write('bots: --store keychain: no keychain program on this host, use --store file\n');
      return 2;
    }
    const read = readSecretValue(name);
    if (read.refusal !== undefined) {
      process.stderr.write(`${read.refusal}\n`);
      return 2;
    }
    const actor = rt.actor.resolveActor({ as: null, env: process.env, scheduled: false });
    const setBy = actor.ok ? actor.value : null;
    const r = rt.secrets.setSecret({ stateRoot, identity: id, name, value: read.value, store: parsed.options.store, setBy, ...storeOptions });
    if (!r.ok) {
      process.stderr.write(`bots: ${r.reason}: ${r.detail}\n`);
      return SECRET_USAGE_REASONS.has(r.reason) ? 2 : 4;
    }
    if (r.value.warning !== null) process.stderr.write(`${r.value.warning}\n`);
    process.stdout.write(`bots: secret ${name} stored (${r.value.backend})\n`);
    return 0;
  }
  const r = rt.secrets.forgetSecret({ stateRoot, identity: id, name, ...storeOptions });
  if (!r.ok) {
    process.stderr.write(`bots: ${r.reason}: ${r.detail}\n`);
    return r.reason === 'secret-name-invalid' ? 2 : 4;
  }
  if (r.value.leftover !== null) {
    const { backend, reason } = r.value.leftover;
    process.stderr.write(`bots: secret forget: ${name} left the index, its ${backend} value was not removed (${reason}), run forget again\n`);
    return 1;
  }
  process.stdout.write(r.value.held ? `bots: secret ${name} forgotten\n` : `bots: secret ${name} was not held\n`);
  return 0;
}

// The value is read once, from a prompt with echo off or from one piped line. It is never read from
// an argument, so it never enters the shell's history or another process's argv. Nothing here echoes
// a byte of it, and every refusal names the secret and never the value.
function readSecretValue(name) {
  if (process.stdin.isTTY === true) return readSecretFromPrompt(name);
  return readSecretFromPipe(name);
}

/**
 * Read secret prompt bytes until Enter, end of input or an abort key.
 *
 * @param {() => number | null} nextByte - Reads the next byte or signals end of input.
 * @returns {{ bytes: number[], stopped: boolean }} The bytes read and whether input aborted.
 */
function secretPromptBytes(nextByte) {
  const bytes = [];
  let stopped = false;
  for (;;) {
    const byte = nextByte();
    if (byte === null) {
      stopped = true;
      break;
    }
    if (byte === 0x0d || byte === 0x0a) break;
    if (byte === 0x7f || byte === 0x08) {
      bytes.pop();
      continue;
    }
    // Ctrl+C sends no signal in raw mode, so the byte is the only way out.
    if (byte === 0x03 || byte === 0x04) {
      stopped = true;
      break;
    }
    bytes.push(byte);
  }
  return { bytes, stopped };
}

// A prompt with echo off, read one byte at a time so a backspace can drop a character the terminal
// never shows. The mode is restored in a finally, so a failed read never leaves the terminal raw.
function readSecretFromPrompt(name) {
  process.stderr.write(`secret value for ${name}: `);
  let bytes = [];
  let stopped = false;
  process.stdin.setRawMode(true);
  try {
    const result = secretPromptBytes(readTerminalByte);
    bytes = result.bytes;
    stopped = result.stopped;
  } finally {
    process.stdin.setRawMode(false);
    process.stderr.write('\n');
  }
  if (stopped) return { refusal: `bots: secret-no-input: ${name}` };
  return normalizeSecretValue(name, Buffer.from(bytes));
}

// One piped line, so a script can hand over a value without a tty. A read that throws EAGAIN is
// retried after a short pause, because a non-blocking pipe reports an empty buffer that way.
function readSecretFromPipe(name) {
  const fs = require('node:fs');
  const chunks = [];
  let total = 0;
  let ended = false;
  const chunk = Buffer.alloc(4096);
  for (;;) {
    let read;
    try {
      read = fs.readSync(0, chunk, 0, chunk.length, null);
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'EAGAIN') {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
        continue;
      }
      throw error;
    }
    if (read === 0) {
      ended = true;
      break;
    }
    const slice = chunk.subarray(0, read);
    const newline = slice.indexOf(0x0a);
    if (newline !== -1) {
      chunks.push(Buffer.from(slice.subarray(0, newline)));
      total += newline;
      break;
    }
    chunks.push(Buffer.from(slice));
    total += read;
    if (total >= SECRET_PIPE_MAX_BYTES) {
      return { refusal: `bots: secret-too-long: ${SECRET_PIPE_MAX_BYTES} piped bytes hold no newline` };
    }
  }
  if (ended && total === 0) return { refusal: `bots: secret-no-input: ${name}` };
  return normalizeSecretValue(name, Buffer.concat(chunks));
}

// One trailing carriage return is dropped so a CRLF line reads the same as a bare newline, and the
// surrounding whitespace is trimmed because a pasted value carries it. The length is counted in code
// points, so a multi-byte character counts once.
function normalizeSecretValue(name, bytes) {
  let text = bytes.toString('utf8');
  if (text.endsWith('\r')) text = text.slice(0, -1);
  const value = text.trim();
  if (value === '') return { refusal: `bots: secret-empty: ${name}` };
  if ([...value].length > SECRET_VALUE_MAX_CODE_POINTS) {
    return { refusal: `bots: secret-too-long: the value is longer than ${SECRET_VALUE_MAX_CODE_POINTS} characters` };
  }
  return { value };
}

// The helper git runs for a push. git reads an empty answer as "no credential here", so a refusal
// prints nothing on stdout, names its cause on stderr, and exits 0 as the protocol expects. A bot's
// own child is refused outright: the token is for the push bots makes after the child ends. The
// state root and identity come only from the runner's pins, never from the checkout's config, which
// a bot can edit in its own worktree.
async function gitCredentialVerb(parsed) {
  if (isBotChild(process.env)) {
    process.stderr.write('bots: child-read-refused: git-credential answers no request inside a bot run\n');
    return 2;
  }
  const input = require('node:fs').readFileSync(0, 'utf8');
  if (parsed.args[0] !== 'get') return 0;
  registerLoader();
  const helper = await runtimeModule('git-credential');
  const resolved = helper.pinnedHelperContext(process.env);
  const answer = resolved.ok
    ? helper.answerCredentialRequest({
      request: helper.parseCredentialRequest(input),
      stateRoot: resolved.value.stateRoot,
      identity: resolved.value.identity,
      runId: parsed.options['run-id'],
    })
    : resolved;
  if (!answer.ok) {
    process.stderr.write(`bots: git-credential: ${answer.reason}${answer.detail ? `: ${answer.detail}` : ''}\n`);
    return 0;
  }
  process.stdout.write(answer.value);
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. SCHEDULE VERB
// ─────────────────────────────────────────────────────────────────────────────

function printSteps(steps) {
  for (const { step, status, detail } of steps) {
    process.stdout.write(`  ${step}\t${status === null ? '-' : status}${detail ? `\t${detail}` : ''}\n`);
  }
}

function installerRefusal(rt, result) {
  process.stderr.write(`${describeRefusal(result)}\n`);
  return result.reason === rt.installer.INSTALL_STEP_FAILED ? rt.runner.EXIT_CODES.runFailure : rt.runner.EXIT_CODES.refused;
}

function scheduleVerb(rt, parsed, checkoutRoot, skilledTree) {
  const input = { checkoutRoot, skilledTree, botId: parsed.id };
  if (parsed.args[0] === 'uninstall') {
    const result = rt.installer.uninstallSchedule(input);
    if (!result.ok) return installerRefusal(rt, result);
    const { removed, swept, leftDisabled, steps } = result.value;
    printSteps(steps);
    process.stdout.write(`bots: removed ${removed.join(', ')}\n`);
    if (swept.length > 0) process.stdout.write(`bots: swept orphaned ${swept.join(', ')}\n`);
    for (const label of leftDisabled) process.stdout.write(`bots: ${label} stays in the scheduler's disabled list (harmless with no job file)\n`);
    process.stdout.write('bots: run folders and run records were left in place\n');
    return 0;
  }
  // An own TLS reverse proxy belongs to the operator, so there is no job to install for it. The
  // address it forwards to is resolved through the installer, so this line names the same port the
  // named tunnel would install and refuses a service port the same way.
  if (parsed.options.tunnel === 'own') {
    const config = rt.repoConfig.readRepoConfig(checkoutRoot);
    if (!config.ok) return installerRefusal(rt, config);
    const identity = rt.identity.resolveIdentity({ checkoutRoot, config: config.value, env: process.env });
    if (!identity.ok) return installerRefusal(rt, identity);
    const port = rt.installer.resolveIntakePort({
      stateRoot: rt.stateRoot.userStateRoot(config.value, process.env),
      identity: identity.value.identity,
      botId: parsed.id,
      ...(parsed.options.port === undefined ? {} : { port: Number(parsed.options.port) }),
    });
    if (!port.ok) return installerRefusal(rt, port);
    process.stdout.write(`bots: an own TLS reverse proxy is yours to run: send its webhook host to http://127.0.0.1:${port.value}; no tunnel job was installed\n`);
    return 0;
  }
  const result = rt.installer.installSchedule({
    ...input,
    fullAccess: parsed.options['full-access'] === true,
    metered: parsed.options.metered === true,
    ...(parsed.options.port === undefined ? {} : { port: Number(parsed.options.port) }),
    ...(parsed.options.team === undefined ? {} : { team: parsed.options.team }),
    ...(parsed.options.tunnel === 'named' ? { tunnel: { kind: 'named', name: rt.installer.INTAKE_TUNNEL_NAME } } : {}),
  });
  if (!result.ok) return installerRefusal(rt, result);
  if (result.value.recordedOnly !== undefined) {
    process.stdout.write(`bots: ${parsed.id} has a ${result.value.recordedOnly.triggerKind} trigger, so full access is recorded and no schedule is installed\n`);
    return 0;
  }
  const { labels, plistPaths, hold, loaded, steps, nextFire, check, warnings } = result.value;
  for (const line of warnings ?? []) process.stderr.write(`${line}\n`);
  printSteps(steps);
  process.stdout.write(`bots: installed ${labels.join(', ')} at ${plistPaths.join(', ')}\n`);
  if (hold !== null) {
    process.stdout.write(`bots: held disabled (${hold}); nothing fires until: bots enable ${parsed.id}\n`);
  } else {
    process.stdout.write(`bots: enabled and ${loaded ? 'loaded' : 'not loaded'}\n`);
  }
  process.stdout.write(`bots: next fire: ${nextFire}\n`);
  process.stdout.write(`bots: check: ${check.status}${check.reasons.length > 0 ? ` (${check.reasons.join(', ')})` : ''}\n`);
  return 0;
}

// The preview reads the definition and the translator and writes nothing, so it never touches
// launchd. The schedule verb as a whole stays refused inside a bot run.
async function schedulePreviewVerb(rt, parsed, checkoutRoot) {
  const json = parsed.options.json === true;
  // Under --json each refusal is the one object on stderr, and the prose line otherwise.
  const refuse = (reason, detail, prose, code = rt.runner.EXIT_CODES.refused) => {
    writeRefusal(process.stderr, rt, { reason, detail }, json, prose);
    return code;
  };
  let definition;
  let cronTranslator;
  let routineModule;
  try {
    [definition, cronTranslator, routineModule] = await Promise.all([
      runtimeModule('definition'),
      runtimeModule('cron-translator'),
      runtimeModule('routine'),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return refuse('preview-modules-unloaded', message, `bots: the preview modules did not load: ${message}`, rt.runner.EXIT_CODES.runFailure);
  }
  if (parsed.id === 'drain') {
    return refuse('schedule-not-cron', 'drain has no bot schedule', 'bots: schedule-not-cron: drain has no bot schedule');
  }
  const read = definition.readDefinition(rt.runner.definitionPath(checkoutRoot, parsed.id));
  if (!read.ok) {
    return refuse(read.reason, `${parsed.id} BOT.md`, `bots: read failed: ${parsed.id} BOT.md: ${read.reason}`);
  }
  const trigger = read.value.trigger;
  if (trigger.kind !== 'cron') {
    const detail = `${parsed.id} has a ${trigger.kind} start, so it has no schedule to preview`;
    return refuse('schedule-not-cron', detail, `bots: schedule-not-cron: ${detail}`);
  }
  // Every cron start of a routine fires the bot's one job, so the preview lists their merged slots.
  const expressions = routineModule.cronExpressions(read.value.routine, trigger);
  const preview = expressions.length > 1 ? cronTranslator.previewCronStarts(expressions) : cronTranslator.previewCron(trigger.expression);
  if (!preview.ok) {
    return refuse(preview.reason, preview.detail ?? null, `bots: ${preview.reason}${preview.detail ? `: ${preview.detail}` : ''}`);
  }
  const phrase = expressions.map((expression) => routineModule.describeStart({ kind: 'cron', expression }) ?? expression.trim()).join(' and ');
  if (json) {
    const slots = preview.value.slots.map((slot) => ({ at: slot.toISOString(), local: cronTranslator.formatSlot(slot) }));
    process.stdout.write(`${JSON.stringify({ version: 1, botId: parsed.id, starts: phrase, expression: preview.value.expression, zone: preview.value.zone, slots })}\n`);
    return 0;
  }
  process.stdout.write(`bots: ${parsed.id} fires ${phrase} (${preview.value.expression}) in ${preview.value.zone}\n`);
  for (const slot of preview.value.slots) process.stdout.write(`  ${cronTranslator.formatSlot(slot)}\n`);
  if (preview.value.slots.length < cronTranslator.PREVIEW_SLOT_COUNT) {
    const n = preview.value.slots.length;
    process.stdout.write(n === 0 ? 'bots: no fire time in the next five years\n' : `bots: only ${n} fire time${n === 1 ? '' : 's'} in the next five years\n`);
  }
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. STATUS & SCREEN VERBS
// ─────────────────────────────────────────────────────────────────────────────

// The reader of everything a card draws beside the words of one question. The stored secrets are read
// at most once, and only when an open skill proposal needs them.
async function questionRow({ stateRoot, identity, checkoutRoot }) {
  const [permission, facts, dispatch] = await Promise.all([runtimeModule('standing-permission'), runtimeModule('question-facts'), runtimeModule('dispatch')]);
  let read = null;
  const known = () => {
    read ??= dispatch.collectAllKnownSecrets(process.env, checkoutRoot, stateRoot, identity);
    return read.ok ? read.value : null;
  };
  return (item, state) => {
    const input = { stateRoot, identity, item, state, env: process.env, known };
    const batch = facts.questionPayloads(input);
    return {
      ...permission.itemPermissionFacts(item, state, permission.standingPlace({ stateRoot, identity, botId: item.botId, checkoutRoot, env: process.env })),
      ...facts.questionFacts(input),
      // Only a batch row carries its per-question list, so a single-question row keeps its shape.
      ...(batch === null ? {} : { questions: batch }),
    };
  };
}

// The inbox read resolves the context itself, so a refresh part captures the same refusal line and
// exit code the plain verb prints. It writes only to io, so one process can answer several reads.
async function inboxVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv, io = { stdout: process.stdout, stderr: process.stderr }) {
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(io.stderr, rt, context, parsed.options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  const { items, unreadable, listError } = rt.needsYou.listNeedsYouItems(stateRoot, identity, new Date(), checkoutRoot);
  // An inbox that cannot be listed is not an empty inbox: it may hide open items.
  if (listError !== null) {
    io.stderr.write(`bots: read failed: the needs-you folder (${listError}); open items may be hidden\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const factsOf = parsed.options.json === true ? await questionRow({ stateRoot, identity, checkoutRoot }) : null;
  const all = parsed.options.all === true;
  const shown = items.filter((listing) => listing.state !== 'answered' || all);
  if (parsed.options.json === true) {
    // One document, grouped by state: what still needs a person, then what lapsed,
    // then what was answered. Newest first inside a group, so the top row is the
    // one to act on, and the id breaks a tie so the order never depends on the
    // order the folder was listed.
    const newestFirst = (left, right) => {
      if (left.item.createdAt !== right.item.createdAt) return left.item.createdAt < right.item.createdAt ? 1 : -1;
      if (left.item.id === right.item.id) return 0;
      return left.item.id < right.item.id ? -1 : 1;
    };
    const inState = (state) => shown.filter((listing) => listing.state === state).sort(newestFirst);
    const ordered = [...inState('open'), ...inState('expired'), ...inState('withdrawn'), ...(all ? inState('answered') : [])];
    const payload = ordered.map(({ item, state, withdrawnCause }) => ({
      id: item.id,
      botId: item.botId,
      kind: item.kind ?? null,
      question: item.question,
      state,
      at: item.createdAt,
      options: item.options,
      createdAt: item.createdAt,
      expiresAt: item.expiresAt,
      answer: item.answer,
      grants: item.grants ?? null,
      // What the question asks, shows and may offer, so no reader takes any of it from the words.
      ...factsOf(item, state),
      ...(state === 'withdrawn' && withdrawnCause !== null ? { withdrawnCause } : {}),
      // The count is printed only on an item that carries one, so a row for an item nobody has
      // repeated keeps the shape every existing reader already reads.
      ...(typeof item.sightings === 'number'
        ? { sightings: item.sightings, lastSightingRunId: item.lastSightingRunId ?? null, lastSightingSource: item.lastSightingSource ?? null }
        : {}),
    }));
    io.stdout.write(`${payloadText({ version: 1, items: payload })}\n`);
  } else {
    if (shown.length === 0 && unreadable.length === 0) {
      io.stdout.write(all ? 'bots: no needs-you items\n' : 'bots: no open or expired needs-you items\n');
      io.stdout.write(`${EMPTY_TEACHING.inbox}\n`);
    }
    for (const { item, state, withdrawnCause } of shown) {
      // The grant sits after the bot id, so a field search still finds a bot's items and the next one finds a kind's.
      const grant = item.grants ?? null;
      const grantKind = grant === null ? '-' : grant.kind;
      const grantRung = grant === null ? '-' : grant.rung;
      const grantScope = grant === null || grant.scope === null ? '-' : grant.scope;
      const cause = state === 'withdrawn' && withdrawnCause !== null ? `\twithdrawn ${withdrawnCause}` : '';
      io.stdout.write(`${state}\t${item.id}\t${item.botId}\t${grantKind}\t${grantRung}\t${grantScope}\tcreated ${item.createdAt}\texpires ${item.expiresAt}${cause}\n`);
      if (Array.isArray(item.questions) && item.questions.length > 0) {
        for (const question of item.questions) {
          io.stdout.write(`\t${question.text}\n`);
          for (const option of question.options ?? []) {
            io.stdout.write(`\t- ${option.label}\n`);
            if (option.description !== null && option.description !== undefined) io.stdout.write(`\t  ${option.description}\n`);
          }
        }
      } else {
        io.stdout.write(`\t${item.question}\n`);
      }
      // A repeated proposal says how often it came back and what last asked for it, so the operator
      // weighs the count beside the question before confirming the fact.
      if (typeof item.sightings === 'number') io.stdout.write(`\tproposed ${item.sightings} times, last by run ${item.lastSightingRunId} from ${item.lastSightingSource}\n`);
      if (!Array.isArray(item.questions) || item.questions.length === 0) {
        for (const option of item.options ?? []) io.stdout.write(`\t- ${option}\n`);
      }
      // An answer a standing grant gave names that grant, so the operator can tell it from one they typed.
      if (state === 'answered') io.stdout.write(`\tanswered ${item.answer.answeredAt} by ${item.answer.by ?? '-'} scope ${item.answer.scope}${item.answer.grantId ? ` grant ${item.answer.grantId}` : ''}\n`);
    }
  }
  for (const id of unreadable) io.stderr.write(`bots: read failed: item ${id}\n`);
  return 0;
}

// The machine form of a read verb, keeping only the options that say where to read.
function jsonPart(parsed) {
  const options = { json: true };
  if (parsed.options.repo !== undefined) options.repo = parsed.options.repo;
  if (parsed.options['skilled-tree'] !== undefined) options['skilled-tree'] = parsed.options['skilled-tree'];
  return { ...parsed, options };
}

// The machine form of a read that folds others and must write nothing, so the status and activity
// reads it runs answer a missing or stale index from memory instead of building or refreshing it.
function readOnlyPart(parsed) {
  return { ...jsonPart(parsed), readOnly: true };
}

// Run one read verb into memory, so its bytes, its exit code and its stderr can be kept or folded.
// A verb that throws is reported the way the entry point reports one.
async function captureRead(verb) {
  let stdout = '';
  let stderr = '';
  const io = {
    stdout: { write: (text) => { stdout += text; return true; } },
    stderr: { write: (text) => { stderr += text; return true; } },
  };
  let code;
  try {
    code = await verb(io);
  } catch (error) {
    code = 1;
    stderr += `bots: ${error instanceof Error ? error.message : String(error)}\n`;
  }
  return { code, stdout, stderr };
}

// The document a captured read printed, or null when it failed. Its stderr is passed on either way,
// so a note such as an unreadable item still reaches the operator. The capture always ran in the
// machine form, so a refusal object it wrote is turned back into the prose line unless the outer
// call asked for --json itself.
function capturedDocument(read, json, stderr = process.stderr) {
  stderr.write(json ? read.stderr : proseRefusals(read.stderr));
  if (read.code !== 0) return null;
  try {
    return JSON.parse(read.stdout);
  } catch {
    return null;
  }
}

// Every bot of this checkout once, in its most urgent group. It folds the four reads the screen
// already makes, each run exactly as its own verb runs, so the board can never disagree with them.
// `known` holds the reads a refresh made already, so one process never makes the same read twice.
async function boardVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv, io = { stdout: process.stdout, stderr: process.stderr }, known = {}) {
  const part = readOnlyPart(parsed);
  const reads = [
    ['inbox', known.inbox ?? (await captureRead((own) => inboxVerb(rt, part, checkoutRoot, skilledTree, resolveEnv, own)))],
    ['status', known.status ?? (await captureRead((own) => statusVerb(rt, part, checkoutRoot, resolveEnv, own)))],
    ['activity', known.activity ?? (await captureRead((own) => activityVerb(rt, part, checkoutRoot, resolveEnv, own)))],
    ['routines', known.routines ?? (await captureRead((own) => routinesVerb(rt, part, checkoutRoot, skilledTree, resolveEnv, own)))],
  ];
  const documents = {};
  for (const [name, read] of reads) {
    const document = capturedDocument(read, parsed.options.json === true, io.stderr);
    // A board missing one source would place bots in the wrong group, so a failed source fails the read.
    if (document === null) return read.code === 0 ? rt.runner.EXIT_CODES.runFailure : read.code;
    documents[name] = document;
  }
  const board = await runtimeModule('board');
  const checkout = documents.status.checkout ?? { identity: null, bots: [] };
  const payload = board.buildBoard({
    identity: checkout.identity,
    bots: checkout.bots,
    activity: documents.activity,
    items: documents.inbox.items,
    routines: documents.routines.routines,
  });
  const rows = parsed.options.state === undefined ? payload.rows : payload.rows.filter((row) => row.group === parsed.options.state);
  if (parsed.options.json === true) {
    io.stdout.write(`${JSON.stringify({ ...payload, rows }, null, 2)}\n`);
    return 0;
  }
  if (rows.length === 0) {
    io.stdout.write(parsed.options.state === undefined ? 'bots: no bots\n' : `bots: no bots in ${parsed.options.state}\n`);
    if (parsed.options.state === undefined) io.stdout.write(`${EMPTY_TEACHING.status}\n`);
    return 0;
  }
  for (const line of board.formatBoard({ ...payload, rows })) io.stdout.write(`${line}\n`);
  return 0;
}

// One bot's whole story. A source that does not read is marked in the payload instead of failing
// the read, so a broken transcript still leaves the runs and questions to read.
async function timelineVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv, io = { stdout: process.stdout, stderr: process.stderr }, known = {}) {
  const json = parsed.options.json === true;
  const resolved = rt.conversation.resolveBotAddress(checkoutRoot, parsed.id);
  if (!resolved.ok) {
    // Under --json this is the usage object every other mistyped call gets, with the typed id masked.
    if (json) return usageExit(resolved.reason === 'bot-unknown' ? `no bot named ${parsed.id}` : `${resolved.reason}: ${parsed.id}`, io.stderr, io.stdout);
    const name = rt.conversation.cleanMessageText(parsed.id);
    io.stderr.write(resolved.reason === 'bot-unknown' ? `bots: no bot named ${name}\n` : `bots: ${resolved.reason}: ${name}\n`);
    return 2;
  }
  const botId = resolved.value;
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(io.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  const part = readOnlyPart(parsed);
  const inbox = capturedDocument(await captureRead((own) => inboxVerb(rt, { ...part, options: { ...part.options, all: true } }, checkoutRoot, skilledTree, resolveEnv, own)), json, io.stderr);
  const activity = capturedDocument(known.activity ?? (await captureRead((own) => activityVerb(rt, part, checkoutRoot, resolveEnv, own))), json, io.stderr);
  const routines = capturedDocument(known.routines ?? (await captureRead((own) => routinesVerb(rt, part, checkoutRoot, skilledTree, resolveEnv, own))), json, io.stderr);
  let messages = null;
  try {
    const file = rt.conversation.conversationFile(stateRoot, identity, botId);
    if (file.ok) {
      const read = rt.conversation.readConversation(file.value);
      if (read.skippedLines > 0) io.stderr.write(`bots: ${read.skippedLines} line(s) of ${file.value} did not parse and were skipped\n`);
      messages = read.messages;
    } else {
      io.stderr.write(`bots: read failed: the transcript of ${botId} (${file.reason})\n`);
    }
  } catch (error) {
    io.stderr.write(`bots: read failed: the transcript of ${botId} (${error instanceof Error ? error.message : String(error)})\n`);
  }
  const timeline = await runtimeModule('timeline');
  const payload = timeline.buildTimeline({
    botId,
    identity,
    messages,
    activity,
    items: inbox === null ? null : inbox.items,
    routine: routines === null ? null : (routines.routines.find((row) => row.botId === botId) ?? null),
    answered: parsed.options.answered === true,
  });
  if (json) {
    io.stdout.write(`${payloadText(payload)}\n`);
    return 0;
  }
  const lines = timeline.formatTimeline(payload);
  if (lines.length === 0) io.stdout.write(`bots: nothing yet for ${botId}\n`);
  for (const line of lines) io.stdout.write(`${line}\n`);
  return 0;
}

// A follow that is told to stop, or whose reader goes away, has done its work, so both only raise a
// flag the follower reads on its next turn.
function followStopFlag() {
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  process.stdout.on('error', (error) => {
    if (error.code !== 'EPIPE') throw error;
    stop();
  });
  return () => stopped;
}

// Whether the runner of a run in flight still lives. The first look went through the run control's
// own check, which starts a process, so each later turn reads the side file and signals its pid.
// Another process can take the pid of a runner that died, and only a lease nobody refreshes shows
// that, so a lease that old goes through the full check again.
function runnerStillHolds(run, stillLive) {
  const fs = require('node:fs');
  try {
    const side = JSON.parse(fs.readFileSync(run.sidePath, 'utf8'));
    if (side.seed?.runId !== run.runId) return false;
    process.kill(side.ownerPid, 0);
    return Date.now() - fs.statSync(run.leasePath).mtimeMs < FOLLOW_LEASE_AGE_MS || stillLive();
  } catch (error) {
    return error.code === 'EPERM';
  }
}

// The steps of one run, printed as they are written. The run is chosen once: the one named, else the
// one in flight, else the newest. It reads the cleaned steps file, so it loads no runner and
// opens no secret store.
async function followVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv, stopped) {
  const resolved = rt.conversation.resolveBotAddress(checkoutRoot, parsed.id);
  if (!resolved.ok) {
    const name = rt.conversation.cleanMessageText(parsed.id);
    process.stderr.write(resolved.reason === 'bot-unknown' ? `bots: no bot named ${name}\n` : `bots: ${resolved.reason}: ${name}\n`);
    return 2;
  }
  const botId = resolved.value;
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, false);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  const [control, runHistory, { identityKey }, follower] = await Promise.all(['run-control', 'run-history', 'identity', 'run-follow'].map(runtimeModule));
  const refuse = (line) => {
    process.stderr.write(`bots: ${line}\n`);
    return rt.runner.EXIT_CODES.refused;
  };
  // Run ids start with their instant, so the last in order is the newest run in flight.
  const liveRuns = () => control.liveRunFiles(stateRoot, identity, botId);
  const live = liveRuns().sort((a, b) => a.runId.localeCompare(b.runId));
  const wanted = parsed.options.run;
  const inFlight = wanted === undefined ? live.at(-1) : live.find((run) => run.runId === wanted);
  let runId = inFlight?.runId;
  let runFolder = inFlight?.runFolder ?? null;
  if (inFlight === undefined) {
    runId = wanted ?? runHistory.listRunHistory(stateRoot).entries.find((entry) => entry.botId === botId && identityKey(entry.identity) === identityKey(identity))?.runId;
    if (runId === undefined) return refuse(`no-runs: ${botId}`);
    const record = runHistory.findRunRecord(stateRoot, runId, identity);
    if (record === null || record.identity.botId !== botId) return refuse(`run-unknown: ${runId}`);
    runFolder = record.evidence.runFolder;
  }
  if (runFolder === null) return refuse('steps-not-kept: No steps were kept for this run.');
  const wait = () => new Promise((resolve) => setTimeout(resolve, FOLLOW_TICK_MS));
  const ended = await follower.followRun({
    runId,
    botId,
    runFolder,
    after: Number(parsed.options.after ?? 0),
    jsonl: parsed.options.jsonl === true,
    out: (chunk) => process.stdout.write(chunk),
    alive: inFlight === undefined ? () => false : () => runnerStillHolds(inFlight, () => liveRuns().some((run) => run.runId === runId)),
    wait,
    stopped,
  });
  // A pipe reports a reader that went away, and takes what it could not hold, only after the write
  // returned. So the way the follow ended is told once its last lines are out.
  await new Promise((resolve) => setImmediate(resolve));
  while (process.stdout.writableLength > 0 && !stopped()) await wait();
  if (stopped()) {
    // Lines the reader never took would hold the process open after it was told to stop.
    if (process.stdout.writableLength > 0) process.exit(0);
    return 0;
  }
  if (ended.line !== null) process.stderr.write(`${ended.line}\n`);
  return ended.code;
}

// One process answers several reads for the terminal screen, so the screen draws its panes from one
// spawn instead of one per pane. Each part runs into its own capture, so a part's bytes are the
// bytes its own verb prints, and a part that throws is reported the way the entry point reports one.
async function refreshVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  const part = jsonPart(parsed);
  const parts = {};
  const capture = async (name, verb) => {
    parts[name] = await captureRead(verb);
  };
  // --all reaches the inbox part alone: on status it would mean hidden identities, which is another read.
  const inboxPart = parsed.options.all === true ? { ...part, options: { ...part.options, all: true } } : part;
  await capture('inbox', (io) => inboxVerb(rt, inboxPart, checkoutRoot, skilledTree, resolveEnv, io));
  const { bot } = parsed.options;
  const names = parsed.options.with.split(',');
  // The timeline and the board fold the reads beside them, so they run once those are made.
  const folds = (name) => name === 'show' || name === 'list';
  for (const name of [...names.filter((each) => !folds(each)), ...names.filter(folds)]) {
    if (name === 'status') await capture('status', (io) => statusVerb(rt, part, checkoutRoot, resolveEnv, io));
    else if (name === 'activity') await capture('activity', (io) => activityVerb(rt, part, checkoutRoot, resolveEnv, io));
    else if (name === 'routines') await capture('routines', (io) => routinesVerb(rt, part, checkoutRoot, skilledTree, resolveEnv, io));
    // The page draws what was decided, so its timeline carries the answered questions.
    else if (name === 'show') await capture('show', (io) => timelineVerb(rt, { ...part, id: bot, options: { ...part.options, answered: true } }, checkoutRoot, skilledTree, resolveEnv, io, parts));
    else if (name === 'chat') {
      const chatOptions = { ...part.options, transcript: true, ...(parsed.options.conversation === undefined ? {} : { conversation: parsed.options.conversation }) };
      await capture('chat', (io) => chatVerb(rt, { ...part, id: bot, options: chatOptions }, checkoutRoot, skilledTree, resolveEnv, io));
    } else if (name === 'list') {
      // The board shows no answered question, so an inbox read that holds them is not its source.
      const known = parsed.options.all === true ? { ...parts, inbox: undefined } : parts;
      await capture('list', (io) => boardVerb(rt, part, checkoutRoot, skilledTree, resolveEnv, io, known));
    }
  }
  process.stdout.write(`${JSON.stringify({ version: 1, parts }, null, 2)}\n`);
  return 0;
}

/**
 * Whether one bot definition sits in a checkout: 'present' when bots/<id>/BOT.md is a file,
 * 'absent' when bots/ can be listed and no such file exists, and 'unknown' when bots/ cannot
 * be listed, so an unreadable root never turns into a missing-bot refusal.
 */
function botDefinitionPresence(checkoutRoot, botId) {
  const { readdirSync, statSync } = require('node:fs');
  const botsDir = path.join(checkoutRoot, botsFolder(checkoutRoot));
  let names;
  try {
    names = readdirSync(botsDir);
  } catch (error) {
    const code = error && error.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return 'absent';
    return 'unknown';
  }
  if (!names.includes(botId)) return 'absent';
  try {
    return statSync(path.join(botsDir, botId, 'BOT.md')).isFile() ? 'present' : 'absent';
  } catch (error) {
    const code = error && error.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return 'absent';
    return 'unknown';
  }
}

// The status modules are loaded here and nowhere else, so a native SQLite binding
// that fails to load can only break status, never a kill switch such as disable.
async function statusVerb(rt, parsed, checkoutRoot, resolveEnv, io = { stdout: process.stdout, stderr: process.stderr }) {
  const { options } = parsed;
  if (options.ready === true && (options.rebuild === true || options.unregister !== undefined)) {
    return usageExit('--ready takes no --rebuild or --unregister', io.stderr);
  }
  if (options.bot !== undefined && options.ready !== true) {
    return usageExit('--bot needs --ready', io.stderr);
  }
  let status;
  let repoConfig;
  let stateRootModule;
  try {
    [status, repoConfig, stateRootModule] = await Promise.all([runtimeModule('status'), runtimeModule('repo-config'), runtimeModule('state-root')]);
  } catch (error) {
    io.stderr.write(`bots: the status modules did not load: ${error instanceof Error ? error.message : String(error)}\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const config = repoConfig.readRepoConfig(checkoutRoot);
  const unreadableConfigForReady = !config.ok && config.reason === 'config-unreadable' && options.ready === true;
  if (!config.ok && !unreadableConfigForReady) {
    writeRefusal(io.stderr, rt, config, options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  if (options.ready === true) {
    const skilledTree = skilledTreeFor(rt, parsed, checkoutRoot);
    let stateRoot;
    let identity;
    if (config.ok) {
      // The state root the installed jobs use, resolved under the job's environment like every other verb.
      stateRoot = stateRootModule.userStateRoot(config.value, resolveEnv);
      const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
      if (!context.ok) {
        writeRefusal(io.stderr, rt, context, options.json === true);
        return rt.runner.EXIT_CODES.refused;
      }
      identity = context.value.identity;
    } else {
      const pinnedRaw = resolveEnv[PINNED_STATE_ROOT_ENV]?.trim();
      const pinnedRoot = pinnedRaw !== undefined && pinnedRaw !== '' && path.isAbsolute(pinnedRaw) ? path.resolve(pinnedRaw) : null;
      const identityModule = await runtimeModule('identity');
      const resolved = identityModule.resolveIdentity({ checkoutRoot, config: repoConfig.defaultRepoConfig(), env: resolveEnv });
      if (pinnedRoot === null || !resolved.ok) {
        if (options.bot !== undefined && botDefinitionPresence(checkoutRoot, options.bot) === 'absent') {
          return usageExit(`no bot named ${options.bot}`, io.stderr);
        }
        // An unreadable config hides the configured state root unless an installed job pins
        // it, so no state-backed check may fall back to the default root: the config gap is
        // the whole report.
        const readiness = await runtimeModule('readiness');
        const report = {
          version: 1,
          host: [{
            kind: 'host',
            reason: 'config-unreadable',
            detail: `${botsFolder(checkoutRoot)}/config.json could not be read (${config.detail ?? 'unknown error'})`,
            fix: `make ${botsFolder(checkoutRoot)}/config.json readable`,
          }],
          bots: [],
        };
        if (options.json === true) io.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
        else for (const line of readiness.formatReadiness(report)) io.stdout.write(`${line}\n`);
        return readiness.readinessExit(report);
      }
      stateRoot = pinnedRoot;
      identity = resolved.value.identity;
    }
    const readiness = await runtimeModule('readiness');
    const report = await readiness.botReadiness({
      checkoutRoot,
      stateRoot,
      identity,
      skilledTree,
      env: process.env,
      platform: process.platform,
      ...(options.bot === undefined ? {} : { botId: options.bot }),
    });
    if (options.bot !== undefined && !report.bots.some((bot) => bot.botId === options.bot)) {
      return usageExit(`no bot named ${options.bot}`, io.stderr);
    }
    if (options.json === true) {
      io.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      for (const line of readiness.formatReadiness(report)) io.stdout.write(`${line}\n`);
    }
    return readiness.readinessExit(report);
  }
  const stateRoot = stateRootModule.userStateRoot(config.value, resolveEnv);
  const input = { stateRoot, env: process.env, includeRetired: options.all === true, readOnly: parsed.readOnly === true, checkoutRoot };
  const indexFailure = (result) => {
    writeRefusal(io.stderr, rt, result, options.json === true);
    return rt.runner.EXIT_CODES.runFailure;
  };
  if (options.unregister !== undefined) {
    const result = status.unregisterIdentity({ ...input, identity: options.unregister });
    if (!result.ok) return result.reason === 'identity-invalid' ? usageExit(`--unregister takes owner/name: ${options.unregister}`, io.stderr) : indexFailure(result);
    const { identity, createdFile, hidden } = result.value;
    io.stdout.write(
      hidden === null
        ? `bots: ${identity} unregistered: its rows are hidden from status; no status index exists yet, so none were counted; nothing was deleted\n`
        : `bots: ${identity} unregistered: ${hidden} row(s) hidden from status; nothing was deleted\n`,
    );
    if (createdFile) io.stdout.write('bots: no registered-roots file existed, so this wrote the first one\n');
    return 0;
  }
  const info = options.json === true ? io.stderr : io.stdout;
  if (options.rebuild === true) {
    const built = status.rebuildStatusIndex(input);
    if (!built.ok) return indexFailure(built);
    const { runs, items, skipped } = built.value;
    info.write(`bots: rebuilt ${built.value.path}: ${runs} run row(s), ${items} item row(s)\n`);
    for (const file of skipped) io.stderr.write(`bots: ${file} did not read and was left out\n`);
  }
  const report = status.statusReport(input);
  if (!report.ok) return indexFailure(report);
  if (options.json === true) {
    // The checkout's identity and its defined bots travel with the payload, so the terminal
    // screen shows and chats with this repository's bots alone.
    const scope = status.checkoutScope(checkoutRoot, resolveEnv, stateRoot);
    // Open items in other repositories travel as counts only, so no question of theirs draws here.
    const scoped = { ...report.value, checkout: { ...scope, waitingElsewhere: status.waitingElsewhere(report.value.rows, scope.identity) } };
    io.stdout.write(`${payloadText(scoped)}\n`);
  } else {
    for (const line of status.formatStatus(report.value)) io.stdout.write(`${line}\n`);
    if (report.value.rows.length === 0) io.stdout.write(`${EMPTY_TEACHING.status}\n`);
  }
  return 0;
}

// The activity read reads the same index status builds, so it loads the status
// modules the same way and formats through the pure activity module, which keeps
// the grouping rules out of this file.
async function activityVerb(rt, parsed, checkoutRoot, resolveEnv, io = { stdout: process.stdout, stderr: process.stderr }) {
  const { options } = parsed;
  let status;
  let repoConfig;
  let stateRootModule;
  let activityModule;
  try {
    [status, repoConfig, stateRootModule, activityModule] = await Promise.all([
      runtimeModule('status'),
      runtimeModule('repo-config'),
      runtimeModule('state-root'),
      runtimeModule('activity'),
    ]);
  } catch (error) {
    io.stderr.write(`bots: the status modules did not load: ${error instanceof Error ? error.message : String(error)}\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const config = repoConfig.readRepoConfig(checkoutRoot);
  if (!config.ok) {
    writeRefusal(io.stderr, rt, config, options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  // The state root the installed jobs use, resolved under the job's environment like every other verb.
  const stateRoot = stateRootModule.userStateRoot(config.value, resolveEnv);
  const report = status.activityReport({ stateRoot, env: process.env, readOnly: parsed.readOnly === true, checkoutRoot });
  if (!report.ok) {
    writeRefusal(io.stderr, rt, report, options.json === true);
    return rt.runner.EXIT_CODES.runFailure;
  }
  if (typeof options.explain === 'string') {
    const explained = activityModule.formatExplain(report.value, options.explain);
    if (explained.length === 0) {
      io.stdout.write(`bots: no activity for ${options.explain}\n`);
      return 0;
    }
    for (const line of explained) io.stdout.write(`${line}\n`);
    return 0;
  }
  if (options.json === true) {
    io.stdout.write(`${payloadText(report.value)}\n`);
    return 0;
  }
  const lines = activityModule.formatActivity(report.value);
  if (lines.length === 0) {
    io.stdout.write('bots: no activity\n');
    return 0;
  }
  for (const line of lines) io.stdout.write(`${line}\n`);
  return 0;
}

// The run history read is a pure read over the run records, so a bot run may
// call it and no marker refuses it here.
async function runsVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const { options } = parsed;
  let runHistory;
  let repoConfig;
  let stateRootModule;
  let contract;
  try {
    [runHistory, repoConfig, stateRootModule, contract] = await Promise.all([
      runtimeModule('run-history'),
      runtimeModule('repo-config'),
      runtimeModule('state-root'),
      runtimeModule('contract'),
    ]);
  } catch (error) {
    process.stderr.write(`bots: the run history modules did not load: ${error instanceof Error ? error.message : String(error)}\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const config = repoConfig.readRepoConfig(checkoutRoot);
  if (!config.ok) {
    writeRefusal(process.stderr, rt, config, options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  // The state root the installed jobs use, resolved under the job's environment like every other verb.
  const stateRoot = stateRootModule.userStateRoot(config.value, resolveEnv);
  const history = runHistory.listRunHistory(stateRoot);
  // A record that did not read is named rather than dropped, so a short list never reads as the whole history.
  for (const file of history.skipped) process.stderr.write(`bots: ${file} did not read and was left out\n`);
  if (options.json === true) {
    process.stdout.write(`${payloadText({ version: contract.PAYLOAD_CONTRACT, runs: history.entries, skipped: history.skipped })}\n`);
    return 0;
  }
  if (history.entries.length === 0) {
    process.stdout.write('bots: no runs recorded\n');
    process.stdout.write(`${EMPTY_TEACHING.runs}\n`);
    return 0;
  }
  for (const entry of history.entries) process.stdout.write(`${runHistory.formatRunLine(entry)}\n`);
  return 0;
}

// One run's detail is a read too. Its answer is read back from the run folder and checked again
// against every stored value, so it loads the runner for that check and the rest stays light.
async function runShowVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const { options } = parsed;
  let runHistory;
  let repoConfig;
  let stateRootModule;
  let contract;
  let runner;
  let facts;
  try {
    [runHistory, repoConfig, stateRootModule, contract, runner, facts] = await Promise.all([
      runtimeModule('run-history'),
      runtimeModule('repo-config'),
      runtimeModule('state-root'),
      runtimeModule('contract'),
      runtimeModule('runner'),
      runtimeModule('question-facts'),
    ]);
  } catch (error) {
    process.stderr.write(`bots: the run history modules did not load: ${error instanceof Error ? error.message : String(error)}\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const config = repoConfig.readRepoConfig(checkoutRoot);
  if (!config.ok) {
    writeRefusal(process.stderr, rt, config, options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const stateRoot = stateRootModule.userStateRoot(config.value, resolveEnv);
  // One run is looked up in this checkout's own repository; --all widens it to every identity.
  let scope = null;
  if (options.all !== true) {
    const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree: skilledTreeFor(rt, parsed, checkoutRoot), env: resolveEnv });
    if (!context.ok) {
      writeRefusal(process.stderr, rt, context, options.json === true);
      return rt.runner.EXIT_CODES.refused;
    }
    scope = context.value.identity;
  }
  const record = runHistory.findRunRecord(stateRoot, parsed.id, scope);
  if (record === null) {
    writeRefusal(process.stderr, rt, { ok: false, reason: 'run-unknown', detail: parsed.id }, options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const answer = runner.readRunAnswer(stateRoot, record, process.env);
  const detail = runHistory.runDetail(record, answer, facts.shownChange(stateRoot, record, process.env), runHistory.sinceApprovalForRun(stateRoot, record));
  if (options.json === true) {
    process.stdout.write(`${payloadText({ version: contract.PAYLOAD_CONTRACT, run: detail })}\n`);
    return 0;
  }
  for (const line of runHistory.formatRunDetail(detail)) process.stdout.write(`${line}\n`);
  return 0;
}

// Ending a run is a write on the bot's lease folder, so it runs no form inside a bot run. The verb
// asks the run to end and waits a while for its side file to go, which says the run has closed.
// A run that died can leave its executor child working, holding the bot with nobody to end it, so
// the verb ends that child's group first, the way a timeout would have.
async function stopVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const json = parsed.options.json === true;
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree: skilledTreeFor(rt, parsed, checkoutRoot), env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  const control = await runtimeModule('run-control');
  // The document reads each ended run's exit reason from its record, where the prose reads a line.
  const runRecord = json ? await runtimeModule('run-record') : null;
  const actor = rt.actor.resolveActor({ env: process.env, scheduled: false });
  const by = actor.ok && actor.value !== null ? actor.value : 'unknown';
  const leftovers = await control.stopLeftoverChildren({ stateRoot, identity, botId: parsed.id });
  const leftoverRows = leftovers.map((leftover) => ({ runId: leftover.runId, pid: leftover.child.pid, ended: leftover.state === 'ended' }));
  const runRows = [];
  const document = () => `${JSON.stringify({ version: 1, botId: parsed.id, leftovers: leftoverRows, runs: runRows })}\n`;
  if (!json) {
    for (const leftover of leftovers) {
      process.stdout.write(
        leftover.state === 'ended'
          ? `bots: ${parsed.id} leftover child pid ${leftover.child.pid} of run ${leftover.runId} ended\n`
          : `bots: ${parsed.id} leftover child pid ${leftover.child.pid} of run ${leftover.runId} did not end; it takes no signal from this user\n`,
      );
    }
  }
  const survived = leftovers.some((leftover) => leftover.state !== 'ended');
  const asked = control.requestStop({ stateRoot, identity, botId: parsed.id, by });
  if (!asked.ok) {
    if (leftovers.length > 0) {
      if (json) process.stdout.write(document());
      return survived ? rt.runner.EXIT_CODES.runFailure : 0;
    }
    writeRefusal(process.stderr, rt, { reason: asked.reason, detail: `${parsed.id} has no run in flight` }, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const pending = new Set(asked.value.runIds);
  const until = Date.now() + STOP_WAIT_MS;
  while (pending.size > 0 && Date.now() < until) {
    const live = new Set(control.liveRunFiles(stateRoot, identity, parsed.id).map((run) => run.runId));
    for (const runId of [...pending]) {
      if (!live.has(runId)) {
        pending.delete(runId);
        if (json) {
          const read = runRecord.readRunRecord(stateRoot, identity, runId);
          runRows.push({ runId, ended: true, reason: read.ok ? read.value.record.exit.reason : null });
        } else {
          // A run that left before reading the request ended on its own reason, so the record says which.
          process.stdout.write(`${control.stopOutcomeLine(stateRoot, identity, parsed.id, runId)}\n`);
        }
      }
    }
    if (pending.size > 0) await new Promise((resolve) => setTimeout(resolve, 200));
  }
  for (const runId of pending) {
    if (json) runRows.push({ runId, ended: false, reason: null });
    else process.stdout.write(`bots: ${parsed.id} run ${runId} asked to stop; it is still ending\n`);
  }
  if (json) process.stdout.write(document());
  return survived ? rt.runner.EXIT_CODES.runFailure : 0;
}

// One operator message to a run in flight. The run is picked first and a refusal there writes nothing. Only
// a message that passes the secret load and the preparation is appended to its conversation. Only an appended
// message gets a steer line beside the lease of the picked run. A run that ends before its line lands leaves
// the message queued for its next run, under the same key the runner would queue it with.
async function steerVerb(rt, parsed, checkoutRoot, resolveEnv) {
  const json = parsed.options.json === true;
  if (parsed.options.message === undefined) return usageExit('steer needs --message <text>');
  if (parsed.options.conversation !== undefined && !rt.stateRoot.isSafeSegment(parsed.options.conversation)) return usageExit('--conversation takes a safe name');
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree: skilledTreeFor(rt, parsed, checkoutRoot), env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const resolved = rt.conversation.resolveBotAddress(checkoutRoot, parsed.id);
  if (!resolved.ok) {
    writeRefusal(process.stderr, rt, { reason: resolved.reason, detail: `${rt.conversation.cleanMessageText(parsed.id).replace(/[.\s]+$/, '')}. Name the bot by id and try again` }, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const botId = resolved.value;
  const conversationId = parsed.options.conversation ?? botId;
  const { stateRoot, identity } = context.value;
  const control = await runtimeModule('run-control');
  const picked = control.selectSteerRun({
    stateRoot,
    identity,
    botId,
    ...(parsed.options['run-id'] !== undefined ? { runId: parsed.options['run-id'] } : {}),
  });
  if (!picked.ok) {
    const prose = picked.reason === 'multiple-live-runs' ? `bots: ${botId} has several runs in flight (${picked.detail}); name one with --run-id` : picked.reason === 'no-live-run' ? `bots: no-live-run: ${botId} has no run in flight; use bots chat ${botId} --message <text> instead` : undefined;
    // The detail of the two reasons with a line of their own is a list of ids that a script splits, so the step stays in that line.
    writeRefusal(process.stderr, rt, prose === undefined ? { ...picked, detail: `${picked.detail}. Check the run and try again` } : picked, json, prose);
    return rt.runner.EXIT_CODES.refused;
  }
  const run = picked.value;
  if (control.pendingSteerCount(run.leasePath, run.runId) >= control.STEER_PENDING_CAP) {
    writeRefusal(process.stderr, rt, { reason: 'steer-queue-full', detail: `${control.STEER_PENDING_CAP} steer lines already wait for run ${run.runId}, so use chat send instead` }, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const known = rt.dispatch.collectAllKnownSecrets(process.env, checkoutRoot, stateRoot, identity);
  if (!known.ok) {
    writeRefusal(process.stderr, rt, { ...known, detail: `${known.detail ?? known.reason}. Restore the secret store and try again` }, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const actor = rt.actor.resolveActor({ env: process.env, scheduled: false });
  const by = actor.ok && actor.value !== null ? actor.value : 'unknown';
  const rawText = parsed.options.message === '-' ? readStdinText() : parsed.options.message;
  const prepared = rt.conversation.prepareHumanMessage({
    checkoutRoot,
    stateRoot,
    identity,
    conversationId,
    defaultBot: botId,
    text: rawText,
    by,
    known: known.value,
    stamp: rt.runner.newRunId(),
  });
  if (!prepared.ok) {
    if (prepared.reason === 'message-empty') return usageExit('steer needs a message');
    if (prepared.reason === 'address-without-message') return usageExit(`steer needs a message after ${prepared.detail}`);
    const step = prepared.reason === 'body-secret' ? 'Remove the secret value and try again' : prepared.reason === 'bot-unknown' || prepared.reason === 'alias-ambiguous' ? 'Name the bot by id and try again' : prepared.reason === 'prompt-over-budget' ? 'Send a shorter message and try again' : 'Check the message and try again';
    writeRefusal(process.stderr, rt, { ...prepared, detail: `${prepared.detail ?? prepared.reason}. ${step}` }, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { path: conversationPath, message } = prepared.value;
  if (prepared.value.botId !== botId) {
    writeRefusal(process.stderr, rt, { reason: 'steer-address-mismatch', detail: `the message addresses ${prepared.value.botId}, not ${botId}, so use bots steer ${prepared.value.botId} --message <text>${parsed.options.conversation === undefined ? '' : ` --conversation ${conversationId}`} instead` }, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const appended = rt.conversation.appendMessage(conversationPath, message);
  if (!appended.ok) {
    writeRefusal(process.stderr, rt, appended, json);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const mode = parsed.options['follow-up'] === true ? 'followUp' : 'steer';
  const queueFallback = () => rt.queue.enqueueFromCheckout(checkoutRoot, {
    kind: 'run',
    workflowId: botId,
    source: rt.conversation.CHAT_SOURCE,
    eventId: message.id,
    prompt: message.text,
    origin: `conversation ${conversationId}`,
    conversationId,
  }, resolveEnv);
  let queuedForNextRun = false;
  const written = control.appendSteerRequest(run.leasePath, {
    runId: run.runId,
    messageId: message.id,
    mode,
    text: message.text,
    conversationId,
    at: message.at,
  });
  if (!written.ok) {
    const queued = queueFallback();
    if (!queued.ok) {
      writeRefusal(process.stderr, rt, queued, json);
      return rt.runner.EXIT_CODES.runFailure;
    }
    queuedForNextRun = true;
  } else {
    // The run may have ended between the pick and the line. It is read again now, and a run that is gone
    // with no acknowledgment naming this message leaves the same fallback queued here.
    const stillLive = control.liveRunFiles(stateRoot, identity, botId).some((live) => live.runId === run.runId);
    const acknowledged = control.readSteerAcks(run.leasePath).some((ack) => ack.messageId === message.id);
    if (!stillLive && !acknowledged) {
      const queued = queueFallback();
      if (!queued.ok) {
        writeRefusal(process.stderr, rt, queued, json);
        return rt.runner.EXIT_CODES.runFailure;
      }
      queuedForNextRun = true;
    }
  }
  if (json) {
    process.stdout.write(`${JSON.stringify({ version: 1, ok: true, botId, runId: run.runId, messageId: message.id, mode, conversationId, queuedForNextRun })}\n`);
  } else if (queuedForNextRun) {
    process.stdout.write(`bots: ${botId} run ${run.runId} ended before the steer landed; ${message.id} is queued for its next run\n`);
  } else {
    process.stdout.write(`bots: ${botId} run ${run.runId} steered: ${message.id}\n`);
  }
  return rt.runner.EXIT_CODES.completed;
}

// The routine read loads the definition, routine and routine-state modules
// itself, so a routine that does not read can only break this verb. It reads
// the state root and never creates one: a bot with no state yet is a bot whose
// routine has not run, which is a row and not an error.
async function routinesVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv, io = { stdout: process.stdout, stderr: process.stderr }) {
  const { options } = parsed;
  const fs = require('node:fs');
  let definition;
  let routineModule;
  let routineState;
  let contract;
  let status;
  let slotAccounting;
  try {
    [definition, routineModule, routineState, contract, status, slotAccounting] = await Promise.all([
      runtimeModule('definition'),
      runtimeModule('routine'),
      runtimeModule('routine-state'),
      runtimeModule('contract'),
      runtimeModule('status'),
      runtimeModule('slot-accounting'),
    ]);
  } catch (error) {
    io.stderr.write(`bots: the routine modules did not load: ${error instanceof Error ? error.message : String(error)}\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(io.stderr, rt, context, options.json === true);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  let names;
  try {
    names = fs.readdirSync(path.join(checkoutRoot, botsFolder(checkoutRoot)));
  } catch {
    names = [];
  }
  const botIds = names.filter((name) => fs.existsSync(rt.runner.definitionPath(checkoutRoot, name))).sort();
  const rows = [];
  let readFailed = false;
  const damagedIds = new Set();
  for (const botId of botIds) {
    const read = definition.readDefinition(rt.runner.definitionPath(checkoutRoot, botId));
    if (!read.ok) {
      io.stderr.write(`bots: read failed: ${botId} BOT.md: ${read.reason}\n`);
      readFailed = true;
      continue;
    }
    const routine = read.value.routine;
    if (routine === null) continue;
    // A damaged file reads as every field null, so its row shows the switches
    // alone and never claims an outcome was reached.
    const { state, damaged } = routineState.readRoutineState(stateRoot, identity, botId);
    if (damaged) {
      io.stderr.write(`bots: read failed: routine state ${botId}\n`);
      readFailed = true;
      damagedIds.add(botId);
    }
    const fire = slotAccounting.readLastFire(stateRoot, identity, botId);
    // Only a cron start has a schedule, so every other start has no next fire rather than a guess.
    const next = routine.starts[0]?.kind === 'cron'
      ? status.routineNextFire(stateRoot, identity, botId, new Date(), fire === null ? null : new Date(fire.lastFire.firedAt))
      : null;
    rows.push({
      botId,
      what: routine.what,
      starts: routine.starts.map((start) => ({ ...start, summary: routineModule.describeStart(start) })),
      does: routine.does,
      until: routine.until,
      untilMetAt: state.untilMetAt,
      failureStreak: 0,
      nextFireAt: next === null ? null : next.toISOString(),
      // A last run missing any of its three keys reads as null, so one damaged file never breaks the payload.
      lastRun: state.lastRunId === null || state.lastRunAt === null || state.lastRunOutcome === null ? null : { runId: state.lastRunId, at: state.lastRunAt, outcome: state.lastRunOutcome },
      lastFire: fire === null ? null : fire.lastFire,
      missed: fire === null ? null : fire.missed,
      switch: routineState.routineSwitch(stateRoot, identity, botId, state),
    });
  }
  // The streak of every routine comes from one listing of the records folder.
  const streaks = routineState.failureStreaks(stateRoot, identity, rows.map((row) => row.botId), context.value.config.fatigueThreshold);
  for (const row of rows) row.failureStreak = streaks.get(row.botId) ?? 0;
  if (options.json === true) {
    io.stdout.write(`${payloadText({ version: contract.PAYLOAD_CONTRACT, routines: rows })}\n`);
    return 0;
  }
  // A read that failed is not an empty list, so the empty line is printed only when every read worked.
  if (rows.length === 0) {
    if (!readFailed) {
      io.stdout.write('bots: no routines\n');
      io.stdout.write(`${EMPTY_TEACHING.routines}\n`);
    }
    return 0;
  }
  for (const row of rows) {
    const fields = [row.botId, row.what, row.starts[0].summary ?? '-', row.does, row.until ?? '-', damagedIds.has(row.botId) ? 'unknown' : (row.untilMetAt ?? '-'), row.switch, `streak ${row.failureStreak}`];
    io.stdout.write(`${fields.join('\t')}\n`);
  }
  return 0;
}

// The screen verb loads no runtime, so it reads the skilledTree key straight from the repository
// config. A config that does not read or a key that is not a non-empty string leaves the default,
// because every verb that loads the runtime refuses such a config by name.
function configuredSkilledTree(checkoutRoot) {
  try {
    const raw = JSON.parse(require('node:fs').readFileSync(path.join(checkoutRoot, botsFolder(checkoutRoot), 'config.json'), 'utf8'));
    const tree = raw !== null && typeof raw === 'object' ? raw.skilledTree : undefined;
    return typeof tree === 'string' && tree.trim() !== '' ? path.resolve(checkoutRoot, tree) : undefined;
  } catch {
    return undefined;
  }
}

// The definition checker the workflow check runs. The verb spawns it and keeps the workflow lines,
// so there is one checker and the verb writes nothing.
const WORKFLOW_CHECKER = path.resolve(__dirname, '..', 'skills', 'system-skilled-bots', 'scripts', 'bot-check.cjs');
// The ids a workflow file prints under: its parse line, its step line, its chain line and each
// workflow.<reason>.
const WORKFLOW_LINE = /^(PASS|FAIL|WARN|INFO): (workflow|workflow-steps|workflow-chain|workflow\.[a-z-]+): ([\s\S]*)$/;
const CHECKER_LINE = /^(PASS|FAIL|WARN|INFO): ([\w.-]+): ([\s\S]*)$/;

/**
 * Check the workflow files under bots/ and print only their lines. Exit 0 when none fails, 1 when
 * one fails and 2 when the checker cannot finish, with its own id as the reason.
 *
 * @param {Object} parsed - The parsed arguments
 * @returns {number} The exit code
 */
function workflowVerb(parsed) {
  const checkoutRoot = checkoutRootFrom(parsed.options.repo);
  const json = parsed.options.json === true;
  const run = spawnSync(process.execPath, [WORKFLOW_CHECKER, checkoutRoot], { encoding: 'utf8', env: process.env });
  const lines = (run.stdout || '').split('\n').filter((line) => line !== '');
  if (run.status !== 0 && run.status !== 1) {
    const last = [...lines].reverse().find((line) => line.startsWith('FAIL: '));
    const match = last === undefined ? null : CHECKER_LINE.exec(last);
    const reason = match === null ? 'checker-error' : match[2];
    const detail = match === null ? (run.error ? run.error.message : `checker exit ${String(run.status)}`) : match[3];
    process.stderr.write(json ? `${JSON.stringify({ version: 1, reason, class: null, detail })}\n` : `bots: ${reason}: ${detail}\n`);
    return 2;
  }
  const findings = lines
    .map((line) => WORKFLOW_LINE.exec(line))
    .filter((match) => match !== null)
    .map((match) => ({ status: match[1], id: match[2], message: match[3] }));
  if (json) {
    process.stdout.write(`${JSON.stringify({ version: 1, findings }, null, 2)}\n`);
  } else if (findings.length === 0) {
    process.stdout.write('INFO: workflow: no bots/<workflow-id>.workflow.yaml file to check\n');
  } else {
    for (const finding of findings) process.stdout.write(`${finding.status}: ${finding.id}: ${finding.message}\n`);
  }
  return findings.some((finding) => finding.status === 'FAIL') ? 1 : 0;
}

/**
 * Approve one workflow file by its sha256 under the state root, so the drain follows its chain
 * until the file changes. The state root and identity resolve under the drain job's environment,
 * the same one the drain reads the approval from.
 *
 * @param {Object} rt - The loaded runtime
 * @param {Object} parsed - The parsed arguments
 * @param {string} checkoutRoot - The repository the workflow file is read from
 * @param {string} skilledTree - The Skilled tree the runtime resolves under
 * @param {Object} resolveEnv - The environment the drain job runs with
 * @returns {number} The exit code
 */
function workflowApproveVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  const json = parsed.options.json === true;
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  const workflowId = parsed.args[1];
  const result = rt.installer.approveWorkflow({ stateRoot, identity, checkoutRoot, workflowId });
  if (!result.ok) {
    writeRefusal(process.stderr, rt, result, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { digest } = result.value;
  process.stdout.write(json ? `${JSON.stringify({ version: 1, workflowId, digest })}\n` : `bots: approved workflow ${workflowId} ${digest}\n`);
  return 0;
}

/**
 * Offer to build the screen when its binary is missing, at a terminal only.
 *
 * The build is the command bots setup offers, so one typed yes builds it here too. Inside a bot run
 * or without a tty nothing is offered, because nobody there can answer, and the caller keeps its
 * ui-not-built refusal. A cargo that is not on PATH leaves no build to offer.
 *
 * @param {Object} io - The binary and manifest paths, the env, the tty flag, the streams, the reader and the runner
 * @returns {boolean} True only when the build ran, exited 0 and left the binary in place
 */
function uiBuildOffer(io) {
  if (isBotChild(io.env) || io.tty !== true) return false;
  const { findOnPath } = require(SETUP_BOOTSTRAP);
  const cargo = findOnPath('cargo', io.env);
  if (cargo === null) return false;
  const command = `cargo build --release --locked --manifest-path ${io.manifest}`;
  if (!confirmChange([command], { stdout: io.stdout, stderr: io.stderr, readLine: io.readLine ?? readTerminalLine })) return false;
  // The build takes minutes and prints its progress, so it runs attached to the terminal.
  const run = io.run ?? ((argv) => spawnSync(argv[0], argv.slice(1), { stdio: 'inherit', env: io.env }).status);
  const status = run([cargo, 'build', '--release', '--locked', '--manifest-path', io.manifest]);
  return status === 0 && require('node:fs').existsSync(io.bin);
}

// Where a release of the prebuilt screen lives: one tag per payload contract, so a download can
// never fetch a binary built for another contract. BOTS_UI_RELEASE_URL names a mirror or, for a
// test, a folder on disk.
// The attestation names the repository as GitHub calls it today, and an old name does not match it.
const UI_RELEASE_REPO = 'MichelKerkmeester/skilled_harness-for-spec-driven-loops';
const UI_RELEASE_BASE = `https://github.com/${UI_RELEASE_REPO}/releases/download`;
// Only a binary this workflow built and attested from the main branch is installed.
const UI_RELEASE_SIGNER = `${UI_RELEASE_REPO}/.github/workflows/bots-ui-release.yml`;
const UI_RELEASE_REF = 'refs/heads/main';

/**
 * Download the prebuilt screen after one typed yes, at a terminal only.
 *
 * The release script fetches the manifest and this machine's binary, and installs the binary at
 * the path the verb starts only when the release speaks this CLI's contract, its SHA-256 matches
 * the manifest, which catches corruption, and gh attestation verify ties it to a build of the
 * release workflow, which the manifest alone cannot. A no, a missing terminal, a bot run, a
 * machine no release carries, a missing gh or a failed attestation installs nothing.
 *
 * @param {Object} io - The binary path, the env, the tty flag, the machine, the contract, the release base, the streams, the reader and, for tests, the attestation check or the gh path
 * @returns {Promise<number>} 0 once the verified binary is in place, 4 on any refusal
 */
async function uiDownloadOffer(io) {
  const release = require(path.join(__dirname, '..', 'skills', 'system-skilled-bots', 'app', 'scripts', 'bots-ui-release.cjs'));
  const refuse = (reason, detail) => {
    io.stderr.write(`bots: ${reason}: ${detail}\n`);
    return 4;
  };
  if (isBotChild(io.env)) return refuse('ui-download-needs-terminal', 'a bot run cannot answer the typed yes; nothing downloaded');
  if (io.tty !== true) return refuse('ui-download-needs-terminal', 'run bots ui --download at a terminal, where you can type yes; nothing downloaded');
  const target = release.releaseTarget(io.platform, io.arch);
  if (target === null) return refuse('ui-release-target-missing', `no prebuilt screen for ${io.platform} ${io.arch}; build it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml`);
  const base = io.base;
  const commands = [
    `download ${base}/${release.MANIFEST_NAME} and ${base}/${release.assetName(target)}`,
    `check its SHA-256 against the manifest and its contract against ${io.contract}`,
    `check its build attestation with gh attestation verify --repo ${UI_RELEASE_REPO} --signer-workflow ${UI_RELEASE_SIGNER} --source-ref ${UI_RELEASE_REF}`,
    `install it at ${io.bin}`,
  ];
  if (!confirmChange(commands, { stdout: io.stdout, stderr: io.stderr, readLine: io.readLine ?? readTerminalLine })) {
    return refuse('ui-download-declined', 'nothing downloaded');
  }
  const attest = typeof io.attest === 'function' ? io.attest : release.ghAttestationVerifier({ repo: UI_RELEASE_REPO, signerWorkflow: UI_RELEASE_SIGNER, sourceRef: UI_RELEASE_REF, gh: io.gh });
  const done = await release.downloadAndVerify({ base, target, contract: io.contract, dest: io.bin, attest });
  if (!done.ok) return refuse(done.reason, `${done.detail}; nothing installed`);
  io.stdout.write(`bots: bots-ui ${done.value.version} (contract ${io.contract}, ${target}) verified sha256 ${done.value.sha256}, installed at ${done.value.path}\n`);
  return 0;
}

/**
 * Carry out the window plan the runtime's ui-window module made.
 *
 * A window opens as a detached child with no shell, so this process can exit while the screen
 * stays up, and the marker in its env keeps the bots ui inside the window in place. Nothing says
 * a window opened until the child has started, and for a launcher until it has exited 0, because
 * a launcher that macOS refuses, such as osascript without the Automation permission, exits
 * non-zero with no window. A named terminal that is not installed is a usage error that names
 * the ones found.
 *
 * @param {Object} io - The plan, the env the window inherits, the spawn and the error stream
 * @returns {Promise<number|null>} 0 once a window opened, 1 when it did not, 2 for a missing
 *   terminal, null to run in place
 */
async function uiOpenWindow(io) {
  const { plan } = io;
  if (plan.kind === 'in-place') return null;
  if (plan.kind === 'not-installed') {
    const found = plan.found.length === 0 ? 'no terminal' : plan.found.join(', ');
    io.stderr.write(`bots: ui-terminal-missing: ${plan.terminal} is not installed; found ${found}\n`);
    return 2;
  }
  const child = io.spawn(plan.argv[0], plan.argv.slice(1), {
    detached: true,
    stdio: ['ignore', 'ignore', plan.launcher ? 'pipe' : 'ignore'],
    env: { ...io.env, BOTS_UI_WINDOW: '1' },
  });
  let said = '';
  if (plan.launcher) child.stderr.on('data', (chunk) => { said += chunk.toString(); });
  // The exit is listened for before the start is awaited, so a launcher that exits at once is
  // not missed.
  const exited = new Promise((resolve) => child.once('exit', (exitCode) => resolve(exitCode)));
  const started = await new Promise((resolve) => {
    child.once('error', (error) => resolve(error));
    child.once('spawn', () => resolve(null));
  });
  if (started !== null) {
    io.stderr.write(`bots: ui-window-failed: ${plan.terminal} did not start: ${started.message}\n`);
    return 1;
  }
  if (plan.launcher) {
    const code = await exited;
    if (code !== 0) {
      const reason = said.trim().split('\n')[0];
      io.stderr.write(`bots: ui-window-failed: ${plan.terminal} did not open a window: ${plan.argv[0]} exited ${code}${reason === '' ? '' : `: ${reason}`}\n`);
      return 1;
    }
  }
  child.unref();
  return 0;
}

// The screen is a separate binary, so this verb resolves it, refuses when it is
// missing or speaks another payload contract, and only then hands over the
// terminal. It never loads the runtime: a screen that cannot start must not
// depend on the modules a run needs. The one runtime module it reads, the window
// pick, needs only Node's own modules.
async function uiVerb(parsed) {
  const fs = require('node:fs');
  const checkoutRoot = checkoutRootFrom(parsed.options.repo);
  const skilledTree = path.resolve(parsed.options['skilled-tree'] || configuredSkilledTree(checkoutRoot) || DEFAULT_SKILLED_TREE);
  // The supported setting names a binary outside the checkout, as the image installs one beside
  // the tools. BOTS_UI_BIN stays as the older seam tests hand a stand-in through.
  const fromSupportedSetting = typeof process.env.BOTS_UI_BINARY === 'string' && process.env.BOTS_UI_BINARY !== '';
  const override = fromSupportedSetting ? process.env.BOTS_UI_BINARY : process.env.BOTS_UI_BIN;
  let bin;
  if (typeof override === 'string' && override !== '') {
    bin = path.resolve(override);
  } else {
    const crateDir = path.join(skilledTree, '.skilled', 'skills', 'system-skilled-bots', 'app');
    if (!fs.existsSync(crateDir)) {
      process.stderr.write(`bots: ui-unavailable: no .skilled/skills/system-skilled-bots/app in ${skilledTree}. The screen ships only in a source checkout, so build it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml. Meanwhile bots list and bots show <bot> show the same data\n`);
      return 4;
    }
    bin = path.join(crateDir, 'target', 'release', 'bots-ui');
    const notBuilt = `bots: ui-not-built: no bots-ui binary at ${bin}. Build it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml, or download the checked release for macOS or Linux with bots ui --download. Meanwhile bots list and bots show <bot> show the same data\n`;
    // A version ask reads the binary that lies there and opens nothing, so it never takes a download or build offer.
    if (parsed.options.version === true) {
      if (!fs.existsSync(bin)) {
        process.stderr.write(notBuilt);
        return 4;
      }
    } else if (parsed.options.download === true) {
      const releaseBase = process.env.BOTS_UI_RELEASE_URL;
      return uiDownloadOffer({
        bin,
        env: process.env,
        tty: process.stdin.isTTY === true,
        platform: process.platform,
        arch: process.arch,
        contract: await readPayloadContract(),
        base: typeof releaseBase === 'string' && releaseBase !== '' ? releaseBase : `${UI_RELEASE_BASE}/bots-ui-contract-${await readPayloadContract()}`,
        stdout: process.stdout,
        stderr: process.stderr,
      });
    } else if (!fs.existsSync(bin)) {
      const built = uiBuildOffer({
        bin,
        manifest: path.join(crateDir, 'Cargo.toml'),
        env: process.env,
        tty: process.stdin.isTTY === true,
        stdout: process.stdout,
        stderr: process.stderr,
      });
      if (!built) {
        process.stderr.write(notBuilt);
        return 4;
      }
    }
  }
  const contract = await readPayloadContract();
  const version = spawnSync(bin, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000 });
  const firstLine = typeof version.stdout === 'string' ? version.stdout.split('\n')[0] : '';
  const match = /\scontract (\d+)\s*$/.exec(firstLine);
  const speaks = version.error !== undefined || firstLine === '' || match === null ? 'unknown' : match[1];
  if (speaks !== String(contract)) {
    // The remedy follows where the binary came from, because the image holds no Rust toolchain and its files belong to root.
    const remedy = fromSupportedSetting
      ? 'Rebuild the image with docker compose build, or point BOTS_UI_BINARY at a matching binary'
      : 'Rebuild it with cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml';
    process.stderr.write(`bots: ui-contract-mismatch: ${bin} speaks contract ${speaks}, this verb speaks contract ${contract}. ${remedy}\n`);
    return 4;
  }
  // A version ask prints the line the contract check just read and opens nothing.
  if (parsed.options.version === true) {
    process.stdout.write(`${firstLine}\n`);
    return 0;
  }
  // The flags this command line chose, which a window's own bots ui is given again.
  const chosen = [];
  if (parsed.options.ascii === true) chosen.push('--ascii');
  if (parsed.options.bell === true) chosen.push('--bell');
  if (parsed.options['bell-failed'] === true) chosen.push('--bell-failed');
  // The screen captures the mouse by default, so only the way out travels; `--mouse` is the
  // default already and is accepted for the scripts that still pass it.
  if (parsed.options['no-mouse'] === true) chosen.push('--no-mouse');
  if (parsed.options['no-motion'] === true) chosen.push('--no-motion');
  if (parsed.options.theme === REMOVED_THEME) {
    process.stderr.write(`bots: ${REMOVED_THEME_NOTICE}\n`);
    chosen.push('--theme', 'dark');
  } else if (typeof parsed.options.theme === 'string') {
    chosen.push('--theme', parsed.options.theme);
  }
  if (parsed.options.terminal !== 'here') {
    registerLoader();
    const { planWindow } = await runtimeModule('ui-window');
    const plan = planWindow({
      platform: process.platform,
      env: process.env,
      stdinTty: process.stdin.isTTY === true,
      stdoutTty: process.stdout.isTTY === true,
      terminal: parsed.options.terminal,
      home: require('node:os').homedir(),
      exists: (target) => fs.existsSync(target),
      inner: [process.execPath, __filename, 'ui', '--repo', checkoutRoot, '--skilled-tree', skilledTree, ...chosen],
    });
    const opened = await uiOpenWindow({ plan, env: process.env, spawn: require('node:child_process').spawn, stderr: process.stderr });
    if (opened !== null) {
      if (opened === 0) process.stdout.write(`bots: opened the screen in a new ${plan.terminal} window\n`);
      return opened;
    }
  }
  // The binary reads NO_COLOR and TERM itself as well, and the flags carry the
  // choices made on this command line.
  const args = ['--repo', checkoutRoot, '--skilled-tree', skilledTree];
  const noColor = process.env.NO_COLOR;
  if (typeof noColor === 'string' && noColor !== '') args.push('--mono');
  args.push(...chosen);
  if (parsed.options['nerd-font'] === true) args.push('--nerd-font');
  const run = spawnSync(bin, args, { stdio: 'inherit' });
  if (run.error) {
    process.stderr.write(`bots: ui did not start: ${run.error.message}\n`);
    return 1;
  }
  if (run.signal) return 128 + require('node:os').constants.signals[run.signal];
  return run.status;
}

// ─────────────────────────────────────────────────────────────────────────────
// 12. MAIN
// ─────────────────────────────────────────────────────────────────────────────

function describeOutcome(id, outcome) {
  switch (outcome.kind) {
    case 'completed':
      return `bots: ${id} run ${outcome.runId} completed`;
    case 'failed':
      return `bots: ${id} run ${outcome.runId} failed: ${outcome.reason} (class ${outcome.class ?? 'none'})`;
    case 'awaiting-decision':
      return `bots: ${id} run ${outcome.runId} is waiting on a decision: item ${outcome.itemId}. See bots inbox.`;
    case 'refused': {
      if (outcome.cause === 'identity-unknown' || outcome.cause === 'identity-mismatch' || (outcome.cause === 'run-folder-refused' && outcome.detail === 'skilled-tree-is-worktree')) {
        return describeRefusal({ reason: outcome.cause, detail: outcome.detail });
      }
      const detail = outcome.detail ? `: ${outcome.detail}` : '';
      return `bots: ${id} refused before dispatch (${outcome.cause})${detail}`;
    }
    default:
      return `bots: ${id} ended`;
  }
}

/**
 * The one document bots run --json prints: the outcome the prose line describes, with its exit.
 *
 * A refused run carries its cause as the reason, with the class the refusal taxonomy gives it; a
 * failed run carries its failure reason and class.
 *
 * @param {Object} rt - The loaded runtime
 * @param {string} botId - The bot that ran
 * @param {Object} outcome - The runner's outcome
 * @returns {Object} The run document
 */
function runDocument(rt, botId, outcome) {
  const refused = outcome.kind === 'refused' ? refusalObject(rt, { reason: outcome.cause, detail: outcome.detail }) : null;
  return {
    version: 1,
    botId,
    kind: outcome.kind,
    exit: rt.runner.exitCodeFor(outcome),
    runId: outcome.runId ?? null,
    reason: outcome.kind === 'failed' ? outcome.reason : refused?.reason ?? null,
    class: outcome.kind === 'failed' ? outcome.class ?? null : refused?.class ?? null,
    detail: refused?.detail ?? null,
    itemId: outcome.itemId ?? null,
  };
}

/**
 * Run one bot's acceptance stub once, after naming what the run costs.
 *
 * The stub is the author's own statement of what a run of their bot should
 * produce, and it is run only when an operator names it: this is the one path
 * that reads the file, so no schedule, drain, chain or checker starts a stub
 * run. Without --yes the cost line is the whole answer, so a run that could
 * bill is never started by accident.
 *
 * @param {Object} rt - The loaded runtime
 * @param {Object} parsed - The parsed verb, with the bot id in parsed.id
 * @param {string} checkoutRoot - The checkout that holds bots/
 * @param {string} skilledTree - The Skilled tree whose state the run writes
 * @param {Object} resolveEnv - The environment identity and the state root resolve under
 * @returns {Promise<number>} The exit code: 0 for a pass, 1 for a fail, 2 for a refusal
 */
async function acceptanceRunVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  const botId = parsed.id;
  const botDir = path.join(checkoutRoot, botsFolder(checkoutRoot), botId);
  const [definition, acceptance, runCost] = await Promise.all([
    runtimeModule('definition'),
    runtimeModule('acceptance'),
    runtimeModule('run-cost'),
  ]);

  const read = acceptance.readAcceptance(botDir);
  if (!read.ok) {
    process.stderr.write(`REFUSED: ${read.reason}${read.detail === undefined ? '' : `: ${read.detail}`}\n`);
    return rt.runner.EXIT_CODES.usage;
  }

  // The cost line names the kind the bot will run on and who pays for it. A gateway run always
  // bills metered through the gateway against its maxCostUsd cap; a direct bot's basis is read
  // from the host environment it runs in.
  const known = definition.readDefinition(path.join(botDir, 'BOT.md'));
  const kind = known.ok ? known.value.runtime.kind : null;
  let billing;
  if (known.ok && known.value.gateway === true) {
    const cap = known.value.budget.maxCostUsd;
    billing = `metered through the gateway (maxCostUsd ${cap === undefined ? 'none' : cap})`;
  } else {
    billing = kind === null ? 'unknown' : runCost.billingBasis(kind, process.env);
  }
  process.stdout.write(`COST: ${botId} runs once on ${kind ?? 'a runtime that does not read'}; the run bills as ${billing}\n`);
  if (parsed.options.yes !== true) {
    process.stderr.write('REFUSED: acceptance-needs-yes\n');
    return rt.runner.EXIT_CODES.usage;
  }

  const outcome = await rt.runner.runBot({
    checkoutRoot,
    skilledTree,
    botId,
    env: process.env,
    resolveEnv,
    actor: parsed.options.as === undefined ? undefined : parsed.options.as.trim(),
    request: { kind: 'manual', ...(read.value.prompt === null ? {} : { prompt: read.value.prompt }) },
    onApprovalOverDrift: (files) => process.stderr.write(`bots: ${botId} approved over drift: ${files.join(', ')} changed since the last approval\n`),
  });
  // A run that never dispatched says why before the verdict does, so a fail line is not the only
  // trace of a refusal.
  if (outcome.kind === 'refused' || outcome.kind === 'failed') process.stderr.write(`${describeOutcome(botId, outcome)}\n`);

  const verdict = acceptance.judgeAcceptance(read.value, {
    kind: outcome.kind,
    answer: outcome.kind === 'completed' ? outcome.answer : null,
  });
  if (!verdict.ok) {
    process.stdout.write(`ACCEPTANCE: FAIL ${botId}: ${verdict.cause}\n`);
    return rt.runner.EXIT_CODES.runFailure;
  }
  process.stdout.write(`ACCEPTANCE: PASS ${botId}\n`);
  return rt.runner.EXIT_CODES.completed;
}

/** Read one line of stdin, so a pairing token never rides in argv. */
function readStdinLine() {
  return new Promise((resolveLine) => {
    let text = '';
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      process.stdin.pause();
      resolveLine(text.split(/\r?\n/)[0].trim());
    };
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      text += chunk;
      if (text.includes('\n')) finish();
    });
    process.stdin.on('end', finish);
    process.stdin.resume();
  });
}

/** Pair this machine with the shared state service, or run the kept-alive bridge loop. */
async function bridgeVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  const json = parsed.options.json === true;
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const bridge = await runtimeModule('bridge');
  if (parsed.args[0] === 'register') {
    if (process.stdin.isTTY === true) process.stderr.write('Pairing token: ');
    const pairingToken = await readStdinLine();
    const registered = await bridge.registerBridge({
      url: parsed.id,
      pairingToken,
      stateRoot: context.value.stateRoot,
      identity: context.value.identity,
      env: process.env,
    });
    if (!registered.ok) {
      writeRefusal(process.stderr, rt, registered, json);
      return rt.runner.EXIT_CODES.refused;
    }
    if (json) process.stdout.write(`${JSON.stringify({ version: 1, ok: true, host: registered.value.host })}\n`);
    else process.stdout.write(`bots: bridge registered as ${registered.value.host}\n`);
    return 0;
  }
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  try {
    const outcome = await bridge.runBridge({
      checkoutRoot,
      skilledTree,
      stateRoot: context.value.stateRoot,
      identity: context.value.identity,
      env: process.env,
      once: parsed.options.once === true,
      signal: controller.signal,
      onEvent: (event) => {
        if (json || event.type !== 'ran') return;
        process.stdout.write(`bots: bridge ran ${event.botId} (${event.runId})\n`);
      },
    });
    if (!outcome.ok) {
      writeRefusal(process.stderr, rt, outcome, json);
      return rt.runner.EXIT_CODES.refused;
    }
    if (parsed.options.once === true && outcome.value.runs === 0) {
      if (json) process.stdout.write(`${JSON.stringify({ version: 1, ok: true, ran: 0 })}\n`);
      else process.stdout.write('bots: no ready runs\n');
    }
    return 0;
  } finally {
    process.off('SIGTERM', stop);
    process.off('SIGINT', stop);
  }
}

/**
 * Back up a running host and give its role back. The encrypted bytes own standard output when the
 * file is a dash, so every word of this verb, the --json document included, then goes to standard error.
 */
async function nightlyBackup(rt, backup, { stateRoot, file, publicKey, json }) {
  // Only the serve process can hold jobs and give the role back after a crash. Under launchd or
  // systemd a killed backup would leave the host on standby.
  if (process.env.SKILLED_BOTS_SCHEDULER !== 'serve') {
    writeRefusal(process.stderr, rt, { ok: false, reason: 'backup-needs-serve', detail: '--give-role-back works only where bots host serve runs the jobs, as in the Docker image; elsewhere run bots host role standby, bots host backup and bots host role active' }, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const isStream = file === '-';
  const { serveConfigHome } = await runtimeModule('serve-seams');
  // Node writes to a stdout pipe in one blocking call, and a reader that went silent would then hang
  // this process for good. A socket on the same descriptor does not block, so the time limit works.
  const stdoutInfo = isStream ? require('node:fs').fstatSync(1) : null;
  const pipe = stdoutInfo !== null && (stdoutInfo.isFIFO() || stdoutInfo.isSocket()) ? new (require('node:net').Socket)({ fd: 1, readable: false, writable: true }) : null;
  const result = await backup.createNightlyBackup({
    stateRoot,
    file: isStream ? null : file,
    ...(isStream ? { stream: pipe ?? process.stdout } : {}),
    publicKey,
    configHome: serveConfigHome({ env: process.env }),
  });
  pipe?.destroy();
  if (!result.ok) {
    writeRefusal(process.stderr, rt, result, json);
    return result.reason === backup.BACKUP_BUSY ? backup.BACKUP_BUSY_EXIT : rt.runner.EXIT_CODES.refused;
  }
  const { bytes, files, sha256, role } = result.value;
  const out = isStream ? process.stderr : process.stdout;
  if (json) out.write(`${JSON.stringify({ version: 1, ok: true, ...result.value })}\n`);
  // server-vault.sh reads the length and the checksum from this line.
  else if (isStream) out.write(`bots: backup streamed, ${bytes} bytes, sha256 ${sha256}\n`);
  else out.write(`bots: backup written to ${result.value.file} (${bytes} bytes, ${files} files), host role ${role}\n`);
  return 0;
}

/**
 * Print this host's name and role, set its role, or redeploy drifted bots.
 * The host file lives under the state root the installed jobs resolve, so
 * these verbs never write into a checkout.
 */
async function hostVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) {
  const sub = parsed.args[0];
  const json = parsed.options.json === true;
  if (sub === 'backup' || sub === 'restore') {
    const config = rt.repoConfig.readRepoConfig(checkoutRoot);
    if (!config.ok) {
      writeRefusal(process.stderr, rt, config, json);
      return rt.runner.EXIT_CODES.refused;
    }
    const stateRoot = rt.stateRoot.userStateRoot(config.value, resolveEnv);
    if (rt.stateRoot.hostFileInsideCheckout(stateRoot, checkoutRoot)) {
      writeRefusal(process.stderr, rt, { ok: false, reason: 'host-file-in-checkout', detail: `refusing to use ${rt.stateRoot.hostFile(stateRoot)} inside the checkout ${checkoutRoot}` }, json);
      return rt.runner.EXIT_CODES.refused;
    }
    const backup = await runtimeModule('host-backup');
    const file = parsed.args[1];
    if (parsed.options['give-role-back'] === true) return nightlyBackup(rt, backup, { stateRoot, file, publicKey: parsed.options.recipient ?? parsed.options['public-key'], json });
    const result = sub === 'backup'
      ? await backup.createBackup({ stateRoot, file, publicKey: parsed.options.recipient ?? parsed.options['public-key'] })
      : await backup.restoreBackup({ stateRoot, file, privateKeyFile: parsed.options['private-key'] ?? parsed.options.identity });
    if (!result.ok) {
      writeRefusal(process.stderr, rt, result, json);
      return rt.runner.EXIT_CODES.refused;
    }
    if (json) {
      process.stdout.write(`${JSON.stringify({ version: 1, ok: true, ...(sub === 'backup' ? result.value : { report: result.value }) })}\n`);
      return 0;
    }
    if (sub === 'backup') {
      process.stdout.write(`bots: backup written to ${result.value.file} (${result.value.bytes} bytes, ${result.value.files} files)\n`);
      return 0;
    }
    const report = result.value;
    process.stdout.write(`bots: restored ${file} as standby\n`);
    for (const requestId of report.waitingRequests) {
      process.stdout.write(`bots: waiting request ${requestId} set aside in quarantine; review it there and move it back to inbox when it should run\n`);
    }
    for (const key of report.waitingMessages) {
      process.stdout.write(`bots: waiting message ${key} is a dead letter; review it with bots channel dead and resend it with bots channel resend ${key}\n`);
    }
    if (report.droppedStandingPermissions > 0) {
      process.stdout.write(`bots: ${report.droppedStandingPermissions} standing permission file(s) dropped\n`);
    }
    for (const name of report.resetSecrets) {
      process.stdout.write(`bots: secret ${name} must be set again: bots secret set ${name}\n`);
    }
    for (const kind of report.executorLogins) {
      process.stdout.write(`bots: executor login must be made again: ${kind}\n`);
    }
    for (const id of report.schedules) {
      process.stdout.write(`bots: schedule must be installed again: bots schedule install ${id}\n`);
    }
    for (const roster of report.rosters) {
      process.stdout.write(`bots: roster for ${roster.identity}: owner ${roster.owner ?? 'none'}; change it with bots channel roster add <name> or bots channel roster remove <name>\n`);
    }
    return 0;
  }
  if (sub === 'role' || sub === 'status') {
    const config = rt.repoConfig.readRepoConfig(checkoutRoot);
    if (!config.ok) {
      writeRefusal(process.stderr, rt, config, json);
      return rt.runner.EXIT_CODES.refused;
    }
    const stateRoot = rt.stateRoot.userStateRoot(config.value, resolveEnv);
    if (sub === 'role') {
      if (parsed.args[1] === 'active') {
        // Another server may still run as active, so waking this host takes a typed yes by hand.
        const confirmed = confirmChange(['bots host role active confirms the old host is off'], { stdout: process.stdout, stderr: process.stderr, readLine: readTerminalLine });
        if (!confirmed) {
          process.stderr.write(`bots: host-role-not-confirmed: nothing changed; type yes to confirm the old host is off\n`);
          return rt.runner.EXIT_CODES.refused;
        }
      }
      try {
        const host = rt.stateRoot.setHostRole(stateRoot, parsed.args[1], checkoutRoot);
        process.stdout.write(`bots: host ${host.name} role ${host.role}\n`);
        return 0;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message === 'host-file-in-checkout') {
          writeRefusal(process.stderr, rt, { ok: false, reason: message, detail: `refusing to write ${rt.stateRoot.hostFile(stateRoot)} inside the checkout ${checkoutRoot}` }, json);
          return rt.runner.EXIT_CODES.refused;
        }
        process.stderr.write(`bots: host-role-invalid: ${message}\n`);
        return rt.runner.EXIT_CODES.refused;
      }
    }
    const host = rt.stateRoot.readHostResult(stateRoot);
    if (!host.ok) {
      writeRefusal(process.stderr, rt, host, json);
      return rt.runner.EXIT_CODES.refused;
    }
    if (json) process.stdout.write(`${JSON.stringify({ version: 1, name: host.value.name, role: host.value.role })}\n`);
    else process.stdout.write(`bots: host ${host.value.name} role ${host.value.role}\n`);
    return 0;
  }
  const context = rt.runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  if (sub === 'trees') {
    const diskSpace = await runtimeModule('disk-space');
    const trees = diskSpace.listKeptTrees({ checkoutRoot, stateRoot, identity, env: resolveEnv });
    if (trees === null) {
      writeRefusal(process.stderr, rt, { ok: false, reason: 'host-trees-unreadable', detail: 'the worktree registry or the run state behind it cannot be read' }, json);
      return rt.runner.EXIT_CODES.refused;
    }
    if (json) {
      process.stdout.write(`${JSON.stringify({ version: 1, trees })}\n`);
    } else if (trees.length === 0) {
      process.stdout.write('bots: no kept copies\n');
    } else {
      for (const tree of trees) {
        process.stdout.write(`bots: tree ${tree.path} [${tree.branch ?? 'detached'}] ${tree.sizeBytes ?? 'unknown'} bytes: ${tree.reason}\n`);
      }
    }
    return 0;
  }
  const hostDeploy = await runtimeModule('host-deploy');
  const result = hostDeploy.redeploy({
    checkoutRoot,
    skilledTree,
    stateRoot,
    identity,
    env: resolveEnv,
    ...(parsed.options['dry-run'] === true ? { dryRun: true } : {}),
  });
  if (!result.ok) {
    writeRefusal(process.stderr, rt, result, json);
    return rt.runner.EXIT_CODES.refused;
  }
  const { dryRun, bots } = result.value;
  if (json) {
    const rows = bots.map((row) => ({
      botId: row.botId,
      reason: row.reason,
      detail: row.detail,
      ...(dryRun ? {} : { ok: row.ok, ...(row.refusal === null ? {} : { refusal: row.refusal }) }),
      ...(row.leftState === undefined ? {} : { leftState: row.leftState, restoreCommand: row.restoreCommand }),
    }));
    process.stdout.write(`${JSON.stringify({ version: 1, dryRun, bots: rows })}\n`);
  } else if (dryRun) {
    for (const row of bots) {
      process.stdout.write(`bots: ${row.botId} would be reinstalled: ${row.reason}${row.detail ? `: ${row.detail}` : ''}\n`);
    }
  } else if (bots.length === 0) {
    process.stdout.write('bots: no drifted bots to reinstall\n');
  } else {
    for (const row of bots) {
      if (row.ok) {
        process.stdout.write(`bots: ${row.botId} reinstalled: ${row.reason}\n`);
      } else {
        const refusal = row.refusal === null ? row.reason : `${row.refusal.reason}${row.refusal.detail ? `: ${row.refusal.detail}` : ''}`;
        process.stderr.write(`bots: ${row.botId} not reinstalled: ${row.reason}; ${refusal}\n`);
        if (row.leftState !== undefined) {
          process.stderr.write(`bots: ${row.botId} left: ${row.leftState}; restore with: ${row.restoreCommand}\n`);
        }
      }
    }
  }
  return bots.some((row) => !row.ok) ? rt.runner.EXIT_CODES.runFailure : 0;
}

async function watchVerb(rt, parsed, checkoutRoot, context) {
  const watch = await runtimeModule('watch');
  const result = await watch.checkWatch({
    rulePath: parsed.id,
    checkoutRoot,
    stateRoot: context.stateRoot,
    identity: context.identity,
    env: process.env,
  });
  if (!result.ok) {
    process.stderr.write(`bots: ${result.reason}: ${result.detail}\n`);
    return rt.runner.EXIT_CODES.refused;
  }
  if (result.value.fired) process.stdout.write(`watch ${result.value.id} fired: ${result.value.reading}\n`);
  else process.stdout.write('[SILENT]\n');
  return rt.runner.EXIT_CODES.completed;
}

async function ticketsVerb(rt, parsed, checkoutRoot, context) {
  const tickets = await runtimeModule('ticket-proposals');
  const { stateRoot, identity } = context;
  const botId = parsed.id;
  const action = parsed.args[0];
  const refuse = (result) => {
    const line = result.reason === 'tickets-folder-unset'
      ? `bots: tickets: ${result.detail}`
      : `bots: tickets: ${result.reason}${result.detail === undefined ? '' : `: ${result.detail}`}`;
    process.stderr.write(`${line}\n`);
    return rt.runner.EXIT_CODES.refused;
  };
  if (action === 'folder') {
    const folder = path.resolve(process.cwd(), parsed.args[1]);
    const listId = parsed.options.list === undefined ? null : parsed.options.list;
    const result = tickets.setTicketFolder(stateRoot, identity, botId, folder, listId);
    if (!result.ok) return refuse(result);
    process.stdout.write(`bots: tickets: folder ${folder} saved for ${botId}${listId === null ? '' : ` with list ${listId}`}\n`);
    return rt.runner.EXIT_CODES.completed;
  }
  if (action === 'check') {
    const result = tickets.checkTickets(stateRoot, identity, botId);
    if (!result.ok) return refuse(result);
    process.stdout.write(`${result.value.line}\n`);
    return rt.runner.EXIT_CODES.completed;
  }
  if (action === 'read' || action === 'collect') {
    const dispatch = await runtimeModule('dispatch');
    const known = dispatch.collectAllKnownSecrets(process.env, checkoutRoot, stateRoot, identity);
    if (!known.ok) return refuse(known);
    if (action === 'read') {
      const result = tickets.readTicketNotes(stateRoot, identity, botId, known.value);
      if (!result.ok) return refuse(result);
      process.stdout.write(result.value.text === '' ? `bots: tickets: no pending notes for ${botId}\n` : `${result.value.text}\n`);
      return rt.runner.EXIT_CODES.completed;
    }
    const filePath = path.resolve(process.cwd(), parsed.args[1]);
    const result = tickets.collectTicketProposals({ stateRoot, identity, botId, filePath, known: known.value });
    if (!result.ok) return refuse(result);
    process.stdout.write(`bots: tickets: ${result.value.proposed} proposals collected for ${botId}${result.value.dropped === 0 ? '' : `, ${result.value.dropped} duplicates dropped`}\n`);
    return rt.runner.EXIT_CODES.completed;
  }
  if (action === 'list') {
    const read = tickets.readTicketState(stateRoot, identity, botId);
    if (!read.ok) return refuse(read);
    const text = read.value === null ? '' : tickets.listTicketProposalsAsMarkdown(read.value);
    process.stdout.write(text === '' ? `bots: tickets: no proposals for ${botId}\n` : `${text}\n`);
    return rt.runner.EXIT_CODES.completed;
  }
  const decision = parsed.options['not-created'] === true ? { notCreated: true } : { created: parsed.options.created };
  const result = tickets.resolveTicketProposal(stateRoot, identity, botId, parsed.args[1], decision);
  if (!result.ok) return refuse(result);
  process.stdout.write(`bots: tickets: proposal ${parsed.args[1]} ${result.value.status === 'created' ? `marked created as task ${result.value.taskId}` : 'back to pending; its note waits again, so the next run raises the review item'}\n`);
  return rt.runner.EXIT_CODES.completed;
}

async function main(argv) {
  usageArgv = jsonRequested(argv) ? argv : null;
  // The setup bar runs before the parser, so no form of it is measured against usage first.
  const setupBar = setupBarRefusal(argv, process.env);
  if (setupBar !== null) {
    process.stderr.write(`${setupBar}\n`);
    return 2;
  }
  // The intake bar runs here too, so no form of it is measured against usage first.
  const intakeBar = intakeBarRefusal(argv, process.env);
  if (intakeBar !== null) {
    process.stderr.write(`${intakeBar}\n`);
    return 2;
  }
  // The workflow bar runs here too, so no form of approve is measured against usage first.
  const workflowBar = workflowBarRefusal(argv, process.env);
  if (workflowBar !== null) {
    process.stderr.write(`${workflowBar}\n`);
    return 2;
  }
  // The grants bar runs here too, so no form of list or revoke is measured against usage first.
  const grantsBar = grantsBarRefusal(argv, process.env);
  if (grantsBar !== null) {
    process.stderr.write(`${grantsBar}\n`);
    return 2;
  }
  // The cloud bar runs here too, so no form of it is measured against usage first.
  const cloudBar = cloudBarRefusal(argv, process.env);
  if (cloudBar !== null) {
    process.stderr.write(`${cloudBar}\n`);
    return 2;
  }
  // help is a word and not a verb, so it never reaches the verb table: bots help prints the short
  // list, bots help all the full one and bots help <verb> that verb's lines of the full one.
  const words = barWords(argv);
  if (words[0] === 'help') {
    if (words.length === 1) {
      process.stdout.write(`${SHORT_USAGE}\n`);
      return 0;
    }
    if (words.length === 2 && words[1] === 'all') {
      process.stdout.write(`${USAGE}\n`);
      return 0;
    }
    if (words.length === 2 && (Object.prototype.hasOwnProperty.call(VERB_SPECS, words[1]) || words[1] === 'fixture' || words[1] === 'bridge' || words[1] === 'cloud')) {
      process.stdout.write(`${verbHelp(words[1]).join('\n')}\n`);
      return 0;
    }
    if (words.length === 2) return usageExit(`unknown verb: ${words[1]}`);
    return usageExit('help takes all, one verb, or nothing');
  }
  let parsed = parseArgs(argv);
  if (parsed.help) {
    // --help after a verb shows that verb's lines of the full help; alone it shows the daily verbs.
    // A word that follows --help is never checked as a verb, so one the table lacks gets the full help.
    let text = SHORT_USAGE;
    if (words.length > 0) text = Object.prototype.hasOwnProperty.call(VERB_SPECS, words[0]) || words[0] === 'fixture' || words[0] === 'bridge' || words[0] === 'cloud' ? verbHelp(words[0]).join('\n') : USAGE;
    process.stdout.write(`${text}\n`);
    return 0;
  }
  if (parsed.error) return usageExit(parsed.error);
  // A refresh answers several reads from one process, so it needs the machine form.
  if (parsed.options.with !== undefined) {
    const problem = checkWith(parsed);
    if (problem) return usageExit(problem);
  } else if (parsed.verb === 'inbox') {
    const given = ['bot', 'conversation'].find((name) => parsed.options[name] !== undefined);
    if (given !== undefined) return usageExit(`--${given} needs --with`);
  }
  if (parsed.bare) {
    if (bareVerb({ stdinTty: process.stdin.isTTY === true, stdoutTty: process.stdout.isTTY === true }) === 'ui') return uiVerb(parsed);
    parsed = { ...parsed, verb: 'list' };
  }
  // The screen starts a separate binary and reads no bot state, so it runs before
  // the child refusals and before the runtime loads.
  if (parsed.verb === 'ui') return uiVerb(parsed);
  // Setup's first stage needs no installed package, so it runs before the runtime loads, as ui does.
  if (parsed.verb === 'setup') return runSetupVerb(argv);
  // Cloud loads only its own module, so it runs before the runtime loads, as setup does.
  if (parsed.verb === 'cloud') return runCloudVerb(parsed);
  // Git runs the credential helper, which reads one token file and needs neither the runner nor
  // the job environment, so it loads before them.
  if (parsed.verb === 'git-credential') return gitCredentialVerb(parsed);
  // The workflow check spawns the checker and only reads, so it stays open inside a bot run.
  if (parsed.verb === 'workflow' && parsed.args[0] === 'check') return workflowVerb(parsed);
  if (parsed.verb === 'channel') return runChannelVerb(argv, CHANNEL_TRANSPORTS);
  if (parsed.verb === 'intake') return runIntakeVerb(argv);
  if (parsed.verb === 'gateway') return runGatewayVerb(argv);
  if (parsed.verb === 'host' && parsed.args[0] === 'serve') return runServeVerb(parsed);
  if (parsed.verb === 'remember') {
    const problem = checkRemember(parsed);
    if (problem) return usageExit(problem);
    // The write forms run no write inside a bot run: a child that appended a fact would write a
    // line every later prompt reads as one an operator confirmed. --list is a read and stays open.
    const writes = parsed.options.list !== true;
    if (writes && isBotChild(process.env)) {
      process.stderr.write('bots: child-write-refused: remember runs no write inside a bot run\n');
      return 2;
    }
  }
  // A chat send appends a message under the operator's name and queues a run, and a reset, a delete
  // and a prune remove files, so none runs inside a bot run. --transcript, --list and --search are
  // reads and stay open.
  if (parsed.verb === 'chat' && parsed.options.transcript !== true && parsed.options.list !== true && parsed.options.search === undefined && isBotChild(process.env)) {
    process.stderr.write('bots: child-write-refused: chat runs no write inside a bot run\n');
    return 2;
  }
  if (parsed.verb === 'chat' && typeof parsed.options.message === 'string') process.on('SIGTERM', onEarlyChatStop);
  // One run's detail prints a bot's answer, which may come from another repository's bot, so a bot
  // run may list runs but never open one.
  if (parsed.verb === 'runs' && parsed.args[0] === 'show' && isBotChild(process.env)) {
    process.stderr.write('bots: child-read-refused: runs show prints run answers and runs no form inside a bot run\n');
    return 2;
  }
  // A run's steps may come from another repository's bot as well, so a bot run follows none.
  if (parsed.verb === 'show' && parsed.options.follow === true && isBotChild(process.env)) {
    process.stderr.write('bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run\n');
    return 2;
  }
  // Taken before the runtime loads, so a stop that lands during the load still ends cleanly.
  const followStopped = parsed.verb === 'show' && parsed.options.follow === true ? followStopFlag() : null;
  // --unregister and --rebuild rewrite the status index, so they run no write inside a bot run.
  // Plain status, --json and --all are reads and stay open.
  if (parsed.verb === 'status' && (parsed.options.unregister !== undefined || parsed.options.rebuild === true) && isBotChild(process.env)) {
    process.stderr.write('bots: child-write-refused: status runs no write inside a bot run\n');
    return 2;
  }
  // The run-marker refusal for every verb whose every form writes belongs here, before any runtime
  // work, so a bot's own child cannot answer, run, approve, schedule or queue work for any bot.
  if (CHILD_REFUSED_VERBS.has(parsed.verb) && isBotChild(process.env)) {
    process.stderr.write('bots: child-write-refused\n');
    return 2;
  }
  // A bot child that set a secret could replace the value another bot is given, so the secret group
  // writes nothing inside a bot run. Listing is a read and stays open.
  if (parsed.verb === 'secret' && parsed.args[0] !== 'list' && isBotChild(process.env)) {
    process.stderr.write('bots: child-write-refused: secret runs no write inside a bot run\n');
    return 2;
  }
  // The tickets write forms save a folder, mark notes pending, collect proposals or resolve a
  // call, so none runs inside a bot run. read and list are reads and stay open. The precheck and
  // the postcheck of a run start check and collect in a child that carries no run marker.
  if (parsed.verb === 'tickets' && ['folder', 'check', 'collect', 'resolve'].includes(parsed.args[0]) && isBotChild(process.env)) {
    process.stderr.write('bots: child-write-refused: tickets runs no write inside a bot run\n');
    return 2;
  }
  if (parsed.verb === 'run' && parsed.options['schedule-index'] !== undefined && process.env[SCHEDULED_FIRE_ENV] !== '1') {
    return usageExit('--schedule-index is passed only by the installed schedule; run the bot without it');
  }
  // An acceptance stub is a run an operator asks for by name. A scheduled fire, a drained request
  // and a checker pass never reach it, so its two options belong to a hand-typed run alone.
  if (parsed.verb === 'run' && parsed.options.yes === true && parsed.options.acceptance !== true) {
    return usageExit('--yes confirms an acceptance run; pass it with --acceptance');
  }
  if (parsed.verb === 'run' && parsed.options.acceptance === true && parsed.options['schedule-index'] !== undefined) {
    return usageExit('--acceptance runs only when an operator asks; a scheduled fire never runs a stub');
  }
  if (parsed.verb === 'run' && parsed.options.acceptance === true && parsed.options.json === true) {
    return usageExit('--acceptance prints one verdict line and takes no --json');
  }
  if (parsed.verb === 'answer' || parsed.verb === 'run' || parsed.verb === 'remember') {
    const actorProblem = checkActorOptions(parsed);
    if (actorProblem) return usageExit(actorProblem.message);
  }
  if (parsed.verb === 'schedule' && parsed.args[0] === 'uninstall' && parsed.options['full-access'] === true) {
    return usageExit('schedule uninstall takes no --full-access');
  }
  if (parsed.verb === 'schedule' && parsed.args[0] === 'install' && parsed.options['full-access'] === true && process.stdin.isTTY !== true) {
    return usageExit('--full-access needs a tty');
  }

  // A drain reads the queue folders before it decides whether a pass has anything to do, so it loads
  // the queue beside the context instead of the whole runtime.
  // A refresh that reads one bot's page needs what show needs.
  const light = parsed.verb === 'drain' ? [['queue', 'request-queue']] : LIGHT_VERBS.get(parsed.verb === 'inbox' && parsed.options.bot !== undefined ? 'show' : parsed.verb);
  const rt = light !== undefined ? await loadLight(light) : await loadRuntime();
  const { runner, switches } = rt;
  const checkoutRoot = checkoutRootFrom(parsed.options.repo);
  const skilledTree = skilledTreeFor(rt, parsed, checkoutRoot);

  // Jobs carry state root and identity together so their pins keep resolving their state after checkout config changes.
  const hasInstalledJobPins = Boolean(process.env[PINNED_IDENTITY_ENV]?.trim() && process.env[PINNED_STATE_ROOT_ENV]?.trim());
  if (!hasInstalledJobPins) {
    const shellIdentity = runner.checkShellIdentity(checkoutRoot, process.env);
    if (!shellIdentity.ok && shellIdentity.reason === 'identity-mismatch') {
      writeRefusal(process.stderr, rt, shellIdentity, parsed.options.json === true);
      return runner.EXIT_CODES.refused;
    }
  }

  // Install compares what the shell and the job's environment resolve, and refuses when they differ.
  if (parsed.verb === 'schedule' && parsed.args[0] === 'preview') return schedulePreviewVerb(rt, parsed, checkoutRoot);
  if (parsed.verb === 'schedule') return scheduleVerb(rt, parsed, checkoutRoot, skilledTree);
  // Every other verb resolves identity and the state root under the environment launchd gives the
  // job, never the shell's, so the switches it writes, the records it reads and the requests it
  // queues are the ones the jobs see. A verb on one bot reads that bot's job first; the rest read
  // the drain job's, which consumes the queue. A run still executes under the shell's environment.
  const ownPins = (parsed.verb === 'watch' || parsed.verb === 'tickets') && Boolean(process.env[PINNED_IDENTITY_ENV]?.trim() || process.env[PINNED_STATE_ROOT_ENV]?.trim());
  const resolveEnv = ownPins
    ? process.env
    : rt.installer.jobEnv({ checkoutRoot, botId: ON_ONE_BOT.has(parsed.verb) ? parsed.id : rt.installer.DRAIN_ID });
  const env = process.env;
  if (parsed.verb === 'host') return hostVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'bridge') return bridgeVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'workflow') return workflowApproveVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'enqueue') return enqueueVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'drain') return drainVerb(rt, checkoutRoot, skilledTree, parsed.options.scheduled === true, resolveEnv);
  if (parsed.verb === 'answer') return answerVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'grants') return grantsVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'skill') return skillVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'fixture') return fixtureVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'remember') return rememberVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'secret') return secretVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'inbox') return parsed.options.with === undefined ? inboxVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv) : refreshVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'status') return statusVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'activity') return activityVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'routines') return routinesVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'list') return boardVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (followStopped !== null) return followVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv, followStopped);
  if (parsed.verb === 'show') return timelineVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
  if (parsed.verb === 'runs') return parsed.args[0] === 'show' ? runShowVerb(rt, parsed, checkoutRoot, resolveEnv) : runsVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'stop') return stopVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'steer') return steerVerb(rt, parsed, checkoutRoot, resolveEnv);
  if (parsed.verb === 'chat') return chatVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);

  if (parsed.verb === 'run') {
    if (parsed.options.acceptance === true) return acceptanceRunVerb(rt, parsed, checkoutRoot, skilledTree, resolveEnv);
    const index = parsed.options['schedule-index'];
    const request = index === undefined ? undefined : { kind: 'scheduled', scheduleIndex: Number(index) };
    // A bot with a run-on.json marker on a shared-state host becomes a ready run instead of running here.
    const runOnPath = path.join(checkoutRoot, botsFolder(checkoutRoot), parsed.id, 'run-on.json');
    if (require('node:fs').existsSync(runOnPath)) {
      const context = runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
      if (context.ok) {
        const bridge = await runtimeModule('bridge');
        const routed = await bridge.routeFire({
          checkoutRoot,
          stateRoot: context.value.stateRoot,
          identity: context.value.identity,
          botId: parsed.id,
          request: request ? { kind: 'scheduled', scheduleIndex: request.scheduleIndex, firedAt: new Date().toISOString() } : { kind: 'manual' },
          env: process.env,
        });
        if (!routed.ok) {
          writeRefusal(process.stderr, rt, routed, parsed.options.json === true);
          return runner.EXIT_CODES.refused;
        }
        if (routed.value.queued) {
          if (parsed.options.json === true) {
            process.stdout.write(`${JSON.stringify({ version: 1, ok: true, queued: true, botId: parsed.id, readyId: routed.value.readyId, runOn: routed.value.runOn })}\n`);
          } else {
            process.stdout.write(`bots: ${parsed.id} queued for a bridge (${routed.value.readyId})\n`);
          }
          return runner.EXIT_CODES.completed;
        }
      }
    }
    // launchd starts the job with a bare PATH, so a fire takes the executor path pinned at install.
    const runEnv = request ? rt.installer.scheduledRunEnv({ checkoutRoot, botId: parsed.id, env }) : env;
    const outcome = await runner.runBot({
      checkoutRoot,
      skilledTree,
      botId: parsed.id,
      env: runEnv,
      resolveEnv,
      actor: parsed.options.as === undefined ? undefined : parsed.options.as.trim(),
      ...(request ? { request } : {}),
      // A run typed by hand approves what it runs, so the operator sees what changed before trusting it again.
      onApprovalOverDrift: (files) => process.stderr.write(`bots: ${parsed.id} approved over drift: ${files.join(', ')} changed since the last approval\n`),
    });
    if (parsed.options.json === true) {
      process.stdout.write(`${JSON.stringify(runDocument(rt, parsed.id, outcome))}\n`);
      return runner.exitCodeFor(outcome);
    }
    const line = describeOutcome(parsed.id, outcome);
    (outcome.kind === 'completed' || outcome.kind === 'awaiting-decision' ? process.stdout : process.stderr).write(`${line}\n`);
    return runner.exitCodeFor(outcome);
  }

  const context = runner.resolveBotContext({ checkoutRoot, skilledTree, env: resolveEnv });
  if (!context.ok) {
    writeRefusal(process.stderr, rt, context, parsed.options.json === true);
    return runner.EXIT_CODES.refused;
  }
  const { stateRoot, identity } = context.value;
  if (parsed.verb === 'watch') return watchVerb(rt, parsed, checkoutRoot, context.value);
  if (parsed.verb === 'tickets') return ticketsVerb(rt, parsed, checkoutRoot, context.value);

  // The drain job, a channel listener's job and a service job have no bot definition, so enable and disable act on the job alone.
  const isJobOnly = !rt.installer.isBotId(parsed.id);
  if ((parsed.verb === 'enable' || parsed.verb === 'disable') && isJobOnly) {
    const result = parsed.verb === 'enable'
      ? rt.installer.enableSchedule({ checkoutRoot, skilledTree, botId: parsed.id, env })
      : rt.installer.disableSchedule({ checkoutRoot, botId: parsed.id, env });
    if (!result.ok) return installerRefusal(rt, result);
    if (!result.value.installed) {
      process.stderr.write(`bots: no ${parsed.id} job is installed; run bots schedule install ${parsed.id}\n`);
      return runner.EXIT_CODES.refused;
    }
    printSteps(result.value.steps);
    process.stdout.write(`bots: ${parsed.id} ${parsed.verb}d\n`);
    return 0;
  }
  if (!require('node:fs').existsSync(runner.definitionPath(checkoutRoot, parsed.id))) {
    process.stderr.write(`bots: no bot ${parsed.id} at ${runner.definitionPath(checkoutRoot, parsed.id)}\n`);
    if (parsed.verb !== 'disable') return runner.EXIT_CODES.refused;
    // A schedule can outlive its definition, and stopping it must not depend on the file
    // that is gone: only the run-layer switch, which names a bot, is skipped.
    const scheduled = rt.installer.disableSchedule({ checkoutRoot, botId: parsed.id, env });
    if (!scheduled.ok) return installerRefusal(rt, scheduled);
    printSteps(scheduled.value.steps);
    if (!scheduled.value.installed) return runner.EXIT_CODES.refused;
    process.stdout.write(`bots: ${parsed.id} schedule disabled; no run-layer switch was set\n`);
    return 0;
  }
  const kind = parsed.verb === 'disable' || parsed.verb === 'enable' ? 'disabled' : 'paused';
  const set = parsed.verb === 'disable' || parsed.verb === 'pause';
  // An installed schedule is checked again before it may fire, so a failed
  // check leaves the run-layer switch set as well.
  if (parsed.verb === 'enable') {
    const scheduled = rt.installer.enableSchedule({ checkoutRoot, skilledTree, botId: parsed.id, env });
    if (!scheduled.ok) return installerRefusal(rt, scheduled);
    printSteps(scheduled.value.steps);
    if (!scheduled.value.installed) noScheduleWarning(parsed.id);
    // The notice first, then the streak restart, then the switches: a stop
    // between them leaves the bot still stopped, and the restart lands before
    // the switch clears so the old failures are never counted again.
    const routineState = await runtimeModule('routine-state');
    const { state } = routineState.readRoutineState(stateRoot, identity, parsed.id);
    if (state.fatigueItemId !== null) {
      const answered = rt.answer.answerItem({
        checkoutRoot,
        itemId: state.fatigueItemId,
        text: 'enabled',
        env: process.env,
        resolveEnv,
        surface: 'terminal',
        resume: false,
      });
      if (!answered.ok && answered.reason !== 'item-expired' && answered.reason !== 'item-unknown') {
        process.stderr.write(`${describeRefusal(answered)}\n`);
        return runner.EXIT_CODES.refused;
      }
      if (!answered.ok) process.stderr.write(`bots: item ${state.fatigueItemId} expired; not answered\n`);
    }
    const enabled = routineState.recordEnable(stateRoot, identity, parsed.id);
    if (!enabled.ok) {
      process.stderr.write(`${describeRefusal(enabled)}\n`);
      return runner.EXIT_CODES.refused;
    }
  }
  if (parsed.verb === 'resume') {
    // A window pause is dismissed and gets its floor before the switch clears, so the next run counts only later spend.
    const spendWindow = await runtimeModule('spend-window');
    const spendState = spendWindow.readSpendWindowState(stateRoot, identity, parsed.id);
    if (spendState.damaged || spendState.state.pausedAt !== null) {
      if (!spendState.damaged && spendState.state.itemId !== null) {
        const answered = rt.answer.answerItem({
          checkoutRoot,
          itemId: spendState.state.itemId,
          text: 'dismiss',
          env: process.env,
          resolveEnv,
          surface: 'terminal',
          resume: false,
        });
        if (!answered.ok && answered.reason !== 'item-expired' && answered.reason !== 'item-unknown') {
          process.stderr.write(`${describeRefusal(answered)}\n`);
          return runner.EXIT_CODES.refused;
        }
        if (!answered.ok) process.stderr.write(`bots: item ${spendState.state.itemId} expired; not answered\n`);
      }
      const recorded = spendWindow.recordSpendResume(stateRoot, identity, parsed.id);
      if (!recorded.ok) {
        process.stderr.write(`${describeRefusal(recorded)}\n`);
        return runner.EXIT_CODES.refused;
      }
    }
  }
  if (parsed.verb === 'enable' && switches.readSwitch(stateRoot, identity, parsed.id, 'disabled') !== null) {
    // A bot that was switched off starts with no standing grant, and they go while it is still off.
    const actor = rt.actor.resolveActor({ as: null, env: process.env, scheduled: false });
    const ended = (await runtimeModule('state-root')).revokeBotGrants(stateRoot, identity, parsed.id, { by: actor.ok ? actor.value : null });
    if (!ended.ok) {
      process.stderr.write(`${describeRefusal(ended)}\n`);
      return runner.EXIT_CODES.refused;
    }
  }
  const result = set
    ? switches.setSwitch(stateRoot, identity, parsed.id, kind)
    : switches.clearSwitch(stateRoot, identity, parsed.id, kind);
  if (!result.ok) {
    process.stderr.write(`${describeRefusal(result)}\n`);
    return runner.EXIT_CODES.refused;
  }
  process.stdout.write(`bots: ${parsed.id} ${set ? kind : `no longer ${kind}`}\n`);
  if (parsed.verb === 'enable') {
    const cleared = switches.clearSwitch(stateRoot, identity, parsed.id, 'completed');
    if (!cleared.ok) {
      process.stderr.write(`${describeRefusal(cleared)}\n`);
      return runner.EXIT_CODES.refused;
    }
  }
  // The run-layer switch is already set, so a scheduler step that fails still leaves the bot stopped.
  if (parsed.verb === 'disable') {
    const scheduled = rt.installer.disableSchedule({ checkoutRoot, botId: parsed.id, env });
    if (!scheduled.ok) return installerRefusal(rt, scheduled);
    printSteps(scheduled.value.steps);
    if (!scheduled.value.installed) noScheduleWarning(parsed.id);
  }
  return 0;
}

// A bot with no schedule is still stopped by the run-layer switch, so the verb
// succeeds; the warning says the scheduler had nothing to stop, so a schedule
// installed under another state root is never taken for stopped in silence.
function noScheduleWarning(id) {
  process.stderr.write(`bots: warning: no installed schedule found for ${id}; only the run-layer switch applies. If a schedule should exist, check bots/config.json stateRoot and XDG_STATE_HOME\n`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 13. ENTRY POINT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The one stderr line an error nothing caught prints, its message's first line.
 *
 * @param {unknown} error - What was thrown or rejected
 * @returns {string} The line, with its line feed
 */
function crashLine(error) {
  const message = error instanceof Error ? error.message : String(error);
  return `bots: ${message.split('\n')[0]}\n`;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  // A throw in a timer, stream or socket callback, or a rejection nobody awaits, escapes main's
  // promise and would take Node's own exit 1, the run-failure code, so it gets the crash exit too.
  // The first one decides; the process ends once its line is written.
  let crashed = false;
  const crash = (error) => {
    if (crashed) return;
    crashed = true;
    process.exitCode = INTERNAL_ERROR_EXIT;
    process.stderr.write(crashLine(error), () => process.exit(INTERNAL_ERROR_EXIT));
  };
  process.on('uncaughtException', crash);
  process.on('unhandledRejection', crash);
  // A process that ends before its verb answers must not read as success.
  process.exitCode = INTERNAL_ERROR_EXIT;
  main(argv).then(
    (code) => {
      // The pointer to an old name's new verb comes last, so a refusal or a row a script reads
      // first on stderr is still the verb's own first line.
      const notice = aliasNotice(argv, process.env);
      if (notice !== null) process.stderr.write(`${notice}\n`);
      process.exitCode = code;
    },
    (error) => {
      // A crash is not a failed run, so it exits with its own code and says one line.
      process.stderr.write(crashLine(error));
      process.exitCode = INTERNAL_ERROR_EXIT;
    },
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 14. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { parseArgs, openPrompts, channelLists, scheduleVerb, VERB_SPECS, USAGE, SHORT_USAGE, VERB_ALIASES, aliasNotice, bareVerb, chatOpeningLine, runChannelVerb, runSetupVerb, runCloudVerb, cloudBarRefusal, uiBuildOffer, uiDownloadOffer, uiOpenWindow, CHANNEL_TRANSPORTS, setupBarRefusal, confirmChange, runIntakeVerb, intakeBarRefusal, runGatewayVerb, gatewayBarRefusal, grantsBarRefusal, DEFAULT_INTAKE_PORT, INTAKE_PROVIDERS, secretPromptBytes, describeOutcome };
