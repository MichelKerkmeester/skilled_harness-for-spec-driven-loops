#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Program
// ───────────────────────────────────────────────────────────────────
//
// Front door of the software factory. It parses one verb, bars every verb
// that acts from inside a bot run and hands the work to the TypeScript
// modules in backend/factory/, which hold every rule.
//
// Usage:
//   node factory.cjs check [--repo <checkout>] [--json]
//   node factory.cjs publish <job-id> [--repo <checkout>] [--json]
//   node factory.cjs approve <bot> [--repo <checkout>] [--json]
//   node factory.cjs approve --profile [--repo <checkout>] [--json]
//   node factory.cjs cycle [--repo <checkout>] [--json]
//   node factory.cjs run [--repo <checkout>] [--json]
//   node factory.cjs answer <item> <text> [--repo <checkout>] [--json]
//   node factory.cjs answer <item> --answers <json> [--repo <checkout>] [--json]
//   node factory.cjs status [--repo <checkout>] [--json]
//   node factory.cjs parity <task id> [--repo <checkout>] [--json]
//   node factory.cjs parity <entry|link|components> --branch <name> [--repo <checkout>] [--json]
//   node factory.cjs ui [--repo <checkout>]
//
// Output: the answer on stdout and a refusal as `<reason>: <detail>` on
// stderr, or with --json one document on stdout for both. `run` prints one
// answer per cycle. Exit 0 on success, 1 on a failure, 2 on wrong arguments
// and 4 on a refusal. `ui` exits with the status of the app.

'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const RUNTIME = path.resolve(__dirname, '..', 'backend');
const EXIT = Object.freeze({ ok: 0, failure: 1, usage: 2, refused: 4 });
const USAGE = [
  'usage: factory.cjs <verb> [--repo <checkout>] [--json]',
  '',
  'verbs:',
  '  check             read the profile of the repository and print its values',
  '  publish <job-id>  run one publish job to its end, safe to repeat',
  '  approve <bot>     show the definition of a bot and approve it after a typed yes',
  '  approve --profile show the changed settings of bots/factory.json and approve them after a typed yes',
  '  cycle             finish old work, then start at most one new run',
  '  run               repeat the cycle on the interval of the profile until stopped',
  '  answer <item> <text>',
  '                    answer the open question of an item, such as: answer github-12 "approve"',
  '  answer <item> --answers <json>',
  '                    answer every question of a batch item with one JSON array in the stored answer shape',
  '  status            print the heartbeat, the hold, every open item and the checked rule files',
  '  parity <task id>  ask for a full design check of a ClickUp task, which the next cycle takes up',
  '  parity <entry or Figma link> --branch <name>',
  '                    compare a branch with its design and print the path of a local page',
  '  parity components --branch <name>',
  '                    the same for the use of the approved components on every entry of the design map',
  '  ui                open the terminal app on the bots of the factory',
].join('\n');

/** The form of a ClickUp task id. An entry or a link that lacks its branch mostly has another one. */
const TASK_ID = /^(?!components$)[a-z0-9]{1,64}$/;

/** The verbs that change nothing, so a bot run may start them. */
const READ_VERBS = new Set(['check', 'status']);

/** The reasons that say the work itself broke and may go well later. Every other one is a decision. */
const FAILURES = new Set([
  'job-missing', 'job-unreadable', 'baseline-missing', 'tree-build-timeout', 'naming-failed', 'push-failed',
  'github-auth', 'github-permission-missing', 'github-unavailable', 'secret-store-unreadable',
  'unpublished-work', 'questions-unreadable', 'item-unreadable', 'day-unreadable', 'packets-unreadable', 'review-unreadable',
  'tracker-unknown', 'pull-requests-unknown', 'ci-unknown', 'bot-disabled', 'bot-paused',
  'setup-failed', 'setup-timeout', 'setup-dirty', 'fetch-failed', 'reset-failed', 'baseline-failed', 'config-unreadable',
  'drain-stopped', 'host-not-active', 'claim-stuck', 'bot-job-invalid', 'host-file-invalid', 'queue-move-failed', 'request-vanished',
  'heartbeat-stale', 'ui-failed', 'design-unavailable', 'capture-failed', 'export-failed', 'diff-read-failed',
  'pull-query-failed', 'checks-read-failed', 'spec-read-failed', 'ticket-read-failed', 'review-rules-read-failed',
]);

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

let isLoaderRegistered = false;

