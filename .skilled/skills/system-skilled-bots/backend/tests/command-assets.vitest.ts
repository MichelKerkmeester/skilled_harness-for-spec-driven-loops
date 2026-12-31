// ───────────────────────────────────────────────────────────────────
// MODULE: Command Asset Tests
// ───────────────────────────────────────────────────────────────────
//
// The /bots:* routes copy the CLI grammar and its outcomes by hand, so a
// route and the CLI drift apart with every check still green. This file reads
// the command text out of each workflow asset and holds it to the CLI in both
// directions: every command a route names must parse, and every option of a
// verb a route owns must be named by a step or carry a waiver with its reason.
//
// A waiver is a recorded decision, not a gap. It fails here once a step
// declares the option, so the list cannot outlive the missing step it excuses.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

/** The parsed form the CLI returns: one problem, help, or the parsed call. */
type ParseResult =
  | { error: string }
  | { help: true }
  | { verb: string; id: string | undefined; args: string[]; options: Record<string, string | true> };

/** The verb table: how many positional ids each verb takes and which options it accepts. */
type VerbSpecs = Record<string, { ids: number; options: string[] }>;

/** One waived option, with the reason the route does not pass it. */
interface Waiver {
  verb: string;
  option: string;
  reason: string;
}

const ROOT = resolve(import.meta.dirname, '..', '..', '..', '..', '..');
const ASSETS = join(ROOT, '.skilled', 'commands', 'bots', 'assets');
const CLI = join(ROOT, '.skilled', 'bin', 'bots.cjs');

const { parseArgs, VERB_SPECS, USAGE } = createRequire(import.meta.url)(CLI) as {
  parseArgs: (argv: string[]) => ParseResult;
  VERB_SPECS: VerbSpecs;
  USAGE: string;
};

/** The command prefix every route spells out before a CLI call. */
const PREFIX = 'node .skilled/bin/bots.cjs';

/** The options every verb takes, so they say nothing about a route's own coverage. */
const COMMON_OPTIONS = ['repo', 'skilled-tree'];

const RUN = ['bots-run-auto.yaml', 'bots-run-confirm.yaml'];
const CREATE = ['bots-create-auto.yaml', 'bots-create-confirm.yaml'];
const SCHEDULE = ['bots-schedule-auto.yaml', 'bots-schedule-confirm.yaml'];
const STATUS = ['bots-status-auto.yaml', 'bots-status-confirm.yaml'];
const CLOUD = ['bots-cloud-auto.yaml', 'bots-cloud-confirm.yaml'];
const WORKFLOWS = [...RUN, ...CREATE, ...SCHEDULE, ...STATUS, ...CLOUD];

/** The asset files each owned verb belongs to, which is where its steps are read. */
const OWNERS: Record<string, readonly string[]> = {
  run: RUN,
  stop: RUN,
  enqueue: RUN,
  drain: RUN,
  answer: RUN,
  chat: RUN,
  channel: RUN,
  remember: RUN,
  skill: RUN,
  grants: RUN,
  workflow: RUN,
  schedule: SCHEDULE,
  enable: SCHEDULE,
  disable: SCHEDULE,
  pause: SCHEDULE,
  resume: SCHEDULE,
  status: STATUS,
  inbox: STATUS,
  activity: STATUS,
  routines: STATUS,
  list: STATUS,
  show: STATUS,
  runs: STATUS,
  setup: RUN,
  cloud: CLOUD,
};

/** The verbs no route runs: the CLI or the screen owns them, so no asset may claim one. */
const CLI_ONLY = ['secret', 'ui', 'intake', 'git-credential', 'gateway', 'host', 'steer', 'watch', 'tickets'];

/**
 * Whether the cloud verb is built in this checkout. The verb keeps its spec
 * beside the verb table, so only a parsed cloud call proves it exists.
 */
const CLOUD_BUILT = !('error' in parseArgs(['cloud', 'setup']));

/** Owned verbs whose CLI verb is not built in this checkout yet, so only extraction checks them. */
const PENDING_VERBS = new Set(CLOUD_BUILT ? [] : ['cloud']);

