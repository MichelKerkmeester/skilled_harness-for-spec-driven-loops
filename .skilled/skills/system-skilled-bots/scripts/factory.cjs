#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Program
// ───────────────────────────────────────────────────────────────────
//
// Front door of the software factory. It parses one verb, bars every verb
// that acts from inside a bot run and hands the work to the TypeScript
// modules in runtime/factory/, which hold every rule.
//
// Usage:
//   node factory.cjs check [--repo <checkout>] [--json]
//   node factory.cjs publish <job-id> [--repo <checkout>] [--json]
//
// Output: the answer on stdout and a refusal as `<reason>: <detail>` on
// stderr, or with --json one document on stdout for both. Exit 0 on success,
// 1 on a failure, 2 on wrong arguments and 4 on a refusal.

'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const RUNTIME = path.resolve(__dirname, '..', 'runtime');
const EXIT = Object.freeze({ ok: 0, failure: 1, usage: 2, refused: 4 });
const USAGE = [
  'usage: factory.cjs <verb> [--repo <checkout>] [--json]',
  '',
  'verbs:',
  '  check             read the profile of the repository and print its values',
  '  publish <job-id>  run one publish job to its end, safe to repeat',
].join('\n');

/** The verbs that change nothing, so a bot run may start them. */
const READ_VERBS = new Set(['check']);

/** The reasons that say the work itself broke and may go well later. Every other one is a decision. */
const FAILURES = new Set([
  'job-missing', 'job-unreadable', 'baseline-missing', 'tree-build-timeout', 'naming-failed', 'push-failed',
  'github-auth', 'github-permission-missing', 'github-unavailable', 'secret-store-unreadable',
]);

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

let isLoaderRegistered = false;

/** Load one module of runtime/factory/ through the runtime's own tsx. */
function factoryModule(name) {
  if (!isLoaderRegistered) {
    // SEC: tsx keeps compiled code in the temp folder, which a sandboxed bot may write, and loads it again (CWE-379).
    process.env.TSX_DISABLE_CACHE = '1';
    // SEC: without a named file tsx reads the tsconfig.json of the current folder, and its `paths` can put a bot's code in the place of a package (CWE-427).
    const tsconfig = path.join(RUNTIME, 'tsconfig.json');
    require(require.resolve('tsx/esm/api', { paths: [RUNTIME] })).register({ tsconfig });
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

async function main(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, options: { repo: { type: 'string' }, json: { type: 'boolean' } } });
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
  if (verb === 'check') return rest.length === 0 ? runCheck(repo, isJson) : printUsage('check takes no argument');
  if (verb === 'publish') return rest.length === 1 ? runPublish(rest[0], repo, isJson) : printUsage('publish takes one job id');
  return printUsage(`unknown verb: ${verb}`);
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    process.stderr.write(`factory: ${(error instanceof Error ? error.message : String(error)).split('\n')[0]}\n`);
    process.exitCode = EXIT.failure;
  },
);