/** Load one module of backend/factory/ through the backend's own tsx. */
function factoryModule(name) {
  if (!isLoaderRegistered) {
    // SEC: tsx keeps compiled code in the temp folder, which a sandboxed bot may write, and loads it again (CWE-379).
    process.env.TSX_DISABLE_CACHE = '1';
    // SEC: without a named file tsx reads the tsconfig.json of the current folder, and its `paths` can put a bot's code in the place of a package (CWE-427).
    const tsconfig = path.join(RUNTIME, 'tsconfig.json');
    let tsxApi;
    try {
      tsxApi = require.resolve('tsx/esm/api', { paths: [RUNTIME] });
    } catch {
      throw new Error(`packages-missing: the npm packages are missing in ${RUNTIME}. Run bots setup to install them.`);
    }
    require(tsxApi).register({ tsconfig });
    isLoaderRegistered = true;
  }
  return import(pathToFileURL(path.join(RUNTIME, 'factory', `${name}.ts`)).href);
}

function printUsage(problem) {
  process.stderr.write(`${problem}\n${USAGE}\n`);
  return EXIT.usage;
}

function printRefusal(refusal, isJson) {
  const { reason, detail } = refusal;
  if (isJson) process.stdout.write(`${JSON.stringify({ ok: false, reason, detail })}\n`);
  else process.stderr.write(`${detail === undefined ? reason : `${reason}: ${detail}`}\n`);
  return FAILURES.has(reason) ? EXIT.failure : EXIT.refused;
}

// ───────────────────────────────────────────────────────────────────
// 3. VERBS
// ───────────────────────────────────────────────────────────────────

async function runCheck(repo, isJson) {
  const { checkProfile, profileLines } = await factoryModule('profile');
  const checked = checkProfile(repo, process.env);
  if (!checked.ok) return printRefusal(checked, isJson);
  const { profile, paths } = checked.value;
  const text = isJson
    ? JSON.stringify({ ok: true, stateFolder: paths.root, profile })
    : [`state folder: ${paths.root}`, ...profileLines(profile)].join('\n');
  process.stdout.write(`${text}\n`);
  return EXIT.ok;
}

async function runPublish(jobId, repo, isJson) {
  const { publishJob } = await factoryModule('publisher');
  const published = await publishJob({ checkout: repo, jobId, env: process.env });
  if (!published.ok) return printRefusal(published, isJson);
  process.stdout.write(`${isJson ? JSON.stringify({ ok: true, result: published.value }) : published.value}\n`);
  return EXIT.ok;
}

/** Print a good result as one line, or as one document that holds it whole. */
function printResult(result, isJson, line) {
  if (!result.ok) return printRefusal(result, isJson);
  process.stdout.write(`${isJson ? JSON.stringify({ ok: true, result: result.value }) : line(result.value)}\n`);
  return EXIT.ok;
}

const cycleLine = ({ word, detail }) => (detail === undefined ? word : `${word}: ${detail}`);

async function runApprove(botId, repo, isJson) {
  const { approveBot } = await factoryModule('person-verbs');
  return printResult(await approveBot({ checkout: repo, env: process.env, botId }), isJson, () => `approved: ${botId}`);
}

async function runApproveProfile(repo, isJson) {
  const { approveProfile } = await factoryModule('person-verbs');
  return printResult(await approveProfile({ checkout: repo, env: process.env }), isJson, () => 'approved: bots/factory.json');
}

async function runCycle(repo, isJson) {
  const { passOnInterrupt } = await factoryModule('person-verbs');
  const feeder = await factoryModule('feeder');
  passOnInterrupt();
  return printResult(await feeder.runCycle({ checkout: repo, env: process.env }), isJson, cycleLine);
}

async function runLoop(repo, isJson) {
  const personVerbs = await factoryModule('person-verbs');
  const print = (end) => printResult(end, isJson, cycleLine);
  return print(await personVerbs.runLoop({ checkout: repo, env: process.env, report: print }));
}

async function runAnswer(itemId, text, answers, repo, isJson) {
  const { answerQuestion } = await factoryModule('person-verbs');
  const input = answers === undefined
    ? { checkout: repo, env: process.env, itemId, text }
    : { checkout: repo, env: process.env, itemId, answers };
  return printResult(answerQuestion(input), isJson, ({ requestId }) => `answered: ${requestId}`);
}

async function runStatus(repo, isJson) {
  const { readStatus, statusLines } = await factoryModule('person-verbs');
  const read = readStatus({ checkout: repo, env: process.env });
  if (!read.ok) return printRefusal(read, isJson);
  const { stale } = read.value;
  if (isJson) {
    const refusal = stale === null ? { ok: true } : { ok: false, reason: 'heartbeat-stale', detail: stale };
    process.stdout.write(`${JSON.stringify({ ...refusal, status: read.value })}\n`);
    return stale === null ? EXIT.ok : EXIT.failure;
  }
  process.stdout.write(`${statusLines(read.value).join('\n')}\n`);
  return stale === null ? EXIT.ok : printRefusal({ reason: 'heartbeat-stale', detail: stale }, isJson);
}