/**
 * The cloud spec, built from the options its parser advertises in the usage
 * text once a cloud call parses. The reverse check then holds the workflow
 * assets to every option the verb accepts.
 */
function cloudSpec(): VerbSpecs {
  if (!CLOUD_BUILT) return {};
  const options = new Set<string>();
  for (const line of USAGE.split('\n')) {
    if (!/^\s{2}cloud\s+[a-z]/.test(line)) continue;
    for (const match of line.matchAll(/--([a-z][a-z-]*)/g)) options.add(match[1]);
  }
  return { cloud: { ids: 2, options: [...options].sort() } };
}

/** Every verb spec the CLI exposes, including the cloud spec once its verb exists. */
const SPECS: VerbSpecs = { ...VERB_SPECS, ...cloudSpec() };

/**
 * The options a route leaves to its operator, each with the reason.
 *
 * A pass-through route names its subverb and hands the rest of the argv to the
 * CLI unchanged, so its step cannot spell out one flag per form.
 */
const WAIVERS: Waiver[] = [
  { verb: 'run', option: 'schedule-index', reason: 'only the installed schedule passes it, so a hand-typed route never does' },
  { verb: 'run', option: 'json', reason: 'the route reports the exit code and the line the CLI prints, not the json document' },
  { verb: 'run', option: 'acceptance', reason: 'an acceptance run spends money on a stub the operator names, so it is typed at the CLI, not routed' },
  { verb: 'run', option: 'yes', reason: 'it only confirms an acceptance run, which no route starts' },
  { verb: 'answer', option: 'json', reason: 'the route reports the line the CLI prints, not the json document' },
  { verb: 'enqueue', option: 'json', reason: 'the route reports the line the CLI prints, not the json document' },
  { verb: 'stop', option: 'json', reason: 'the route quotes the lines the CLI prints, not the json document' },
  { verb: 'schedule', option: 'json', reason: 'the route quotes the preview lines the CLI prints, not the json document' },
  { verb: 'runs', option: 'all', reason: 'the route reads the checkout own identity' },
  { verb: 'status', option: 'ready', reason: 'the readiness report is routed by /doctor:bots, whose readiness leg runs it' },
  { verb: 'status', option: 'bot', reason: 'it only narrows the readiness report, which /doctor:bots routes' },
  { verb: 'answer', option: 'as', reason: 'the answer records the OS user as the person who answered' },
  { verb: 'answer', option: 'hold', reason: 'the wait is for the screen, which offers to take an answer back while it runs' },
  { verb: 'answer', option: 'shown', reason: 'the digest vouches that a person read the skill draft on the review card, which the route does not draw' },
  { verb: 'answer', option: 'answers', reason: 'a set of answers is chosen on the tabs of the question card or typed at the CLI, and the route carries one text' },
  { verb: 'answer', option: 'take-back', reason: 'taking an answer back is the operator own call, made on the screen or typed at the CLI' },
  { verb: 'chat', option: 'conversation', reason: 'the route sends or reads one conversation, which the bot id names' },
  { verb: 'chat', option: 'json', reason: 'the route renders the text the operator reads, not the json document' },
  { verb: 'remember', option: 'bot', reason: 'the route writes the shared memory file, not one bot own file' },
  { verb: 'remember', option: 'type', reason: 'the route records a general fact and leaves the other types to the CLI' },
  { verb: 'remember', option: 'as', reason: 'the route records the OS user as the fact author' },
  { verb: 'remember', option: 'json', reason: 'the route prints the line the CLI prints, which is text' },
  { verb: 'enqueue', option: 'event-id', reason: 'the route always dedupes on --key, which it derives from the event id when one is given' },
  { verb: 'enqueue', option: 'prompt', reason: 'the prompt belongs to the event that queued the request, not to a hand-typed one' },
  { verb: 'enqueue', option: 'origin', reason: 'the route records the operator as the origin' },
  { verb: 'enqueue', option: 'fired-slot', reason: 'only the scheduler fires a slot' },
  { verb: 'enqueue', option: 'priority', reason: 'only an operator typing at the CLI marks a request important, so no route step passes it' },
  { verb: 'enqueue', option: 'git-commit', reason: 'the hook producer writes the git-commit fan-out, never a hand-typed route' },
  { verb: 'enqueue', option: 'git-rewrite', reason: 'the post-rewrite hook pipes git\'s commit pairs to it, never a hand-typed route' },
  { verb: 'drain', option: 'scheduled', reason: 'only the installed drain job passes it' },
  { verb: 'channel', option: 'role', reason: 'the route passes the roster subverb through and leaves the role to the CLI' },
  { verb: 'channel', option: 'secret', reason: 'a secret name is the operator own choice, so the route does not guess one' },
  { verb: 'channel', option: 'as', reason: 'the route records the OS user' },
  { verb: 'channel', option: 'json', reason: 'the route renders the text the operator reads' },
  { verb: 'channel', option: 'check', reason: 'setup is the guided flow a terminal runs, so the route points at it instead' },
  { verb: 'channel', option: 'remove', reason: 'setup is the guided flow a terminal runs, so the route points at it instead' },
  { verb: 'channel', option: 'tunnel', reason: 'the tunnel choice belongs to WhatsApp setup, which a terminal runs' },
  { verb: 'channel', option: 'hostname', reason: 'the hostname belongs to WhatsApp setup, which a terminal runs' },
  { verb: 'channel', option: 'older-than', reason: 'a bulk dismiss closes dead letters after a typed yes at a terminal, so the route names the verb instead' },
  { verb: 'grants', option: 'json', reason: 'the route prints one line per grant, which is the text form' },
  { verb: 'grants', option: 'all', reason: 'the route lists the live grants or, with --history, the log, and leaves the ended ones to the CLI' },
  { verb: 'workflow', option: 'json', reason: 'the route reads the id from bots workflow check, so it prints no document' },
  { verb: 'skill', option: 'name', reason: 'the draft takes the run bot id as its name unless the operator names one' },
  { verb: 'status', option: 'rebuild', reason: 'the route names this rewrite as the operator next step and never runs it' },
  { verb: 'status', option: 'all', reason: 'the route reads the checkout own identity' },
  { verb: 'status', option: 'unregister', reason: 'the route names an unregister as an operator step and never runs it' },
  { verb: 'inbox', option: 'all', reason: 'the route reads the checkout own identity' },
  { verb: 'inbox', option: 'with', reason: 'the screen sends a combined refresh, which no route drives' },
  { verb: 'inbox', option: 'bot', reason: 'it only names the bot of a combined refresh, which no route drives' },
  { verb: 'inbox', option: 'conversation', reason: 'it only names the chat of a combined refresh, which no route drives' },
  { verb: 'setup', option: 'remove', reason: 'undoing a channel setup is the guided flow a terminal runs, so the route never drives it' },
  { verb: 'setup', option: 'json', reason: 'the route renders the step rows the operator reads, not the json document' },
];

/** The value a placeholder stands for, so a command parses on its grammar alone. */
const PLACEHOLDERS: Record<string, string> = {
  bot_id: 'example-bot',
  item_id: 'item-1',
  answer_text: 'approved',
  source: 'example',
  key: 'example-1',
  message: 'hello',
  channel_args: 'list',
  fact: 'a fact',
  run_id: 'run-1',
  as: 'operator',
  repo: '/consumer-checkout',
  scope: 'once',
  expires: '4',
  grant_id: 'example-bot.gate',
  workflow_id: 'release-review',
  port: '47800',
  team: '12345',
  'bot-id': 'example-bot',
  text: 'hello',
  title: 'notes',
  days: '7',
  'entry-id': 'a1b2c3d4',
  group: 'needs_you',
  channel: 'telegram',
  verb: 'run',
  server: 'user@host',
  job: 'example-job',
  path: '/tmp/task.txt',
  app_action: 'on',
};

/** The word a clause hands back to prose at, so only the command is kept. */
const CLAUSE_ENDS = [', ', ' or ', ' and ', '. '];

/** One token of a command: a quoted word, a placeholder or a bare word. */
const TOKEN = /"[^"]*"|'[^']*'|\{[^}]*\}|<[^>]*>|[^\s]+/g;

/** The string steps of one workflow asset. A checkpoint is a mapping, so it carries no command. */
function stepTexts(asset: string): string[] {
  const doc = parse(asset) as { execution?: { steps?: unknown[] } } | null;
  return (doc?.execution?.steps ?? []).filter((step): step is string => typeof step === 'string');
}