async function runParity(target, branch, repo, isJson) {
  const { measureParity } = await factoryModule('person-verbs');
  return printResult(await measureParity({ checkout: repo, env: process.env, target, branch }), isJson, ({ page }) => page);
}

async function runAskParity(taskId, repo, isJson) {
  const { askParity } = await factoryModule('person-verbs');
  const asked = await askParity({ checkout: repo, env: process.env, taskId });
  if (asked.ok && asked.value.stale !== null) process.stderr.write(`heartbeat-stale: ${asked.value.stale}\n`);
  return printResult(asked, isJson, ({ itemId }) => `asked for: ${itemId}`);
}

async function runUi(repo, isJson) {
  const { openApp } = await factoryModule('person-verbs');
  const opened = openApp({ checkout: repo, env: process.env });
  return opened.ok ? opened.value : printRefusal(opened, isJson);
}

async function main(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, options: { repo: { type: 'string' }, json: { type: 'boolean' }, profile: { type: 'boolean' }, branch: { type: 'string' }, answers: { type: 'string' } } });
  } catch (error) {
    return printUsage(error.message.split('\n')[0]);
  }
  const [verb, ...rest] = parsed.positionals;
  const isJson = parsed.values.json === true;
  if (verb === undefined) return printUsage('no verb given');
  // Asked before the verb is looked up, so a verb added later is barred unless it is listed as one that only reads.
  const isInsideBotRun = Boolean(process.env.SKILLED_BOT_RUN_ID) || process.env.AI_SESSION_CHILD === '1';
  if (!READ_VERBS.has(verb) && isInsideBotRun) return printRefusal({ reason: 'inside-bot-run' }, isJson);

  const repo = path.resolve(parsed.values.repo ?? '.');
  const { branch } = parsed.values;
  if (branch !== undefined && verb !== 'parity') return printUsage('--branch belongs to parity');
  const answersArg = parsed.values.answers;
  if (answersArg !== undefined && verb !== 'answer') return printUsage('--answers belongs to answer');
  if (parsed.values.profile === true) {
    return verb === 'approve' && rest.length === 0 ? runApproveProfile(repo, isJson) : printUsage('--profile stands alone after approve');
  }
  if (verb === 'check') return rest.length === 0 ? runCheck(repo, isJson) : printUsage('check takes no argument');
  if (verb === 'publish') return rest.length === 1 ? runPublish(rest[0], repo, isJson) : printUsage('publish takes one job id');
  if (verb === 'approve') return rest.length === 1 ? runApprove(rest[0], repo, isJson) : printUsage('approve takes one bot id or --profile');
  if (verb === 'cycle') return rest.length === 0 ? runCycle(repo, isJson) : printUsage('cycle takes no argument');
  if (verb === 'run') return rest.length === 0 ? runLoop(repo, isJson) : printUsage('run takes no argument');
  if (verb === 'answer') {
    if (answersArg === undefined) {
      return rest.length === 2 ? runAnswer(rest[0], rest[1], undefined, repo, isJson) : printUsage('answer takes one item id and one text in quotes');
    }
    if (rest.length !== 1) return printUsage('answer takes one item id and either one text in quotes or --answers <json>');
    let answers;
    try {
      answers = JSON.parse(answersArg);
    } catch {
      return printUsage('--answers takes a JSON array');
    }
    return Array.isArray(answers) ? runAnswer(rest[0], undefined, answers, repo, isJson) : printUsage('--answers takes a JSON array');
  }
  if (verb === 'status') return rest.length === 0 ? runStatus(repo, isJson) : printUsage('status takes no argument');
  if (verb === 'parity') {
    if (rest.length === 1 && branch !== undefined) return runParity(rest[0], branch, repo, isJson);
    return rest.length === 1 && TASK_ID.test(rest[0]) ? runAskParity(rest[0], repo, isJson)
      : printUsage('parity takes one task id, or one entry, one Figma link or components with --branch <name>');
  }
  if (verb === 'ui') return rest.length === 0 ? runUi(repo, isJson) : printUsage('ui takes no argument');
  return printUsage(`unknown verb: ${verb}`);
}

// A process that ends before its verb answers must not read as success.
process.exitCode = EXIT.failure;
main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    process.stderr.write(`factory: ${(error instanceof Error ? error.message : String(error)).split('\n')[0]}\n`);
    process.exitCode = EXIT.failure;
  },
);