/** How many CLI calls an asset spells out, which is also how many must be extracted. */
function prefixCount(asset: string): number {
  return stepTexts(asset).reduce((total, step) => total + step.split(PREFIX).length - 1, 0);
}

/** The command text of one clause: everything before the prose that follows it. */
function commandText(raw: string): string {
  let text = raw;
  for (const marker of CLAUSE_ENDS) {
    const at = text.indexOf(marker);
    if (at !== -1) text = text.slice(0, at);
  }
  return text.replace(/[[\]]/g, '').replace(/[.,]+$/, '').trim();
}

/** The argv words of a command, with the quotes, the brackets and the punctuation dropped. */
function words(command: string): string[] {
  return (command.match(TOKEN) ?? [])
    .map((token) => token.replace(/^[["']+/, ''))
    .map((token) => token.replace(/[.,;]+$/, ''))
    .map((token) => token.replace(/["'\]]+$/, ''))
    .filter((token) => token !== '');
}

/** The fixed value a placeholder stands for. Anything else is passed through. */
function valueOf(token: string): string {
  const named = (token.startsWith('{') && token.endsWith('}')) || (token.startsWith('<') && token.endsWith('>'));
  if (!named) return token;
  return PLACEHOLDERS[token.slice(1, -1)] ?? 'value';
}

/** Every CLI call an asset names, with the step it came from. */
function commands(asset: string): Array<{ argv: string[]; step: string }> {
  const found: Array<{ argv: string[]; step: string }> = [];
  for (const step of stepTexts(asset)) {
    for (const clause of step.split(PREFIX).slice(1)) {
      found.push({ argv: words(commandText(clause)).map(valueOf), step });
    }
  }
  return found;
}

/**
 * The two refusals a generic bot id causes, whose value the schedule step leaves
 * to the operator. Every other refusal is a grammar drift the route must fix.
 */
const VALUE_ONLY = ['intake-port-invalid', 'intake-poll-team-invalid'];

/** The forward check: every command a route names parses against the CLI. */
function forwardProblems(assets: Map<string, string>, specs: VerbSpecs = SPECS): string[] {
  const problems: string[] = [];
  for (const [name, asset] of assets) {
    const expected = prefixCount(asset);
    const extracted = commands(asset);
    if (extracted.length !== expected) problems.push(`${name}: extracted ${extracted.length} commands from ${expected} call prefixes`);
    for (const { argv } of extracted) {
      if (argv.length === 0) {
        problems.push(`${name}: a call prefix carries no command`);
        continue;
      }
      if (PENDING_VERBS.has(argv[0])) continue;
      // help is a word the CLI answers before its verb table, so it names all or one verb instead.
      if (argv[0] === 'help') {
        if (argv.length > 2 || (argv.length === 2 && argv[1] !== 'all' && !(argv[1] in specs))) problems.push(`${name}: ${argv.join(' ')} -> help takes all or one verb`);
        continue;
      }
      const parsed = parseArgs(argv);
      if ('error' in parsed && !VALUE_ONLY.some((prefix) => parsed.error.startsWith(prefix))) {
        problems.push(`${name}: ${argv.join(' ')} -> ${parsed.error}`);
      }
    }
  }
  return problems;
}

/** The reverse check: every option of an owned verb is declared by a step or waived. */
function reverseProblems(assets: Map<string, string>, specs: VerbSpecs = SPECS, waivers: Waiver[] = WAIVERS): string[] {
  const problems: string[] = [];
  for (const waiver of waivers) {
    if (!specs[waiver.verb]) problems.push(`${waiver.verb} --${waiver.option}: waived but the CLI has no such verb`);
    else if (!specs[waiver.verb].options.includes(waiver.option)) problems.push(`${waiver.verb} --${waiver.option}: waived but the verb takes no such option`);
    if (waiver.reason.trim() === '') problems.push(`${waiver.verb} --${waiver.option}: the waiver carries no reason`);
  }
  for (const [verb, files] of Object.entries(OWNERS)) {
    if (!specs[verb]) continue;
    const declared = new Set<string>();
    for (const file of files) {
      for (const { argv, step } of commands(assets.get(file) ?? '')) {
        if (argv[0] !== verb) continue;
        for (const token of words(step)) if (token.startsWith('--')) declared.add(token.slice(2));
      }
    }
    const waived = new Map(waivers.filter((waiver) => waiver.verb === verb).map((waiver) => [waiver.option, waiver.reason]));
    for (const option of specs[verb].options) {
      if (COMMON_OPTIONS.includes(option)) continue;
      if (declared.has(option)) {
        if (waived.has(option)) problems.push(`${verb} --${option}: waived but a step already declares it, so the waiver is stale`);
        continue;
      }
      if (!waived.has(option)) problems.push(`${verb} --${option}: no step declares it and no waiver covers it`);
    }
  }
  return problems;
}

/** The owner check: every CLI verb is owned by a route or recorded as CLI or screen only. */
function ownerProblems(specs: VerbSpecs, owners: Record<string, readonly string[]>, cliOnly: string[]): string[] {
  const problems: string[] = [];
  for (const [verb, files] of Object.entries(owners)) {
    if (!specs[verb] && !PENDING_VERBS.has(verb)) problems.push(`${verb}: an owner names a verb the CLI does not have`);
    if (cliOnly.includes(verb)) problems.push(`${verb}: both owned by a route and recorded as CLI or screen only`);
    for (const file of files) if (!WORKFLOWS.includes(file)) problems.push(`${verb}: owner names ${file}, which is not a workflow asset`);
  }
  for (const verb of Object.keys(specs)) {
    if (verb in owners || cliOnly.includes(verb)) continue;
    problems.push(`${verb}: neither owned by a route nor recorded as CLI or screen only`);
  }
  return problems;
}

/** Every check, over the assets a case hands in. */
function problemsFor(assets: Map<string, string>, specs: VerbSpecs = SPECS, waivers: Waiver[] = WAIVERS): string[] {
  return [...ownerProblems(specs, OWNERS, CLI_ONLY), ...forwardProblems(assets), ...reverseProblems(assets, specs, waivers)];
}

const REAL = new Map(WORKFLOWS.map((name) => [name, readFileSync(join(ASSETS, name), 'utf8')]));

describe('command assets', () => {
  it('runs every command a route names through the CLI', () => {
    expect(forwardProblems(REAL, SPECS)).toEqual([]);
  });

  it('extracts one command for every call prefix in every asset', () => {
    const gaps = [...REAL].filter(([, asset]) => commands(asset).length !== prefixCount(asset)).map(([name]) => name);
    expect(gaps).toEqual([]);
    expect(prefixCount(REAL.get('bots-run-auto.yaml') ?? '')).toBeGreaterThan(10);
  });

  it('declares every option of every owned verb', () => {
    expect(reverseProblems(REAL, SPECS, WAIVERS)).toEqual([]);
  });

  it(CLOUD_BUILT ? 'gives every CLI verb an owner or a CLI-only record' : 'gives every CLI verb an owner or a CLI-only record, skipping cloud until its verb exists', () => {
    expect(ownerProblems(SPECS, OWNERS, CLI_ONLY)).toEqual([]);
    if (CLOUD_BUILT) expect(Object.keys(SPECS)).toHaveLength(Object.keys(OWNERS).length + CLI_ONLY.length);
  });

  it('fails when the answer step drops --scope', () => {
    const dropped = new Map(REAL);
    for (const name of RUN) dropped.set(name, (REAL.get(name) ?? '').replace(' [--scope {scope}]', ''));
    const problems = problemsFor(dropped);
    expect(problems.some((problem) => problem.includes('answer --scope'))).toBe(true);
  });

  it('fails when a waiver covers an option a step declares', () => {
    const stale = [...WAIVERS, { verb: 'answer', option: 'scope', reason: 'probe' }];
    const problems = reverseProblems(REAL, VERB_SPECS, stale);
    expect(problems.some((problem) => problem.includes('answer --scope'))).toBe(true);
  });

  it('fails when a CLI verb has neither an owner nor a CLI-only record', () => {
    const grown: VerbSpecs = { ...SPECS, teleport: { ids: 1, options: [] } };
    const problems = problemsFor(REAL, grown);
    expect(problems.some((problem) => problem.startsWith('teleport'))).toBe(true);
  });
});

describe('the /doctor:bots readiness leg', () => {
  const DOCTOR = join(ROOT, '.skilled', 'commands', 'doctor', 'assets');
  const DOCTOR_WORKFLOWS = ['doctor-bots-auto.yaml', 'doctor-bots-confirm.yaml'];

  it('labels bots from their ready field, so an open host gap never shows a bot as ready', () => {
    for (const name of DOCTOR_WORKFLOWS) {
      const text = readFileSync(join(DOCTOR, name), 'utf8');
      expect(text, name).not.toContain('show each bot with no gap as ready');
      expect(text, name).toContain('ready: true');
      expect(text, name).toContain('ready: false');
    }
    const presentation = readFileSync(join(DOCTOR, 'doctor-bots-presentation.txt'), 'utf8');
    expect(presentation).not.toContain('show each bot with no gap as ready');
    expect(presentation).toContain('host-blocked');
    const router = readFileSync(join(ROOT, '.skilled', 'commands', 'doctor', 'bots.md'), 'utf8');
    expect(router).not.toContain('showing each bot with no gap as ready');
    expect(router).toContain('ready: false');
  });
});

describe('the /doctor:bots listener leg', () => {
  const DOCTOR = join(ROOT, '.skilled', 'commands', 'doctor', 'assets');
  const DOCTOR_WORKFLOWS = ['doctor-bots-auto.yaml', 'doctor-bots-confirm.yaml'];

  it('reads the listeners through a channel list call the CLI parses, in both workflows', () => {
    for (const name of DOCTOR_WORKFLOWS) {
      const listed = commands(readFileSync(join(DOCTOR, name), 'utf8')).filter(({ argv }) => argv[0] === 'channel');
      expect(listed.map(({ argv }) => argv.slice(0, 3)), name).toEqual([['channel', 'list', '--json']]);
      const parsed = parseArgs(listed[0].argv);
      expect('error' in parsed ? parsed.error : null, name).toBeNull();
      // The listener leg names every unhealthy state the channel list reports.
      for (const state of ['degraded', 'credential-rejected', 'down']) expect(listed[0].step, `${name} ${state}`).toContain(state);
    }
  });

  it('documents --bot and --json and passes both to the checker in both workflows', () => {
    const router = readFileSync(join(ROOT, '.skilled', 'commands', 'doctor', 'bots.md'), 'utf8');
    const hint = /^argument-hint: "(.*)"$/m.exec(router)?.[1] ?? '';
    expect(hint).toContain('[--bot <id>]');
    expect(hint).toContain('[--json]');
    for (const name of DOCTOR_WORKFLOWS) {
      expect(readFileSync(join(DOCTOR, name), 'utf8'), name).toContain('bot-check.cjs "{root}", adding --strict, --bot "{bot}" and --json when requested');
    }
  });

  it('gives each unhealthy listener state its own line and repair in the presentation', () => {
    const presentation = readFileSync(join(DOCTOR, 'doctor-bots-presentation.txt'), 'utf8');
    expect(presentation).toContain('- [channel]: degraded since [listenerSince].');
    expect(presentation).toContain('- [channel]: credential-rejected.');
    expect(presentation).toContain('- [channel]: down.');
  });
});
